const mongoose = require('mongoose');

const lotEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  lotId: { type: String, required: true, index: true },
  eventType: {
    type: String,
    required: true,
    enum: [
      'LOT_CREATED',
      'QUALITY_CAPTURED',
      'EVIDENCE_ATTACHED',
      'LOT_FINALIZED',
      'LOT_CORRECTION_REQUESTED',
      'LOT_CORRECTION_APPROVED',
      'LOT_CORRECTION_REJECTED',
      'LOT_STATUS_CHANGED',
      'LOT_QA_REVIEWED'
    ]
  },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  deviceId: { type: String },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  clientCreatedAt: { type: Date },
  processedAt: { type: Date, default: Date.now }
}, { timestamps: true });

lotEventSchema.index({ lotId: 1, createdAt: 1 });
lotEventSchema.index({ eventId: 1 });

module.exports = mongoose.model('LotEvent', lotEventSchema);
