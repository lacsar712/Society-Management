const { BOOKING_STATUS, REFUND_STATUS, REFUND_POLICY } = require('../utils/constants');

/**
 * Parse a booking's start instant (booking_date "YYYY-MM-DD" + start_time "HH:mm")
 * in the SERVER's local timezone.
 *
 * @param {{ booking_date: string, start_time: string }} booking
 * @returns {Date}
 */
const getBookingStart = (booking) => {
  const [y, m, d] = booking.booking_date.split('-').map(Number);
  const [sh, sm] = booking.start_time.split(':').map(Number);
  return new Date(y, m - 1, d, sh, sm, 0, 0);
};

/**
 * Integer floor division (always rounds toward -infinity; we only feed it
 * non-negative values here, but using Math.floor keeps semantics explicit).
 */
const floorDiv = (numerator, divisor) => Math.floor(numerator / divisor);

/**
 * Pure function: compute the refund outcome for a cancellation.
 *
 * All monetary inputs/outputs are integer paise. No floating-point rupee math
 * is performed — 50% splits are computed as floor(amount / 2) on integer paise.
 *
 * Rules (H = hours between cancelledAt and the booking start, in server time):
 *   - PENDING booking  -> 100% deposit + 100% usage refunded, no penalty, pending_refund
 *   - APPROVED, H >= 48 -> 100% deposit + 100% usage, no penalty, pending_refund
 *   - APPROVED, 24 <= H < 48 -> 100% deposit + 50% usage (floor), no penalty, pending_refund
 *   - APPROVED, 0 <= H < 24 -> 50% deposit (floor), usage forfeited,
 *                              penalty = usage_fee, pending_refund
 *   - APPROVED, H < 0 (start already passed) -> no refund,
 *                              penalty = deposit + usage, refund_status = forfeited
 *
 * For statuses other than pending/approved this function returns
 * refund_status = not_applicable with zeroed refund/penalty (defensive;
 * callers should block cancellation of those statuses beforehand).
 *
 * @param {Object} booking - Raw booking doc (or plain object)
 * @param {Date} [cancelledAt=new Date()] - Time of cancellation (server now)
 * @returns {{
 *   eligible: boolean,
 *   refund_deposit_amount: number,
 *   refund_usage_fee: number,
 *   penalty_amount: number,
 *   refund_status: string,
 *   hours_before_start: number,
 *   policy_bucket: string
 * }}
 */
const computeBookingRefund = (booking, cancelledAt = new Date()) => {
  const deposit = Number(booking.deposit_amount) || 0;
  const usage = Number(booking.usage_fee) || 0;

  const zero = {
    eligible: false,
    refund_deposit_amount: 0,
    refund_usage_fee: 0,
    penalty_amount: 0,
    refund_status: REFUND_STATUS.NOT_APPLICABLE,
    hours_before_start: 0,
    policy_bucket: 'not_cancellable'
  };

  if (booking.status === BOOKING_STATUS.PENDING) {
    // Pending bookings: always full refund, regardless of timing.
    return {
      eligible: true,
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_before_start: 0,
      policy_bucket: 'pending_full_refund'
    };
  }

  if (booking.status !== BOOKING_STATUS.APPROVED) {
    return zero;
  }

  const start = getBookingStart(booking);
  const diffMs = start.getTime() - cancelledAt.getTime();
  const H = diffMs / (1000 * 60 * 60); // hours, may be negative or fractional

  if (H < 0) {
    // Start already passed -> fully forfeited.
    return {
      eligible: true,
      refund_deposit_amount: 0,
      refund_usage_fee: 0,
      penalty_amount: deposit + usage,
      refund_status: REFUND_STATUS.FORFEITED,
      hours_before_start: H,
      policy_bucket: 'after_start_forfeited'
    };
  }

  if (H >= REFUND_POLICY.FULL_REFUND_HOURS) {
    return {
      eligible: true,
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_before_start: H,
      policy_bucket: 'full_refund'
    };
  }

  if (H >= REFUND_POLICY.HALF_USAGE_REFUND_HOURS) {
    // 24 <= H < 48: 100% deposit, 50% usage (floor in paise), no penalty.
    return {
      eligible: true,
      refund_deposit_amount: deposit,
      refund_usage_fee: floorDiv(usage, 2),
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND,
      hours_before_start: H,
      policy_bucket: 'half_usage_refund'
    };
  }

  // 0 <= H < 24: 50% deposit (floor), usage forfeited, penalty = usage.
  return {
    eligible: true,
    refund_deposit_amount: floorDiv(deposit, 2),
    refund_usage_fee: 0,
    penalty_amount: usage,
    refund_status: REFUND_STATUS.PENDING_REFUND,
    hours_before_start: H,
    policy_bucket: 'half_deposit_late'
  };
};

module.exports = {
  getBookingStart,
  computeBookingRefund
};
