const express = require('express');
const router = express.Router();
const amenityController = require('../controllers/amenity.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// GET /api/amenities - List amenities
router.get('/', amenityController.getAmenities);

// GET /api/amenities/:id/availability - Get available slots for a date
router.get('/:id/availability', amenityController.getAmenityAvailability);

// GET /api/amenities/:id/schedule - Full daily schedule (occupied + remaining by slot)
router.get('/:id/schedule', amenityController.getAmenitySchedule);

// GET /api/amenities/:id - Get single amenity
router.get('/:id', amenityController.getAmenityById);

// POST /api/amenities - Create amenity (Manager only)
router.post('/', authorize('manager'), amenityController.createAmenity);

// PATCH /api/amenities/:id - Update amenity (Manager only)
router.patch('/:id', authorize('manager'), amenityController.updateAmenity);

module.exports = router;
