const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/amenityBooking.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Booking read/write is not available to watchman this round
const BOOKING_ROLES = ['resident', 'manager', 'admin'];

// POST /api/amenity-bookings - Create a booking
router.post('/', authorize(...BOOKING_ROLES), bookingController.createBooking);

// GET /api/amenity-bookings/mine - Current user's bookings (must be before /:id routes)
router.get('/mine', authorize(...BOOKING_ROLES), bookingController.getMyBookings);

// GET /api/amenity-bookings/today - Today's approved bookings (Watchman, Manager, Admin)
router.get('/today', authorize('watchman', 'manager', 'admin'), bookingController.getTodayBookings);

// GET /api/amenity-bookings - All bookings (Manager, Admin)
router.get('/', authorize('manager', 'admin'), bookingController.getAllBookings);

// GET /api/amenity-bookings/:id/refund-preview - Preview refund (owner or admin/manager)
router.get('/:id/refund-preview', authorize(...BOOKING_ROLES), bookingController.getRefundPreview);

// PATCH /api/amenity-bookings/:id/review - Approve/reject (Manager, Admin)
router.patch('/:id/review', authorize('manager', 'admin'), bookingController.reviewBooking);

// PATCH /api/amenity-bookings/:id/cancel - Cancel (owner or admin/manager)
router.patch('/:id/cancel', authorize(...BOOKING_ROLES), bookingController.cancelBooking);

// POST /api/amenity-bookings/:id/mark-refunded - Mark refund as paid (Manager only)
router.post('/:id/mark-refunded', authorize('manager'), bookingController.markRefunded);

// PATCH /api/amenity-bookings/:id/complete - Mark approved booking complete (Admin, Manager)
router.patch('/:id/complete', authorize('manager', 'admin'), bookingController.completeBooking);

module.exports = router;
