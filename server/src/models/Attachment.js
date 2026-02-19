const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema({
  attachmentId: { type: String, required: true, unique: true },
  lotId: { type: String, required: true, index: true },
  type: {
    type: String,
    enum: ['lot_tag', 'receipt', 'grain_sample', 'farmer_photo', 'other'],
    required: true
  },
  filename: { type: String, required: true },
  originalName: { type: String },
  mimeType: { type: String },
  size: { type: Number },
  storageKey: { type: String },
  hash: { type: String },
  uploadStatus: {
    type: String,
    enum: ['pending', 'uploading', 'uploaded', 'failed'],
    default: 'pending'
  },
  uploadUrl: { type: String },
  deviceId: { type: String },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

attachmentSchema.index({ lotId: 1, type: 1 });

module.exports = mongoose.model('Attachment', attachmentSchema);
