const Amenity = require('../models/Amenity');
const AmenityBooking = require('../models/AmenityBooking');
const { ROLES, AMENITY_SLOT_DURATIONS, BOOKING_OCCUPYING_STATUSES } = require('../utils/constants');

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate and normalise amenity payload fields used by create & update.
 * Returns a clean fields object; throws an Error with statusCode=400 on bad input.
 */
const buildAmenityFields = (body, { partial = false } = {}) => {
  const fields = {};

  const has = (k) => body[k] !== undefined && body[k] !== null && body[k] !== '';

  if (!partial || has('name')) {
    if (!partial || body.name !== undefined) {
      if (!has('name')) {
        const err = new Error('Amenity name is required.'); err.statusCode = 400; throw err;
      }
      if (body.name.trim().length > 100) {
        const err = new Error('Amenity name cannot exceed 100 characters.'); err.statusCode = 400; throw err;
      }
      fields.name = body.name.trim();
    }
  }

  if (has('description')) {
    if (body.description.length > 500) {
      const err = new Error('Description cannot exceed 500 characters.'); err.statusCode = 400; throw err;
    }
    fields.description = body.description;
  } else if (body.description === '') {
    fields.description = '';
  }

  if (!partial || has('location')) {
    if (!has('location')) {
      const err = new Error('Location is required.'); err.statusCode = 400; throw err;
    }
    fields.location = String(body.location).trim();
  }

  if (!partial || body.capacity !== undefined) {
    const cap = Number(body.capacity);
    if (!Number.isInteger(cap) || cap < 1) {
      const err = new Error('Capacity must be an integer ≥ 1.'); err.statusCode = 400; throw err;
    }
    fields.capacity = cap;
  }

  if (!partial || body.slot_duration_minutes !== undefined) {
    const dur = Number(body.slot_duration_minutes);
    if (!AMENITY_SLOT_DURATIONS.includes(dur)) {
      const err = new Error('slot_duration_minutes must be one of 30, 60, 120.'); err.statusCode = 400; throw err;
    }
    fields.slot_duration_minutes = dur;
  }

  const timeField = (key) => {
    if (body[key] === undefined) return;
    if (!TIME_RE.test(body[key])) {
      const err = new Error(`${key} must be in HH:mm 24-hour format.`); err.statusCode = 400; throw err;
    }
    fields[key] = body[key];
  };
  timeField('open_time');
  timeField('close_time');

  const moneyField = (key, label) => {
    if (body[key] === undefined) return;
    const val = Number(body[key]);
    if (!Number.isInteger(val) || val < 0) {
      const err = new Error(`${label} must be a non-negative integer (paise).`); err.statusCode = 400; throw err;
    }
    fields[key] = val;
  };
  moneyField('deposit_amount', 'deposit_amount');
  moneyField('usage_fee', 'usage_fee');

  if (body.is_active !== undefined) {
    fields.is_active = body.is_active === true || body.is_active === 'true';
  }

  // blackout_dates — replace the whole array when provided
  if (body.blackout_dates !== undefined) {
    if (!Array.isArray(body.blackout_dates)) {
      const err = new Error('blackout_dates must be an array of YYYY-MM-DD strings.'); err.statusCode = 400; throw err;
    }
    const cleaned = [];
    const seen = new Set();
    for (const d of body.blackout_dates) {
      if (typeof d !== 'string' || !DATE_RE.test(d)) {
        const err = new Error('Each blackout_dates entry must be in YYYY-MM-DD format.'); err.statusCode = 400; throw err;
      }
      if (!seen.has(d)) {
        seen.add(d);
        cleaned.push(d);
      }
    }
    fields.blackout_dates = cleaned;
  }

  // Cross-field: close > open
  const open = fields.open_time ?? body.__existingOpen;
  const close = fields.close_time ?? body.__existingClose;
  if (open && close && close <= open) {
    const err = new Error('close_time must be later than open_time.'); err.statusCode = 400; throw err;
  }

  return fields;
};

/**
 * @desc    List amenities
 * @route   GET /api/amenities
 * @access  Private (residents see active only; manager/admin can pass ?include_inactive=true)
 */
exports.getAmenities = async (req, res, next) => {
  try {
    const { include_inactive } = req.query;
    const isStaff = [ROLES.MANAGER, ROLES.ADMIN].includes(req.user.role);

    const query = {};
    if (!(isStaff && include_inactive === 'true')) {
      query.is_active = true;
    }

    const amenities = await Amenity.find(query)
      .sort({ is_active: -1, name: 1 })
      .populate('created_by', 'name email flat_no');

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
 * @desc    Get single amenity
 * @route   GET /api/amenities/:id
 * @access  Private
 */
exports.getAmenityById = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id)
      .populate('created_by', 'name email flat_no');

    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    // Non-staff cannot view inactive amenities
    const isStaff = [ROLES.MANAGER, ROLES.ADMIN].includes(req.user.role);
    if (!amenity.is_active && !isStaff) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    res.status(200).json({ success: true, data: amenity });
  } catch (error) {
    console.error('Error fetching amenity:', error);
    next(error);
  }
};

/**
 * @desc    Create amenity
 * @route   POST /api/amenities
 * @access  Private (Manager only)
 */
exports.createAmenity = async (req, res, next) => {
  try {
    const fields = buildAmenityFields(req.body, { partial: false });

    const amenity = await Amenity.create({
      ...fields,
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
 * @desc    Update amenity
 * @route   PATCH /api/amenities/:id
 * @access  Private (Manager only)
 */
exports.updateAmenity = async (req, res, next) => {
  try {
    const amenity = await Amenity.findById(req.params.id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    // Provide existing times so cross-field validation works on partial updates
    req.body.__existingOpen = amenity.open_time;
    req.body.__existingClose = amenity.close_time;
    const fields = buildAmenityFields(req.body, { partial: true });

    Object.assign(amenity, fields);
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

/**
 * Convert "HH:mm" to minutes since midnight.
 */
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const toHHmm = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/**
 * @desc    Get a single amenity's daily schedule (slots + occupancy)
 * @route   GET /api/amenities/:id/schedule?date=YYYY-MM-DD
 * @access  Private
 */
exports.getAmenitySchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!date || !DATE_RE.test(date)) {
      return res.status(400).json({ success: false, message: 'date query parameter must be in YYYY-MM-DD format.' });
    }

    const amenity = await Amenity.findById(id);
    if (!amenity) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    const isStaff = [ROLES.MANAGER, ROLES.ADMIN].includes(req.user.role);
    if (!amenity.is_active && !isStaff) {
      return res.status(404).json({ success: false, message: 'Amenity not found' });
    }

    const isBlackout = Array.isArray(amenity.blackout_dates) && amenity.blackout_dates.includes(date);

    // Fetch occupying bookings for this date
    const bookings = await AmenityBooking.find({
      amenity_id: amenity._id,
      booking_date: date,
      status: { $in: BOOKING_OCCUPYING_STATUSES }
    })
      .populate('user_id', 'name email flat_no phone')
      .sort({ start_time: 1 });

    const occupied = bookings.map((b) => ({
      booking_id: b._id,
      start_time: b.start_time,
      end_time: b.end_time,
      status: b.status,
      flat_no: b.flat_no,
      attendee_count: b.attendee_count,
      resident_name: b.user_id?.name || null
    }));

    // Build the slot grid for the day
    const slotDuration = amenity.slot_duration_minutes;
    const openMin = toMinutes(amenity.open_time);
    const closeMin = toMinutes(amenity.close_time);
    const slots = [];

    for (let t = openMin; t + slotDuration <= closeMin; t += slotDuration) {
      const slotStart = toHHmm(t);
      const slotEnd = toHHmm(t + slotDuration);

      // Count occupying bookings whose time window overlaps this slot.
      // Overlap rule: booking.start < slotEnd AND booking.end > slotStart.
      const overlapCount = bookings.filter(
        (b) => b.start_time < slotEnd && b.end_time > slotStart
      ).length;

      const remaining = isBlackout ? 0 : Math.max(0, amenity.capacity - overlapCount);

      slots.push({
        start_time: slotStart,
        end_time: slotEnd,
        occupied_count: overlapCount,
        remaining_capacity: remaining,
        is_available: !isBlackout && remaining > 0 && amenity.is_active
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
        slot_duration_minutes: slotDuration,
        capacity: amenity.capacity,
        is_active: amenity.is_active,
        blackout: isBlackout,
        blackout_dates: amenity.blackout_dates || [],
        occupied,
        remaining_capacity_by_slot: slots
      }
    });
  } catch (error) {
    console.error('Error fetching amenity schedule:', error);
    next(error);
  }
};
