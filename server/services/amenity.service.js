const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const {
  BOOKING_OCCUPYING_STATUSES,
  AMENITY_BOOKING_STATUS,
  REFUND_STATUS
} = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const minutesToTime = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const isValidDate = (dateStr) => {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

/**
 * Whether the given date is marked as a blackout date for the amenity.
 */
const isBlackoutDate = (amenity, dateStr) => {
  return Array.isArray(amenity.blackout_dates) && amenity.blackout_dates.includes(dateStr);
};

/**
 * Validate that a date is not a blackout date. Throws a 400 Error if it is.
 */
const assertNotBlackedOut = (amenity, dateStr) => {
  if (isBlackoutDate(amenity, dateStr)) {
    const err = new Error(`This amenity is unavailable on ${dateStr} (marked as a blackout day)`);
    err.statusCode = 400;
    throw err;
  }
};

/**
 * Count overlapping active bookings for a given amenity/date/time window.
 * Overlap uses half-open intervals: [start, end), so back-to-back slots
 * (e.g. 10:00-11:00 and 11:00-12:00) do NOT conflict.
 */
const countConflicts = async (amenityId, bookingDate, startTime, endTime, excludeBookingId = null) => {
  const query = {
    amenity_id: amenityId,
    booking_date: bookingDate,
    status: { $in: BOOKING_OCCUPYING_STATUSES },
    start_time: { $lt: endTime },
    end_time: { $gt: startTime }
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }
  return AmenityBooking.countDocuments(query);
};

/**
 * Validate the booking time window against the amenity configuration and
 * server-local current time. Throws an Error with a human-readable message
 * (with .statusCode set) when validation fails.
 */
const validateBookingWindow = (amenity, { booking_date, start_time, end_time }) => {
  if (!TIME_REGEX.test(start_time) || !TIME_REGEX.test(end_time)) {
    const err = new Error('start_time and end_time must be in HH:mm format');
    err.statusCode = 400;
    throw err;
  }

  if (!isValidDate(booking_date)) {
    const err = new Error('booking_date must be a valid date in YYYY-MM-DD format');
    err.statusCode = 400;
    throw err;
  }

  const startMin = toMinutes(start_time);
  const endMin = toMinutes(end_time);

  if (endMin <= startMin) {
    const err = new Error('end_time must be later than start_time');
    err.statusCode = 400;
    throw err;
  }

  if (endMin - startMin !== amenity.slot_duration_minutes) {
    const err = new Error(
      `Booking duration must be exactly ${amenity.slot_duration_minutes} minutes for this amenity`
    );
    err.statusCode = 400;
    throw err;
  }

  const openMin = toMinutes(amenity.open_time);
  const closeMin = toMinutes(amenity.close_time);
  if (startMin < openMin || endMin > closeMin) {
    const err = new Error(
      `Booking must be within operating hours ${amenity.open_time} - ${amenity.close_time}`
    );
    err.statusCode = 400;
    throw err;
  }

  // Disallow past dates/times using server local time
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (booking_date < todayStr) {
    const err = new Error('Cannot book a date in the past');
    err.statusCode = 400;
    throw err;
  }
  if (booking_date === todayStr) {
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (startMin <= nowMinutes) {
      const err = new Error('Cannot book a time slot that has already started or passed');
      err.statusCode = 400;
      throw err;
    }
  }
};

/**
 * Build availability slots for a given amenity and date.
 * Returns slots with remaining capacity.
 */
const getAvailability = async (amenity, bookingDate) => {
  if (!isValidDate(bookingDate)) {
    const err = new Error('date must be a valid date in YYYY-MM-DD format');
    err.statusCode = 400;
    throw err;
  }

  const openMin = toMinutes(amenity.open_time);
  const closeMin = toMinutes(amenity.close_time);
  const slotDuration = amenity.slot_duration_minutes;

  // Fetch all occupying bookings for that day in one query
  const bookings = await AmenityBooking.find({
    amenity_id: amenity._id,
    booking_date: bookingDate,
    status: { $in: BOOKING_OCCUPYING_STATUSES }
  }).select('start_time end_time');

  const slots = [];
  for (let start = openMin; start + slotDuration <= closeMin; start += slotDuration) {
    const end = start + slotDuration;
    const startTime = minutesToTime(start);
    const endTime = minutesToTime(end);

    const booked = bookings.filter(
      (b) => b.start_time < endTime && b.end_time > startTime
    ).length;

    slots.push({
      start_time: startTime,
      end_time: endTime,
      capacity: amenity.capacity,
      booked,
      remaining: Math.max(0, amenity.capacity - booked)
    });
  }

  return slots;
};

/**
 * Build a full daily schedule for an amenity on a given date.
 * Returns operating info, blackout flag, occupied segments and
 * per-slot remaining capacity.
 */
const getSchedule = async (amenity, bookingDate) => {
  if (!isValidDate(bookingDate)) {
    const err = new Error('date must be a valid date in YYYY-MM-DD format');
    err.statusCode = 400;
    throw err;
  }

  const openMin = toMinutes(amenity.open_time);
  const closeMin = toMinutes(amenity.close_time);
  const slotDuration = amenity.slot_duration_minutes;
  const blackout = isBlackoutDate(amenity, bookingDate);

  // Occupied segments come from pending/approved bookings for that day.
  const bookings = await AmenityBooking.find({
    amenity_id: amenity._id,
    booking_date: bookingDate,
    status: { $in: BOOKING_OCCUPYING_STATUSES }
  })
    .select('start_time end_time status flat_no attendee_count')
    .sort({ start_time: 1 })
    .lean();

  const occupied = bookings.map((b) => ({
    booking_id: b._id,
    start_time: b.start_time,
    end_time: b.end_time,
    status: b.status,
    flat_no: b.flat_no,
    attendee_count: b.attendee_count
  }));

  // Per-slot remaining capacity. On blackout days everything is 0.
  const remaining_capacity_by_slot = [];
  for (let start = openMin; start + slotDuration <= closeMin; start += slotDuration) {
    const end = start + slotDuration;
    const startTime = minutesToTime(start);
    const endTime = minutesToTime(end);

    if (blackout) {
      remaining_capacity_by_slot.push({
        start_time: startTime,
        end_time: endTime,
        capacity: amenity.capacity,
        booked: 0,
        remaining: 0
      });
      continue;
    }

    const booked = bookings.filter(
      (b) => b.start_time < endTime && b.end_time > startTime
    ).length;

    remaining_capacity_by_slot.push({
      start_time: startTime,
      end_time: endTime,
      capacity: amenity.capacity,
      booked,
      remaining: Math.max(0, amenity.capacity - booked)
    });
  }

  return {
    amenity_id: amenity._id,
    booking_date: bookingDate,
    name: amenity.name,
    open_time: amenity.open_time,
    close_time: amenity.close_time,
    slot_duration_minutes: slotDuration,
    capacity: amenity.capacity,
    is_active: amenity.is_active,
    blackout,
    occupied,
    remaining_capacity_by_slot
  };
};

/**
 * Attach a computed `is_on_blackout` flag to a list of booking documents
 * (already populated with amenity_id). Mutates a plain-object copy.
 */
const attachBlackoutFlag = (bookings) => {
  return bookings.map((booking) => {
    const obj = typeof booking.toObject === 'function' ? booking.toObject() : booking;
    const amenity = obj.amenity_id;
    const onBlackout =
      amenity &&
      typeof amenity === 'object' &&
      Array.isArray(amenity.blackout_dates) &&
      amenity.blackout_dates.includes(obj.booking_date);
    return { ...obj, is_on_blackout: Boolean(onBlackout) };
  });
};

/**
 * Parse "YYYY-MM-DD" + "HH:mm" into a JS Date using SERVER-LOCAL time.
 * Avoids the UTC shift that new Date('YYYY-MM-DDTHH:mm...Z') would cause.
 */
const parseBookingStart = (bookingDate, startTime) => {
  const [y, m, d] = bookingDate.split('-').map(Number);
  const [h, min] = startTime.split(':').map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0);
};

/**
 * Pure function: compute refund outcome for a booking if cancelled at `cancelledAt`.
 * All monetary math uses integer fen/paise (no floating yuan).
 *
 * Rules:
 *  - pending (not yet approved): full refund of deposit + usage fee, no penalty.
 *  - approved: based on hours H until start (cancelledAt -> start):
 *      H >= 48         -> 100% deposit + 100% usage, penalty 0
 *      24 <= H < 48    -> 100% deposit + 50% usage (floor), penalty 0
 *      0 <= H < 24     -> 50% deposit (floor), usage 0, penalty = usage_fee
 *      H < 0 (started) -> 0 refund, penalty = deposit + usage
 *
 * @param {Object} booking - plain booking object (must contain status, booking_date,
 *                           start_time, deposit_amount, usage_fee)
 * @param {Date} cancelledAt - cancellation timestamp (server now)
 * @returns {{refund_deposit_amount:number, refund_usage_fee:number, penalty_amount:number, refund_status:string, hours_until_start:number}}
 */
const computeBookingRefund = (booking, cancelledAt) => {
  const deposit = Number(booking.deposit_amount) || 0;
  const usage = Number(booking.usage_fee) || 0;

  // Not-yet-approved bookings are always fully refundable.
  if (booking.status === AMENITY_BOOKING_STATUS.PENDING) {
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_until_start: null
    };
  }

  const start = parseBookingStart(booking.booking_date, booking.start_time);
  const diffMs = start.getTime() - cancelledAt.getTime();
  const hoursUntilStart = diffMs / (1000 * 60 * 60);

  if (hoursUntilStart < 0) {
    // After start: forfeit everything.
    return {
      refund_deposit_amount: 0,
      refund_usage_fee: 0,
      penalty_amount: deposit + usage,
      refund_status: REFUND_STATUS.FORFEITED,
      hours_until_start: hoursUntilStart
    };
  }

  if (hoursUntilStart >= 48) {
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_until_start: hoursUntilStart
    };
  }

  if (hoursUntilStart >= 24) {
    // 50% of usage fee, floored to the fen.
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: Math.floor(usage / 2),
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_until_start: hoursUntilStart
    };
  }

  // 0 <= H < 24: 50% deposit back, usage fee forfeited (recorded as penalty).
  return {
    refund_deposit_amount: Math.floor(deposit / 2),
    refund_usage_fee: 0,
    penalty_amount: usage,
    refund_status: REFUND_STATUS.PENDING_REFUND,
    hours_until_start: hoursUntilStart
  };
};

module.exports = {
  toMinutes,
  minutesToTime,
  isValidDate,
  isBlackoutDate,
  assertNotBlackedOut,
  countConflicts,
  validateBookingWindow,
  getAvailability,
  getSchedule,
  attachBlackoutFlag,
  parseBookingStart,
  computeBookingRefund
};
