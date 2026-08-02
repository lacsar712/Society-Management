const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const { AMENITY_BOOKING_STATUS, AMENITY_REFUND_STATUS, AMENITY_MAX_ATTENDEES } = require('../utils/constants');
const { computeBookingRefund, isCompletable } = require('../services/amenityBooking.service');
const notificationService = require('../services/bookingNotification.service');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// "HH:mm" -> minutes since midnight (string compare also works, this is for duration math)
const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

// Pad helper for building local date-time from booking_date + HH:mm
const toLocalDateTime = (dateStr, timeStr) => new Date(`${dateStr}T${timeStr}:00`);

/**
 * Count bookings that overlap [start_time, end_time) for the same amenity + date.
 * Only pending/approved bookings occupy a slot.
 */
const countConflicts = async (amenityId, bookingDate, startTime, endTime, excludeId = null) => {
  const query = {
    amenity_id: amenityId,
    booking_date: bookingDate,
    status: { $in: [AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED] },
    // Interval overlap: existing.start < new.end AND existing.end > new.start
    start_time: { $lt: endTime },
    end_time: { $gt: startTime }
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  return AmenityBooking.countDocuments(query);
};

/**
 * Validate a requested slot against amenity rules (active flag, window, duration,
 * past time). Returns an error message or null.
 */
const validateSlot = (amenity, bookingDate, startTime, endTime) => {
  if (!amenity.is_active) {
    return 'This amenity is currently not available for booking';
  }
  if (!DATE_REGEX.test(bookingDate)) {
    return 'Booking date must be in YYYY-MM-DD format';
  }
  if (amenity.blackout_dates.includes(bookingDate)) {
    return `This amenity is not available on ${bookingDate}`;
  }
  if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
    return 'Start time and end time must be in HH:mm format';
  }
  if (endTime <= startTime) {
    return 'End time must be after start time';
  }
  const duration = toMinutes(endTime) - toMinutes(startTime);
  if (duration !== amenity.slot_duration_minutes) {
    return `Booking duration must be exactly ${amenity.slot_duration_minutes} minutes for this amenity`;
  }
  if (startTime < amenity.open_time || endTime > amenity.close_time) {
    return `Booking must be within the amenity window ${amenity.open_time}–${amenity.close_time}`;
  }
  // Reject past dates/slots (server local time)
  if (toLocalDateTime(bookingDate, startTime) <= new Date()) {
    return 'Cannot book a past date or time slot';
  }
  return null;
};

/**
 * @desc    Create a new amenity booking
 * @route   POST /api/amenity-bookings
 * @access  Private (Resident, Manager, Admin)
 */
exports.createBooking = async (req, res, next) => {
  try {
    const { amenity_id, booking_date, start_time, end_time, purpose, attendee_count } = req.body;
    const user = req.user;

    if (!amenity_id) {
      return res.status(400).json({ success: false, message: 'Amenity is required' });
    }
    if (!purpose || String(purpose).trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Purpose is required' });
    }
    if (String(purpose).length > 200) {
      return res.status(400).json({ success: false, message: 'Purpose cannot exceed 200 characters' });
    }
    if (!Number.isInteger(attendee_count) || attendee_count < 1 || attendee_count > AMENITY_MAX_ATTENDEES) {
      return res.status(400).json({ success: false, message: `Attendee count must be an integer between 1 and ${AMENITY_MAX_ATTENDEES}` });
    }

    const amenity = await Amenity.findById(amenity_id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    const slotError = validateSlot(amenity, booking_date, start_time, end_time);
    if (slotError) {
      return res.status(400).json({ success: false, message: slotError });
    }

    // Conflict check: reject when overlapping pending/approved bookings reach capacity
    const conflicts = await countConflicts(amenity._id, booking_date, start_time, end_time);
    if (conflicts >= amenity.capacity) {
      return res.status(409).json({
        success: false,
        message: `This time slot is fully booked for ${amenity.name} on ${booking_date}. Please choose another slot.`
      });
    }

    const booking = await AmenityBooking.create({
      amenity_id: amenity._id,
      user_id: user._id,
      flat_no: user.flat_no, // taken from the logged-in user, never from the request body
      booking_date,
      start_time,
      end_time,
      status: AMENITY_BOOKING_STATUS.PENDING,
      purpose: String(purpose).trim(),
      attendee_count,
      // Snapshot current pricing (integer paise)
      deposit_amount: amenity.deposit_amount,
      usage_fee: amenity.usage_fee,
      total_amount: amenity.deposit_amount + amenity.usage_fee
    });

    await booking.populate('amenity_id', 'name location slot_duration_minutes');

    // Fire-and-forget notification (stub; must never fail the request)
    notificationService.notifyBookingCreated({
      email: user.email,
      name: user.name,
      amenity_name: amenity.name,
      booking_date,
      start_time,
      end_time,
      total_amount: booking.total_amount
    }).catch((err) => console.error('notifyBookingCreated failed:', err.message));

    res.status(201).json({
      success: true,
      message: 'Booking request submitted successfully. It is pending approval.',
      data: booking
    });
  } catch (error) {
    console.error('Error creating amenity booking:', error);
    next(error);
  }
};

/**
 * @desc    Get current user's bookings
 * @route   GET /api/amenity-bookings/mine
 * @access  Private (Resident, Manager, Admin)
 */
exports.getMyBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    const query = { user_id: req.user._id };
    if (status && Object.values(AMENITY_BOOKING_STATUS).includes(status)) {
      query.status = status;
    }

    const total = await AmenityBooking.countDocuments(query);
    const bookings = await AmenityBooking.find(query)
      .populate('amenity_id', 'name location slot_duration_minutes')
      .populate('reviewed_by', 'name email')
      .sort({ booking_date: -1, start_time: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      data: bookings,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Error fetching user bookings:', error);
    next(error);
  }
};

/**
 * @desc    Get all bookings (with filters)
 * @route   GET /api/amenity-bookings
 * @access  Private (Manager, Admin)
 */
exports.getAllBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, amenity_id, date } = req.query;

    const query = {};
    if (status && Object.values(AMENITY_BOOKING_STATUS).includes(status)) {
      query.status = status;
    }
    if (amenity_id) {
      query.amenity_id = amenity_id;
    }
    if (date && DATE_REGEX.test(date)) {
      query.booking_date = date;
    }

    const total = await AmenityBooking.countDocuments(query);
    const bookings = await AmenityBooking.find(query)
      .populate('amenity_id', 'name location blackout_dates')
      .populate('user_id', 'name email flat_no phone')
      .populate('reviewed_by', 'name email')
      .sort({ booking_date: 1, start_time: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Flag bookings whose date was blacked out after the booking was made
    const data = bookings.map((b) => {
      const obj = b.toObject();
      const blackoutDates = obj.amenity_id?.blackout_dates || [];
      obj.is_on_blackout = blackoutDates.includes(obj.booking_date);
      if (obj.amenity_id) {
        delete obj.amenity_id.blackout_dates;
      }
      return obj;
    });

    res.status(200).json({
      success: true,
      data,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Error fetching all bookings:', error);
    next(error);
  }
};

/**
 * @desc    Get today's approved bookings (gate desk read-only view)
 * @route   GET /api/amenity-bookings/today
 * @access  Private (Watchman, Manager, Admin)
 */
exports.getTodayBookings = async (req, res, next) => {
  try {
    // Server-local date, matching the booking_date string format
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const bookings = await AmenityBooking.find({
      booking_date: today,
      status: AMENITY_BOOKING_STATUS.APPROVED
    })
      .populate('amenity_id', 'name location')
      .populate('user_id', 'name flat_no')
      .sort({ start_time: 1 });

    const data = bookings.map((b) => ({
      booking_id: b._id,
      amenity_name: b.amenity_id?.name || null,
      amenity_location: b.amenity_id?.location || null,
      resident_name: b.user_id?.name || null,
      flat_no: b.flat_no,
      start_time: b.start_time,
      end_time: b.end_time,
      purpose: b.purpose,
      attendee_count: b.attendee_count
    }));

    res.status(200).json({
      success: true,
      data,
      date: today
    });
  } catch (error) {
    console.error('Error fetching today bookings:', error);
    next(error);
  }
};

/**
 * @desc    Approve or reject a booking
 * @route   PATCH /api/amenity-bookings/:id/review
 * @access  Private (Manager, Admin)
 */
exports.reviewBooking = async (req, res, next) => {
  try {
    const { status, admin_notes } = req.body;

    if (![AMENITY_BOOKING_STATUS.APPROVED, AMENITY_BOOKING_STATUS.REJECTED].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'approved' or 'rejected'"
      });
    }

    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== AMENITY_BOOKING_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: `Only pending bookings can be reviewed. Current status: ${booking.status}`
      });
    }

    if (status === AMENITY_BOOKING_STATUS.APPROVED) {
      const amenity = await Amenity.findById(booking.amenity_id);
      if (!amenity) {
        return res.status(404).json({ success: false, message: 'Associated amenity not found' });
      }

      // Re-validate the slot against current amenity rules and conflicts
      const slotError = validateSlot(amenity, booking.booking_date, booking.start_time, booking.end_time);
      if (slotError) {
        return res.status(400).json({ success: false, message: `Cannot approve: ${slotError}` });
      }

      // Exclude this booking itself (it is pending and already occupies the slot)
      const conflicts = await countConflicts(
        booking.amenity_id,
        booking.booking_date,
        booking.start_time,
        booking.end_time,
        booking._id
      );
      if (conflicts >= amenity.capacity) {
        return res.status(409).json({
          success: false,
          message: `Cannot approve: this time slot is already fully booked for ${amenity.name} on ${booking.booking_date}.`
        });
      }
    }

    booking.status = status;
    if (admin_notes) {
      booking.admin_notes = String(admin_notes).trim();
    }
    booking.reviewed_by = req.user._id;
    booking.reviewed_at = new Date();

    await booking.save();
    await booking.populate('amenity_id', 'name location');
    await booking.populate('user_id', 'name email flat_no');
    await booking.populate('reviewed_by', 'name email');

    // Fire-and-forget notification (stub; must never fail the request)
    notificationService.notifyBookingReviewed({
      email: booking.user_id?.email,
      name: booking.user_id?.name,
      amenity_name: booking.amenity_id?.name,
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      status,
      admin_notes: booking.admin_notes
    }).catch((err) => console.error('notifyBookingReviewed failed:', err.message));

    res.status(200).json({
      success: true,
      message: `Booking ${status} successfully`,
      data: booking
    });
  } catch (error) {
    console.error('Error reviewing booking:', error);
    next(error);
  }
};

/**
 * @desc    Cancel a booking and compute its refund outcome
 * @route   PATCH /api/amenity-bookings/:id/cancel
 * @access  Private (Resident owner, Manager, Admin)
 */
exports.cancelBooking = async (req, res, next) => {
  try {
    const { cancel_reason } = req.body || {};

    if (cancel_reason !== undefined && cancel_reason !== null) {
      if (typeof cancel_reason !== 'string' || cancel_reason.trim().length === 0) {
        return res.status(400).json({ success: false, message: 'Cancel reason must be a non-empty string' });
      }
      if (cancel_reason.length > 200) {
        return res.status(400).json({ success: false, message: 'Cancel reason cannot exceed 200 characters' });
      }
    }

    const booking = await AmenityBooking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === req.user._id.toString();
    const isPrivileged = ['manager', 'admin'].includes(req.user.role);

    if (!isOwner && !isPrivileged) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this booking'
      });
    }

    if (![AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Only pending or approved bookings can be cancelled. Current status: ${booking.status}`
      });
    }

    // Refund outcome is derived by the pure domain function (server-local time)
    const cancelledAt = new Date();
    const refund = computeBookingRefund(booking, cancelledAt);

    booking.status = AMENITY_BOOKING_STATUS.CANCELLED;
    booking.cancelled_at = cancelledAt;
    booking.cancel_reason = cancel_reason ? cancel_reason.trim() : null;
    booking.refund_deposit_amount = refund.refund_deposit_amount;
    booking.refund_usage_fee = refund.refund_usage_fee;
    booking.penalty_amount = refund.penalty_amount;
    booking.refund_status = refund.refund_status;

    await booking.save();
    await booking.populate('amenity_id', 'name location');
    await booking.populate('user_id', 'name email');

    // Fire-and-forget notification (stub; must never fail the request)
    notificationService.notifyBookingCancelled({
      email: booking.user_id?.email,
      name: booking.user_id?.name,
      amenity_name: booking.amenity_id?.name,
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      refund_total: booking.refund_deposit_amount + booking.refund_usage_fee,
      penalty_amount: booking.penalty_amount,
      refund_status: booking.refund_status
    }).catch((err) => console.error('notifyBookingCancelled failed:', err.message));

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      data: booking
    });
  } catch (error) {
    console.error('Error cancelling booking:', error);
    next(error);
  }
};

/**
 * @desc    Preview the refund outcome if the booking were cancelled now (no persistence)
 * @route   GET /api/amenity-bookings/:id/refund-preview
 * @access  Private (Resident owner, Manager, Admin)
 */
exports.getRefundPreview = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === req.user._id.toString();
    const isPrivileged = ['manager', 'admin'].includes(req.user.role);

    if (!isOwner && !isPrivileged) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this booking'
      });
    }

    if (![AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Refund preview is only available for pending or approved bookings. Current status: ${booking.status}`
      });
    }

    const preview = computeBookingRefund(booking, new Date());

    res.status(200).json({
      success: true,
      data: preview
    });
  } catch (error) {
    console.error('Error computing refund preview:', error);
    next(error);
  }
};

/**
 * @desc    Mark a pending refund as paid out
 * @route   POST /api/amenity-bookings/:id/mark-refunded
 * @access  Private (Manager)
 */
exports.markRefunded = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.refund_status !== AMENITY_REFUND_STATUS.PENDING_REFUND) {
      return res.status(400).json({
        success: false,
        message: `Only bookings with refund status 'pending_refund' can be marked refunded. Current: ${booking.refund_status}`
      });
    }

    booking.refund_status = AMENITY_REFUND_STATUS.REFUNDED;
    await booking.save();
    await booking.populate('amenity_id', 'name location');

    res.status(200).json({
      success: true,
      message: 'Refund marked as paid',
      data: booking
    });
  } catch (error) {
    console.error('Error marking refund:', error);
    next(error);
  }
};

/**
 * @desc    Mark an approved booking as completed (after its slot has ended)
 * @route   PATCH /api/amenity-bookings/:id/complete
 * @access  Private (Manager, Admin)
 */
exports.completeBooking = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== AMENITY_BOOKING_STATUS.APPROVED) {
      return res.status(400).json({
        success: false,
        message: `Only approved bookings can be completed. Current status: ${booking.status}`
      });
    }

    if (!isCompletable(booking)) {
      return res.status(400).json({
        success: false,
        message: 'Booking cannot be completed before its end time has passed'
      });
    }

    booking.status = AMENITY_BOOKING_STATUS.COMPLETED;
    await booking.save();
    await booking.populate('amenity_id', 'name location');

    res.status(200).json({
      success: true,
      message: 'Booking marked as completed',
      data: booking
    });
  } catch (error) {
    console.error('Error completing booking:', error);
    next(error);
  }
};
