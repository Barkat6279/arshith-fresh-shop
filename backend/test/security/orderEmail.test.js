// The checkout page accepts only an email address the customer can really open.
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('an order needs a confirmed email', async t => {
  const mongoose = await connectTestDatabase('order_email');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const nodemailer = require('nodemailer'), previous = nodemailer.createTransport;
  let mail, mailDown = false, serial = 0;
  nodemailer.createTransport = () => ({ sendMail: async message => { if (mailDown) throw Error('refused'); mail = message; } });
  const { createPaymentRouter } = require('../../routes/securePaymentRouter');
  const { issueSession } = require('../../utils/sessionAuth');
  const User = require('../../models/User'), Order = require('../../models/Order');
  const app = express(); app.use(express.json());
  app.use('/api/payment', require('../../routes/orderEmailRoutes'));
  app.use('/api/payment', createPaymentRouter({ Order, mongoose, maintenance: () => false, publicKey: () => 'x', webhookSecret: () => '',
    quote: async () => ({ orderItems: [{ name: 'Fixture', qty: 1, price: 100, product: new mongoose.Types.ObjectId() }], shippingAddress: { address: '1 Test road', city: 'Bengaluru', postalCode: '560001', country: 'India' }, itemsPrice: 100, totalPrice: 100, paymentAmountPaise: 10000 }),
    gateway: () => ({ keyId: 'x', keySecret: 'x', client: { orders: { create: async body => ({ id: 'order_fixture' + (++serial), amount: body.amount, currency: 'INR' }) } } }) }));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { nodemailer.createTransport = previous; await new Promise(ok => server.close(ok)); await mongoose.disconnect(); for (const k of ['SESSION_SECRET', 'EMAIL_USER', 'EMAIL_PASS']) delete process.env[k]; });
  const post = async (path, body, token) => { const r = await fetch(`http://127.0.0.1:${server.address().port}/api/payment/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  const email = 'guest@example.invalid', order = { customerName: 'Test Guest', customerEmail: email, customerPhone: '9876543210', emailCodes: true };
  const lastCode = () => /code is (\d{6})\./.exec(mail.text)[1];

  assert.equal((await post('email-code', { email })).status, 503, 'no mail service, no code');
  process.env.EMAIL_USER = 'shop@example.invalid'; process.env.EMAIL_PASS = 'fixture-only';

  let r = await post('create-order', order); assert.equal(r.status, 403); assert.equal(r.code, 'EMAIL_NOT_CONFIRMED');
  for (const codes of [true, undefined]) { r = await post('create-order', { ...order, emailCodes: codes, customerEmail: 'a@missing.invalid' }); assert.equal(r.status, 400); assert.equal(r.code, 'EMAIL_NOT_REAL'); }
  assert.equal((await post('create-order', { ...order, customerName: ' ' })).code, 'NAME_REQUIRED');
  assert.equal(await Order.countDocuments(), 0);

  assert.equal((await post('email-code', { email: 'a@missing.invalid' })).code, 'EMAIL_NOT_REAL');
  for (const bad of ['', 'nope', { $ne: null }, undefined]) assert.equal((await post('email-code', { email: bad })).status, 400);
  mailDown = true; assert.equal((await post('email-code', { email })).status, 503); mailDown = false;
  r = await post('email-code', { email: ' Guest@Example.invalid ' }); assert.equal(r.status, 200, 'a failed email does not block the next try');
  assert.equal(mail.to, email); assert(!JSON.stringify(r).includes(lastCode()));
  assert.equal((await post('email-code', { email })).alreadySent, true, 'one code a minute');
  const code = lastCode(), wrong = code === '000000' ? '000001' : '000000';
  for (const bad of [wrong, '', { $ne: null }, undefined]) assert.equal((await post('email-confirm', { email, code: bad })).status, 400);
  assert.equal((await post('email-confirm', { email: 'other@example.invalid', code })).status, 400);
  r = await post('email-confirm', { email, code }); assert.equal(r.status, 200); const { emailNote } = r;
  assert.equal((await post('email-confirm', { email, code })).status, 400, 'a code works once');

  r = await post('create-order', { ...order, emailNote }); assert.equal(r.status, 201);
  const saved = await Order.findById(r.dbOrderId).lean();
  assert.deepEqual([saved.customerName, saved.customerEmail, saved.customerPhone, saved.shippingAddress.address, saved.shippingAddress.postalCode], ['Test Guest', email, '9876543210', '1 Test road', '560001']);
  for (const [who, note] of [['other@example.invalid', emailNote], [email, emailNote.replace(/.$/, c => c === '0' ? '1' : '0')], [email, '9' + emailNote.slice(1)], [email, { $ne: null }]]) {
    assert.equal((await post('create-order', { ...order, customerEmail: who, emailNote: note })).status, 403);
  }
  const expired = Date.now() - 1000; // even a correctly signed note ends
  const oldNote = expired + '.' + crypto.createHmac('sha256', process.env.SESSION_SECRET).update('order-email|' + email + '|' + expired).digest('hex');
  assert.equal((await post('create-order', { ...order, emailNote: oldNote })).status, 403);

  const proven = await User.create({ name: 'Proven', email: 'proven@example.invalid', password: 'x', emailVerified: true });
  assert.equal((await post('create-order', { ...order, customerEmail: proven.email }, issueSession(proven))).status, 201, 'a confirmed account needs no code');
  assert.equal((await post('create-order', order, issueSession(proven))).status, 403, 'another address does');
  const older = await User.create({ name: 'Older', email: 'older@example.invalid', password: 'x' }), token = issueSession(older);
  assert.equal((await post('create-order', { ...order, customerEmail: older.email }, token)).status, 403);
  await post('email-code', { email: older.email }, token);
  assert.equal((await post('email-confirm', { email: older.email, code: lastCode() }, token)).status, 200);
  assert.equal((await User.findById(older._id)).emailVerified, true);
  assert.equal((await post('create-order', { ...order, customerEmail: older.email }, token)).status, 201, 'asked only once');
});
