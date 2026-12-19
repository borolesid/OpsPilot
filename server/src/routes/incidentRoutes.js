const express = require('express');
const {
  listIncidents,
  getIncidentById,
  assignIncident,
  updateStatus,
  updateSeverity,
  addNote,
  updateResolution,
} = require('../controllers/incidentController');
const { analyzeIncident } = require('../controllers/aiController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', listIncidents);
router.get('/:id', getIncidentById);
router.patch('/:id/assign', requireRole('admin'), assignIncident);
router.patch('/:id/status', updateStatus);
router.patch('/:id/severity', updateSeverity);
router.post('/:id/notes', addNote);
router.patch('/:id/resolution', updateResolution);
router.post('/:id/analyze', analyzeIncident);

module.exports = router;
