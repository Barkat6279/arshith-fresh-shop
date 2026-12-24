const mongoose = require('mongoose');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
async function connectTestDatabase(suffix) {
  assert(/^[a-z0-9_]+$/.test(suffix));
  // Do not even retain inherited deployment credentials in the test process.
  for (const key of Object.keys(process.env)) {
    if (/^(MONGO|RAZORPAY|SHIPROCKET|SMTP|EMAIL_|GOOGLE_CLIENT)/.test(key)) delete process.env[key];
  }
  process.env.MONGOMS_SYSTEM_BINARY_VERSION_CHECK = 'false';
  const binary = process.env.SECURITY_TEST_MONGOD || 'C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe';
  assert(fs.existsSync(binary), 'Set SECURITY_TEST_MONGOD to a local mongod binary; test runner never downloads or reads production configuration.');
  const memory = await MongoMemoryReplSet.create({ binary: { systemBinary: binary }, instanceOpts: [{ launchTimeout: 60000 }], replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const uri = memory.getUri('arshith_security_' + suffix);
  assert(['127.0.0.1', 'localhost'].includes(new URL(uri).hostname));
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const disconnect = mongoose.disconnect.bind(mongoose);
  mongoose.disconnect = async () => { await disconnect(); await memory.stop(); mongoose.disconnect = disconnect; };
  // Test addresses use domains that never exist.
  require('../../utils/emailDomain').canReceiveMail = async email => !email.endsWith('@missing.invalid');
  return mongoose;
}
module.exports = { connectTestDatabase };
