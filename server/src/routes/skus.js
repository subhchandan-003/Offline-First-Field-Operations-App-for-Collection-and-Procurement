const router = require('express').Router();
const SKU = require('../models/SKU');
const { auth } = require('../middleware/auth');

// GET /skus
router.get('/', auth, async (req, res) => {
  try {
    const query = { status: 'active' };
    if (req.query.category) query.category = req.query.category;

    const skus = await SKU.find(query).sort({ name: 1 });
    res.json({ skus });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /skus/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const sku = await SKU.findById(req.params.id);
    if (!sku) return res.status(404).json({ error: 'SKU not found' });
    res.json({ sku });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
