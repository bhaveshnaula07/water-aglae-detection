const express = require('express');
const { getDb } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// RBAC demo: only admins can list all users
router.get('/users', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const users = await getDb()
      .collection('users')
      .find({}, { projection: { passwordHash: 0 } })
      .toArray();
    res.json({ count: users.length, users });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
