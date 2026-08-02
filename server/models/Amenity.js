const mongoose = require('mongoose');
const { AMENITY_SLOT_DURATIONS } = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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
    trim: true,
    maxlength: [200, 'Location cannot exceed 200 characters']
  },
  capacity: {
    type: Number,
    required: [true, 'Capacity is required'],
    min: [1, 'Capacity must be at least 1'],
    validate: {
      validator: Number.isInteger,
      message: 'Capacity must be an integer'
    }
  },
  slot_duration_minutes: {
    type: Number,
    required: [true, 'Slot duration is required'],
    enum: {
      values: AMENITY_SLOT_DURATIONS,
      message: 'Slot duration must be 30, 60 or 120 minutes'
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
  // All money fields are stored as integer paise (1 rupee = 100 paise)
  deposit_amount: {
    type: Number,
    required: [true, 'Deposit amount is required'],
    min: [0, 'Deposit amount cannot be negative'],
    validate: {
      validator: Number.isInteger,
      message: 'Deposit amount must be an integer (paise)'
    }
  },
  usage_fee: {
    type: Number,
    required: [true, 'Usage fee is required'],
    min: [0, 'Usage fee cannot be negative'],
    validate: {
      validator: Number.isInteger,
      message: 'Usage fee must be an integer (paise)'
    }
  },
  is_active: {
    type: Boolean,
    default: true
  },
  // Days the amenity cannot be booked at all, each "YYYY-MM-DD"
  blackout_dates: {
    type: [String],
    default: [],
    validate: {
      validator: function (dates) {
        return dates.every((d) => DATE_REGEX.test(d));
      },
      message: 'Blackout dates must be in YYYY-MM-DD format'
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
