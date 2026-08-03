/**
 * Booking notification service.
 *
 * Centralised exit point for all amenity-booking related notifications.
 * Currently a console-log stub so controllers never embed email copy
 * inline. Swap the TODO blocks for real Brevo/SMTP sends when ready —
 * all call sites already pass a single `payload` object.
 */

const safeUserEmail = (booking) => {
  const u = booking && booking.user_id;
  if (u && typeof u === 'object' && u.email) return u.email;
  return null;
};

const safeUserName = (booking) => {
  const u = booking && booking.user_id;
  if (u && typeof u === 'object' && u.name) return u.name;
  return 'Resident';
};

const safeAmenityName = (booking) => {
  const a = booking && booking.amenity_id;
  if (a && typeof a === 'object' && a.name) return a.name;
  return 'Amenity';
};

/**
 * Notify resident that their booking was created and is pending approval.
 * @param {Object} booking - Populated booking document
 */
const notifyBookingCreated = async (booking) => {
  try {
    // TODO: integrate with Brevo template (see services/email.service.js)
    console.log('[booking-notification] created', {
      to: safeUserEmail(booking),
      resident: safeUserName(booking),
      amenity: safeAmenityName(booking),
      date: booking.booking_date,
      time: `${booking.start_time}-${booking.end_time}`,
      status: booking.status
    });
  } catch (err) {
    console.error('notifyBookingCreated failed:', err.message);
  }
};

/**
 * Notify resident that their booking was approved or rejected.
 * @param {Object} booking
 * @param {'approved'|'rejected'} action
 * @param {Object} [actor] - Manager/admin who reviewed
 */
const notifyBookingReviewed = async (booking, action, actor = null) => {
  try {
    // TODO: integrate with Brevo template
    console.log('[booking-notification] reviewed', {
      to: safeUserEmail(booking),
      resident: safeUserName(booking),
      amenity: safeAmenityName(booking),
      date: booking.booking_date,
      time: `${booking.start_time}-${booking.end_time}`,
      action,
      reviewed_by: actor?.name || null,
      admin_notes: booking.admin_notes || null
    });
  } catch (err) {
    console.error('notifyBookingReviewed failed:', err.message);
  }
};

/**
 * Notify resident (and finance alias) that a booking was cancelled along with
 * the computed refund outcome.
 *
 * @param {Object} booking
 * @param {Object} refund - Result of computeBookingRefund
 */
const notifyBookingCancelled = async (booking, refund) => {
  try {
    // TODO: integrate with Brevo template; include refund_amount, penalty_amount
    console.log('[booking-notification] cancelled', {
      to: safeUserEmail(booking),
      resident: safeUserName(booking),
      amenity: safeAmenityName(booking),
      date: booking.booking_date,
      time: `${booking.start_time}-${booking.end_time}`,
      refund_deposit_amount: refund.refund_deposit_amount,
      refund_usage_fee: refund.refund_usage_fee,
      penalty_amount: refund.penalty_amount,
      refund_status: refund.refund_status,
      cancel_reason: booking.cancel_reason || null
    });
  } catch (err) {
    console.error('notifyBookingCancelled failed:', err.message);
  }
};

module.exports = {
  notifyBookingCreated,
  notifyBookingReviewed,
  notifyBookingCancelled
};
