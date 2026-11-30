const express = require('express');
const { ObjectId } = require('mongodb');

const { getDb } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const appEvents = require('../events/appEvents');

const router = express.Router();

// Every notes route needs a valid JWT
router.use(authenticate);

const notes = () => getDb().collection('notes');

function validId(req, res, next) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid note id' });
  }
  next();
}

// Users only touch their own notes; admins can touch any
function accessFilter(req) {
  const filter = { _id: new ObjectId(req.params.id) };
  if (req.user.role !== 'admin') filter.ownerId = req.user.id;
  return filter;
}

// CREATE
router.post('/', async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    if (!title || !content) {
      return res.status(400).json({ error: 'title and content are required' });
    }

    const note = {
      title: title.trim(),
      content: content.trim(),
      ownerId: req.user.id,
      ownerEmail: req.user.email,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await notes().insertOne(note);
    appEvents.emit('note:created', note);

    res.status(201).json({ message: 'Note created', note: { _id: result.insertedId, ...note } });
  } catch (err) {
    next(err);
  }
});

// READ all (own notes; admin may pass ?all=true)
router.get('/', async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' && req.query.all === 'true' ? {} : { ownerId: req.user.id };
    const list = await notes().find(filter).sort({ createdAt: -1 }).toArray();
    res.json({ count: list.length, notes: list });
  } catch (err) {
    next(err);
  }
});

// READ one
router.get('/:id', validId, async (req, res, next) => {
  try {
    const note = await notes().findOne(accessFilter(req));
    if (!note) return res.status(404).json({ error: 'Note not found' });
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

// UPDATE
router.put('/:id', validId, async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    if (!title && !content) {
      return res.status(400).json({ error: 'Provide title and/or content to update' });
    }

    const update = { updatedAt: new Date() };
    if (title) update.title = title.trim();
    if (content) update.content = content.trim();

    const result = await notes().findOneAndUpdate(
      accessFilter(req),
      { $set: update },
      { returnDocument: 'after' }
    );
    if (!result) return res.status(404).json({ error: 'Note not found' });
    res.json({ message: 'Note updated', note: result });
  } catch (err) {
    next(err);
  }
});

// DELETE
router.delete('/:id', validId, async (req, res, next) => {
  try {
    const result = await notes().deleteOne(accessFilter(req));
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Note not found' });
    appEvents.emit('note:deleted', req.params.id, req.user.email);
    res.json({ message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
