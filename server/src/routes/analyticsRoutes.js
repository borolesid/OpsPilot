const express = require('express');
const { getOverview, getTrends } = require('../controllers/analyticsController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);
router.get('/overview', getOverview);
router.get('/trends', getTrends);

module.exports = router;
