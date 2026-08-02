const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const { SLOT_DURATIONS, BOOKING_ACTIVE_STATUSES } = require('../utils/constants');
const { isValidDate, buildSchedule } = require('../services/amenityBooking.service');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate a blackout_dates payload: must be an array of unique YYYY-MM-DD
 * strings. Returns { ok, value, message }.
 */
function parseBlackoutDates(value) {
  if (!Array.isArray(value)) {
    return { ok: false, message: 'blackout_dates must be an array of YYYY-MM-DD strings' };
  }
  for (const d of value) {
    if (typeof d !== 'string' || !DATE_REGEX.test(d)) {
      return { ok: false, message: `Invalid blackout date "${d}". Use YYYY-MM-DD format.` };
    }
  }
  // de-duplicate while preserving order
  return { ok: true, value: [...new Set(value)] };
}

/**
 * Normalize/validate a monetary field expected to be a non-negative integer
 * (paise). Returns { ok, value, message }.
 */
function parseMoney(value, label) {
  if (value === undefined || value === null || value === '') {
    return { ok: false, message: `${label} is required` };
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    return { ok: false, message: `${label} must be a non-negative integer (in paise)` };
  }
  return { ok: true, value: num };
}

/**
 * @desc    List amenities. Residents see active only; manager/admin can pass
 *          ?include_inactive=true to see all.
 * @route   GET /api/amenities
 * @access  Private (all authenticated users)
 */
exports.getAmenities = async (req, res, next) => {
  try {
    const { include_inactive } = req.query;
    const isAdmin = ['manager', 'admin'].includes(req.user.role);

    const query = {};
    if (!(isAdmin && include_inactive === 'true')) {
      query.is_active = true;
    }

    const amenities = await Amenity.find(query).sort({ name: 1 });

    res.status(200).json({
      success: true,
      data: amenities
    });
  } catch (error) {
    console.error('Error fetching amenities:', error);
    next(error);
  }
};

/**
 * @desc    Get single amenity by id
 * @route   GET /api/amenities/:id
 * @access  Private (all authenticated users)
 */
exports.getAmenityById = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    // Residents should not see inactive amenities directly
    const isAdmin = ['manager', 'admin'].includes(req.user.role);
    if (!amenity.is_active && !isAdmin) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    res.status(200).json({ success: true, data: amenity });
  } catch (error) {
    console.error('Error fetching amenity:', error);
    next(error);
  }
};

/**
 * @desc    Create an amenity
 * @route   POST /api/amenities
 * @access  Private (manager only)
 */
exports.createAmenity = async (req, res, next) => {
  try {
    const {
      name, description, location, capacity, slot_duration_minutes,
      open_time, close_time, deposit_amount, usage_fee, is_active, blackout_dates
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Amenity name is required' });
    }
    if (!location || !location.trim()) {
      return res.status(400).json({ success: false, message: 'Location is required' });
    }

    const cap = Number(capacity);
    if (!Number.isInteger(cap) || cap < 1) {
      return res.status(400).json({ success: false, message: 'Capacity must be an integer >= 1' });
    }

    const slot = Number(slot_duration_minutes);
    if (!SLOT_DURATIONS.includes(slot)) {
      return res.status(400).json({ success: false, message: 'Slot duration must be 30, 60 or 120 minutes' });
    }

    if (!TIME_REGEX.test(open_time) || !TIME_REGEX.test(close_time)) {
      return res.status(400).json({ success: false, message: 'open_time and close_time must be in HH:mm format' });
    }
    if (open_time >= close_time) {
      return res.status(400).json({ success: false, message: 'close_time must be after open_time' });
    }

    const deposit = parseMoney(deposit_amount, 'Deposit amount');
    if (!deposit.ok) return res.status(400).json({ success: false, message: deposit.message });
    const fee = parseMoney(usage_fee, 'Usage fee');
    if (!fee.ok) return res.status(400).json({ success: false, message: fee.message });

    let blackout = [];
    if (blackout_dates !== undefined) {
      const parsed = parseBlackoutDates(blackout_dates);
      if (!parsed.ok) return res.status(400).json({ success: false, message: parsed.message });
      blackout = parsed.value;
    }

    const amenity = await Amenity.create({
      name: name.trim(),
      description: description ? description.trim() : null,
      location: location.trim(),
      capacity: cap,
      slot_duration_minutes: slot,
      open_time,
      close_time,
      deposit_amount: deposit.value,
      usage_fee: fee.value,
      is_active: is_active === undefined ? true : Boolean(is_active),
      blackout_dates: blackout,
      created_by: req.user._id
    });

    res.status(201).json({
      success: true,
      message: 'Amenity created successfully',
      data: amenity
    });
  } catch (error) {
    console.error('Error creating amenity:', error);
    next(error);
  }
};

/**
 * @desc    Update an amenity (fees, window, capacity, is_active, etc.)
 * @route   PATCH /api/amenities/:id
 * @access  Private (manager only)
 */
exports.updateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    const {
      name, description, location, capacity, slot_duration_minutes,
      open_time, close_time, deposit_amount, usage_fee, is_active, blackout_dates
    } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ success: false, message: 'Amenity name cannot be empty' });
      amenity.name = name.trim();
    }
    if (description !== undefined) {
      amenity.description = description ? description.trim() : null;
    }
    if (location !== undefined) {
      if (!location.trim()) return res.status(400).json({ success: false, message: 'Location cannot be empty' });
      amenity.location = location.trim();
    }
    if (capacity !== undefined) {
      const cap = Number(capacity);
      if (!Number.isInteger(cap) || cap < 1) {
        return res.status(400).json({ success: false, message: 'Capacity must be an integer >= 1' });
      }
      amenity.capacity = cap;
    }
    if (slot_duration_minutes !== undefined) {
      const slot = Number(slot_duration_minutes);
      if (!SLOT_DURATIONS.includes(slot)) {
        return res.status(400).json({ success: false, message: 'Slot duration must be 30, 60 or 120 minutes' });
      }
      amenity.slot_duration_minutes = slot;
    }
    if (open_time !== undefined) {
      if (!TIME_REGEX.test(open_time)) return res.status(400).json({ success: false, message: 'open_time must be in HH:mm format' });
      amenity.open_time = open_time;
    }
    if (close_time !== undefined) {
      if (!TIME_REGEX.test(close_time)) return res.status(400).json({ success: false, message: 'close_time must be in HH:mm format' });
      amenity.close_time = close_time;
    }
    if (amenity.open_time >= amenity.close_time) {
      return res.status(400).json({ success: false, message: 'close_time must be after open_time' });
    }
    if (deposit_amount !== undefined) {
      const deposit = parseMoney(deposit_amount, 'Deposit amount');
      if (!deposit.ok) return res.status(400).json({ success: false, message: deposit.message });
      amenity.deposit_amount = deposit.value;
    }
    if (usage_fee !== undefined) {
      const fee = parseMoney(usage_fee, 'Usage fee');
      if (!fee.ok) return res.status(400).json({ success: false, message: fee.message });
      amenity.usage_fee = fee.value;
    }
    if (is_active !== undefined) {
      amenity.is_active = Boolean(is_active);
    }
    // Blackout dates are replaced wholesale (overwrite semantics)
    if (blackout_dates !== undefined) {
      const parsed = parseBlackoutDates(blackout_dates);
      if (!parsed.ok) return res.status(400).json({ success: false, message: parsed.message });
      amenity.blackout_dates = parsed.value;
    }

    await amenity.save();

    res.status(200).json({
      success: true,
      message: 'Amenity updated successfully',
      data: amenity
    });
  } catch (error) {
    console.error('Error updating amenity:', error);
    next(error);
  }
};

/**
 * @desc    Get a single day's schedule for an amenity: occupied segments and
 *          remaining capacity per slot.
 * @route   GET /api/amenities/:id/schedule?date=YYYY-MM-DD
 * @access  Private (all authenticated users)
 */
exports.getAmenitySchedule = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!isValidDate(date)) {
      return res.status(400).json({ success: false, message: 'A valid date=YYYY-MM-DD query is required' });
    }

    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    // Only pending/approved bookings occupy the slot
    const occupancy = await AmenityBooking.find({
      amenity_id: amenity._id,
      booking_date: date,
      status: { $in: BOOKING_ACTIVE_STATUSES }
    })
      .select('start_time end_time status flat_no attendee_count')
      .sort({ start_time: 1 });

    const schedule = buildSchedule(amenity, date, occupancy);

    res.status(200).json({ success: true, data: schedule });
  } catch (error) {
    console.error('Error fetching amenity schedule:', error);
    next(error);
  }
};
