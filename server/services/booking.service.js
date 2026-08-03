const AmenityBooking = require('../models/AmenityBooking');
const { BOOKING_OCCUPYING_STATUSES } = require('../utils/constants');

/**
 * Convert "HH:mm" to minutes since midnight for easy comparison.
 */
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Count bookings that occupy a slot and overlap with the given time window
 * for the specified amenity + date.
 *
 * Overlap rule: start_a < end_b AND start_b < end_a
 * (touching boundaries, e.g. 10:00-11:00 and 11:00-12:00, do NOT conflict.)
 *
 * @param {Object} params
 * @param {string} params.amenityId
 * @param {string} params.bookingDate - YYYY-MM-DD
 * @param {string} params.startTime - HH:mm
 * @param {string} params.endTime - HH:mm
 * @param {string|null} [params.excludeBookingId] - booking id to exclude (used during review)
 * @returns {Promise<number>}
 */
const countOverlappingBookings = async ({
  amenityId,
  bookingDate,
  startTime,
  endTime,
  excludeBookingId = null
}) => {
  const query = {
    amenity_id: amenityId,
    booking_date: bookingDate,
    status: { $in: BOOKING_OCCUPYING_STATUSES },
    // Time intervals overlap: existing.start < new.end AND existing.end > new.start
    start_time: { $lt: endTime },
    end_time: { $gt: startTime }
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  return AmenityBooking.countDocuments(query);
};

/**
 * Check whether the proposed booking slot is within capacity.
 * Throws an Error with statusCode=409 if the slot is fully booked.
 *
 * @param {Object} params
 * @param {import('mongoose').Types.ObjectId|string} params.amenityId
 * @param {string} params.bookingDate
 * @param {string} params.startTime
 * @param {string} params.endTime
 * @param {number} params.capacity
 * @param {string|null} [params.excludeBookingId]
 */
const assertSlotAvailable = async ({
  amenityId,
  bookingDate,
  startTime,
  endTime,
  capacity,
  excludeBookingId = null
}) => {
  const overlapping = await countOverlappingBookings({
    amenityId,
    bookingDate,
    startTime,
    endTime,
    excludeBookingId
  });

  if (overlapping >= capacity) {
    const err = new Error(
      `The selected slot on ${bookingDate} ${startTime}-${endTime} is fully booked (capacity ${capacity}). Please choose another time.`
    );
    err.statusCode = 409;
    throw err;
  }
};

/**
 * Validate that a requested time window:
 * - end > start
 * - duration equals the amenity's slot_duration_minutes
 * - falls within amenity open/close window
 * - booking_date is not on the amenity blackout list
 * - is not in the past (date + start time > now, server local time)
 *
 * @param {Object} amenity
 * @param {Object} params
 * @param {string} params.bookingDate - YYYY-MM-DD
 * @param {string} params.startTime - HH:mm
 * @param {string} params.endTime - HH:mm
 */
const validateBookingWindow = (amenity, { bookingDate, startTime, endTime }) => {
  if (!amenity.is_active) {
    const err = new Error('This amenity is currently inactive and cannot be booked.');
    err.statusCode = 400;
    throw err;
  }

  if (Array.isArray(amenity.blackout_dates) && amenity.blackout_dates.includes(bookingDate)) {
    const err = new Error(`This amenity is unavailable on ${bookingDate} (blackout date). Please choose another day.`);
    err.statusCode = 400;
    throw err;
  }

  if (endTime <= startTime) {
    const err = new Error('End time must be later than start time.');
    err.statusCode = 400;
    throw err;
  }

  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  const durationMin = endMin - startMin;

  if (durationMin !== amenity.slot_duration_minutes) {
    const err = new Error(
      `Booking duration must be exactly ${amenity.slot_duration_minutes} minutes for this amenity.`
    );
    err.statusCode = 400;
    throw err;
  }

  const openMin = toMinutes(amenity.open_time);
  const closeMin = toMinutes(amenity.close_time);
  if (startMin < openMin || endMin > closeMin) {
    const err = new Error(
      `Booking must fall within the amenity's operating hours (${amenity.open_time}-${amenity.close_time}).`
    );
    err.statusCode = 400;
    throw err;
  }

  // No past bookings (server local time)
  const [y, m, d] = bookingDate.split('-').map(Number);
  const [sh, sm] = startTime.split(':').map(Number);
  const bookingStart = new Date(y, m - 1, d, sh, sm, 0, 0);
  if (bookingStart.getTime() <= Date.now()) {
    const err = new Error('Cannot book a date or time in the past.');
    err.statusCode = 400;
    throw err;
  }
};

module.exports = {
  toMinutes,
  countOverlappingBookings,
  assertSlotAvailable,
  validateBookingWindow
};
