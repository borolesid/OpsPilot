const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const kbRoutes = require('./routes/kbRoutes');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Public server liveness endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'OpsPilot API',
    environment: process.env.NODE_ENV || 'development',
    demoTargetEnabled: process.env.NODE_ENV !== 'production',
    timestamp: new Date().toISOString(),
  });
});

// Core application routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/kb', kbRoutes);

// Development-only demo/testing target for simulating Online -> Offline -> Recovery
if (process.env.NODE_ENV !== 'production') {
  const demoTargetRoutes = require('./routes/demoTargetRoutes');
  app.use('/api/demo-target', demoTargetRoutes);
}

// 404 handler for unknown API routes
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized error handler
app.use(errorMiddleware);

module.exports = app;
