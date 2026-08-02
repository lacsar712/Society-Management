const mongoose = require('mongoose');
const { BOOKING_STATUS, REFUND_STATUS } = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const AmenityBookingSchema = new mongoose.Schema({
  amenity_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Amenity',
    required: [true, 'Amenity is required']
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required']
  },
  // Copied from the logged-in user at creation time; never trusted from the client
  flat_no: {
    type: String,
    required: [true, 'Flat number is required']
  },
  booking_date: {
    type: String,
    required: [true, 'Booking date is required'],
    match: [DATE_REGEX, 'Booking date must be in YYYY-MM-DD format']
  },
  start_time: {
    type: String,
    required: [true, 'Start time is required'],
    match: [TIME_REGEX, 'Start time must be in HH:mm format']
  },
  end_time: {
    type: String,
    required: [true, 'End time is required'],
    match: [TIME_REGEX, 'End time must be in HH:mm format']
  },
  status: {
    type: String,
    enum: Object.values(BOOKING_STATUS),
    default: BOOKING_STATUS.PENDING
  },
  purpose: {
    type: String,
    required: [true, 'Purpose is required'],
    trim: true,
    maxlength: [200, 'Purpose cannot exceed 200 characters']
  },
  attendee_count: {
    type: Number,
    required: [true, 'Attendee count is required'],
    min: [1, 'Attendee count must be at least 1']
  },
  // Fee snapshot copied from the amenity at creation time; all in integer paise
  deposit_amount: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Deposit amount must be an integer (in paise)'
    }
  },
  usage_fee: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Usage fee must be an integer (in paise)'
    }
  },
  total_amount: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Total amount must be an integer (in paise)'
    }
  },
  admin_notes: {
    type: String,
    trim: true,
    default: null
  },
  reviewed_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewed_at: {
    type: Date,
    default: null
  },
  // ---- Cancellation & refund (all money fields in integer paise) ----
  cancelled_at: {
    type: Date,
    default: null
  },
  cancel_reason: {
    type: String,
    trim: true,
    maxlength: [200, 'Cancel reason cannot exceed 200 characters'],
    default: null
  },
  refund_deposit_amount: {
    type: Number,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Refund deposit amount must be an integer (in paise)'
    }
  },
  refund_usage_fee: {
    type: Number,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Refund usage fee must be an integer (in paise)'
    }
  },
  penalty_amount: {
    type: Number,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: 'Penalty amount must be an integer (in paise)'
    }
  },
  refund_status: {
    type: String,
    enum: Object.values(REFUND_STATUS),
    default: REFUND_STATUS.NOT_APPLICABLE
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes - conflict lookups query by amenity + date + status
AmenityBookingSchema.index({ amenity_id: 1, booking_date: 1, status: 1 });
AmenityBookingSchema.index({ user_id: 1, created_at: -1 });
AmenityBookingSchema.index({ status: 1 });

module.exports = mongoose.model('AmenityBooking', AmenityBookingSchema);
