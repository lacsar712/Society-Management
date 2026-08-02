const mongoose = require('mongoose');
const { SLOT_DURATIONS } = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isInteger = (value) => typeof value === 'number' && Number.isInteger(value);

const isValidDateString = (dateStr) => {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const AmenitySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Amenity name is required'],
    trim: true,
    maxlength: [100, 'Amenity name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: null
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  capacity: {
    type: Number,
    required: [true, 'Capacity is required'],
    min: [1, 'Capacity must be at least 1'],
    validate: {
      validator: isInteger,
      message: 'Capacity must be an integer'
    }
  },
  slot_duration_minutes: {
    type: Number,
    required: [true, 'Slot duration is required'],
    enum: {
      values: SLOT_DURATIONS,
      message: `Slot duration must be one of: ${SLOT_DURATIONS.join(', ')} minutes`
    }
  },
  open_time: {
    type: String,
    required: [true, 'Open time is required'],
    match: [TIME_REGEX, 'open_time must be in HH:mm format (00:00 - 23:59)']
  },
  close_time: {
    type: String,
    required: [true, 'Close time is required'],
    match: [TIME_REGEX, 'close_time must be in HH:mm format (00:00 - 23:59)']
  },
  // Monetary amounts stored in integer minor units (1 yuan = 100 fen / paise)
  deposit_amount: {
    type: Number,
    required: true,
    default: 0,
    min: [0, 'Deposit amount cannot be negative'],
    validate: {
      validator: isInteger,
      message: 'Deposit amount must be an integer (in fen/paise)'
    }
  },
  usage_fee: {
    type: Number,
    required: true,
    default: 0,
    min: [0, 'Usage fee cannot be negative'],
    validate: {
      validator: isInteger,
      message: 'Usage fee must be an integer (in fen/paise)'
    }
  },
  is_active: {
    type: Boolean,
    default: true
  },
  // Dates on which the amenity cannot be booked (YYYY-MM-DD). Existing
  // pending/approved bookings are NOT auto-cancelled when dates are added.
  blackout_dates: {
    type: [String],
    default: [],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.every((d) => isValidDateString(d)),
      message: 'blackout_dates must be an array of valid YYYY-MM-DD dates'
    }
  },
  created_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes
AmenitySchema.index({ is_active: 1 });
AmenitySchema.index({ name: 1 });

// Ensure close_time is after open_time and operating window fits at least one slot
AmenitySchema.pre('validate', function(next) {
  if (this.open_time && this.close_time) {
    const toMinutes = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const open = toMinutes(this.open_time);
    const close = toMinutes(this.close_time);
    if (close <= open) {
      this.invalidate('close_time', 'close_time must be later than open_time');
    } else if (this.slot_duration_minutes && (close - open) < this.slot_duration_minutes) {
      this.invalidate('close_time', 'Operating window must be at least one slot duration long');
    }
  }
  next();
});

module.exports = mongoose.model('Amenity', AmenitySchema);
