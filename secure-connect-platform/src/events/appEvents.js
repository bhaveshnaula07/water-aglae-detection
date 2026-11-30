const EventEmitter = require('events');

// One shared emitter for the whole app (Node.js EventEmitter requirement)
module.exports = new EventEmitter();
