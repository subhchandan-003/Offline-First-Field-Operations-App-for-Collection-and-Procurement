const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Attachment = require('../models/Attachment');
const Lot = require('../models/Lot');
const { auth } = require('../middleware/auth');

const uploadDir = process.env.UPLOAD_DIR || './uploads';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(uploadDir, 'attachments');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp|pdf/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error('Only images and PDF files are allowed'));
  }
});

// POST /attachments/request-upload
router.post('/request-upload', auth, async (req, res) => {
  try {
    const { lotId, type, filename, attachmentId: clientAttachmentId } = req.body;
    const attachmentId = clientAttachmentId || `att-${uuidv4()}`;

    const existing = await Attachment.findOne({ attachmentId });
    if (existing) {
      return res.json({ attachment: existing, uploadUrl: `/api/attachments/${attachmentId}/upload` });
    }

    const attachment = await Attachment.create({
      attachmentId,
      lotId,
      type: type || 'other',
      filename: filename || 'pending',
      uploadStatus: 'pending',
      deviceId: req.body.deviceId,
      userId: req.userId
    });

    res.json({
      attachment,
      uploadUrl: `/api/attachments/${attachmentId}/upload`
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /attachments/:attachmentId/upload
router.post('/:attachmentId/upload', auth, upload.single('file'), async (req, res) => {
  try {
    const attachment = await Attachment.findOne({ attachmentId: req.params.attachmentId });
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

    attachment.filename = req.file.filename;
    attachment.originalName = req.file.originalname;
    attachment.mimeType = req.file.mimetype;
    attachment.size = req.file.size;
    attachment.storageKey = req.file.path;
    attachment.uploadStatus = 'uploaded';
    await attachment.save();

    // Update lot evidence pending flag
    const lot = await Lot.findOne({ lotId: attachment.lotId });
    if (lot) {
      if (!lot.attachmentIds.includes(attachment._id)) {
        lot.attachmentIds.push(attachment._id);
      }
      const allAttachments = await Attachment.find({ lotId: lot.lotId });
      const allUploaded = allAttachments.every(a => a.uploadStatus === 'uploaded');
      lot.evidencePending = !allUploaded;
      await lot.save();
    }

    res.json({ attachment, message: 'File uploaded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /attachments/confirm-upload
router.post('/confirm-upload', auth, async (req, res) => {
  try {
    const { attachmentId } = req.body;
    const attachment = await Attachment.findOne({ attachmentId });
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

    attachment.uploadStatus = 'uploaded';
    await attachment.save();

    res.json({ attachment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
