/**
 * Central out-box for amenity-booking notifications.
 *
 * These are intentionally stubs for now (no real email is sent) but every
 * booking lifecycle event routes through here so message copy and future
 * delivery (email/SMS/push) live in ONE place instead of being scattered across
 * controllers. Wire real delivery in later by calling email.service here.
 *
 * All functions are best-effort and must never throw into the request path;
 * callers may `await` them but a failure should not fail the booking action.
 */

/**
 * @param {object} booking - populated AmenityBooking (amenity_id/user_id may be populated)
 */
exports.notifyBookingCreated = async (booking) => {
  try {
    // TODO: send "booking received, pending approval" email to the resident.
    console.log(`[booking-notify] created: booking=${booking._id} flat=${booking.flat_no} status=${booking.status}`);
  } catch (err) {
    console.error('notifyBookingCreated failed:', err.message);
  }
};

/**
 * @param {object} booking - reviewed booking (status approved|rejected)
 */
exports.notifyBookingReviewed = async (booking) => {
  try {
    // TODO: email the resident that their booking was approved/rejected (+ admin_notes).
    console.log(`[booking-notify] reviewed: booking=${booking._id} status=${booking.status}`);
  } catch (err) {
    console.error('notifyBookingReviewed failed:', err.message);
  }
};

/**
 * @param {object} booking - cancelled booking with refund_* / penalty_* populated
 */
exports.notifyBookingCancelled = async (booking) => {
  try {
    // TODO: email the resident the cancellation + refund breakdown (paise → ₹).
    console.log(
      `[booking-notify] cancelled: booking=${booking._id} ` +
      `refund_deposit=${booking.refund_deposit_amount} refund_usage=${booking.refund_usage_fee} ` +
      `penalty=${booking.penalty_amount} refund_status=${booking.refund_status}`
    );
  } catch (err) {
    console.error('notifyBookingCancelled failed:', err.message);
  }
};
