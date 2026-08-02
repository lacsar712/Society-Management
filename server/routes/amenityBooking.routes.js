const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/amenityBooking.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All booking routes require authentication.
// NOTE: watchman is intentionally excluded from every booking route in this
// round. Role checks live here (not in pages) so scope can be widened later.
router.use(authenticate);

// POST /api/amenity-bookings - Create booking (resident + manager/admin for testing)
router.post('/', authorize('resident', 'manager', 'admin'), bookingController.createBooking);

// GET /api/amenity-bookings/mine - Current user's bookings
router.get('/mine', authorize('resident', 'manager', 'admin'), bookingController.getMyBookings);

// GET /api/amenity-bookings/today - Today's approved bookings (read-only)
// watchman is allowed here (read-only) but on no other booking route.
router.get('/today', authorize('watchman', 'manager', 'admin'), bookingController.getTodayBookings);

// GET /api/amenity-bookings - All bookings (manager, admin)
router.get('/', authorize('manager', 'admin'), bookingController.getAllBookings);

// GET /api/amenity-bookings/:id/refund-preview - Refund preview (owner or manager/admin)
router.get('/:id/refund-preview', authorize('resident', 'manager', 'admin'), bookingController.getRefundPreview);

// PATCH /api/amenity-bookings/:id/review - Approve/reject (manager, admin)
router.patch('/:id/review', authorize('manager', 'admin'), bookingController.reviewBooking);

// PATCH /api/amenity-bookings/:id/cancel - Cancel (owner or manager/admin)
router.patch('/:id/cancel', authorize('resident', 'manager', 'admin'), bookingController.cancelBooking);

// PATCH /api/amenity-bookings/:id/complete - Mark completed (manager, admin)
router.patch('/:id/complete', authorize('manager', 'admin'), bookingController.completeBooking);

// POST /api/amenity-bookings/:id/mark-refunded - Mark refunded (manager only)
router.post('/:id/mark-refunded', authorize('manager'), bookingController.markRefunded);

module.exports = router;
