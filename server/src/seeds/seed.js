require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Center = require('../models/Center');
const SKU = require('../models/SKU');
const ConfigVersion = require('../models/ConfigVersion');

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB for seeding');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      Center.deleteMany({}),
      SKU.deleteMany({}),
      ConfigVersion.deleteMany({})
    ]);

    // Create centers
    const centers = await Center.insertMany([
      {
        code: 'MH01',
        name: 'Maharashtra Collection Center 1',
        location: { village: 'Nashik', district: 'Nashik', state: 'Maharashtra', coordinates: { lat: 19.9975, lng: 73.7898 } },
        contactPhone: '9876543210',
        storageCapacity: 5000,
        currentUtilization: 1200,
        shifts: [
          { name: 'Morning', startTime: '06:00', endTime: '14:00' },
          { name: 'Evening', startTime: '14:00', endTime: '22:00' }
        ],
        procurementModes: ['grain', 'pulse', 'oilseed'],
        status: 'active'
      },
      {
        code: 'KA01',
        name: 'Karnataka Collection Center 1',
        location: { village: 'Hubli', district: 'Dharwad', state: 'Karnataka', coordinates: { lat: 15.3647, lng: 75.1240 } },
        contactPhone: '9876543211',
        storageCapacity: 3000,
        currentUtilization: 800,
        shifts: [
          { name: 'Morning', startTime: '07:00', endTime: '15:00' },
          { name: 'Evening', startTime: '15:00', endTime: '23:00' }
        ],
        procurementModes: ['grain', 'spice'],
        status: 'active'
      },
      {
        code: 'RJ01',
        name: 'Rajasthan Collection Center 1',
        location: { village: 'Jodhpur', district: 'Jodhpur', state: 'Rajasthan', coordinates: { lat: 26.2389, lng: 73.0243 } },
        contactPhone: '9876543212',
        storageCapacity: 4000,
        currentUtilization: 500,
        shifts: [
          { name: 'Day', startTime: '08:00', endTime: '20:00' }
        ],
        procurementModes: ['grain', 'pulse', 'spice'],
        status: 'active'
      }
    ]);

    console.log(`Created ${centers.length} centers`);

    // Create users
    const users = await User.create([
      {
        name: 'Master Admin',
        email: 'master@test.org',
        phone: '9000000000',
        password: 'test@123',
        role: 'admin',
        assignedCenterIds: centers.map(c => c._id),
        status: 'active'
      },
      {
        name: 'Admin User',
        email: 'admin@fieldops.com',
        phone: '9000000001',
        password: 'admin123',
        role: 'admin',
        assignedCenterIds: centers.map(c => c._id),
        status: 'active'
      },
      {
        name: 'Supervisor One',
        email: 'supervisor@fieldops.com',
        phone: '9000000002',
        password: 'super123',
        role: 'supervisor',
        assignedCenterIds: [centers[0]._id, centers[1]._id],
        status: 'active'
      },
      {
        name: 'Operator Ravi',
        email: 'ravi@fieldops.com',
        phone: '9000000003',
        password: 'oper123',
        role: 'operator',
        assignedCenterIds: [centers[0]._id],
        status: 'active'
      },
      {
        name: 'Operator Priya',
        email: 'priya@fieldops.com',
        phone: '9000000004',
        password: 'oper123',
        role: 'operator',
        assignedCenterIds: [centers[1]._id],
        status: 'active'
      },
      {
        name: 'Operator Suresh',
        email: 'suresh@fieldops.com',
        phone: '9000000005',
        password: 'oper123',
        role: 'operator',
        assignedCenterIds: [centers[2]._id],
        status: 'active'
      }
    ]);

    console.log(`Created ${users.length} users`);

    // Create SKUs
    const skus = await SKU.insertMany([
      { name: 'Wheat (Grade A)', code: 'WHT-A', category: 'grain', unit: 'quintal', moistureRange: { min: 0, max: 12 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 2275 },
      { name: 'Wheat (Grade B)', code: 'WHT-B', category: 'grain', unit: 'quintal', moistureRange: { min: 0, max: 14 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 2100 },
      { name: 'Rice Paddy', code: 'RCE-P', category: 'grain', unit: 'quintal', moistureRange: { min: 0, max: 14 }, gradeOptions: ['A', 'B', 'C', 'D'], defaultRate: 2183 },
      { name: 'Mustard Seed', code: 'MSD-1', category: 'oilseed', unit: 'quintal', moistureRange: { min: 0, max: 8 }, gradeOptions: ['A', 'B'], defaultRate: 5450 },
      { name: 'Chana Dal', code: 'CHN-D', category: 'pulse', unit: 'quintal', moistureRange: { min: 0, max: 10 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 5230 },
      { name: 'Moong Dal', code: 'MNG-D', category: 'pulse', unit: 'quintal', moistureRange: { min: 0, max: 10 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 7275 },
      { name: 'Turmeric', code: 'TRM-1', category: 'spice', unit: 'quintal', moistureRange: { min: 0, max: 10 }, gradeOptions: ['A', 'B'], defaultRate: 8200 },
      { name: 'Red Chilli', code: 'RCH-1', category: 'spice', unit: 'quintal', moistureRange: { min: 0, max: 12 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 14000 },
      { name: 'Soybean', code: 'SOY-1', category: 'oilseed', unit: 'quintal', moistureRange: { min: 0, max: 10 }, gradeOptions: ['A', 'B'], defaultRate: 4600 },
      { name: 'Bajra (Pearl Millet)', code: 'BJR-1', category: 'grain', unit: 'quintal', moistureRange: { min: 0, max: 12 }, gradeOptions: ['A', 'B', 'C'], defaultRate: 2500 }
    ]);

    console.log(`Created ${skus.length} SKUs`);

    // Create config versions
    const configs = await ConfigVersion.insertMany([
      {
        type: 'checklist',
        version: '1.0',
        payload: {
          items: [
            { id: 'dryness', label: 'Is the grain adequately dry?', critical: true },
            { id: 'cleanliness', label: 'Is the lot free from foreign matter?', critical: true },
            { id: 'contamination', label: 'Is there no visible contamination or pest damage?', critical: true },
            { id: 'bag_condition', label: 'Are storage bags in good condition?', critical: false },
            { id: 'odor', label: 'Is the lot free from unusual odor?', critical: false },
            { id: 'color', label: 'Is the color consistent with expected quality?', critical: false }
          ]
        },
        publishedAt: new Date(),
        status: 'active'
      },
      {
        type: 'rate_card',
        version: '1.0',
        centerId: centers[0]._id,
        payload: {
          effectiveDate: new Date().toISOString().split('T')[0],
          rates: skus.map(sku => ({
            skuId: sku._id.toString(),
            skuCode: sku.code,
            skuName: sku.name,
            ratePerUnit: sku.defaultRate,
            unit: sku.unit,
            gradeAdjustments: { A: 1.0, B: 0.95, C: 0.90, D: 0.80 }
          }))
        },
        publishedAt: new Date(),
        status: 'active'
      },
      {
        type: 'rate_card',
        version: '1.0',
        centerId: centers[1]._id,
        payload: {
          effectiveDate: new Date().toISOString().split('T')[0],
          rates: skus.map(sku => ({
            skuId: sku._id.toString(),
            skuCode: sku.code,
            skuName: sku.name,
            ratePerUnit: sku.defaultRate,
            unit: sku.unit,
            gradeAdjustments: { A: 1.0, B: 0.95, C: 0.90, D: 0.80 }
          }))
        },
        publishedAt: new Date(),
        status: 'active'
      },
      {
        type: 'sku_catalog',
        version: '1.0',
        payload: {
          skus: skus.map(s => ({
            _id: s._id.toString(),
            name: s.name,
            code: s.code,
            category: s.category,
            unit: s.unit,
            moistureRange: s.moistureRange,
            gradeOptions: s.gradeOptions,
            defaultRate: s.defaultRate
          }))
        },
        publishedAt: new Date(),
        status: 'active'
      }
    ]);

    console.log(`Created ${configs.length} config versions`);
    console.log('\n--- Seed Complete ---');
    console.log('Login credentials:');
    console.log('  Admin:      admin@fieldops.com / admin123');
    console.log('  Supervisor: supervisor@fieldops.com / super123');
    console.log('  Operators:  ravi@fieldops.com / oper123');
    console.log('              priya@fieldops.com / oper123');
    console.log('              suresh@fieldops.com / oper123');

    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seed();
