const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '') || req.cookies?.token;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');

    if (!user || user.status !== 'active') {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    res.status(401).json({ error: 'Invalid token' });
  }
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
};

const requireCenterAccess = (req, res, next) => {
  const centerId = req.params.centerId || req.body.centerId || req.query.centerId;
  if (!centerId) return next();

  if (req.user.role === 'admin') return next();

  const hasAccess = req.user.assignedCenterIds.some(
    id => id.toString() === centerId.toString()
  );

  if (!hasAccess) {
    return res.status(403).json({ error: 'No access to this center' });
  }
  next();
};

module.exports = { auth, requireRole, requireCenterAccess };
