const mongoose = require('mongoose');

const configVersionSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['checklist', 'rate_card', 'sku_catalog']
  },
  version: { type: String, required: true },
  centerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Center' },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  publishedAt: { type: Date, default: Date.now },
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: {
    type: String,
    enum: ['draft', 'active', 'archived'],
    default: 'active'
  }
}, { timestamps: true });

configVersionSchema.index({ type: 1, version: 1 });
configVersionSchema.index({ type: 1, centerId: 1, status: 1 });

module.exports = mongoose.model('ConfigVersion', configVersionSchema);
