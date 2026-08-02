const express = require('express');
const router = express.Router();
const amenityController = require('../controllers/amenity.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// GET /api/amenities - List amenities (active only; ?include_inactive=true for manager/admin)
router.get('/', amenityController.getAmenities);

// POST /api/amenities - Create amenity (Manager only)
router.post('/', authorize('manager'), amenityController.createAmenity);

// GET /api/amenities/:id - Get amenity details
router.get('/:id', amenityController.getAmenityById);

// GET /api/amenities/:id/schedule?date=YYYY-MM-DD - Day schedule with occupancy
router.get('/:id/schedule', amenityController.getAmenitySchedule);

// PATCH /api/amenities/:id - Update amenity (Manager only)
router.patch('/:id', authorize('manager'), amenityController.updateAmenity);

module.exports = router;
