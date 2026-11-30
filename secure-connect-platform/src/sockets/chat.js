const jwt = require('jsonwebtoken');
const { getDb } = require('../config/db');
const appEvents = require('../events/appEvents');

const DEFAULT_ROOM = 'general';

module.exports = function registerChat(io) {
  // Handshake auth: client connects with io({ auth: { token } })
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication error: token missing'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = { id: payload.sub, email: payload.email, name: payload.name, role: payload.role };
      next();
    } catch (err) {
      next(new Error('Authentication error: invalid or expired token'));
    }
  });

  const onlineUsers = () =>
    [...io.sockets.sockets.values()].map((s) => ({ id: s.user.id, name: s.user.name }));

  io.on('connection', async (socket) => {
    const { user } = socket;
    appEvents.emit('chat:connected', user);

    socket.join(DEFAULT_ROOM);
    socket.data.rooms = new Set([DEFAULT_ROOM]);

    io.emit('online_users', onlineUsers());
    socket.to(DEFAULT_ROOM).emit('system_message', { text: `${user.name} joined the chat` });

    // Send recent history of the default room
    await sendHistory(socket, DEFAULT_ROOM);

    socket.on('join_room', async (room) => {
      if (typeof room !== 'string' || !room.trim()) return;
      room = room.trim().slice(0, 30);
      socket.join(room);
      socket.data.rooms.add(room);
      socket.to(room).emit('system_message', { room, text: `${user.name} joined #${room}` });
      socket.emit('system_message', { room, text: `You joined #${room}` });
      await sendHistory(socket, room);
    });

    socket.on('leave_room', (room) => {
      if (!socket.data.rooms.has(room)) return;
      socket.leave(room);
      socket.data.rooms.delete(room);
      socket.to(room).emit('system_message', { room, text: `${user.name} left #${room}` });
    });

    socket.on('chat_message', async ({ room = DEFAULT_ROOM, text } = {}) => {
      if (typeof text !== 'string' || !text.trim()) return;
      if (!socket.data.rooms.has(room)) {
        return socket.emit('error_message', { error: `Join #${room} before sending messages` });
      }

      const msg = {
        room,
        text: text.trim().slice(0, 500),
        userId: user.id,
        username: user.name,
        createdAt: new Date(),
      };
      await getDb().collection('messages').insertOne({ ...msg });
      appEvents.emit('chat:message', msg);
      io.to(room).emit('chat_message', msg);
    });

    socket.on('typing', ({ room = DEFAULT_ROOM } = {}) => {
      socket.to(room).emit('typing', { room, username: user.name });
    });

    socket.on('disconnect', () => {
      appEvents.emit('chat:disconnected', user);
      io.emit('online_users', onlineUsers());
      socket.to(DEFAULT_ROOM).emit('system_message', { text: `${user.name} left the chat` });
    });
  });
};

async function sendHistory(socket, room) {
  try {
    const history = await getDb()
      .collection('messages')
      .find({ room })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();
    socket.emit('room_history', { room, messages: history.reverse() });
  } catch (err) {
    console.error('[chat] history error', err.message);
  }
}
