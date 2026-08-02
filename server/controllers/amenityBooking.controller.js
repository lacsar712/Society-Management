const mongoose = require('mongoose');
const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const {
  AMENITY_BOOKING_STATUS,
  MAX_ATTENDEE_COUNT,
  REFUND_STATUS
} = require('../utils/constants');
const {
  countConflicts,
  validateBookingWindow,
  assertNotBlackedOut,
  attachBlackoutFlag,
  computeBookingRefund
} = require('../services/amenity.service');
const {
  notifyBookingCreated,
  notifyBookingReviewed,
  notifyBookingCancelled
} = require('../services/email.service');

const isInteger = (value) => typeof value === 'number' && Number.isInteger(value);

// Include blackout_dates so we can compute is_on_blackout on responses
const POPULATE_OPTS = [
  { path: 'amenity_id', select: 'name location capacity slot_duration_minutes open_time close_time blackout_dates' },
  { path: 'user_id', select: 'name email flat_no phone' },
  { path: 'reviewed_by', select: 'name email' }
];

/**
 * Best-effort notification. Never fails the request.
 */
const notify = (fn, payload) => {
  Promise.resolve(fn(payload)).catch((err) => {
    console.error('Booking notification failed:', err && err.message ? err.message : err);
  });
};

/**
 * @desc    Create a new booking (status defaults to pending)
 * @route   POST /api/amenity-bookings
 * @access  Private (resident, manager, admin)
 */
exports.createBooking = async (req, res, next) => {
  try {
    const { amenity_id, booking_date, start_time, end_time, purpose, attendee_count } = req.body;
    const user = req.user;

    if (!mongoose.isValidObjectId(amenity_id)) {
      return res.status(400).json({ success: false, message: 'Invalid amenity_id' });
    }
    if (!purpose || !purpose.trim()) {
      return res.status(400).json({ success: false, message: 'purpose is required' });
    }
    if (purpose.length > 200) {
      return res.status(400).json({ success: false, message: 'purpose cannot exceed 200 characters' });
    }
    if (!isInteger(attendee_count) || attendee_count < 1) {
      return res.status(400).json({ success: false, message: 'attendee_count must be an integer >= 1' });
    }
    if (attendee_count > MAX_ATTENDEE_COUNT) {
      return res.status(400).json({ success: false, message: `attendee_count cannot exceed ${MAX_ATTENDEE_COUNT}` });
    }
    if (!user.flat_no) {
      return res.status(400).json({ success: false, message: 'Current user has no flat number associated' });
    }

    const amenity = await Amenity.findById(amenity_id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }
    if (!amenity.is_active) {
      return res.status(400).json({ success: false, message: 'This amenity is inactive and cannot be booked' });
    }

    // Blackout day check (400, readable message)
    assertNotBlackedOut(amenity, booking_date);

    // Validate time window, operating hours, past dates
    validateBookingWindow(amenity, { booking_date, start_time, end_time });

    // Conflict check against capacity
    const conflictCount = await countConflicts(amenity._id, booking_date, start_time, end_time);
    if (conflictCount >= amenity.capacity) {
      return res.status(409).json({
        success: false,
        message: `Slot ${start_time} - ${end_time} on ${booking_date} is fully booked (capacity ${amenity.capacity}). Please choose another slot.`
      });
    }

    // Snapshot fees at booking time (integer fen/paise)
    const deposit_amount = amenity.deposit_amount;
    const usage_fee = amenity.usage_fee;

    const booking = await AmenityBooking.create({
      amenity_id: amenity._id,
      user_id: user._id,
      flat_no: user.flat_no,
      booking_date,
      start_time,
      end_time,
      status: AMENITY_BOOKING_STATUS.PENDING,
      purpose: purpose.trim(),
      attendee_count,
      deposit_amount,
      usage_fee,
      total_amount: deposit_amount + usage_fee
    });

    await booking.populate(POPULATE_OPTS);

    notify(notifyBookingCreated, {
      email: user.email,
      name: user.name,
      flat_no: user.flat_no,
      amenity_name: amenity.name,
      booking_date,
      start_time,
      end_time
    });

    res.status(201).json({
      success: true,
      message: 'Booking request submitted successfully and is pending approval',
      data: booking
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Error creating booking:', error);
    next(error);
  }
};

/**
 * @desc    Get current user's bookings
 * @route   GET /api/amenity-bookings/mine
 * @access  Private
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
      .populate(POPULATE_OPTS)
      .sort({ booking_date: -1, start_time: -1, created_at: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      data: attachBlackoutFlag(bookings),
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Error fetching my bookings:', error);
    next(error);
  }
};

/**
 * @desc    Get all bookings (admin/manager)
 * @route   GET /api/amenity-bookings
 * @access  Private (manager, admin)
 */
exports.getAllBookings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, amenity_id, date } = req.query;

    const query = {};
    // Aggregate needs ObjectId cast explicitly (find/count auto-cast)
    const aggMatch = {};
    if (status && Object.values(AMENITY_BOOKING_STATUS).includes(status)) {
      query.status = status;
      aggMatch.status = status;
    }
    if (amenity_id && mongoose.isValidObjectId(amenity_id)) {
      query.amenity_id = amenity_id;
      aggMatch.amenity_id = new mongoose.Types.ObjectId(amenity_id);
    }
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ success: false, message: 'date must be in YYYY-MM-DD format' });
      }
      query.booking_date = date;
      aggMatch.booking_date = date;
    }

    const total = await AmenityBooking.countDocuments(query);
    const bookings = await AmenityBooking.find(query)
      .populate(POPULATE_OPTS)
      .sort({ booking_date: -1, start_time: -1, created_at: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Status stats
    const stats = await AmenityBooking.aggregate([
      { $match: aggMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const statsMap = Object.values(AMENITY_BOOKING_STATUS).reduce((acc, s) => {
      acc[s] = 0;
      return acc;
    }, {});
    stats.forEach((s) => { statsMap[s._id] = s.count; });

    res.status(200).json({
      success: true,
      data: attachBlackoutFlag(bookings),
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
 * @desc    Get today's approved bookings (for watchman / admin / manager)
 * @route   GET /api/amenity-bookings/today
 * @access  Private (watchman, manager, admin)
 */
exports.getTodayBookings = async (req, res, next) => {
  try {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const bookings = await AmenityBooking.find({
      booking_date: today,
      status: AMENITY_BOOKING_STATUS.APPROVED
    })
      .populate('amenity_id', 'name location')
      .populate('user_id', 'name flat_no phone')
      .sort({ start_time: 1 })
      .lean();

    // Project a clean, read-only shape for the gate/watcher portal
    const data = bookings.map((b) => ({
      booking_id: b._id,
      amenity_name: b.amenity_id ? b.amenity_id.name : 'Unknown',
      location: b.amenity_id ? b.amenity_id.location : null,
      flat_no: b.flat_no,
      resident_name: b.user_id ? b.user_id.name : 'Unknown',
      start_time: b.start_time,
      end_time: b.end_time,
      purpose: b.purpose,
      attendee_count: b.attendee_count,
      booking_date: b.booking_date
    }));

    res.status(200).json({
      success: true,
      data,
      meta: { date: today, total: data.length }
    });
  } catch (error) {
    console.error('Error fetching today bookings:', error);
    next(error);
  }
};

/**
 * @desc    Review (approve/reject) a booking
 * @route   PATCH /api/amenity-bookings/:id/review
 * @access  Private (manager, admin)
 */
exports.reviewBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;

    if (![AMENITY_BOOKING_STATUS.APPROVED, AMENITY_BOOKING_STATUS.REJECTED].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'status must be either "approved" or "rejected"'
      });
    }

    const booking = await AmenityBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== AMENITY_BOOKING_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: `Only pending bookings can be reviewed (current status: ${booking.status})`
      });
    }

    // On approval, re-run conflict check excluding this booking
    if (status === AMENITY_BOOKING_STATUS.APPROVED) {
      const amenity = await Amenity.findById(booking.amenity_id);
      if (!amenity || !amenity.is_active) {
        return res.status(400).json({
          success: false,
          message: 'The associated amenity is inactive or no longer exists; cannot approve'
        });
      }

      // Reject approval if the date has since been marked as a blackout day
      if (Array.isArray(amenity.blackout_dates) && amenity.blackout_dates.includes(booking.booking_date)) {
        return res.status(400).json({
          success: false,
          message: `Cannot approve: ${booking.booking_date} is marked as a blackout day for this amenity`
        });
      }

      const conflictCount = await countConflicts(
        booking.amenity_id,
        booking.booking_date,
        booking.start_time,
        booking.end_time,
        booking._id
      );
      if (conflictCount >= amenity.capacity) {
        return res.status(409).json({
          success: false,
          message: `Cannot approve: slot ${booking.start_time} - ${booking.end_time} on ${booking.booking_date} is already at full capacity (${amenity.capacity})`
        });
      }
    }

    booking.status = status;
    booking.admin_notes = admin_notes ? String(admin_notes).trim().slice(0, 500) : null;
    booking.reviewed_by = req.user._id;
    booking.reviewed_at = new Date();

    await booking.save();
    await booking.populate(POPULATE_OPTS);

    // Notification (best-effort, must not break the response)
    const residentEmail = booking.user_id && typeof booking.user_id === 'object' ? booking.user_id.email : null;
    const residentName = booking.user_id && typeof booking.user_id === 'object' ? booking.user_id.name : 'Resident';
    const amenityName = booking.amenity_id && typeof booking.amenity_id === 'object' ? booking.amenity_id.name : 'Amenity';
    notify(notifyBookingReviewed, {
      email: residentEmail,
      name: residentName,
      flat_no: booking.flat_no,
      amenity_name: amenityName,
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      status,
      admin_notes: booking.admin_notes,
      reviewed_by: req.user.name
    });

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
 * @desc    Cancel a booking (owner or admin/manager)
 * @route   PATCH /api/amenity-bookings/:id/cancel
 * @access  Private
 */
exports.cancelBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { cancel_reason } = req.body || {};
    const user = req.user;

    const booking = await AmenityBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === user._id.toString();
    const isManagerOrAdmin = ['manager', 'admin'].includes(user.role);
    if (!isOwner && !isManagerOrAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking' });
    }

    if (![AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Only pending or approved bookings can be cancelled (current status: ${booking.status})`
      });
    }

    if (cancel_reason !== undefined && cancel_reason !== null) {
      const reason = String(cancel_reason).trim();
      if (reason.length > 200) {
        return res.status(400).json({ success: false, message: 'cancel_reason cannot exceed 200 characters' });
      }
      booking.cancel_reason = reason || null;
    }

    // Refund is the single source of truth, computed as a pure function in the service.
    const cancelledAt = new Date();
    const refund = computeBookingRefund(booking, cancelledAt);

    booking.status = AMENITY_BOOKING_STATUS.CANCELLED;
    booking.cancelled_at = cancelledAt;
    booking.refund_deposit_amount = refund.refund_deposit_amount;
    booking.refund_usage_fee = refund.refund_usage_fee;
    booking.penalty_amount = refund.penalty_amount;
    booking.refund_status = refund.refund_status;

    await booking.save();
    await booking.populate(POPULATE_OPTS);

    const residentEmail = booking.user_id && typeof booking.user_id === 'object' ? booking.user_id.email : null;
    const residentName = booking.user_id && typeof booking.user_id === 'object' ? booking.user_id.name : 'Resident';
    const amenityName = booking.amenity_id && typeof booking.amenity_id === 'object' ? booking.amenity_id.name : 'Amenity';
    notify(notifyBookingCancelled, {
      email: residentEmail,
      name: residentName,
      flat_no: booking.flat_no,
      amenity_name: amenityName,
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      end_time: booking.end_time,
      cancel_reason: booking.cancel_reason,
      refund_deposit_amount: booking.refund_deposit_amount,
      refund_usage_fee: booking.refund_usage_fee,
      penalty_amount: booking.penalty_amount,
      refund_status: booking.refund_status
    });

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
 * @desc    Preview refund outcome for a booking (not persisted)
 * @route   GET /api/amenity-bookings/:id/refund-preview
 * @access  Private (owner or admin/manager)
 */
exports.getRefundPreview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const booking = await AmenityBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isOwner = booking.user_id.toString() === user._id.toString();
    const isManagerOrAdmin = ['manager', 'admin'].includes(user.role);
    if (!isOwner && !isManagerOrAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this booking' });
    }

    // If already cancelled, return the persisted outcome instead of recomputing.
    if (booking.status === AMENITY_BOOKING_STATUS.CANCELLED) {
      return res.status(200).json({
        success: true,
        data: {
          status: booking.status,
          refund_deposit_amount: booking.refund_deposit_amount,
          refund_usage_fee: booking.refund_usage_fee,
          penalty_amount: booking.penalty_amount,
          refund_status: booking.refund_status,
          hours_until_start: null
        }
      });
    }

    if (![AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED].includes(booking.status)) {
      return res.status(200).json({
        success: true,
        data: {
          status: booking.status,
          refund_deposit_amount: 0,
          refund_usage_fee: 0,
          penalty_amount: 0,
          refund_status: REFUND_STATUS.NOT_APPLICABLE,
          hours_until_start: null
        }
      });
    }

    const preview = computeBookingRefund(booking, new Date());

    res.status(200).json({
      success: true,
      data: {
        status: booking.status,
        ...preview
      }
    });
  } catch (error) {
    console.error('Error computing refund preview:', error);
    next(error);
  }
};

/**
 * @desc    Mark a pending refund as refunded
 * @route   POST /api/amenity-bookings/:id/mark-refunded
 * @access  Private (Manager only)
 */
exports.markRefunded = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await AmenityBooking.findById(id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.refund_status !== REFUND_STATUS.PENDING_REFUND) {
      return res.status(400).json({
        success: false,
        message: `Only bookings with refund_status "pending_refund" can be marked refunded (current: ${booking.refund_status})`
      });
    }

    booking.refund_status = REFUND_STATUS.REFUNDED;
    await booking.save();
    await booking.populate(POPULATE_OPTS);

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
 * @desc    Mark an approved, past-end booking as completed
 * @route   PATCH /api/amenity-bookings/:id/complete
 * @access  Private (Admin, Manager)
 */
exports.completeBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await AmenityBooking.findById(id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== AMENITY_BOOKING_STATUS.APPROVED) {
      return res.status(400).json({
        success: false,
        message: `Only approved bookings can be completed (current status: ${booking.status})`
      });
    }

    // Must be past end_time (server-local date)
    const [y, m, d] = booking.booking_date.split('-').map(Number);
    const [eh, em] = booking.end_time.split(':').map(Number);
    const endDate = new Date(y, m - 1, d, eh, em, 0, 0);
    if (endDate.getTime() > Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Booking can only be completed after its end time has passed'
      });
    }

    booking.status = AMENITY_BOOKING_STATUS.COMPLETED;
    await booking.save();
    await booking.populate(POPULATE_OPTS);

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
