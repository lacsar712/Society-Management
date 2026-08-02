const express = require('express');
const router = express.Router();
const amenityBookingController = require('../controllers/amenityBooking.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Booking read/write is open to residents (and manager/admin); watchman is excluded
// for now - extend the role lists here when watchman access is introduced.

// POST /api/amenity-bookings - Create a booking (status = pending)
router.post('/', authorize('resident', 'manager', 'admin'), amenityBookingController.createBooking);

// GET /api/amenity-bookings/mine - Current user's bookings
router.get('/mine', authorize('resident', 'manager', 'admin'), amenityBookingController.getMyBookings);

// GET /api/amenity-bookings/today - Today's approved bookings, read-only gate view (Watchman, Manager, Admin)
router.get('/today', authorize('watchman', 'manager', 'admin'), amenityBookingController.getTodayBookings);

// GET /api/amenity-bookings - All bookings with filters (Manager, Admin)
router.get('/', authorize('manager', 'admin'), amenityBookingController.getAllBookings);

// PATCH /api/amenity-bookings/:id/review - Approve / reject (Manager, Admin)
router.patch('/:id/review', authorize('manager', 'admin'), amenityBookingController.reviewBooking);

// PATCH /api/amenity-bookings/:id/complete - Mark completed after slot ended (Manager, Admin)
router.patch('/:id/complete', authorize('manager', 'admin'), amenityBookingController.completeBooking);

// GET /api/amenity-bookings/:id/refund-preview - Refund preview if cancelled now (owner or Manager/Admin)
router.get('/:id/refund-preview', authorize('resident', 'manager', 'admin'), amenityBookingController.getRefundPreview);

// PATCH /api/amenity-bookings/:id/cancel - Cancel with refund computation (owner or Manager/Admin)
router.patch('/:id/cancel', authorize('resident', 'manager', 'admin'), amenityBookingController.cancelBooking);

// POST /api/amenity-bookings/:id/mark-refunded - Mark pending refund as paid (Manager)
router.post('/:id/mark-refunded', authorize('manager'), amenityBookingController.markRefunded);

module.exports = router;
