// Six-digit codes sent by email, for sign-up and for a forgotten password.
// Six digits can be guessed by trying many, so every code dies after five wrong tries, and the
// wrong tries for one email address and from one visitor are limited as well.
const crypto = require('node:crypto');
const EmailChallenge = require('../models/EmailChallenge');
const { clientIp, createLimiter } = require('./rateLimit');

const MAX_TRIES = 5, VALID_MS = 15 * 60000, RESEND_MS = 60000;
const wrongByAddress = createLimiter({ max: 30, windowMs: 24 * 3600000 });
const wrongByVisitor = createLimiter({ max: 60, windowMs: 3600000 });

// Keyed with the server's secret: a plain fingerprint of six digits could be reversed at once.
const fingerprint = (id, code) => crypto.createHmac('sha256', process.env.SESSION_SECRET).update('email-code|' + id + '|' + code).digest('hex');
const validCode = code => typeof code === 'string' && /^\d{6}$/.test(code);

// Returns null when a code was already sent less than a minute ago. That code stays valid.
async function createCode(id) {
  const code = String(crypto.randomInt(1000000)).padStart(6, '0'), now = Date.now(), digest = fingerprint(id, code);
  try {
    await EmailChallenge.findOneAndUpdate({ _id: id, issuedAt: { $lt: new Date(now - RESEND_MS) } },
      { digest, tries: 0, issuedAt: new Date(now), expiresAt: new Date(now + VALID_MS) }, { upsert: true });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
  return { code, cancel: () => EmailChallenge.deleteOne({ _id: id, digest }) };
}

function codeGuard(req, address) {
  const checks = [[wrongByAddress, address], [wrongByVisitor, clientIp(req)]];
  return {
    waitMs: () => Math.max(0, ...checks.filter(([limiter, key]) => limiter.blocked(key)).map(([limiter, key]) => limiter.waitMs(key))),
    failed() { for (const [limiter, key] of checks) limiter.add(key); }
  };
}

// The try is counted before the comparison, so many guesses at once cannot get past the limit.
async function checkCode(id, code) {
  const sent = await EmailChallenge.findOneAndUpdate(
    { _id: id, expiresAt: { $gt: new Date() }, tries: { $not: { $gte: MAX_TRIES } } }, { $inc: { tries: 1 } }).lean();
  return !!sent && crypto.timingSafeEqual(Buffer.from(sent.digest), Buffer.from(fingerprint(id, code)));
}

// A code works once: only one request can take it.
const claimCode = (id, code) => EmailChallenge.findOneAndDelete({ _id: id, digest: fingerprint(id, code), expiresAt: { $gt: new Date() } }).lean();

module.exports = { createCode, codeGuard, checkCode, claimCode, validCode };
