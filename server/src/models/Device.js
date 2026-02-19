const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  centerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Center' },
  deviceName: { type: String, trim: true },
  platform: { type: String, trim: true },
  appVersion: { type: String, trim: true },
  lastSeenAt: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['active', 'inactive', 'blocked'],
    default: 'active'
  }
}, { timestamps: true });

module.exports = mongoose.model('Device', deviceSchema);
