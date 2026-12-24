// Run on the trusted backend after the owner has verified the configured email.
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const connect = require('./config/db');
const User = require('./models/User');

async function promote() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || process.argv[2] !== '--confirm') throw Error('Set ADMIN_EMAIL and pass --confirm.');
  await connect();
  const result = await User.updateOne({
    email, role: 'customer', disabled: { $ne: true },
    emailVerifiedAt: { $type: 'date' }, emailVerified: { $ne: false }
  }, { $set: { role: 'admin' }, $inc: { sessionVersion: 1 } });
  if (!result.modifiedCount) throw Error('No eligible verified customer found. Check the account and database.');
  console.log('Administrator role enabled. Sign in again.');
}
promote().catch(error => {
  console.error(error.name === 'Error' ? error.message : 'Role update failed. Check the database configuration.');
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
