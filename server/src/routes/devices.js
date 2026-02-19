const router = require('express').Router();
const { body } = require('express-validator');
const Device = require('../models/Device');
const { auth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// POST /devices/register
router.post('/register', auth, [
  body('deviceId').notEmpty().trim(),
  body('deviceName').optional().trim(),
  body('platform').optional().trim(),
  body('appVersion').optional().trim(),
  validate
], async (req, res) => {
  try {
    const { deviceId, deviceName, platform, appVersion } = req.body;

    let device = await Device.findOne({ deviceId });

    if (device) {
      device.userId = req.userId;
      device.deviceName = deviceName || device.deviceName;
      device.platform = platform || device.platform;
      device.appVersion = appVersion || device.appVersion;
      device.lastSeenAt = new Date();
      device.status = 'active';
    } else {
      device = new Device({
        deviceId,
        userId: req.userId,
        deviceName,
        platform,
        appVersion,
        lastSeenAt: new Date()
      });
    }

    await device.save();
    res.json({ device });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
