const router = require('express').Router();
const LotEvent = require('../models/LotEvent');
const { auth } = require('../middleware/auth');

// GET /audit/events?lotId=&eventType=&page=&limit=
router.get('/events', auth, async (req, res) => {
  try {
    const { lotId, eventType, deviceId, page = 1, limit = 50 } = req.query;
    const filter = {};

    if (lotId) filter.lotId = lotId;
    if (eventType) filter.eventType = eventType;
    if (deviceId) filter.deviceId = deviceId;

    const events = await LotEvent.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('userId', 'name email role')
      .lean();

    const total = await LotEvent.countDocuments(filter);

    res.json({
      events,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
