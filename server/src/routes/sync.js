const router = require('express').Router();
const { body } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const Lot = require('../models/Lot');
const LotEvent = require('../models/LotEvent');
const Farmer = require('../models/Farmer');
const Attachment = require('../models/Attachment');
const SyncReceipt = require('../models/SyncReceipt');
const ConfigVersion = require('../models/ConfigVersion');
const { auth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// POST /sync/upload-events
router.post('/upload-events', auth, [
  body('deviceId').notEmpty(),
  body('events').isArray({ min: 1 }),
  body('clientTime').optional().isISO8601(),
  validate
], async (req, res) => {
  try {
    const { deviceId, events, clientTime, lastAckCursor } = req.body;
    const processedIds = [];
    const errors = [];
    const acknowledgements = [];

    for (const event of events) {
      try {
        // Idempotency check
        const existing = await LotEvent.findOne({ eventId: event.eventId });
        if (existing) {
          processedIds.push(event.eventId);
          acknowledgements.push({
            eventId: event.eventId,
            status: 'already_processed'
          });
          continue;
        }

        // Process event by type
        const result = await processEvent(event, req.userId, deviceId);

        // Save the event
        await LotEvent.create({
          eventId: event.eventId,
          lotId: event.lotId,
          eventType: event.eventType,
          payload: event.payload,
          deviceId,
          userId: req.userId,
          clientCreatedAt: event.clientCreatedAt
        });

        processedIds.push(event.eventId);
        acknowledgements.push({
          eventId: event.eventId,
          status: 'processed',
          result
        });
      } catch (eventError) {
        errors.push({
          eventId: event.eventId,
          error: eventError.message
        });
      }
    }

    // Create sync receipt
    const ackCursor = uuidv4();
    await SyncReceipt.create({
      deviceId,
      userId: req.userId,
      ackCursor,
      processedEventIds: processedIds,
      eventsCount: processedIds.length,
      status: errors.length > 0 ? 'partial' : 'success',
      errors
    });

    res.json({
      ackCursor,
      processed: processedIds.length,
      failed: errors.length,
      acknowledgements,
      errors
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /sync/pull-updates?cursor=&centerId=
router.get('/pull-updates', auth, async (req, res) => {
  try {
    const { cursor, centerId } = req.query;

    let updates = {};
    let lastReceipt = null;

    if (cursor) {
      lastReceipt = await SyncReceipt.findOne({ ackCursor: cursor });
    }

    const since = lastReceipt ? lastReceipt.createdAt : new Date(0);

    // Get updated lots
    const lotsQuery = { updatedAt: { $gt: since } };
    if (centerId) lotsQuery.centerId = centerId;
    const updatedLots = await Lot.find(lotsQuery)
      .sort({ updatedAt: 1 })
      .limit(100)
      .lean();

    // Get updated farmers
    const farmersQuery = { updatedAt: { $gt: since } };
    const updatedFarmers = await Farmer.find(farmersQuery)
      .sort({ updatedAt: 1 })
      .limit(100)
      .lean();

    // Check for config updates
    const configUpdates = await ConfigVersion.find({
      status: 'active',
      publishedAt: { $gt: since }
    }).lean();

    // Lot events for lots server might have changed
    const serverEvents = await LotEvent.find({
      createdAt: { $gt: since },
      eventType: { $in: ['LOT_STATUS_CHANGED', 'LOT_QA_REVIEWED', 'LOT_CORRECTION_APPROVED', 'LOT_CORRECTION_REJECTED'] }
    }).sort({ createdAt: 1 }).limit(100).lean();

    const newCursor = uuidv4();

    res.json({
      cursor: newCursor,
      updates: {
        lots: updatedLots,
        farmers: updatedFarmers,
        configs: configUpdates,
        events: serverEvents
      },
      hasMore: updatedLots.length === 100 || updatedFarmers.length === 100
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Event processor
async function processEvent(event, userId, deviceId) {
  const { eventType, payload, lotId } = event;

  switch (eventType) {
    case 'LOT_CREATED': {
      // Check if lot already exists (idempotent)
      let lot = await Lot.findOne({ lotId });
      if (lot) return { lotId, status: 'already_exists' };

      // Create or find farmer
      if (payload.farmer && payload.farmer.farmerId) {
        let farmer = await Farmer.findOne({ farmerId: payload.farmer.farmerId });
        if (!farmer) {
          farmer = await Farmer.create({
            farmerId: payload.farmer.farmerId,
            name: payload.farmer.name,
            phone: payload.farmer.phone,
            village: payload.farmer.village,
            localId: payload.farmer.localId,
            centerTags: payload.centerId ? [payload.centerId] : [],
            createdByDevice: deviceId
          });
        }
      }

      lot = await Lot.create({
        lotId,
        farmerId: payload.farmerId,
        centerId: payload.centerId,
        skuId: payload.skuId,
        skuName: payload.skuName,
        intakeType: payload.intakeType || 'grain',
        shift: payload.shift,
        weight: payload.weight,
        numberOfBags: payload.numberOfBags || 1,
        grade: payload.grade || 'ungraded',
        status: 'created',
        syncStatus: 'synced',
        createdBy: userId,
        deviceId,
        clientCreatedAt: event.clientCreatedAt
      });

      return { lotId, status: 'created' };
    }

    case 'QUALITY_CAPTURED': {
      const lot = await Lot.findOne({ lotId });
      if (!lot) throw new Error(`Lot ${lotId} not found`);

      lot.moisture = payload.moisture;
      lot.moistureInRange = payload.moistureInRange;
      lot.checklistResults = payload.checklistResults || [];
      lot.qualityScore = payload.qualityScore;

      if (payload.holdRecommended) {
        lot.holdRecommended = true;
        lot.holdReasonCode = payload.holdReasonCode;
        lot.holdNotes = payload.holdNotes;
        lot.status = 'hold_recommended';
      }

      await lot.save();
      return { lotId, status: 'quality_updated' };
    }

    case 'EVIDENCE_ATTACHED': {
      const lot = await Lot.findOne({ lotId });
      if (!lot) throw new Error(`Lot ${lotId} not found`);

      if (payload.attachmentId) {
        let attachment = await Attachment.findOne({ attachmentId: payload.attachmentId });
        if (!attachment) {
          attachment = await Attachment.create({
            attachmentId: payload.attachmentId,
            lotId,
            type: payload.type || 'other',
            filename: payload.filename || 'unknown',
            originalName: payload.originalName,
            mimeType: payload.mimeType,
            uploadStatus: 'pending',
            deviceId,
            userId
          });
        }
        if (!lot.attachmentIds.includes(attachment._id)) {
          lot.attachmentIds.push(attachment._id);
        }
      }

      await lot.save();
      return { lotId, status: 'evidence_noted' };
    }

    case 'LOT_FINALIZED': {
      const lot = await Lot.findOne({ lotId });
      if (!lot) throw new Error(`Lot ${lotId} not found`);

      lot.ratePerUnit = payload.ratePerUnit;
      lot.totalValue = payload.totalValue;
      lot.receiptNumber = payload.receiptNumber;
      lot.rateCardVersion = payload.rateCardVersion;
      lot.status = lot.holdRecommended ? 'hold_recommended' : 'submitted';
      lot.syncStatus = 'synced';

      // Update farmer stats
      await Farmer.findOneAndUpdate(
        { farmerId: lot.farmerId },
        {
          $inc: { totalLots: 1, totalQuantity: lot.weight },
          lastTransactionAt: new Date()
        }
      );

      await lot.save();
      return { lotId, status: 'finalized' };
    }

    case 'LOT_CORRECTION_REQUESTED': {
      const lot = await Lot.findOne({ lotId });
      if (!lot) throw new Error(`Lot ${lotId} not found`);

      lot.corrections.push({
        requestedAt: event.clientCreatedAt || new Date(),
        requestedBy: userId,
        field: payload.field,
        oldValue: payload.oldValue,
        newValue: payload.newValue,
        reason: payload.reason,
        status: 'pending'
      });
      lot.status = 'correction_pending';
      lot.syncStatus = 'needs_correction';

      await lot.save();
      return { lotId, status: 'correction_requested' };
    }

    default:
      throw new Error(`Unknown event type: ${eventType}`);
  }
}

module.exports = router;
