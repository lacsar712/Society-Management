const express = require('express');
const router = express.Router();
const amenityController = require('../controllers/amenity.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// GET /api/amenities - List amenities (residents see active only; manager/admin can pass ?include_inactive=true)
router.get('/', amenityController.getAmenities);

// GET /api/amenities/:id/schedule - Daily schedule with slots & occupancy (must be declared before /:id)
router.get('/:id/schedule', amenityController.getAmenitySchedule);

// GET /api/amenities/:id - Get single amenity
router.get('/:id', amenityController.getAmenityById);

// POST /api/amenities - Create amenity (Manager only)
router.post('/', authorize('manager'), amenityController.createAmenity);

// PATCH /api/amenities/:id - Update amenity (Manager only)
router.patch('/:id', authorize('manager'), amenityController.updateAmenity);

module.exports = router;
