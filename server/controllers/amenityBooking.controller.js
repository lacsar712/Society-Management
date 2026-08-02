const AmenityBooking = require('../models/AmenityBooking');
const Amenity = require('../models/Amenity');
const { BOOKING_STATUS, BOOKING_ACTIVE_STATUSES, MAX_ATTENDEE_COUNT, REFUND_STATUS } = require('../utils/constants');
const {
  timeToMinutes, isValidTime, isValidDate, serverNowParts, countConflicts,
  computeBookingRefund
} = require('../services/amenityBooking.service');
const {
  notifyBookingCreated, notifyBookingReviewed, notifyBookingCancelled
} = require('../services/bookingNotification.service');

/**
 * @desc    Create a booking (status = pending)
 * @route   POST /api/amenity-bookings
 * @access  Private (resident, manager, admin)
 */
exports.createBooking = async (req, res, next) => {
  try {
    const user = req.user;
    const { amenity_id, booking_date, start_time, end_time, purpose, attendee_count } = req.body;

    // A flat number is mandatory to book (watchmen have none)
    if (!user.flat_no) {
      return res.status(400).json({ success: false, message: 'A flat is required to make a booking' });
    }

    if (!amenity_id) {
      return res.status(400).json({ success: false, message: 'Amenity is required' });
    }
    if (!isValidDate(booking_date)) {
      return res.status(400).json({ success: false, message: 'booking_date must be in YYYY-MM-DD format' });
    }
    if (!isValidTime(start_time) || !isValidTime(end_time)) {
      return res.status(400).json({ success: false, message: 'start_time and end_time must be in HH:mm format' });
    }
    if (!purpose || !purpose.trim()) {
      return res.status(400).json({ success: false, message: 'Purpose is required' });
    }
    if (purpose.trim().length > 200) {
      return res.status(400).json({ success: false, message: 'Purpose cannot exceed 200 characters' });
    }
    const attendees = Number(attendee_count);
    if (!Number.isInteger(attendees) || attendees < 1) {
      return res.status(400).json({ success: false, message: 'Attendee count must be an integer >= 1' });
    }
    if (attendees > MAX_ATTENDEE_COUNT) {
      return res.status(400).json({ success: false, message: `Attendee count cannot exceed ${MAX_ATTENDEE_COUNT}` });
    }

    // Load amenity and enforce it is bookable
    const amenity = await Amenity.findById(amenity_id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }
    if (!amenity.is_active) {
      return res.status(400).json({ success: false, message: 'This amenity is not available for booking' });
    }
    // Reject bookings that land on a blackout date
    if ((amenity.blackout_dates || []).includes(booking_date)) {
      return res.status(400).json({ success: false, message: 'This amenity is unavailable on the selected date' });
    }

    const startMin = timeToMinutes(start_time);
    const endMin = timeToMinutes(end_time);

    // end must be strictly greater than start
    if (endMin <= startMin) {
      return res.status(400).json({ success: false, message: 'end_time must be after start_time' });
    }
    // duration must equal the amenity slot size
    if (endMin - startMin !== amenity.slot_duration_minutes) {
      return res.status(400).json({
        success: false,
        message: `Booking duration must be exactly ${amenity.slot_duration_minutes} minutes`
      });
    }
    // must fall within the daily open window
    if (startMin < timeToMinutes(amenity.open_time) || endMin > timeToMinutes(amenity.close_time)) {
      return res.status(400).json({
        success: false,
        message: `Booking must be within opening hours ${amenity.open_time}–${amenity.close_time}`
      });
    }

    // No bookings in the past (server local time)
    const now = serverNowParts();
    if (booking_date < now.date || (booking_date === now.date && startMin <= now.minutes)) {
      return res.status(400).json({ success: false, message: 'Cannot book a past date or time slot' });
    }

    // Capacity / conflict check
    const conflicts = await countConflicts(amenity._id, booking_date, startMin, endMin);
    if (conflicts >= amenity.capacity) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is fully booked. Please choose another slot.'
      });
    }

    // Snapshot fees at creation time (integer paise)
    const deposit_amount = amenity.deposit_amount;
    const usage_fee = amenity.usage_fee;

    const booking = await AmenityBooking.create({
      amenity_id: amenity._id,
      user_id: user._id,
      flat_no: user.flat_no,
      booking_date,
      start_time,
      end_time,
      status: BOOKING_STATUS.PENDING,
      purpose: purpose.trim(),
      attendee_count: attendees,
      deposit_amount,
      usage_fee,
      total_amount: deposit_amount + usage_fee
    });

    await booking.populate('amenity_id', 'name location slot_duration_minutes open_time close_time');

    // Central notification out-box (stub)
    await notifyBookingCreated(booking);

    res.status(201).json({
      success: true,
      message: 'Booking submitted successfully and is pending approval',
      data: booking
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    next(error);
  }
};

/**
 * @desc    Current user's bookings
 * @route   GET /api/amenity-bookings/mine
 * @access  Private (resident, manager, admin)
 */
exports.getMyBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    const query = { user_id: req.user._id };
    if (status && Object.values(BOOKING_STATUS).includes(status)) {
      query.status = status;
    }

    const total = await AmenityBooking.countDocuments(query);
    const bookings = await AmenityBooking.find(query)
      .populate('amenity_id', 'name location slot_duration_minutes open_time close_time')
      .populate('reviewed_by', 'name email')
      .sort({ created_at: -1 })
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
 * @desc    All bookings (admin/manager) with filters
 * @route   GET /api/amenity-bookings
 * @access  Private (manager, admin)
 */
exports.getAllBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, amenity_id, date } = req.query;

    const query = {};
    if (status && Object.values(BOOKING_STATUS).includes(status)) {
      query.status = status;
    }
    if (amenity_id) query.amenity_id = amenity_id;
    if (date && isValidDate(date)) query.booking_date = date;

    const total = await AmenityBooking.countDocuments(query);
    const bookings = await AmenityBooking.find(query)
      .populate('amenity_id', 'name location slot_duration_minutes open_time close_time blackout_dates')
      .populate('user_id', 'name email flat_no phone')
      .populate('reviewed_by', 'name email')
      .sort({ booking_date: 1, start_time: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Annotate each booking with is_on_blackout (computed, not persisted) so the
    // admin UI can flag bookings whose date was later marked unavailable.
    const data = bookings.map((b) => {
      const obj = b.toObject();
      const blackoutDates = (b.amenity_id && b.amenity_id.blackout_dates) || [];
      obj.is_on_blackout = blackoutDates.includes(b.booking_date);
      return obj;
    });

    // Status breakdown for dashboard cards
    const stats = await AmenityBooking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const statsMap = { pending: 0, approved: 0, rejected: 0, cancelled: 0, completed: 0 };
    stats.forEach((s) => { statsMap[s._id] = s.count; });

    res.status(200).json({
      success: true,
      data,
      stats: statsMap,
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
 * @desc    Approve or reject a booking
 * @route   PATCH /api/amenity-bookings/:id/review
 * @access  Private (manager, admin)
 */
exports.reviewBooking = async (req, res, next) => {
  try {
    const { status, admin_notes } = req.body;

    if (![BOOKING_STATUS.APPROVED, BOOKING_STATUS.REJECTED].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'approved' or 'rejected'"
      });
    }

    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (booking.status !== BOOKING_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: `Only pending bookings can be reviewed (current status: ${booking.status})`
      });
    }

    // Re-run conflict check on approval, excluding this booking itself.
    // On conflict/blackout we return early WITHOUT mutating status, so the
    // booking stays 'pending'.
    if (status === BOOKING_STATUS.APPROVED) {
      const amenity = await Amenity.findById(booking.amenity_id);
      if (!amenity) {
        return res.status(404).json({ success: false, message: 'Amenity no longer exists' });
      }
      if ((amenity.blackout_dates || []).includes(booking.booking_date)) {
        return res.status(400).json({
          success: false,
          message: 'Cannot approve: the amenity is unavailable on this date (blackout).'
        });
      }
      const startMin = timeToMinutes(booking.start_time);
      const endMin = timeToMinutes(booking.end_time);
      const conflicts = await countConflicts(
        booking.amenity_id, booking.booking_date, startMin, endMin, booking._id
      );
      if (conflicts >= amenity.capacity) {
        return res.status(409).json({
          success: false,
          message: 'Cannot approve: this slot is already at full capacity.'
        });
      }
    }

    booking.status = status;
    // admin_notes is optional (especially for rejection); only overwrite when provided
    if (admin_notes !== undefined && admin_notes !== null) {
      booking.admin_notes = String(admin_notes).trim() || null;
    }
    booking.reviewed_by = req.user._id;
    booking.reviewed_at = new Date();
    await booking.save();

    await booking.populate('amenity_id', 'name location slot_duration_minutes');
    await booking.populate('user_id', 'name email flat_no phone');
    await booking.populate('reviewed_by', 'name email');

    // Central notification out-box (stub)
    await notifyBookingReviewed(booking);

    res.status(200).json({
      success: true,
      message: `Booking ${status}`,
      data: booking
    });
  } catch (error) {
    console.error('Error reviewing booking:', error);
    next(error);
  }
};

/**
 * @desc    Cancel a booking (owner or admin/manager); only pending/approved.
 *          Computes and persists the refund breakdown.
 * @route   PATCH /api/amenity-bookings/:id/cancel
 * @access  Private (owner, manager, admin)
 */
exports.cancelBooking = async (req, res, next) => {
  try {
    const { cancel_reason } = req.body;

    if (cancel_reason !== undefined && cancel_reason !== null && String(cancel_reason).length > 200) {
      return res.status(400).json({ success: false, message: 'Cancel reason cannot exceed 200 characters' });
    }

    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === req.user._id.toString();
    const isAdmin = ['manager', 'admin'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking' });
    }

    if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Only pending or approved bookings can be cancelled (current status: ${booking.status})`
      });
    }

    const cancelledAt = new Date();

    // Compute refund BEFORE mutating status (rules depend on the original status)
    const refund = computeBookingRefund(booking, cancelledAt);

    booking.status = BOOKING_STATUS.CANCELLED;
    booking.cancelled_at = cancelledAt;
    booking.cancel_reason = cancel_reason ? String(cancel_reason).trim() : null;
    booking.refund_deposit_amount = refund.refund_deposit_amount;
    booking.refund_usage_fee = refund.refund_usage_fee;
    booking.penalty_amount = refund.penalty_amount;
    booking.refund_status = refund.refund_status;
    // total_amount snapshot is intentionally left untouched
    await booking.save();

    await booking.populate('amenity_id', 'name location slot_duration_minutes');

    // Central notification out-box (stub) — includes refund breakdown
    await notifyBookingCancelled(booking);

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
 * @desc    Today's approved bookings, read-only (for gate/front-desk).
 * @route   GET /api/amenity-bookings/today
 * @access  Private (watchman, manager, admin)
 */
exports.getTodayBookings = async (req, res, next) => {
  try {
    const { date: todayDate } = serverNowParts();

    const bookings = await AmenityBooking.find({
      booking_date: todayDate,
      status: BOOKING_STATUS.APPROVED
    })
      .populate('amenity_id', 'name location')
      .populate('user_id', 'name flat_no phone')
      .sort({ start_time: 1 });

    // Flatten to a compact, read-only shape for the watchman UI
    const data = bookings.map((b) => ({
      _id: b._id,
      amenity_name: b.amenity_id ? b.amenity_id.name : null,
      amenity_location: b.amenity_id ? b.amenity_id.location : null,
      resident_name: b.user_id ? b.user_id.name : null,
      flat_no: b.flat_no,
      start_time: b.start_time,
      end_time: b.end_time,
      purpose: b.purpose,
      attendee_count: b.attendee_count
    }));

    res.status(200).json({
      success: true,
      date: todayDate,
      data
    });
  } catch (error) {
    console.error("Error fetching today's bookings:", error);
    next(error);
  }
};

/**
 * @desc    Preview the refund that WOULD apply if the booking were cancelled now.
 *          Read-only, nothing is persisted.
 * @route   GET /api/amenity-bookings/:id/refund-preview
 * @access  Private (owner, manager, admin)
 */
exports.getRefundPreview = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === req.user._id.toString();
    const isAdmin = ['manager', 'admin'].includes(req.user.role);
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this booking' });
    }

    // Only pending/approved bookings are cancellable; otherwise there is no preview.
    if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(200).json({
        success: true,
        data: {
          cancellable: false,
          refund_deposit_amount: 0,
          refund_usage_fee: 0,
          penalty_amount: 0,
          refund_status: REFUND_STATUS.NOT_APPLICABLE
        }
      });
    }

    const preview = computeBookingRefund(booking, new Date());

    res.status(200).json({
      success: true,
      data: { cancellable: true, ...preview }
    });
  } catch (error) {
    console.error('Error computing refund preview:', error);
    next(error);
  }
};

/**
 * @desc    Manager marks a pending_refund booking as refunded.
 * @route   POST /api/amenity-bookings/:id/mark-refunded
 * @access  Private (manager)
 */
exports.markRefunded = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.refund_status !== REFUND_STATUS.PENDING_REFUND) {
      return res.status(400).json({
        success: false,
        message: `Only bookings pending refund can be marked refunded (current: ${booking.refund_status})`
      });
    }

    booking.refund_status = REFUND_STATUS.REFUNDED;
    await booking.save();

    await booking.populate('amenity_id', 'name location slot_duration_minutes');
    await booking.populate('user_id', 'name email flat_no phone');

    res.status(200).json({
      success: true,
      message: 'Refund marked as completed',
      data: booking
    });
  } catch (error) {
    console.error('Error marking refund:', error);
    next(error);
  }
};

/**
 * @desc    Mark an approved booking as completed (only after its end time).
 * @route   PATCH /api/amenity-bookings/:id/complete
 * @access  Private (manager, admin)
 */
exports.completeBooking = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== BOOKING_STATUS.APPROVED) {
      return res.status(400).json({
        success: false,
        message: `Only approved bookings can be completed (current status: ${booking.status})`
      });
    }

    // End time must be in the past. bookingStartDate + duration is derived from
    // booking_date + end_time.
    const [y, m, d] = booking.booking_date.split('-').map(Number);
    const [eh, em] = booking.end_time.split(':').map(Number);
    const endDate = new Date(y, m - 1, d, eh, em, 0, 0);
    if (endDate.getTime() > Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot complete a booking before its end time has passed'
      });
    }

    booking.status = BOOKING_STATUS.COMPLETED;
    await booking.save();

    await booking.populate('amenity_id', 'name location slot_duration_minutes');
    await booking.populate('user_id', 'name email flat_no phone');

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
