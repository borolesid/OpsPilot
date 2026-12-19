const express = require('express');
const { listArticles, createArticle } = require('../controllers/kbController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authMiddleware);
router.get('/', listArticles);
router.post('/', requireRole('admin'), createArticle);

module.exports = router;
