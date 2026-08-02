const mongoose = require('mongoose');
const { SLOT_DURATIONS } = require('../utils/constants');

// Validates a "HH:mm" 24-hour time string
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const AmenitySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Amenity name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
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
  // Max number of concurrent bookings allowed for the same slot (usually 1)
  capacity: {
    type: Number,
    required: [true, 'Capacity is required'],
    min: [1, 'Capacity must be at least 1']
  },
  slot_duration_minutes: {
    type: Number,
    required: [true, 'Slot duration is required'],
    enum: {
      values: SLOT_DURATIONS,
      message: 'Slot duration must be one of 30, 60 or 120 minutes'
    }
  },
  open_time: {
    type: String,
    required: [true, 'Open time is required'],
    match: [TIME_REGEX, 'Open time must be in HH:mm format']
  },
  close_time: {
    type: String,
    required: [true, 'Close time is required'],
    match: [TIME_REGEX, 'Close time must be in HH:mm format']
  },
  // Monetary values are stored as integer paise (1 INR = 100 paise)
  deposit_amount: {
    type: Number,
    required: [true, 'Deposit amount is required'],
    min: [0, 'Deposit amount cannot be negative'],
    validate: {
      validator: Number.isInteger,
      message: 'Deposit amount must be an integer (in paise)'
    }
  },
  usage_fee: {
    type: Number,
    required: [true, 'Usage fee is required'],
    min: [0, 'Usage fee cannot be negative'],
    validate: {
      validator: Number.isInteger,
      message: 'Usage fee must be an integer (in paise)'
    }
  },
  is_active: {
    type: Boolean,
    default: true
  },
  // Dates on which the amenity is fully unavailable for new bookings.
  // Stored as "YYYY-MM-DD" strings; overwritten wholesale by the manager.
  blackout_dates: {
    type: [String],
    default: [],
    validate: {
      validator: (arr) => arr.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
      message: 'blackout_dates entries must be in YYYY-MM-DD format'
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

module.exports = mongoose.model('Amenity', AmenitySchema);
