const mongoose = require('mongoose');

const farmerSchema = new mongoose.Schema({
  farmerId: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, index: true },
  localId: { type: String, trim: true },
  village: { type: String, trim: true },
  district: { type: String, trim: true },
  photoUrl: { type: String },
  centerTags: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Center' }],
  totalLots: { type: Number, default: 0 },
  totalQuantity: { type: Number, default: 0 },
  lastTransactionAt: Date,
  createdByDevice: { type: String },
  status: {
    type: String,
    enum: ['active', 'inactive', 'verified', 'unverified'],
    default: 'unverified'
  }
}, { timestamps: true });

farmerSchema.index({ phone: 1, centerTags: 1 });
farmerSchema.index({ name: 'text', village: 'text' });

module.exports = mongoose.model('Farmer', farmerSchema);
