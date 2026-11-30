const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');

const { getDb } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const appEvents = require('../events/appEvents');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email and password are required' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const users = getDb().collection('users');
    const normalizedEmail = email.toLowerCase().trim();

    if (await users.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const rounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;
    const passwordHash = await bcrypt.hash(password, rounds);
    const role =
      process.env.ADMIN_EMAIL && normalizedEmail === process.env.ADMIN_EMAIL.toLowerCase()
        ? 'admin'
        : 'user';

    const result = await users.insertOne({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      createdAt: new Date(),
    });

    const user = { id: result.insertedId, name: name.trim(), email: normalizedEmail, role };
    appEvents.emit('user:signup', user);

    res.status(201).json({ message: 'Signup successful', user });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await getDb().collection('users').findOne({ email: normalizedEmail });

    // Same message for unknown email / wrong password (no user enumeration)
    const valid = user && (await bcrypt.compare(password, user.passwordHash));
    if (!valid) {
      appEvents.emit('user:login_failed', normalizedEmail);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { sub: user._id.toString(), email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    appEvents.emit('user:login', user);

    res.json({
      message: 'Login successful',
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me  (protected)
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await getDb()
      .collection('users')
      .findOne({ _id: new ObjectId(req.user.id) }, { projection: { passwordHash: 0 } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
