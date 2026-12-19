const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: 100,
    },
    url: {
      type: String,
      required: [true, 'Service URL is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    criticality: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'medium',
    },
    // Optional specific HTTP status code. When null, any 2xx or 3xx response counts as healthy.
    expectedStatus: {
      type: Number,
      default: null,
      min: 100,
      max: 599,
    },
    checkIntervalSeconds: {
      type: Number,
      default: 60,
      min: 15,
      max: 3600,
    },
    timeoutMs: {
      type: Number,
      default: 5000,
      min: 1000,
      max: 30000,
    },
    degradedThresholdMs: {
      type: Number,
      default: 1500,
      min: 100,
      max: 30000,
    },
    failureThreshold: {
      type: Number,
      default: () => Number(process.env.DEFAULT_FAILURE_THRESHOLD) || 3,
      min: 1,
      max: 20,
    },
    monitoringEnabled: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['Online', 'Degraded', 'Offline', 'Unknown'],
      default: 'Unknown',
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastResponseTimeMs: {
      type: Number,
      default: null,
    },
    lastHttpStatus: {
      type: Number,
      default: null,
    },
    lastErrorMessage: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

serviceSchema.index({ monitoringEnabled: 1, lastCheckedAt: 1 });

module.exports = mongoose.model('Service', serviceSchema);
