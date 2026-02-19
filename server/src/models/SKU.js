const mongoose = require('mongoose');

const skuSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true },
  category: {
    type: String,
    enum: ['grain', 'flour_input', 'oilseed', 'pulse', 'spice', 'other'],
    required: true
  },
  unit: {
    type: String,
    enum: ['kg', 'quintal', 'ton', 'bag'],
    default: 'kg'
  },
  moistureRange: {
    min: { type: Number, default: 0 },
    max: { type: Number, default: 14 }
  },
  gradeOptions: [{
    type: String,
    enum: ['A', 'B', 'C', 'D']
  }],
  defaultRate: { type: Number, min: 0 },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, { timestamps: true });

module.exports = mongoose.model('SKU', skuSchema);
