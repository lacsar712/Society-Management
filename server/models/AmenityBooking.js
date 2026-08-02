const mongoose = require('mongoose');
const { AMENITY_BOOKING_STATUS, REFUND_STATUS } = require('../utils/constants');

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isInteger = (value) => typeof value === 'number' && Number.isInteger(value);

const nonNegInt = {
  validator: isInteger,
  message: '{PATH} must be a non-negative integer (in fen/paise)'
};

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
  flat_no: {
    type: String,
    required: [true, 'Flat number is required']
  },
  booking_date: {
    type: String,
    required: [true, 'Booking date is required'],
    match: [DATE_REGEX, 'booking_date must be in YYYY-MM-DD format']
  },
  start_time: {
    type: String,
    required: [true, 'Start time is required'],
    match: [TIME_REGEX, 'start_time must be in HH:mm format']
  },
  end_time: {
    type: String,
    required: [true, 'End time is required'],
    match: [TIME_REGEX, 'end_time must be in HH:mm format']
  },
  status: {
    type: String,
    enum: {
      values: Object.values(AMENITY_BOOKING_STATUS),
      message: 'Invalid booking status'
    },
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
    validate: {
      validator: isInteger,
      message: 'Attendee count must be an integer'
    }
  },
  // Snapshotted fees at booking time (in fen/paise, integer)
  deposit_amount: {
    type: Number,
    required: true,
    min: [0, 'Deposit amount cannot be negative'],
    validate: { validator: isInteger, message: 'Deposit must be an integer' }
  },
  usage_fee: {
    type: Number,
    required: true,
    min: [0, 'Usage fee cannot be negative'],
    validate: { validator: isInteger, message: 'Usage fee must be an integer' }
  },
  total_amount: {
    type: Number,
    required: true,
    min: [0, 'Total amount cannot be negative'],
    validate: { validator: isInteger, message: 'Total amount must be an integer' }
  },
  admin_notes: {
    type: String,
    default: null,
    trim: true,
    maxlength: [500, 'Admin notes cannot exceed 500 characters']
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
  // Cancellation
  cancelled_at: {
    type: Date,
    default: null
  },
  cancel_reason: {
    type: String,
    default: null,
    trim: true,
    maxlength: [200, 'Cancel reason cannot exceed 200 characters']
  },
  // Refund outcome (all amounts in integer fen/paise, computed at cancel time)
  refund_deposit_amount: {
    type: Number,
    default: 0,
    min: [0, 'Refund deposit cannot be negative'],
    validate: nonNegInt
  },
  refund_usage_fee: {
    type: Number,
    default: 0,
    min: [0, 'Refund usage fee cannot be negative'],
    validate: nonNegInt
  },
  penalty_amount: {
    type: Number,
    default: 0,
    min: [0, 'Penalty cannot be negative'],
    validate: nonNegInt
  },
  refund_status: {
    type: String,
    enum: {
      values: Object.values(REFUND_STATUS),
      message: 'Invalid refund status'
    },
    default: REFUND_STATUS.NOT_APPLICABLE
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for conflict queries and listing
AmenityBookingSchema.index({ amenity_id: 1, booking_date: 1, status: 1, start_time: 1, end_time: 1 });
AmenityBookingSchema.index({ user_id: 1, created_at: -1 });
AmenityBookingSchema.index({ status: 1 });
AmenityBookingSchema.index({ booking_date: 1 });
AmenityBookingSchema.index({ refund_status: 1 });

module.exports = mongoose.model('AmenityBooking', AmenityBookingSchema);
