const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/amenityBooking.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Resident / Manager / Admin may create bookings; watchman is excluded for now.
// POST /api/amenity-bookings
router.post(
  '/',
  authorize('resident', 'manager', 'admin'),
  bookingController.createBooking
);

// GET /api/amenity-bookings/mine - Current user's own bookings
router.get('/mine', bookingController.getMyBookings);

// GET /api/amenity-bookings/today - Today's approved bookings (watchman, manager, admin)
// Must be declared before /:id so "today" is not interpreted as an id.
router.get(
  '/today',
  authorize('watchman', 'manager', 'admin'),
  bookingController.getTodayBookings
);

// GET /api/amenity-bookings - Admin/Manager list all bookings
router.get(
  '/',
  authorize('manager', 'admin'),
  bookingController.getAllBookings
);

// --- Per-resource sub-routes (must be before GET /:id) ---

// GET /api/amenity-bookings/:id/refund-preview - Refund preview without mutating
router.get('/:id/refund-preview', bookingController.getRefundPreview);

// POST /api/amenity-bookings/:id/mark-refunded - Manager only
router.post(
  '/:id/mark-refunded',
  authorize('manager'),
  bookingController.markRefunded
);

// PATCH /api/amenity-bookings/:id/complete - Manager / Admin
router.patch(
  '/:id/complete',
  authorize('manager', 'admin'),
  bookingController.completeBooking
);

// PATCH /api/amenity-bookings/:id/review - Approve / reject (Manager, Admin)
router.patch(
  '/:id/review',
  authorize('manager', 'admin'),
  bookingController.reviewBooking
);

// PATCH /api/amenity-bookings/:id/cancel - Cancel (owner or staff)
router.patch('/:id/cancel', bookingController.cancelBooking);

// GET /api/amenity-bookings/:id - Booking details (owner or staff)
router.get('/:id', bookingController.getBookingById);

module.exports = router;
