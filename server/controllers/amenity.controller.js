const Amenity = require('../models/Amenity');
const { SLOT_DURATIONS } = require('../utils/constants');
const { getAvailability, getSchedule, isValidDate } = require('../services/amenity.service');

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const isInteger = (value) => typeof value === 'number' && Number.isInteger(value);

const validateBlackoutDates = (dates) => {
  if (!Array.isArray(dates)) return 'blackout_dates must be an array';
  const seen = new Set();
  for (const d of dates) {
    if (typeof d !== 'string' || !isValidDate(d)) {
      return `Invalid blackout date: ${d}. Must be YYYY-MM-DD`;
    }
    if (seen.has(d)) return `Duplicate blackout date: ${d}`;
    seen.add(d);
  }
  return null;
};

/**
 * @desc    Get amenities (active only for residents; all for manager/admin with ?include_inactive=true)
 * @route   GET /api/amenities
 * @access  Private
 */
exports.getAmenities = async (req, res, next) => {
  try {
    const { include_inactive } = req.query;
    const isManagerOrAdmin = ['manager', 'admin'].includes(req.user.role);

    const query = {};
    if (!(isManagerOrAdmin && include_inactive === 'true')) {
      query.is_active = true;
    }

    const amenities = await Amenity.find(query)
      .populate('created_by', 'name email flat_no')
      .sort({ is_active: -1, name: 1 });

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
 * @desc    Get single amenity by ID
 * @route   GET /api/amenities/:id
 * @access  Private
 */
exports.getAmenityById = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id).populate('created_by', 'name email flat_no');

    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    res.status(200).json({ success: true, data: amenity });
  } catch (error) {
    console.error('Error fetching amenity:', error);
    next(error);
  }
};

/**
 * @desc    Get availability slots for an amenity on a date
 * @route   GET /api/amenities/:id/availability?date=YYYY-MM-DD
 * @access  Private
 */
exports.getAmenityAvailability = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    const amenity = await Amenity.findById(id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    if (!amenity.is_active) {
      return res.status(400).json({ success: false, message: 'This amenity is currently inactive' });
    }

    if (!date || !isValidDate(date)) {
      return res.status(400).json({ success: false, message: 'A valid date query parameter (YYYY-MM-DD) is required' });
    }

    const slots = await getAvailability(amenity, date);

    res.status(200).json({
      success: true,
      data: {
        amenity_id: amenity._id,
        booking_date: date,
        slots
      }
    });
  } catch (error) {
    console.error('Error fetching availability:', error);
    next(error);
  }
};

/**
 * @desc    Get full daily schedule for an amenity (operating info + occupied + per-slot remaining)
 * @route   GET /api/amenities/:id/schedule?date=YYYY-MM-DD
 * @access  Private
 */
exports.getAmenitySchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    const amenity = await Amenity.findById(id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    if (!date || !isValidDate(date)) {
      return res.status(400).json({ success: false, message: 'A valid date query parameter (YYYY-MM-DD) is required' });
    }

    const schedule = await getSchedule(amenity, date);

    res.status(200).json({
      success: true,
      data: schedule
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('Error fetching schedule:', error);
    next(error);
  }
};

/**
 * @desc    Create a new amenity
 * @route   POST /api/amenities
 * @access  Private (Manager only)
 */
exports.createAmenity = async (req, res, next) => {
  try {
    const {
      name,
      description,
      location,
      capacity,
      slot_duration_minutes,
      open_time,
      close_time,
      deposit_amount,
      usage_fee,
      is_active,
      blackout_dates
    } = req.body;

    if (!name || !location || capacity == null || !slot_duration_minutes || !open_time || !close_time) {
      return res.status(400).json({
        success: false,
        message: 'name, location, capacity, slot_duration_minutes, open_time and close_time are required'
      });
    }

    if (blackout_dates !== undefined) {
      const blackoutError = validateBlackoutDates(blackout_dates);
      if (blackoutError) {
        return res.status(400).json({ success: false, message: blackoutError });
      }
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
      return res.status(400).json({ success: false, message: 'capacity must be an integer >= 1' });
    }

    if (!SLOT_DURATIONS.includes(slot_duration_minutes)) {
      return res.status(400).json({
        success: false,
        message: `slot_duration_minutes must be one of: ${SLOT_DURATIONS.join(', ')}`
      });
    }

    if (!TIME_REGEX.test(open_time) || !TIME_REGEX.test(close_time)) {
      return res.status(400).json({ success: false, message: 'open_time and close_time must be in HH:mm format' });
    }

    if (deposit_amount != null && (!isInteger(deposit_amount) || deposit_amount < 0)) {
      return res.status(400).json({ success: false, message: 'deposit_amount must be a non-negative integer (in fen/paise)' });
    }
    if (usage_fee != null && (!isInteger(usage_fee) || usage_fee < 0)) {
      return res.status(400).json({ success: false, message: 'usage_fee must be a non-negative integer (in fen/paise)' });
    }

    const existing = await Amenity.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'An amenity with this name already exists' });
    }

    const amenity = await Amenity.create({
      name: name.trim(),
      description: description?.trim() || null,
      location: location.trim(),
      capacity,
      slot_duration_minutes,
      open_time,
      close_time,
      deposit_amount: deposit_amount ?? 0,
      usage_fee: usage_fee ?? 0,
      is_active: is_active !== undefined ? is_active : true,
      blackout_dates: blackout_dates ?? [],
      created_by: req.user._id
    });

    await amenity.populate('created_by', 'name email flat_no');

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
 * @desc    Update an amenity
 * @route   PATCH /api/amenities/:id
 * @access  Private (Manager only)
 */
exports.updateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    const {
      name,
      description,
      location,
      capacity,
      slot_duration_minutes,
      open_time,
      close_time,
      deposit_amount,
      usage_fee,
      is_active,
      blackout_dates
    } = req.body;

    if (blackout_dates !== undefined) {
      const blackoutError = validateBlackoutDates(blackout_dates);
      if (blackoutError) {
        return res.status(400).json({ success: false, message: blackoutError });
      }
    }

    if (name !== undefined) {
      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: 'name cannot be empty' });
      }
      const duplicate = await Amenity.findOne({ name: name.trim(), _id: { $ne: amenity._id } });
      if (duplicate) {
        return res.status(400).json({ success: false, message: 'An amenity with this name already exists' });
      }
      amenity.name = name.trim();
    }
    if (description !== undefined) amenity.description = description ? description.trim() : null;
    if (location !== undefined) {
      if (!location || !location.trim()) {
        return res.status(400).json({ success: false, message: 'location cannot be empty' });
      }
      amenity.location = location.trim();
    }
    if (capacity !== undefined) {
      if (!Number.isInteger(capacity) || capacity < 1) {
        return res.status(400).json({ success: false, message: 'capacity must be an integer >= 1' });
      }
      amenity.capacity = capacity;
    }
    if (slot_duration_minutes !== undefined) {
      if (!SLOT_DURATIONS.includes(slot_duration_minutes)) {
        return res.status(400).json({ success: false, message: `slot_duration_minutes must be one of: ${SLOT_DURATIONS.join(', ')}` });
      }
      amenity.slot_duration_minutes = slot_duration_minutes;
    }
    if (open_time !== undefined) {
      if (!TIME_REGEX.test(open_time)) {
        return res.status(400).json({ success: false, message: 'open_time must be in HH:mm format' });
      }
      amenity.open_time = open_time;
    }
    if (close_time !== undefined) {
      if (!TIME_REGEX.test(close_time)) {
        return res.status(400).json({ success: false, message: 'close_time must be in HH:mm format' });
      }
      amenity.close_time = close_time;
    }
    if (deposit_amount !== undefined) {
      if (!isInteger(deposit_amount) || deposit_amount < 0) {
        return res.status(400).json({ success: false, message: 'deposit_amount must be a non-negative integer (in fen/paise)' });
      }
      amenity.deposit_amount = deposit_amount;
    }
    if (usage_fee !== undefined) {
      if (!isInteger(usage_fee) || usage_fee < 0) {
        return res.status(400).json({ success: false, message: 'usage_fee must be a non-negative integer (in fen/paise)' });
      }
      amenity.usage_fee = usage_fee;
    }
    if (is_active !== undefined) {
      amenity.is_active = Boolean(is_active);
    }
    if (blackout_dates !== undefined) {
      // Overwrite-style update of the blackout list
      amenity.blackout_dates = blackout_dates;
    }

    await amenity.save();
    await amenity.populate('created_by', 'name email flat_no');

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
