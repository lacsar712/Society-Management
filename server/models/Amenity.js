const mongoose = require('mongoose');
const { AMENITY_SLOT_DURATIONS } = require('../utils/constants');

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const AmenitySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Amenity name is required'],
    trim: true,
    maxlength: [100, 'Amenity name cannot exceed 100 characters']
  },
  description: {
    type: String,
    default: '',
    maxlength: [500, 'Description cannot exceed 500 characters']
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
      message: 'Slot duration must be one of 30, 60, 120 minutes'
    }
  },
  open_time: {
    type: String,
    required: [true, 'Open time is required'],
    match: [timeRegex, 'Open time must be in HH:mm 24-hour format']
  },
  close_time: {
    type: String,
    required: [true, 'Close time is required'],
    match: [timeRegex, 'Close time must be in HH:mm 24-hour format']
  },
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
  blackout_dates: {
    type: [String],
    default: [],
    validate: {
      validator: function (arr) {
        return Array.isArray(arr) && arr.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
      },
      message: 'Each blackout date must be in YYYY-MM-DD format'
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

// Validate close_time > open_time
AmenitySchema.pre('validate', function(next) {
  if (this.open_time && this.close_time && this.close_time <= this.open_time) {
    this.invalidate('close_time', 'Close time must be later than open time');
  }
  next();
});

module.exports = mongoose.model('Amenity', AmenitySchema);
