const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');

const router = express.Router();

// In-memory state ONLY for local development & live interview demonstrations
const demoState = {
  mode: 'online', // 'online' | 'degraded' | 'offline'
  updatedAt: new Date().toISOString(),
};

// Public health endpoint monitored by OpsPilot itself during demos
router.get('/', (req, res) => {
  if (demoState.mode === 'offline') {
    return res.status(503).json({
      demoOnly: true,
      mode: 'offline',
      message: 'Simulated 503 Service Unavailable (DEMO/TESTING ENDPOINT)',
      timestamp: new Date().toISOString(),
    });
  }

  if (demoState.mode === 'degraded') {
    return setTimeout(() => {
      res.status(200).json({
        demoOnly: true,
        mode: 'degraded',
        message: 'Simulated slow response (DEMO/TESTING ENDPOINT)',
        timestamp: new Date().toISOString(),
      });
    }, 1800);
  }

  return res.status(200).json({
    demoOnly: true,
    mode: 'online',
    message: 'Simulated healthy response (DEMO/TESTING ENDPOINT)',
    timestamp: new Date().toISOString(),
  });
});

// Status inspection (authenticated)
router.get('/status', authMiddleware, (req, res) => {
  const baseUrl =
    process.env.SERVER_BASE_URL || `http://localhost:${process.env.PORT || 5000}`;
  return res.json({
    demoOnly: true,
    notice: 'Development-only simulated endpoint for testing Online -> Offline -> Recovery.',
    mode: demoState.mode,
    updatedAt: demoState.updatedAt,
    targetUrl: `${baseUrl}/api/demo-target`,
  });
});

// Mode switcher (Admin only)
router.post('/mode', authMiddleware, requireRole('admin'), (req, res) => {
  const { mode } = req.body;
  if (!['online', 'degraded', 'offline'].includes(mode)) {
    return res.status(400).json({
      message: 'Demo mode must be one of: online, degraded, offline.',
    });
  }
  demoState.mode = mode;
  demoState.updatedAt = new Date().toISOString();
  return res.json({
    demoOnly: true,
    mode: demoState.mode,
    updatedAt: demoState.updatedAt,
    message: `Demo target switched to "${mode}".`,
  });
});

module.exports = router;
