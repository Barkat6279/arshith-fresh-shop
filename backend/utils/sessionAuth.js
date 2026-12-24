const crypto = require('node:crypto');
const User = require('../models/User');
const RevokedSession = require('../models/RevokedSession');
const { fail } = require('./securePayment');
function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || Buffer.byteLength(value) < 32) fail(503, 'SESSION_SECRET_NOT_CONFIGURED');
  return value;
}
const passwordVersion = user => crypto.createHmac('sha256', secret())
  .update('arshithfresh:session:credential:')
  .update(user.password)
  .digest('hex');
function accountRestriction(user) {
  if (!['customer', 'admin'].includes(user.role)) return 'Account permissions unavailable. Contact support.';
  if (user.disabled) return 'Account disabled. Contact support.';
  if (user.emailVerified === false) return 'Verify your email before signing in.';
  return null;
}
const sessionSeconds = role => role === 'admin' ? 8 * 3600 : 30 * 86400;
function issueSession(user) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const claims = {
    sub: String(user._id), sid: crypto.randomBytes(24).toString('base64url'),
    iat: issuedAt, exp: issuedAt + sessionSeconds(user.role),
    ver: passwordVersion(user), iss: 'arshithfresh', v: 2,
    sessionVersion: user.sessionVersion || 0
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return payload + '.' + crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}
async function authenticate(req) {
  const authorization = req.get('Authorization');
  if (!authorization) return null;
  const match = /^Bearer ([A-Za-z0-9_-]{1,1024})\.([A-Za-z0-9_-]{43})$/.exec(authorization);
  if (!match) fail(401, 'INVALID_SESSION');
  const signature = crypto.createHmac('sha256', secret()).update(match[1]).digest();
  const supplied = Buffer.from(match[2], 'base64url');
  if (supplied.length !== signature.length || !crypto.timingSafeEqual(signature, supplied)) fail(401, 'INVALID_SESSION');
  let claims;
  try { claims = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')); } catch (_) { fail(401, 'INVALID_SESSION'); }
  const now = Math.floor(Date.now() / 1000);
  if (!claims || claims.iss !== 'arshithfresh' || claims.v !== 2 ||
      !Number.isSafeInteger(claims.iat) || claims.iat > now ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
      !/^[a-f\d]{24}$/i.test(claims.sub || '') || !/^[\w-]{32}$/.test(claims.sid || '')) fail(401, 'INVALID_SESSION');
  const user = await User.findById(claims.sub);
  if (!user || accountRestriction(user) || claims.sessionVersion !== (user.sessionVersion || 0) ||
      claims.ver !== passwordVersion(user) || claims.exp - claims.iat !== sessionSeconds(user.role) ||
      await RevokedSession.exists({ _id: claims.sid })) fail(401, 'INVALID_SESSION');
  req.session = { id: claims.sid, expiresAt: new Date(claims.exp * 1000) };
  return user;
}
async function revokeSession(session) {
  await RevokedSession.updateOne(
    { _id: session.id }, { $setOnInsert: { expiresAt: session.expiresAt } }, { upsert: true }
  );
}
// Plain words for the refusals a shopper can meet; every other code stays as it is.
const messages = {
  INSUFFICIENT_STOCK: 'One of your items does not have enough stock left. Please review your cart.',
  INVALID_COUPON: 'This coupon is not valid for your order.',
  LOCATION_NOT_SERVICEABLE: 'We do not deliver to this address yet.',
  PAYMENT_GATEWAY_UNAVAILABLE: 'Online payment is not available right now. Please try again in a few minutes.'
};
function errorResponse(error, res) {
  const expected = [400, 401, 403, 404, 409, 503].includes(error.status);
  const code = expected && typeof error.code === 'string' ? error.code : 'SERVICE_UNAVAILABLE';
  return res.status(expected ? error.status : 503).json({ success: false, code, message: error.publicMessage || messages[code] || code });
}
function requireUser(admin = false) {
  return async (req, res, next) => {
    try {
      req.user = await authenticate(req);
      if (!req.user) fail(401, 'AUTHENTICATION_REQUIRED');
      if (admin && req.user.role !== 'admin') fail(403, 'ADMIN_REQUIRED');
      next();
    } catch (error) { errorResponse(error, res); }
  };
}
// A guest can open the order on the same phone until long after delivery and any refund.
const GUEST_ORDER_DAYS = 180;
function guestAccessOpen(order) {
  // Orders from before this rule carry a one-day date, so the order date counts too.
  const placed = order.createdAt ? new Date(order.createdAt).getTime() + GUEST_ORDER_DAYS * 86400000 : 0;
  return Math.max(placed, new Date(order.guestOrderTokenExpiresAt || 0).getTime()) > Date.now();
}
async function ownsOrder(req, order) {
  if (!order) fail(404, 'ORDER_NOT_FOUND');
  const user = await authenticate(req);
  if (order.user) {
    if (!user || (String(order.user) !== String(user._id) && user.role !== 'admin')) fail(403, 'ORDER_ACCESS_DENIED');
  } else {
    if (user?.role === 'admin') return;
    const token = req.get('X-Order-Token');
    if (!token || !order.guestOrderTokenHash || !guestAccessOpen(order)) fail(403, 'ORDER_ACCESS_DENIED');
    const actual = crypto.createHash('sha256').update(token).digest();
    const expected = Buffer.from(order.guestOrderTokenHash, 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) fail(403, 'ORDER_ACCESS_DENIED');
  }
}
module.exports = { GUEST_ORDER_DAYS, accountRestriction, issueSession, revokeSession, authenticate, requireUser, ownsOrder, errorResponse };
