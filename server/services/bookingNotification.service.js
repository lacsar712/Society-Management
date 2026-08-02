/**
 * Amenity booking notifications.
 *
 * Single exit point for all booking-related notifications. Currently a stub:
 * it only logs. Wire Brevo (see email.service.js) here later — controllers
 * must never build notification content themselves.
 */

/**
 * @param {Object} data
 * @param {string} data.email - Resident email
 * @param {string} data.name - Resident name
 * @param {string} data.amenity_name
 * @param {string} data.booking_date - YYYY-MM-DD
 * @param {string} data.start_time - HH:mm
 * @param {string} data.end_time - HH:mm
 * @param {number} data.total_amount - integer paise
 */
exports.notifyBookingCreated = async (data) => {
  // TODO: send "booking received, pending approval" email via Brevo
  console.log('[notify] booking created:', {
    to: data.email,
    amenity: data.amenity_name,
    slot: `${data.booking_date} ${data.start_time}-${data.end_time}`
  });
};

/**
 * @param {Object} data
 * @param {string} data.email - Resident email
 * @param {string} data.name - Resident name
 * @param {string} data.amenity_name
 * @param {string} data.booking_date
 * @param {string} data.start_time
 * @param {string} data.end_time
 * @param {string} data.status - 'approved' | 'rejected'
 * @param {string|null} data.admin_notes
 */
exports.notifyBookingReviewed = async (data) => {
  // TODO: send approval/rejection email via Brevo
  console.log('[notify] booking reviewed:', {
    to: data.email,
    amenity: data.amenity_name,
    slot: `${data.booking_date} ${data.start_time}-${data.end_time}`,
    status: data.status
  });
};

/**
 * @param {Object} data
 * @param {string} data.email - Resident email
 * @param {string} data.name - Resident name
 * @param {string} data.amenity_name
 * @param {string} data.booking_date
 * @param {string} data.start_time
 * @param {string} data.end_time
 * @param {number} data.refund_total - integer paise (deposit + usage fee to refund)
 * @param {number} data.penalty_amount - integer paise
 * @param {string} data.refund_status
 */
exports.notifyBookingCancelled = async (data) => {
  // TODO: send cancellation & refund summary email via Brevo
  console.log('[notify] booking cancelled:', {
    to: data.email,
    amenity: data.amenity_name,
    slot: `${data.booking_date} ${data.start_time}-${data.end_time}`,
    refund_total: data.refund_total,
    penalty_amount: data.penalty_amount,
    refund_status: data.refund_status
  });
};
