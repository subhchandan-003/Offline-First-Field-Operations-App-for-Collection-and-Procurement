const router = require('express').Router();
const { body, query } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const Farmer = require('../models/Farmer');
const { auth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// POST /farmers
router.post('/', auth, [
  body('name').notEmpty().trim(),
  body('farmerId').optional().trim(),
  body('phone').optional().trim(),
  body('village').optional().trim(),
  validate
], async (req, res) => {
  try {
    const { farmerId, name, phone, village, localId, district, centerId, deviceId: clientDeviceId } = req.body;

    const resolvedFarmerId = farmerId || `F-${Date.now()}-${uuidv4().slice(0, 6)}`;

    // Check if farmer already exists
    const existing = await Farmer.findOne({ farmerId: resolvedFarmerId });
    if (existing) {
      return res.json({ farmer: existing, created: false });
    }

    const farmer = await Farmer.create({
      farmerId: resolvedFarmerId,
      name,
      phone,
      village,
      district,
      localId,
      centerTags: centerId ? [centerId] : [],
      createdByDevice: clientDeviceId || 'server'
    });

    res.status(201).json({ farmer, created: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /farmers/search?q=&centerId=
router.get('/search', auth, async (req, res) => {
  try {
    const { q, centerId, page = 1, limit = 20 } = req.query;

    if (!q || q.length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters' });
    }

    const searchQuery = {
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { farmerId: { $regex: q, $options: 'i' } },
        { localId: { $regex: q, $options: 'i' } }
      ]
    };

    if (centerId) {
      searchQuery.centerTags = centerId;
    }

    const farmers = await Farmer.find(searchQuery)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Farmer.countDocuments(searchQuery);

    res.json({ farmers, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /farmers/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const farmer = await Farmer.findOne({
      $or: [{ _id: req.params.id }, { farmerId: req.params.id }]
    });
    if (!farmer) return res.status(404).json({ error: 'Farmer not found' });
    res.json({ farmer });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
