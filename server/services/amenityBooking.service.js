/**
 * Amenity booking domain logic (pure, unit-testable).
 * All money values are integer paise. No float arithmetic.
 */
const { AMENITY_BOOKING_STATUS, AMENITY_REFUND_STATUS } = require('../utils/constants');

// Start moment of a booking, interpreted in server-local time
const bookingStartDateTime = (booking) =>
  new Date(`${booking.booking_date}T${booking.start_time}:00`);

// End moment of a booking, interpreted in server-local time
const bookingEndDateTime = (booking) =>
  new Date(`${booking.booking_date}T${booking.end_time}:00`);

// Integer floor division for paise percentages (never floats)
const percentOf = (amount, percent) => Math.floor((amount * percent) / 100);

/**
 * Compute the refund/penalty outcome of cancelling a booking at a given time.
 * Pure function: does not mutate the booking and does not touch the database.
 *
 * @param {object} booking - booking snapshot (status, deposit_amount, usage_fee, booking_date, start_time)
 * @param {Date} cancelledAt - cancellation time (defaults to now)
 * @returns {{refund_deposit_amount: number, refund_usage_fee: number, penalty_amount: number, refund_status: string}}
 */
const computeBookingRefund = (booking, cancelledAt = new Date()) => {
  const { deposit_amount: deposit, usage_fee: usageFee } = booking;

  const outcome = (refundDeposit, refundFee, penalty, refundStatus) => ({
    refund_deposit_amount: refundDeposit,
    refund_usage_fee: refundFee,
    penalty_amount: penalty,
    refund_status: refundStatus
  });

  // Not yet approved -> always full refund, no penalty
  if (booking.status === AMENITY_BOOKING_STATUS.PENDING) {
    return outcome(deposit, usageFee, 0, AMENITY_REFUND_STATUS.PENDING_REFUND);
  }

  // Approved: tiered by hours between cancellation and slot start
  const hoursToStart = (bookingStartDateTime(booking).getTime() - cancelledAt.getTime()) / 36e5;

  if (hoursToStart >= 48) {
    return outcome(deposit, usageFee, 0, AMENITY_REFUND_STATUS.PENDING_REFUND);
  }
  if (hoursToStart >= 24) {
    return outcome(deposit, percentOf(usageFee, 50), 0, AMENITY_REFUND_STATUS.PENDING_REFUND);
  }
  if (hoursToStart >= 0) {
    // Usage fee forfeited as penalty, half the deposit is refunded
    return outcome(percentOf(deposit, 50), 0, usageFee, AMENITY_REFUND_STATUS.PENDING_REFUND);
  }
  // Cancelled after the slot started: everything forfeited
  return outcome(0, 0, deposit + usageFee, AMENITY_REFUND_STATUS.FORFEITED);
};

/**
 * Whether a booking can be marked completed (approved and its slot has ended).
 */
const isCompletable = (booking, now = new Date()) =>
  booking.status === AMENITY_BOOKING_STATUS.APPROVED && bookingEndDateTime(booking) <= now;

module.exports = {
  bookingStartDateTime,
  bookingEndDateTime,
  computeBookingRefund,
  isCompletable
};
