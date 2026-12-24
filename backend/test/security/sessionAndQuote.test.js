const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { connectTestDatabase } = require('./localMongo');

test('secure session issuance, expiry, revocation and authoritative quote rules', async t => {
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const mongoose = await connectTestDatabase('sessions');
  const User = require('../../models/User'), Product = require('../../models/Product'), Coupon = require('../../models/Coupon'), DeliverySettings = require('../../models/DeliverySettings');
  const { issueSession, authenticate } = require('../../utils/sessionAuth');
  const { createQuoter } = require('../../utils/orderQuote');
  const authRequest = token => ({ get: name => name === 'Authorization' && token ? 'Bearer ' + token : undefined });
  const user = await User.create({ name: 'Test session', email: 'session@example.invalid', password: await bcrypt.hash('test-password-only', 4) });
  const token = issueSession(user);
  assert.equal(String((await authenticate(authRequest(token)))._id), String(user._id));
  await assert.rejects(authenticate(authRequest(token.slice(0, -2) + 'aa')), /INVALID_SESSION/);
  await assert.rejects(authenticate(authRequest('session_' + user._id + '_123')), /INVALID_SESSION/);
  const payload = Buffer.from(JSON.stringify({ sub: String(user._id), exp: 1, v: 1, iss: 'arshithfresh', ver: crypto.createHash('sha256').update(user.password).digest('hex') })).toString('base64url');
  const expired = payload + '.' + crypto.createHmac('sha256', process.env.SESSION_SECRET).update(payload).digest('base64url');
  await assert.rejects(authenticate(authRequest(expired)), /INVALID_SESSION/);
  const notifications = require('../../utils/notificationService');
  notifications.sendWelcomeRegistrationNotification = async () => {}; // never send mail
  const app = express(); app.use(express.json()); app.use('/api/users', require('../../routes/userRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); delete process.env.SESSION_SECRET; });
  const base = `http://127.0.0.1:${server.address().port}/api/users`;
  const login = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, password: 'test-password-only' }) });
  assert.equal(login.status, 200);
  const session = await login.json(); assert.equal(session._id, String(user._id)); assert(session.token.includes('.')); assert(!session.password);
  const sessionClaims = token => JSON.parse(Buffer.from(token.split('.')[0], 'base64url'));
  const customer = sessionClaims(session.token);
  assert.equal(customer.exp - customer.iat, 30 * 86400);
  assert.notEqual(session.token, token);
  // A customer is still signed in on day 29 and has to sign in again after day 30.
  for (const [day, signedIn] of [[29, true], [30, false]]) {
    const later = t.mock.method(Date, 'now', () => (customer.iat + day * 86400) * 1000);
    try {
      if (signedIn) assert.equal(String((await authenticate(authRequest(session.token)))._id), user.id);
      else await assert.rejects(authenticate(authRequest(session.token)), /INVALID_SESSION/);
    } finally { later.mock.restore(); }
  }
  const logout = await fetch(base + '/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + session.token } });
  assert.equal(logout.status, 204);
  await assert.rejects(authenticate(authRequest(session.token)), /INVALID_SESSION/);
  assert.equal(String((await authenticate(authRequest(token)))._id), user.id);

  const admin = await User.create({ name: 'Test admin', email: 'session-admin@example.invalid', password: user.password, role: 'admin' });
  const adminOne = issueSession(admin);
  const adminTwo = issueSession(admin);
  const adminClaims = sessionClaims(adminOne);
  assert.equal(adminClaims.exp - adminClaims.iat, 8 * 3600);
  assert.notEqual(adminOne, adminTwo);
  // Advance the clock per test call to verify expiry without sleeping.
  const clock = t.mock.method(Date, 'now', () => adminClaims.exp * 1000);
  try { await assert.rejects(authenticate(authRequest(adminOne)), /INVALID_SESSION/); }
  finally { clock.mock.restore(); }
  assert.equal((await fetch(base + '/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + adminOne } })).status, 204);
  await assert.rejects(authenticate(authRequest(adminOne)), /INVALID_SESSION/);
  assert.equal(String((await authenticate(authRequest(adminTwo)))._id), admin.id);

  const legacyClaims = { ...customer, exp: customer.iat + 28800, v: 1 };
  const legacy = Buffer.from(JSON.stringify(legacyClaims)).toString('base64url');
  const legacySignature = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(legacy).digest('base64url');
  await assert.rejects(authenticate(authRequest(legacy + '.' + legacySignature)), /INVALID_SESSION/);
  const mail = require('nodemailer');
  let code;
  process.env.EMAIL_USER = 'fixture@example.invalid';
  process.env.EMAIL_PASS = 'fixture-only';
  t.mock.method(mail, 'createTransport', () => ({
    sendMail: async message => { code = message.text.match(/\d{6}/)[0]; }
  }));
  const signup = verificationCode => fetch(base + '/register-verified', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Registration fixture', email: 'register@example.invalid', phone: '9876543210', password: 'Test-password-1', verificationCode })
  });
  const challenge = await signup();
  assert.equal(challenge.status, 202);
  assert.equal((await challenge.json()).token, undefined);
  assert(code);
  const register = await signup(code);
  assert.equal(register.status, 201); assert((await register.json()).token.includes('.'));
  const google = await fetch(base + '/google-auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, googleId: 'unverified' }) });
  assert.notEqual(google.status, 200);
  user.password = await bcrypt.hash('changed-test-only', 4); await user.save();
  await assert.rejects(authenticate(authRequest(token)), /INVALID_SESSION/);
  await DeliverySettings.create({ key: 'default', freeShippingThreshold: 2000, bangaloreCharge: 50 });
  const product = await Product.create({ name: 'Quote fixture', category: 'Test', price: 100, unit: '1 kg', countInStock: 100 });
  const quote = createQuoter({ Product, Coupon, DeliverySettings });
  const body = { orderItems: [{ product: String(product._id), unit: '1 kilogram', qty: 2, price: 1 }], shippingAddress: { address: 'Test address', city: 'Bengaluru', postalCode: '560001' }, couponCode: 'TEST10', donationAmount: 10 };
  const coupon = await Coupon.create({ code: 'TEST10', discountPercent: 10, minOrderAmount: 100 });
  const priced = await quote(body);
  assert.equal(priced.itemsPrice, 200); assert.equal(priced.discountPrice, 20); assert.equal(priced.shippingPrice, 50); assert.equal(priced.totalPrice, 240); assert.equal(priced.taxPrice, 0);
  // The total rises by exactly the donation the customer picked, and falls back when it is removed.
  const plain = await quote({ ...body, donationAmount: 0 });
  for (const amount of [10, 20, 50]) assert.equal((await quote({ ...body, donationAmount: amount })).paymentAmountPaise, plain.paymentAmountPaise + amount * 100);
  await assert.rejects(quote({ ...body, donationAmount: -10 }));
  const free = await quote({ ...body, couponCode: '', orderItems: [{ ...body.orderItems[0], qty: 20 }], donationAmount: 0 }); assert.equal(free.shippingPrice, 0);
  coupon.expiresAt = new Date(Date.now() - 1000); await coupon.save(); await assert.rejects(quote(body), /INVALID_COUPON/);
  await assert.rejects(quote({ ...body, couponCode: '', shippingAddress: { ...body.shippingAddress, city: 'Delhi' } }), /LOCATION_NOT_SERVICEABLE/);
});
