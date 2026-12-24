const mongoose = require('mongoose');

// Never fall back to embedded Atlas credentials or another database.
async function connectDB(options = {}) {
  const uri = String(process.env.MONGO_URI || '').trim();
  if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) throw new Error('MONGO_URI must be configured');
  mongoose.set('bufferCommands', false);
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...options });
}
module.exports = connectDB;
