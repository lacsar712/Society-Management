const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const { AMENITY_SLOT_DURATIONS, AMENITY_BOOKING_STATUS } = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const toTimeString = (mins) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/**
 * Validate amenity payload fields. Returns an error message string or null.
 * All money values must be integer paise.
 */
const validateAmenityPayload = (body, { partial = false } = {}) => {
  const has = (key) => body[key] !== undefined && body[key] !== null;

  if (!partial || has('name')) {
    if (!has('name') || String(body.name).trim().length === 0) {
      return 'Amenity name is required';
    }
  }
  if (!partial || has('location')) {
    if (!has('location') || String(body.location).trim().length === 0) {
      return 'Location is required';
    }
  }
  if (has('description') && String(body.description).length > 500) {
    return 'Description cannot exceed 500 characters';
  }
  if (!partial || has('capacity')) {
    if (!Number.isInteger(body.capacity) || body.capacity < 1) {
      return 'Capacity must be an integer of at least 1';
    }
  }
  if (!partial || has('slot_duration_minutes')) {
    if (!AMENITY_SLOT_DURATIONS.includes(body.slot_duration_minutes)) {
      return 'Slot duration must be 30, 60 or 120 minutes';
    }
  }
  const openTime = body.open_time;
  const closeTime = body.close_time;
  if ((!partial || has('open_time')) && !TIME_REGEX.test(openTime || '')) {
    return 'Open time must be in HH:mm format';
  }
  if ((!partial || has('close_time')) && !TIME_REGEX.test(closeTime || '')) {
    return 'Close time must be in HH:mm format';
  }
  // When both times are known, ensure the window is valid
  if (TIME_REGEX.test(openTime || '') && TIME_REGEX.test(closeTime || '') && openTime >= closeTime) {
    return 'Close time must be after open time';
  }
  if (!partial || has('deposit_amount')) {
    if (!Number.isInteger(body.deposit_amount) || body.deposit_amount < 0) {
      return 'Deposit amount must be a non-negative integer (paise)';
    }
  }
  if (!partial || has('usage_fee')) {
    if (!Number.isInteger(body.usage_fee) || body.usage_fee < 0) {
      return 'Usage fee must be a non-negative integer (paise)';
    }
  }
  if (has('is_active') && typeof body.is_active !== 'boolean') {
    return 'is_active must be a boolean';
  }
  if (has('blackout_dates')) {
    if (!Array.isArray(body.blackout_dates) || !body.blackout_dates.every((d) => typeof d === 'string' && DATE_REGEX.test(d))) {
      return 'blackout_dates must be an array of dates in YYYY-MM-DD format';
    }
  }
  return null;
};

/**
 * @desc    Create a new amenity
 * @route   POST /api/amenities
 * @access  Private (Manager)
 */
exports.createAmenity = async (req, res, next) => {
  try {
    const error = validateAmenityPayload(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const amenity = await Amenity.create({
      name: req.body.name.trim(),
      description: req.body.description ? String(req.body.description).trim() : null,
      location: req.body.location.trim(),
      capacity: req.body.capacity,
      slot_duration_minutes: req.body.slot_duration_minutes,
      open_time: req.body.open_time,
      close_time: req.body.close_time,
      deposit_amount: req.body.deposit_amount,
      usage_fee: req.body.usage_fee,
      is_active: req.body.is_active !== undefined ? req.body.is_active : true,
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
 * @desc    List amenities (active only for residents; all for manager/admin with include_inactive)
 * @route   GET /api/amenities
 * @access  Private (All authenticated users)
 */
exports.getAmenities = async (req, res, next) => {
  try {
    const query = {};
    const isPrivileged = ['manager', 'admin'].includes(req.user.role);

    if (req.query.include_inactive === 'true' && isPrivileged) {
      // No filter - return all amenities
    } else {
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
 * @desc    Get amenity by ID
 * @route   GET /api/amenities/:id
 * @access  Private (All authenticated users)
 */
exports.getAmenityById = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);

    if (!amenity) {
      return res.status(404).json({
        success: false,
        message: 'Amenity not found'
      });
    }

    res.status(200).json({
      success: true,
      data: amenity
    });
  } catch (error) {
    console.error('Error fetching amenity:', error);
    next(error);
  }
};

/**
 * @desc    Update an amenity
 * @route   PATCH /api/amenities/:id
 * @access  Private (Manager)
 */
exports.updateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);

    if (!amenity) {
      return res.status(404).json({
        success: false,
        message: 'Amenity not found'
      });
    }

    const error = validateAmenityPayload(req.body, { partial: true });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const updatable = [
      'name', 'description', 'location', 'capacity',
      'slot_duration_minutes', 'open_time', 'close_time',
      'deposit_amount', 'usage_fee', 'is_active', 'blackout_dates'
    ];

    updatable.forEach((key) => {
      if (req.body[key] !== undefined) {
        amenity[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
      }
    });

    // Re-validate the merged time window
    if (amenity.open_time >= amenity.close_time) {
      return res.status(400).json({
        success: false,
        message: 'Close time must be after open time'
      });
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
 * @desc    Get day schedule for an amenity (occupancy + remaining capacity per slot)
 * @route   GET /api/amenities/:id/schedule?date=YYYY-MM-DD
 * @access  Private (All authenticated users)
 */
exports.getAmenitySchedule = async (req, res, next) => {
  try {
    const { date } = req.query;

    if (!date || !DATE_REGEX.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter date is required in YYYY-MM-DD format'
      });
    }

    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({
        success: false,
        message: 'Amenity not found'
      });
    }

    const blackout = amenity.blackout_dates.includes(date);

    // Occupied segments come from pending/approved bookings only
    const bookings = await AmenityBooking.find({
      amenity_id: amenity._id,
      booking_date: date,
      status: { $in: [AMENITY_BOOKING_STATUS.PENDING, AMENITY_BOOKING_STATUS.APPROVED] }
    }).sort({ start_time: 1 });

    const occupied = bookings.map((b) => ({
      booking_id: b._id,
      start_time: b.start_time,
      end_time: b.end_time,
      status: b.status,
      flat_no: b.flat_no,
      attendee_count: b.attendee_count
    }));

    // Split the daily window into slots and compute remaining capacity per slot
    const remainingCapacityBySlot = [];
    const open = toMinutes(amenity.open_time);
    const close = toMinutes(amenity.close_time);
    for (let t = open; t + amenity.slot_duration_minutes <= close; t += amenity.slot_duration_minutes) {
      const slotStart = toTimeString(t);
      const slotEnd = toTimeString(t + amenity.slot_duration_minutes);
      const overlapping = bookings.filter(
        (b) => b.start_time < slotEnd && b.end_time > slotStart
      ).length;
      remainingCapacityBySlot.push({
        start_time: slotStart,
        end_time: slotEnd,
        remaining_capacity: blackout ? 0 : Math.max(amenity.capacity - overlapping, 0)
      });
    }

    res.status(200).json({
      success: true,
      data: {
        amenity_id: amenity._id,
        name: amenity.name,
        date,
        open_time: amenity.open_time,
        close_time: amenity.close_time,
        slot_duration_minutes: amenity.slot_duration_minutes,
        capacity: amenity.capacity,
        is_active: amenity.is_active,
        blackout,
        occupied,
        remaining_capacity_by_slot: remainingCapacityBySlot
      }
    });
  } catch (error) {
    console.error('Error fetching amenity schedule:', error);
    next(error);
  }
};
