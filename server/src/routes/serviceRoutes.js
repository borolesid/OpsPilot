const express = require('express');
const {
  listServices,
  getServiceById,
  createService,
  updateService,
  toggleService,
  deleteService,
  getServiceChecks,
  checkNow,
} = require('../controllers/serviceController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', listServices);
router.get('/:id', getServiceById);
router.get('/:id/checks', getServiceChecks);

// Admin-only service management routes
router.post('/', requireRole('admin'), createService);
router.put('/:id', requireRole('admin'), updateService);
router.patch('/:id/toggle', requireRole('admin'), toggleService);
router.delete('/:id', requireRole('admin'), deleteService);
router.post('/:id/check-now', requireRole('admin'), checkNow);

module.exports = router;
