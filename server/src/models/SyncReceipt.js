const mongoose = require('mongoose');

const syncReceiptSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  ackCursor: { type: String, required: true },
  processedEventIds: [{ type: String }],
  eventsCount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['success', 'partial', 'failed'],
    default: 'success'
  },
  errors: [{ eventId: String, error: String }]
}, { timestamps: true });

module.exports = mongoose.model('SyncReceipt', syncReceiptSchema);
