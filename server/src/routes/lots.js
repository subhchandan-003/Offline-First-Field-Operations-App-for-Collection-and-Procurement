const router = require('express').Router();
const { body, query } = require('express-validator');
const Lot = require('../models/Lot');
const LotEvent = require('../models/LotEvent');
const { auth, requireCenterAccess } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// POST /lots - direct lot creation (online path)
router.post('/', auth, [
  body('lotId').notEmpty(),
  body('farmerId').notEmpty(),
  body('centerId').notEmpty(),
  body('weight').isNumeric(),
  validate
], async (req, res) => {
  try {
    const existing = await Lot.findOne({ lotId: req.body.lotId });
    if (existing) return res.json({ lot: existing, created: false });

    const lot = await Lot.create({
      ...req.body,
      createdBy: req.userId,
      syncStatus: 'synced'
    });

    res.status(201).json({ lot, created: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /lots?centerId=&status=&farmerId=&skuId=&shift=&date=&page=&limit=
router.get('/', auth, async (req, res) => {
  try {
    const {
      centerId, status, syncStatus, farmerId, skuId, shift, search,
      startDate, endDate, page = 1, limit = 25
    } = req.query;

    const filter = {};
    if (centerId) filter.centerId = centerId;
    if (status) filter.status = status;
    if (syncStatus) filter.syncStatus = syncStatus;
    if (farmerId) filter.farmerId = farmerId;
    if (skuId) filter.skuId = skuId;
    if (shift) filter.shift = shift;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate + 'T23:59:59.999Z');
    }

    if (search) {
      filter.$or = [
        { lotId: { $regex: search, $options: 'i' } },
        { farmerId: { $regex: search, $options: 'i' } }
      ];
    }

    // Role-based filtering
    if (req.user.role !== 'admin') {
      filter.centerId = { $in: req.user.assignedCenterIds };
    }

    const lots = await Lot.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('skuId', 'name code')
      .populate('centerId', 'code name')
      .lean();

    const total = await Lot.countDocuments(filter);

    res.json({
      lots,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /lots/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const lot = await Lot.findOne({
      $or: [{ _id: req.params.id }, { lotId: req.params.id }]
    })
      .populate('skuId', 'name code category unit moistureRange')
      .populate('centerId', 'code name location')
      .populate('createdBy', 'name email role')
      .populate('attachmentIds');

    if (!lot) return res.status(404).json({ error: 'Lot not found' });

    // Get lot events timeline
    const events = await LotEvent.find({ lotId: lot.lotId })
      .sort({ createdAt: 1 })
      .lean();

    res.json({ lot, events });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /lots/:id/correction-request
router.post('/:id/correction-request', auth, [
  body('field').notEmpty(),
  body('newValue').notEmpty(),
  body('reason').notEmpty(),
  validate
], async (req, res) => {
  try {
    const lot = await Lot.findOne({
      $or: [{ _id: req.params.id }, { lotId: req.params.id }]
    });

    if (!lot) return res.status(404).json({ error: 'Lot not found' });

    const { field, newValue, reason } = req.body;

    lot.corrections.push({
      requestedAt: new Date(),
      requestedBy: req.userId,
      field,
      oldValue: lot[field],
      newValue,
      reason,
      status: 'pending'
    });
    lot.status = 'correction_pending';

    await lot.save();

    // Also record as event
    await LotEvent.create({
      eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      lotId: lot.lotId,
      eventType: 'LOT_CORRECTION_REQUESTED',
      payload: { field, oldValue: lot[field], newValue, reason },
      userId: req.userId
    });

    res.json({ lot, message: 'Correction request submitted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
