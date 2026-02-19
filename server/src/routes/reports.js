const router = require('express').Router();
const Lot = require('../models/Lot');
const Farmer = require('../models/Farmer');
const { auth, requireRole } = require('../middleware/auth');

// GET /reports/daily?centerId=&date=
router.get('/daily', auth, async (req, res) => {
  try {
    const { centerId, date } = req.query;

    if (!centerId || !date) {
      return res.status(400).json({ error: 'centerId and date are required' });
    }

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const filter = {
      centerId,
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    };

    const lots = await Lot.find(filter).lean();

    const summary = {
      centerId,
      date,
      totalLots: lots.length,
      totalWeight: lots.reduce((sum, l) => sum + (l.weight || 0), 0),
      totalValue: lots.reduce((sum, l) => sum + (l.totalValue || 0), 0),
      totalBags: lots.reduce((sum, l) => sum + (l.numberOfBags || 0), 0),
      holdRecommended: lots.filter(l => l.holdRecommended).length,
      synced: lots.filter(l => l.syncStatus === 'synced').length,
      pendingSync: lots.filter(l => l.syncStatus !== 'synced').length,
      avgMoisture: lots.filter(l => l.moisture != null).length > 0
        ? (lots.filter(l => l.moisture != null).reduce((sum, l) => sum + l.moisture, 0) / lots.filter(l => l.moisture != null).length).toFixed(1)
        : null,
      evidencePending: lots.filter(l => l.evidencePending).length,
      byStatus: {},
      byGrade: {},
      bySKU: {},
      uniqueFarmers: [...new Set(lots.map(l => l.farmerId))].length
    };

    // Breakdown by status
    lots.forEach(l => {
      summary.byStatus[l.status] = (summary.byStatus[l.status] || 0) + 1;
      summary.byGrade[l.grade] = (summary.byGrade[l.grade] || 0) + 1;
      const skuKey = l.skuName || 'unknown';
      if (!summary.bySKU[skuKey]) summary.bySKU[skuKey] = { count: 0, weight: 0, value: 0 };
      summary.bySKU[skuKey].count++;
      summary.bySKU[skuKey].weight += l.weight || 0;
      summary.bySKU[skuKey].value += l.totalValue || 0;
    });

    res.json({ summary, lots });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /reports/operator-performance?centerId=&startDate=&endDate=
router.get('/operator-performance', auth, requireRole('supervisor', 'admin'), async (req, res) => {
  try {
    const { centerId, startDate, endDate } = req.query;
    const filter = {};
    if (centerId) filter.centerId = centerId;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate + 'T23:59:59.999Z');
    }

    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: '$createdBy',
          totalLots: { $sum: 1 },
          totalWeight: { $sum: '$weight' },
          totalValue: { $sum: '$totalValue' },
          holdsRecommended: { $sum: { $cond: ['$holdRecommended', 1, 0] } },
          avgMoisture: { $avg: '$moisture' },
          missingMoisture: { $sum: { $cond: [{ $eq: ['$moisture', null] }, 1, 0] } },
          missingEvidence: { $sum: { $cond: ['$evidencePending', 1, 0] } }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'operator'
        }
      },
      { $unwind: { path: '$operator', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          operatorName: '$operator.name',
          operatorEmail: '$operator.email',
          totalLots: 1,
          totalWeight: 1,
          totalValue: 1,
          holdsRecommended: 1,
          avgMoisture: { $round: ['$avgMoisture', 1] },
          missingMoisture: 1,
          missingEvidence: 1,
          holdRate: {
            $cond: [
              { $gt: ['$totalLots', 0] },
              { $round: [{ $multiply: [{ $divide: ['$holdsRecommended', '$totalLots'] }, 100] }, 1] },
              0
            ]
          }
        }
      }
    ];

    const performance = await Lot.aggregate(pipeline);

    res.json({ performance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
