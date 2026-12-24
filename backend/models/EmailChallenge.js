const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  _id: String, // the normalized email for sign-up, or 'reset:' and the email for a forgotten password
  digest: { type: String, required: true },
  tries: { type: Number, default: 0 },
  issuedAt: { type: Date, required: true },
  expiresAt: { type: Date, expires: 0, required: true }
});
module.exports = mongoose.model('EmailChallenge', schema);
