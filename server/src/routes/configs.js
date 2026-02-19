const router = require('express').Router();
const ConfigVersion = require('../models/ConfigVersion');
const { auth } = require('../middleware/auth');

// GET /configs/rate-cards?version=&centerId=
router.get('/rate-cards', auth, async (req, res) => {
  try {
    const query = { type: 'rate_card', status: 'active' };
    if (req.query.centerId) query.centerId = req.query.centerId;
    if (req.query.version) query.version = { $gt: req.query.version };

    const configs = await ConfigVersion.find(query).sort({ publishedAt: -1 }).limit(1);
    res.json({ rateCards: configs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /configs/checklists?version=&centerId=
router.get('/checklists', auth, async (req, res) => {
  try {
    const query = { type: 'checklist', status: 'active' };
    if (req.query.centerId) query.centerId = req.query.centerId;
    if (req.query.version) query.version = { $gt: req.query.version };

    const configs = await ConfigVersion.find(query).sort({ publishedAt: -1 }).limit(1);
    res.json({ checklists: configs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /configs/all?centerId= - preload all configs for a center
router.get('/all', auth, async (req, res) => {
  try {
    const query = { status: 'active' };
    if (req.query.centerId) {
      query.$or = [{ centerId: req.query.centerId }, { centerId: null }];
    }

    const configs = await ConfigVersion.find(query).sort({ type: 1, publishedAt: -1 });

    const grouped = {};
    configs.forEach(c => {
      if (!grouped[c.type]) grouped[c.type] = c;
    });

    res.json({ configs: grouped });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
