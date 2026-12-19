const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    message: { type: String, required: true },
    by: { type: String, default: 'System Monitor' },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const aiAnalysisSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ['gemini', 'fallback'], required: true },
    label: { type: String, required: true },
    modelOrReason: { type: String, default: '' },
    summary: { type: String, default: '' },
    possibleCauses: [{ type: String }],
    troubleshootingSteps: [{ type: String }],
    recommendedSolutions: [{ type: String }],
    analyzedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentCode: {
      type: String,
      required: true,
      unique: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    errorMessage: {
      type: String,
      default: '',
    },
    httpStatus: {
      type: Number,
      default: null,
    },
    severity: {
      type: String,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Resolved', 'Closed'],
      default: 'Open',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    occurrenceCount: {
      type: Number,
      default: 1,
    },
    lastDetectedAt: {
      type: Date,
      default: Date.now,
    },
    serviceRecovered: {
      type: Boolean,
      default: false,
    },
    recoveredAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolution: {
      type: String,
      default: '',
      maxlength: 3000,
    },
    notes: [noteSchema],
    history: [historySchema],
    aiAnalysis: {
      type: aiAnalysisSchema,
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ service: 1, status: 1 });
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ assignedTo: 1, status: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
