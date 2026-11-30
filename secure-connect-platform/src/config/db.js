const { MongoClient } = require('mongodb');

let db;

async function connectDB() {
  const client = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
  await client.connect();
  db = client.db(process.env.DB_NAME || 'secure_connect');
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('messages').createIndex({ room: 1, createdAt: 1 });
  console.log('MongoDB connected');
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialised');
  return db;
}

module.exports = { connectDB, getDb };
