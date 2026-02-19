const mongoose = require('mongoose');

const centerSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  location: {
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    coordinates: {
      lat: Number,
      lng: Number
    }
  },
  contactPhone: { type: String, trim: true },
  storageCapacity: { type: Number, default: 0 },
  currentUtilization: { type: Number, default: 0 },
  operatingHours: {
    start: { type: String, default: '08:00' },
    end: { type: String, default: '18:00' }
  },
  shifts: [{
    name: { type: String, trim: true },
    startTime: String,
    endTime: String
  }],
  procurementModes: [{
    type: String,
    enum: ['grain', 'flour_input', 'oilseed', 'pulse', 'spice', 'other']
  }],
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance'],
    default: 'active'
  },
  governanceSettings: {
    requireMoistureReading: { type: Boolean, default: true },
    requirePhotoEvidence: { type: Boolean, default: true },
    allowSupervisorOverride: { type: Boolean, default: true },
    maxHoldPercentage: { type: Number, default: 20 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Center', centerSchema);
