/**
 * Amenity booking domain helpers.
 *
 * Kept separate from the controller so the time-math and conflict rules can be
 * reused (e.g. by future watchman/reporting features) and unit-tested in
 * isolation. All monetary values are integer paise.
 */
const AmenityBooking = require('../models/AmenityBooking');
const { BOOKING_ACTIVE_STATUSES, BOOKING_STATUS, REFUND_STATUS } = require('../utils/constants');

/**
 * Convert an "HH:mm" string to minutes since midnight.
 * @param {string} hhmm
 * @returns {number}
 */
function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Convert minutes since midnight back to an "HH:mm" string.
 * @param {number} mins
 * @returns {string}
 */
function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Validate that a value is a well-formed "HH:mm" 24h time string.
 * @param {string} value
 * @returns {boolean}
 */
function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Validate that a value is a well-formed "YYYY-MM-DD" date string.
 * @param {string} value
 * @returns {boolean}
 */
function isValidDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Two [startA,endA) and [startB,endB) intervals overlap when they share any
 * inner point. Touching endpoints (end == start) are NOT a conflict.
 */
function intervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

/**
 * Server "now" as YYYY-MM-DD and minutes-since-midnight, using local time.
 */
function serverNowParts() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    date: `${yyyy}-${mm}-${dd}`,
    minutes: now.getHours() * 60 + now.getMinutes()
  };
}

/**
 * Count how many active (pending/approved) bookings overlap the given slot on
 * the same amenity + date. Optionally excludes one booking id (used when
 * re-checking during approval of that same booking).
 *
 * @param {string} amenityId
 * @param {string} bookingDate
 * @param {number} startMin
 * @param {number} endMin
 * @param {string} [excludeBookingId]
 * @returns {Promise<number>}
 */
async function countConflicts(amenityId, bookingDate, startMin, endMin, excludeBookingId) {
  const query = {
    amenity_id: amenityId,
    booking_date: bookingDate,
    status: { $in: BOOKING_ACTIVE_STATUSES }
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const existing = await AmenityBooking.find(query).select('start_time end_time');
  return existing.filter((b) =>
    intervalsOverlap(startMin, endMin, timeToMinutes(b.start_time), timeToMinutes(b.end_time))
  ).length;
}

/**
 * Slice a daily window into fixed-size slots.
 * @param {string} openTime
 * @param {string} closeTime
 * @param {number} durationMinutes
 * @returns {{ start: string, end: string, startMin: number, endMin: number }[]}
 */
function buildSlots(openTime, closeTime, durationMinutes) {
  const open = timeToMinutes(openTime);
  const close = timeToMinutes(closeTime);
  const slots = [];
  for (let s = open; s + durationMinutes <= close; s += durationMinutes) {
    slots.push({
      start: minutesToTime(s),
      end: minutesToTime(s + durationMinutes),
      startMin: s,
      endMin: s + durationMinutes
    });
  }
  return slots;
}

/**
 * Build the day schedule payload for an amenity: occupied segments (pending +
 * approved) and remaining capacity per slot. On a blackout date every slot's
 * remaining capacity is forced to 0.
 *
 * @param {object} amenity - Amenity document
 * @param {string} date - "YYYY-MM-DD"
 * @param {Array} occupancy - bookings (start_time/end_time/status/flat_no/attendee_count/_id)
 * @returns {object}
 */
function buildSchedule(amenity, date, occupancy) {
  const isBlackout = (amenity.blackout_dates || []).includes(date);

  const occupied_slots = occupancy.map((b) => ({
    booking_id: b._id,
    start_time: b.start_time,
    end_time: b.end_time,
    status: b.status,
    flat_no: b.flat_no,
    attendee_count: b.attendee_count
  }));

  const remaining_capacity_by_slot = buildSlots(
    amenity.open_time, amenity.close_time, amenity.slot_duration_minutes
  ).map((slot) => {
    if (isBlackout) {
      return { start_time: slot.start, end_time: slot.end, remaining: 0 };
    }
    const overlaps = occupancy.filter((b) =>
      intervalsOverlap(slot.startMin, slot.endMin, timeToMinutes(b.start_time), timeToMinutes(b.end_time))
    ).length;
    return {
      start_time: slot.start,
      end_time: slot.end,
      remaining: Math.max(0, amenity.capacity - overlaps)
    };
  });

  return {
    amenity_id: amenity._id,
    date,
    open_time: amenity.open_time,
    close_time: amenity.close_time,
    slot_duration_minutes: amenity.slot_duration_minutes,
    capacity: amenity.capacity,
    blackout: isBlackout,
    occupied_slots,
    remaining_capacity_by_slot
  };
}

/**
 * Compute the concrete Date at which a booking starts, from its "YYYY-MM-DD"
 * booking_date and "HH:mm" start_time (interpreted in the server's local zone).
 * @param {object} booking
 * @returns {Date}
 */
function bookingStartDate(booking) {
  const [y, m, d] = booking.booking_date.split('-').map(Number);
  const [hh, mm] = booking.start_time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/**
 * Pure refund calculator. Given a booking (with its ORIGINAL status still set)
 * and the cancellation timestamp, returns the money breakdown to persist.
 * All math is done in integer paise; percentages use Math.floor to stay integral.
 *
 * Rules:
 *  - original pending  → full refund of deposit + usage fee, no penalty.
 *  - original approved → depends on hours (H) between cancel time and start:
 *      H >= 48         → 100% deposit + 100% usage fee
 *      24 <= H < 48    → 100% deposit + 50% usage fee (floored)
 *      0  <= H < 24    → 50% deposit (floored) + 0 usage fee; penalty = usage fee
 *      H < 0           → nothing refunded; penalty = deposit + usage fee; forfeited
 *
 * @param {object} booking - must expose status, deposit_amount, usage_fee, booking_date, start_time
 * @param {Date} cancelledAt
 * @returns {{ refund_deposit_amount:number, refund_usage_fee:number, penalty_amount:number, refund_status:string }}
 */
function computeBookingRefund(booking, cancelledAt) {
  const deposit = booking.deposit_amount;
  const usage = booking.usage_fee;

  // Pending bookings were never confirmed → full refund.
  if (booking.status === BOOKING_STATUS.PENDING) {
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND
    };
  }

  // Approved bookings are refunded on a sliding scale by hours-to-start.
  const start = bookingStartDate(booking);
  const hours = (start.getTime() - cancelledAt.getTime()) / (1000 * 60 * 60);

  if (hours >= 48) {
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: usage,
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND
    };
  }
  if (hours >= 24) {
    return {
      refund_deposit_amount: deposit,
      refund_usage_fee: Math.floor(usage / 2),
      penalty_amount: 0,
      refund_status: REFUND_STATUS.PENDING_REFUND
    };
  }
  if (hours >= 0) {
    return {
      refund_deposit_amount: Math.floor(deposit / 2),
      refund_usage_fee: 0,
      penalty_amount: usage,
      refund_status: REFUND_STATUS.PENDING_REFUND
    };
  }
  // Cancelled after the start time → full forfeiture.
  return {
    refund_deposit_amount: 0,
    refund_usage_fee: 0,
    penalty_amount: deposit + usage,
    refund_status: REFUND_STATUS.FORFEITED
  };
}

module.exports = {
  timeToMinutes,
  minutesToTime,
  isValidTime,
  isValidDate,
  intervalsOverlap,
  serverNowParts,
  countConflicts,
  buildSlots,
  buildSchedule,
  bookingStartDate,
  computeBookingRefund
};