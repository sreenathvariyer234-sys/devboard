const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const jsonDb = require('../config/jsonDb');

const protect = async (req, res, next) => {
  let token;

  // Check Authorization header for Bearer token
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'devboardsecretkey123');

      // --- JSON Database Fallback ---
      if (mongoose.connection.readyState !== 1) {
        req.user = jsonDb.findUserById(decoded.id);
        if (!req.user) {
          return res.status(401).json({ message: 'Not authorized, user not found' });
        }
        return next();
      }

      // --- MongoDB Normal Route ---
      // Get user from the token, omit password field
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }

      return next();
    } catch (error) {
      console.error('JWT verification error:', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

module.exports = { protect };
