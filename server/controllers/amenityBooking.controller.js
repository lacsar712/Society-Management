const mongoose = require('mongoose');
const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const {
  ROLES,
  BOOKING_STATUS,
  BOOKING_CANCELLABLE_STATUSES,
  REFUND_STATUS
} = require('../utils/constants');
const {
  assertSlotAvailable,
  validateBookingWindow
} = require('../services/booking.service');
const { computeBookingRefund } = require('../services/refund.service');
const {
  notifyBookingCreated,
  notifyBookingReviewed,
  notifyBookingCancelled
} = require('../services/bookingNotification.service');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_ATTENDEE_COUNT = 50;

const isStaff = (role) => [ROLES.MANAGER, ROLES.ADMIN].includes(role);
const isGateOrStaff = (role) => [ROLES.WATCHMAN, ROLES.MANAGER, ROLES.ADMIN].includes(role);

const bookingPopulate = [
  { path: 'amenity_id', select: 'name location capacity slot_duration_minutes open_time close_time deposit_amount usage_fee is_active blackout_dates' },
  { path: 'user_id', select: 'name email flat_no phone' },
  { path: 'reviewed_by', select: 'name email' }
];

/**
 * Compute today's date in the server's local timezone as YYYY-MM-DD.
 */
const todayLocalStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Attach a computed is_on_blackout flag to a populated booking (or plain object).
 * The amenity must have been populated with blackout_dates.
 */
const attachBlackoutFlag = (b) => {
  const obj = typeof b.toObject === 'function' ? b.toObject() : { ...b };
  const amenity = obj.amenity_id;
  const dates = amenity && Array.isArray(amenity.blackout_dates) ? amenity.blackout_dates : [];
  obj.is_on_blackout = dates.includes(obj.booking_date);
  return obj;
};

/**
 * @desc    Create a new booking
 * @route   POST /api/amenity-bookings
 * @access  Private (resident / manager / admin — watchman excluded at route level)
 */
exports.createBooking = async (req, res, next) => {
  try {
    const user = req.user;
    const {
      amenity_id,
      booking_date,
      start_time,
      end_time,
      purpose,
      attendee_count
    } = req.body;

    // ------- Basic request validation -------
    if (!amenity_id || !mongoose.Types.ObjectId.isValid(amenity_id)) {
      return res.status(400).json({ success: false, message: 'A valid amenity_id is required.' });
    }
    if (!booking_date || !DATE_RE.test(booking_date)) {
      return res.status(400).json({ success: false, message: 'booking_date must be in YYYY-MM-DD format.' });
    }
    if (!start_time || !TIME_RE.test(start_time) || !end_time || !TIME_RE.test(end_time)) {
      return res.status(400).json({ success: false, message: 'start_time and end_time must be in HH:mm format.' });
    }
    if (!purpose || !purpose.trim()) {
      return res.status(400).json({ success: false, message: 'Purpose is required.' });
    }
    const trimmedPurpose = purpose.trim();
    if (trimmedPurpose.length > 200) {
      return res.status(400).json({ success: false, message: 'Purpose cannot exceed 200 characters.' });
    }
    const attendees = Number(attendee_count);
    if (!Number.isInteger(attendees) || attendees < 1 || attendees > MAX_ATTENDEE_COUNT) {
      return res.status(400).json({ success: false, message: `attendee_count must be an integer between 1 and ${MAX_ATTENDEE_COUNT}.` });
    }

    // ------- Load amenity -------
    const amenity = await Amenity.findById(amenity_id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found.' });
    }

    // ------- Window / active / past / duration / operating hours -------
    try {
      validateBookingWindow(amenity, { booking_date, start_time, end_time });
    } catch (e) {
      return res.status(e.statusCode || 400).json({ success: false, message: e.message });
    }

    // ------- Conflict / capacity -------
    try {
      await assertSlotAvailable({
        amenityId: amenity._id,
        bookingDate: booking_date,
        startTime: start_time,
        endTime: end_time,
        capacity: amenity.capacity
      });
    } catch (e) {
      return res.status(e.statusCode || 409).json({ success: false, message: e.message });
    }

    // ------- Snapshot fees -------
    const deposit_amount = amenity.deposit_amount;
    const usage_fee = amenity.usage_fee;
    const total_amount = deposit_amount + usage_fee;

    // flat_no always taken from the authenticated user — never trust the client
    const booking = await AmenityBooking.create({
      amenity_id: amenity._id,
      user_id: user._id,
      flat_no: user.flat_no,
      booking_date,
      start_time,
      end_time,
      status: BOOKING_STATUS.PENDING,
      purpose: trimmedPurpose,
      attendee_count: attendees,
      deposit_amount,
      usage_fee,
      total_amount
    });

    await booking.populate(bookingPopulate);

    // Fire-and-forget notification (stub currently logs; never fails the request)
    notifyBookingCreated(booking).catch(() => {});

    res.status(201).json({
      success: true,
      message: 'Booking request submitted successfully (pending approval).',
      data: attachBlackoutFlag(booking)
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    next(error);
  }
};

/**
 * @desc    List current user's bookings
 * @route   GET /api/amenity-bookings/mine
 * @access  Private
 */
exports.getMyBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 10);
    const { status, amenity_id } = req.query;

    const query = { user_id: req.user._id };
    if (status && Object.values(BOOKING_STATUS).includes(status)) {
      query.status = status;
    }
    if (amenity_id && mongoose.Types.ObjectId.isValid(amenity_id)) {
      query.amenity_id = amenity_id;
    }

    const total = await AmenityBooking.countDocuments(query);
    const rawData = await AmenityBooking.find(query)
      .populate(bookingPopulate)
      .sort({ booking_date: -1, start_time: -1, created_at: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const data = rawData.map(attachBlackoutFlag);

    res.status(200).json({
      success: true,
      data,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total,
        limit
      }
    });
  } catch (error) {
    console.error('Error fetching my bookings:', error);
    next(error);
  }
};

/**
 * @desc    List all bookings (admin/manager)
 * @route   GET /api/amenity-bookings
 * @access  Private (Manager, Admin)
 */
exports.getAllBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 10);
    const { status, amenity_id, date, flat_no } = req.query;

    const query = {};
    if (status && Object.values(BOOKING_STATUS).includes(status)) {
      query.status = status;
    }
    if (amenity_id && mongoose.Types.ObjectId.isValid(amenity_id)) {
      query.amenity_id = amenity_id;
    }
    if (date && DATE_RE.test(date)) {
      query.booking_date = date;
    }
    if (flat_no) {
      query.flat_no = String(flat_no);
    }

    const total = await AmenityBooking.countDocuments(query);
    const rawData = await AmenityBooking.find(query)
      .populate(bookingPopulate)
      .sort({ booking_date: -1, start_time: -1, created_at: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const data = rawData.map(attachBlackoutFlag);

    // Simple stats by status
    const statsArr = await AmenityBooking.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const stats = Object.values(BOOKING_STATUS).reduce((acc, s) => {
      acc[s] = 0;
      return acc;
    }, {});
    statsArr.forEach((s) => { stats[s._id] = s.count; });

    res.status(200).json({
      success: true,
      data,
      stats,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total,
        limit
      }
    });
  } catch (error) {
    console.error('Error fetching all bookings:', error);
    next(error);
  }
};

/**
 * @desc    Get single booking
 * @route   GET /api/amenity-bookings/:id
 * @access  Private (owner or staff)
 */
exports.getBookingById = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id).populate(bookingPopulate);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const isOwner = booking.user_id._id.toString() === req.user._id.toString();
    if (!isOwner && !isStaff(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this booking.' });
    }

    res.status(200).json({ success: true, data: attachBlackoutFlag(booking) });
  } catch (error) {
    console.error('Error fetching booking:', error);
    next(error);
  }
};

/**
 * @desc    Review (approve / reject) a booking
 * @route   PATCH /api/amenity-bookings/:id/review
 * @access  Private (Manager, Admin)
 */
exports.reviewBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body;

    if (![BOOKING_STATUS.APPROVED, BOOKING_STATUS.REJECTED].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'status must be either "approved" or "rejected".'
      });
    }

    const booking = await AmenityBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.status !== BOOKING_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: `Only pending bookings can be reviewed (current status: ${booking.status}).`
      });
    }

    // On approval re-check capacity (excluding this booking itself) and blackout
    if (status === BOOKING_STATUS.APPROVED) {
      const amenity = await Amenity.findById(booking.amenity_id);
      if (!amenity || !amenity.is_active) {
        return res.status(400).json({
          success: false,
          message: 'Amenity is inactive or no longer available; cannot approve booking.'
        });
      }
      if (Array.isArray(amenity.blackout_dates) && amenity.blackout_dates.includes(booking.booking_date)) {
        return res.status(400).json({
          success: false,
          message: `This booking date (${booking.booking_date}) has been marked as a blackout day; cannot approve.`
        });
      }
      try {
        await assertSlotAvailable({
          amenityId: amenity._id,
          bookingDate: booking.booking_date,
          startTime: booking.start_time,
          endTime: booking.end_time,
          capacity: amenity.capacity,
          excludeBookingId: booking._id
        });
      } catch (e) {
        return res.status(e.statusCode || 409).json({ success: false, message: e.message });
      }
    }

    booking.status = status;
    booking.reviewed_by = req.user._id;
    booking.reviewed_at = new Date();
    // admin_notes is optional for both approve and reject; only persist when provided.
    if (admin_notes !== undefined && admin_notes !== null) {
      const note = String(admin_notes).trim();
      booking.admin_notes = note.length > 0 ? note.slice(0, 500) : null;
    }

    await booking.save();
    await booking.populate(bookingPopulate);

    notifyBookingReviewed(booking, status, req.user).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Booking ${status}.`,
      data: attachBlackoutFlag(booking)
    });
  } catch (error) {
    console.error('Error reviewing booking:', error);
    next(error);
  }
};

/**
 * @desc    Cancel a booking and compute refund/penalty
 * @route   PATCH /api/amenity-bookings/:id/cancel
 * @access  Private (owner or staff)
 */
exports.cancelBooking = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const isOwner = booking.user_id.toString() === req.user._id.toString();
    if (!isOwner && !isStaff(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking.' });
    }

    if (!BOOKING_CANCELLABLE_STATUSES.includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Only pending or approved bookings can be cancelled (current status: ${booking.status}).`
      });
    }

    // Optional cancel reason (max 200 chars, trimmed)
    let cancelReason = null;
    if (req.body && typeof req.body.cancel_reason === 'string') {
      const r = req.body.cancel_reason.trim();
      if (r.length > 0) cancelReason = r.slice(0, 200);
    }

    const cancelledAt = new Date();
    const refund = computeBookingRefund(booking, cancelledAt);

    booking.status = BOOKING_STATUS.CANCELLED;
    booking.cancelled_at = cancelledAt;
    booking.cancel_reason = cancelReason;
    booking.refund_deposit_amount = refund.refund_deposit_amount;
    booking.refund_usage_fee = refund.refund_usage_fee;
    booking.penalty_amount = refund.penalty_amount;
    booking.refund_status = refund.refund_status;

    await booking.save();
    await booking.populate(bookingPopulate);

    notifyBookingCancelled(booking, refund).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully.',
      data: attachBlackoutFlag(booking),
      refund_summary: {
        refund_deposit_amount: refund.refund_deposit_amount,
        refund_usage_fee: refund.refund_usage_fee,
        penalty_amount: refund.penalty_amount,
        refund_status: refund.refund_status,
        hours_before_start: refund.hours_before_start,
        policy_bucket: refund.policy_bucket
      }
    });
  } catch (error) {
    console.error('Error cancelling booking:', error);
    next(error);
  }
};

/**
 * @desc    Preview refund outcome for a booking at the current time (no DB write)
 * @route   GET /api/amenity-bookings/:id/refund-preview
 * @access  Private (owner or staff)
 */
exports.getRefundPreview = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id).populate(bookingPopulate);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const isOwner = booking.user_id._id.toString() === req.user._id.toString();
    if (!isOwner && !isStaff(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this booking.' });
    }

    const refund = computeBookingRefund(booking, new Date());

    res.status(200).json({
      success: true,
      data: {
        booking_id: booking._id,
        status: booking.status,
        booking_date: booking.booking_date,
        start_time: booking.start_time,
        end_time: booking.end_time,
        deposit_amount: booking.deposit_amount,
        usage_fee: booking.usage_fee,
        total_amount: booking.total_amount,
        cancellable: BOOKING_CANCELLABLE_STATUSES.includes(booking.status),
        ...refund
      }
    });
  } catch (error) {
    console.error('Error generating refund preview:', error);
    next(error);
  }
};

/**
 * @desc    Mark a pending_refund as refunded
 * @route   POST /api/amenity-bookings/:id/mark-refunded
 * @access  Private (Manager only)
 */
exports.markRefunded = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.refund_status !== REFUND_STATUS.PENDING_REFUND) {
      return res.status(400).json({
        success: false,
        message: `Only bookings in 'pending_refund' state can be marked refunded (current: ${booking.refund_status}).`
      });
    }

    booking.refund_status = REFUND_STATUS.REFUNDED;
    await booking.save();
    await booking.populate(bookingPopulate);

    res.status(200).json({
      success: true,
      message: 'Booking refund marked as completed.',
      data: attachBlackoutFlag(booking)
    });
  } catch (error) {
    console.error('Error marking refund:', error);
    next(error);
  }
};

/**
 * @desc    Mark an approved booking as completed (after its end_time has passed)
 * @route   PATCH /api/amenity-bookings/:id/complete
 * @access  Private (Manager, Admin)
 */
exports.completeBooking = async (req, res, next) => {
  try {
    const booking = await AmenityBooking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    if (booking.status !== BOOKING_STATUS.APPROVED) {
      return res.status(400).json({
        success: false,
        message: `Only approved bookings can be completed (current status: ${booking.status}).`
      });
    }

    // End time must be in the past (server-local). Parse end_time directly
    // so we don't need an extra Amenity lookup just for slot duration.
    const [eh, em] = booking.end_time.split(':').map(Number);
    const [y, m, d] = booking.booking_date.split('-').map(Number);
    const end = new Date(y, m - 1, d, eh, em, 0, 0);

    if (end.getTime() > Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'A booking can only be marked completed after its end time has passed.'
      });
    }

    booking.status = BOOKING_STATUS.COMPLETED;
    await booking.save();
    await booking.populate(bookingPopulate);

    res.status(200).json({
      success: true,
      message: 'Booking marked as completed.',
      data: attachBlackoutFlag(booking)
    });
  } catch (error) {
    console.error('Error completing booking:', error);
    next(error);
  }
};

/**
 * @desc    List today's approved bookings (gate / staff view)
 * @route   GET /api/amenity-bookings/today
 * @access  Private (watchman, manager, admin)
 */
exports.getTodayBookings = async (req, res, next) => {
  try {
    if (!isGateOrStaff(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied. Insufficient permissions.' });
    }

    // Allow ?date= override so the gate can look at another day; default to server-local today.
    const requestedDate = req.query.date;
    const date = requestedDate && DATE_RE.test(requestedDate) ? requestedDate : todayLocalStr();

    // Watchman only sees approved bookings; staff can optionally pass ?status=pending etc.
    const allowedStatuses = Object.values(BOOKING_STATUS);
    const requestedStatus = req.query.status;
    const status =
      req.user.role === ROLES.WATCHMAN
        ? BOOKING_STATUS.APPROVED
        : requestedStatus && allowedStatuses.includes(requestedStatus)
          ? requestedStatus
          : BOOKING_STATUS.APPROVED;

    const query = {
      booking_date: date,
      status
    };

    const bookings = await AmenityBooking.find(query)
      .populate(bookingPopulate)
      .sort({ start_time: 1, end_time: 1 });

    const data = bookings.map((b) => {
      const o = typeof b.toObject === 'function' ? b.toObject() : { ...b };
      const amenity = o.amenity_id;
      o.is_on_blackout = amenity && Array.isArray(amenity.blackout_dates)
        ? amenity.blackout_dates.includes(o.booking_date)
        : false;
      return o;
    });

    res.status(200).json({
      success: true,
      data,
      meta: {
        date,
        status,
        total: data.length,
        server_time: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching today bookings:', error);
    next(error);
  }
};
