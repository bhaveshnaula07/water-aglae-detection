const appEvents = require('./appEvents');

// Event-driven features: routes/sockets only emit, listeners decide what to do.
module.exports = function registerListeners() {
  appEvents.on('user:signup', (user) => {
    console.log(`[event] user:signup  -> ${user.email} (role: ${user.role})`);
  });

  appEvents.on('user:login', (user) => {
    console.log(`[event] user:login   -> ${user.email}`);
  });

  appEvents.on('user:login_failed', (email) => {
    console.warn(`[event] login_failed -> ${email}`);
  });

  appEvents.on('note:created', (note) => {
    console.log(`[event] note:created -> "${note.title}" by ${note.ownerEmail}`);
  });

  appEvents.on('note:deleted', (id, email) => {
    console.log(`[event] note:deleted -> ${id} by ${email}`);
  });

  appEvents.on('chat:connected', (user) => {
    console.log(`[event] chat:connected -> ${user.email}`);
  });

  appEvents.on('chat:disconnected', (user) => {
    console.log(`[event] chat:disconnected -> ${user.email}`);
  });

  appEvents.on('chat:message', (msg) => {
    console.log(`[chat] #${msg.room} ${msg.username}: ${msg.text}`);
  });
};
