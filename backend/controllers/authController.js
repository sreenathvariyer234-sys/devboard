const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const jsonDb = require('../config/jsonDb');

// Helper to generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'devboardsecretkey123', {
    expiresIn: '30d',
  });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  try {
    const { name, username, password } = req.body;

    if (!name || !username || !password) {
      return res.status(400).json({ message: 'Please provide all fields' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling registerUser');
      const userExists = jsonDb.findUserByUsername(username);
      if (userExists) {
        return res.status(400).json({ message: 'Username is already taken' });
      }

      const user = await jsonDb.createUser(name, username, password);
      return res.status(201).json({
        _id: user._id,
        name: user.name,
        username: user.username,
        avatarColor: user.avatarColor,
        token: generateToken(user._id),
      });
    }

    // --- MongoDB Normal Route ---
    // Check if user already exists
    const userExists = await User.findOne({ username });
    if (userExists) {
      return res.status(400).json({ message: 'Username is already taken' });
    }

    // Create user
    const user = await User.create({
      name,
      username,
      password,
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        username: user.username,
        avatarColor: user.avatarColor,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Please provide all fields' });
    }

    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling loginUser');
      const user = jsonDb.findUserByUsername(username);
      if (user) {
        const bcrypt = require('bcryptjs');
        const passMatch = await bcrypt.compare(password, user.password);
        if (passMatch) {
          return res.json({
            _id: user._id,
            name: user.name,
            username: user.username,
            avatarColor: user.avatarColor,
            token: generateToken(user._id),
          });
        }
      }
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    // --- MongoDB Normal Route ---
    const user = await User.findOne({ username });

    // Check password
    if (user && (await user.comparePassword(password))) {
      res.json({
        _id: user._id,
        name: user.name,
        username: user.username,
        avatarColor: user.avatarColor,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid username or password' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
const getUserProfile = async (req, res) => {
  try {
    // --- JSON Database Fallback ---
    if (mongoose.connection.readyState !== 1) {
      console.log('🔌 [JSON Fallback DB] Handling getUserProfile');
      // On local fallback, req.user._id is the local string ID
      const user = jsonDb.findUserById(req.user._id);
      if (user) return res.json(user);
      return res.status(404).json({ message: 'User not found' });
    }

    // --- MongoDB Normal Route ---
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Server error fetching profile' });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
};
