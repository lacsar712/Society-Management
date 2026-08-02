const mongoose = require('mongoose');
const { AMENITY_BOOKING_STATUS, AMENITY_REFUND_STATUS } = require('../utils/constants');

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
    required: true
  },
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
    enum: Object.values(AMENITY_BOOKING_STATUS),
    default: AMENITY_BOOKING_STATUS.PENDING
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
    min: [1, 'Attendee count must be at least 1'],
    max: [50, 'Attendee count cannot exceed 50'],
    validate: {
      validator: Number.isInteger,
      message: 'Attendee count must be an integer'
    }
  },
  // Money snapshot copied from the amenity at creation time (integer paise)
  deposit_amount: {
    type: Number,
    required: true,
    min: 0
  },
  usage_fee: {
    type: Number,
    required: true,
    min: 0
  },
  total_amount: {
    type: Number,
    required: true,
    min: 0
  },
  admin_notes: {
    type: String,
    default: null
  },
  // Cancellation & refund (all money fields are integer paise)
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
    min: 0
  },
  refund_usage_fee: {
    type: Number,
    default: 0,
    min: 0
  },
  penalty_amount: {
    type: Number,
    default: 0,
    min: 0
  },
  refund_status: {
    type: String,
    enum: Object.values(AMENITY_REFUND_STATUS),
    default: AMENITY_REFUND_STATUS.NOT_APPLICABLE
  },
  reviewed_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewed_at: {
    type: Date,
    default: null
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes
AmenityBookingSchema.index({ amenity_id: 1, booking_date: 1, status: 1 });
AmenityBookingSchema.index({ user_id: 1, created_at: -1 });
AmenityBookingSchema.index({ status: 1 });

module.exports = mongoose.model('AmenityBooking', AmenityBookingSchema);
