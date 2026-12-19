const mongoose = require('mongoose');

const healthCheckSchema = new mongoose.Schema({
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true,
  },
  status: {
    type: String,
    enum: ['Online', 'Degraded', 'Offline'],
    required: true,
  },
  httpStatus: {
    type: Number,
    default: null,
  },
  responseTimeMs: {
    type: Number,
    required: true,
  },
  success: {
    type: Boolean,
    required: true,
  },
  errorMessage: {
    type: String,
    default: null,
  },
  checkedAt: {
    type: Date,
    default: Date.now,
  },
});

healthCheckSchema.index({ service: 1, checkedAt: -1 });
// Automatically expire raw check logs after 14 days so MongoDB Atlas free tier stays small
healthCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 14 });

module.exports = mongoose.model('HealthCheck', healthCheckSchema);
