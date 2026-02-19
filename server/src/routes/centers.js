const router = require('express').Router();
const Center = require('../models/Center');
const { auth } = require('../middleware/auth');

// GET /centers/me - get centers assigned to current user
router.get('/me', auth, async (req, res) => {
  try {
    let centers;
    if (req.user.role === 'admin') {
      centers = await Center.find({ status: 'active' });
    } else {
      centers = await Center.find({
        _id: { $in: req.user.assignedCenterIds },
        status: 'active'
      });
    }
    res.json({ centers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /centers/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const center = await Center.findById(req.params.id);
    if (!center) return res.status(404).json({ error: 'Center not found' });
    res.json({ center });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
