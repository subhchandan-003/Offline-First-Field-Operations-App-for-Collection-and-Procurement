const mongoose = require('mongoose');

const lotSchema = new mongoose.Schema({
  lotId: { type: String, required: true, unique: true },
  farmerId: { type: String, required: true, index: true },
  centerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Center', required: true, index: true },
  skuId: { type: mongoose.Schema.Types.ObjectId, ref: 'SKU' },
  skuName: { type: String, trim: true },
  intakeType: {
    type: String,
    enum: ['grain', 'flour_input', 'oilseed', 'pulse', 'spice', 'other'],
    default: 'grain'
  },
  shift: { type: String, trim: true },

  // Intake fields
  weight: { type: Number, required: true, min: 0 },
  numberOfBags: { type: Number, default: 1, min: 1 },
  grade: {
    type: String,
    enum: ['A', 'B', 'C', 'D', 'ungraded'],
    default: 'ungraded'
  },

  // Quality
  moisture: { type: Number, min: 0, max: 100 },
  moistureInRange: { type: Boolean },
  checklistResults: [{
    item: { type: String, required: true },
    answer: { type: Boolean },
    notes: String
  }],
  qualityScore: { type: Number, min: 0, max: 100 },

  // Hold
  holdRecommended: { type: Boolean, default: false },
  holdReasonCode: { type: String, trim: true },
  holdNotes: { type: String, trim: true },

  // Pricing
  ratePerUnit: { type: Number, min: 0 },
  totalValue: { type: Number, min: 0 },
  receiptNumber: { type: String, trim: true },
  rateCardVersion: { type: String },

  // Status tracking
  status: {
    type: String,
    enum: ['created', 'hold_recommended', 'submitted', 'synced', 'correction_pending', 'qa_reviewed', 'completed'],
    default: 'created'
  },
  syncStatus: {
    type: String,
    enum: ['draft', 'queued', 'syncing', 'synced', 'needs_correction'],
    default: 'draft'
  },

  // Evidence
  evidencePending: { type: Boolean, default: true },
  attachmentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' }],

  // Provenance
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deviceId: { type: String },
  clientCreatedAt: { type: Date },

  // Correction history
  corrections: [{
    requestedAt: Date,
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    field: String,
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed,
    reason: String,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    }
  }]
}, { timestamps: true });

lotSchema.index({ centerId: 1, createdAt: -1 });
lotSchema.index({ farmerId: 1, createdAt: -1 });
lotSchema.index({ status: 1 });
lotSchema.index({ syncStatus: 1 });

module.exports = mongoose.model('Lot', lotSchema);
