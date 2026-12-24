const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const { connectTestDatabase } = require('./localMongo');
const { createPaymentRouter } = require('../../routes/securePaymentRouter');
const { createQuoter } = require('../../utils/orderQuote');
const { createReconciler } = require('../../utils/securePayment');
const { issueSession } = require('../../utils/sessionAuth');

test('payment HTTP boundary with Memory Server and mocked Razorpay only', async t => {
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const mongoose = await connectTestDatabase('http');
  const Order = require('../../models/Order'), Product = require('../../models/Product'), User = require('../../models/User'), Coupon = require('../../models/Coupon'), DeliverySettings = require('../../models/DeliverySettings');
  await Order.init();
  const customer = await User.create({ name: 'Test A', email: 'a@example.invalid', password: 'isolated-hash-a' });
  const other = await User.create({ name: 'Test B', email: 'b@example.invalid', password: 'isolated-hash-b' });
  const token = issueSession(customer), otherToken = issueSession(other);
  const product = await Product.create({ name: 'Security fixture', category: 'Test', price: 100, unit: '1 kg', countInStock: 100, variants: [{ key: 'base', unit: '1 kg', price: 100, countInStock: 100 }, { key: 'half', unit: '500 g', price: 60, countInStock: 100 }] });
  await DeliverySettings.create({ key: 'default', bangaloreCharge: 50, freeShippingThreshold: 2000 });
  const keySecret = crypto.randomBytes(32).toString('hex'), hookSecret = crypto.randomBytes(32).toString('hex');
  const payments = new Map();
  let serial = 0, hold = true, gatewayDown = false, hookConfigured = true;
  const client = { orders: { create: async body => { if (gatewayDown) throw Error('mocked gateway outage'); return { id: 'order_fixture' + (++serial), amount: body.amount, currency: body.currency }; }, fetchPayments: async id => ({ items: [...payments.values()].filter(p => p.order_id === id) }) }, payments: { fetch: async id => { if (gatewayDown) throw Error('mocked gateway outage'); return payments.get(id); } } };
  const app = express();
  app.use('/api/payment/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json());
  app.use('/api/payment', createPaymentRouter({ Order, mongoose, quote: createQuoter({ Product, Coupon, DeliverySettings }), reconcile: createReconciler({ Order, Product, mongoose }), gateway: () => ({ client, keyId: 'rzp_test_isolated', keySecret }), maintenance: () => hold, publicKey: () => 'rzp_test_isolated', webhookSecret: () => hookConfigured ? hookSecret : '' }));
  // These imports must never load dotenv or a remote service during tests.
  app.use('/api/orders', require('../../routes/orderRoutes'));
  app.use('/api/products', require('../../routes/productRoutes'));
  app.use('/api/users', require('../../routes/userRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await mongoose.disconnect(); delete process.env.SESSION_SECRET; });
  const base = `http://127.0.0.1:${server.address().port}`;
  const body = { customerName: 'Test customer', customerEmail: 'guest@example.invalid', customerPhone: '+91 98765 43210', shippingAddress: { address: 'Test address', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' }, orderItems: [{ product: String(product._id), qty: 2, unit: '1 kg', price: 0.01 }], totalPrice: 250, itemsPrice: 0.02, shippingPrice: 0 };
  async function request(path, data, auth, extra = {}) { const r = await fetch(base + path, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}), ...extra }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) }); return { status: r.status, data: await r.json() }; }
  await t.test('maintenance remains a hard create-order hold', async () => {
    assert.equal((await request('/api/payment/create-order', body)).status, 503);
    assert.equal(await Order.countDocuments(), 0);
  });
  hold = false; // injected test-only switch, never changes production configuration
  await t.test('quotes ignore forged item/shipping values and reject a mismatched total', async () => {
    const bad = await request('/api/payment/create-order', { ...body, totalPrice: 1 }, token);
    assert.equal(bad.status, 409); assert.equal(bad.data.quote.totalPrice, 250); assert.equal(serial, 0);
    assert.equal((await request('/api/payment/create-order', { ...body, orderItems: [{ ...body.orderItems[0], qty: -1 }] }, token)).status, 400);
    assert.equal((await request('/api/payment/create-order', { ...body, orderItems: [{ ...body.orderItems[0], unit: 'unknown' }] }, token)).status, 409);
    assert.equal((await request('/api/payment/create-order', body, 'session_forged_123')).status, 401);
  });
  await t.test('an order needs a real email and mobile number', async () => {
    const before = await Order.countDocuments();
    for (const [change, code] of [[{ customerEmail: '' }, 'EMAIL_REQUIRED'], [{ customerEmail: '9876543210' }, 'EMAIL_REQUIRED'], [{ customerEmail: { $gt: '' } }, 'EMAIL_REQUIRED'],
      [{ customerPhone: '' }, 'PHONE_REQUIRED'], [{ customerPhone: '+91 ' }, 'PHONE_REQUIRED'], [{ customerPhone: '12345 67890' }, 'PHONE_REQUIRED'], [{ customerPhone: undefined }, 'PHONE_REQUIRED']]) {
      const r = await request('/api/payment/create-order', { ...body, ...change });
      assert.equal(r.status, 400); assert.equal(r.data.code, code);
    }
    assert.equal(await Order.countDocuments(), before); assert.equal(serial, 0);
  });
  let created, payment, signed;
  await t.test('server-calculated order, cross-account and unknown-order rejection', async () => {
    created = (await request('/api/payment/create-order', body, token)); assert.equal(created.status, 201);
    assert.equal(created.data.order.amount, 25000);
    payment = { id: 'pay_fixture1', order_id: created.data.order.id, amount: 25000, currency: 'INR', status: 'captured', captured: true };
    payments.set(payment.id, payment);
    signed = { dbOrderId: created.data.dbOrderId, razorpay_order_id: payment.order_id, razorpay_payment_id: payment.id, razorpay_signature: crypto.createHmac('sha256', keySecret).update(payment.order_id + '|' + payment.id).digest('hex') };
    assert.equal((await request('/api/payment/check-status/' + signed.dbOrderId, undefined, otherToken)).status, 403);
    assert.equal((await request('/api/payment/verify', signed, otherToken)).status, 403);
    assert.equal((await request('/api/payment/verify', { ...signed, dbOrderId: String(new mongoose.Types.ObjectId()) }, token)).status, 404);
    assert.equal((await request('/api/payment/verify', { ...signed, razorpay_signature: 'simulated_valid_signature' }, token)).status, 400);
    assert.equal((await request('/api/payment/verify', { ...signed, razorpay_order_id: 'order_other' }, token)).status, 400);
  });
  await t.test('uncaptured, wrong amount/currency/association never become paid', async () => {
    for (const change of [{ status: 'authorized', captured: false }, { amount: 1 }, { currency: 'USD' }, { order_id: 'order_other' }]) {
      payments.set(payment.id, { ...payment, ...change });
      assert.equal((await request('/api/payment/verify', signed, token)).status, 400);
    }
    payments.set(payment.id, payment);
    gatewayDown = true;
    assert.equal((await request('/api/payment/verify', signed, token)).status, 503);
    gatewayDown = false;
    assert.equal((await Order.findById(signed.dbOrderId)).isPaid, false);
  });
  await t.test('valid captured confirmation and repeated requests deduct stock once', async () => {
    const responses = await Promise.all([request('/api/payment/verify', signed, token), request('/api/payment/verify', signed, token)]);
    assert(responses.every(r => r.status === 200 && r.data.order.isPaid));
    const p = await Product.findById(product._id); assert.equal(p.countInStock, 98); assert.equal(p.variants[0].countInStock, 98);
    assert.equal((await request('/api/payment/check-status/' + signed.dbOrderId, undefined, token)).data.isPaid, true);
  });
  await t.test('exact raw webhook signatures, duplicate safety and event validation', async () => {
    const raw = '{ "event":"payment.captured", "payload":' + JSON.stringify({ payment: { entity: payment } }) + ' }';
    const send = async signature => fetch(base + '/api/payment/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(signature ? { 'x-razorpay-signature': signature } : {}) }, body: raw });
    assert.equal((await send()).status, 400); assert.equal((await send('0'.repeat(64))).status, 400);
    const signature = crypto.createHmac('sha256', hookSecret).update(raw).digest('hex');
    assert.equal((await send(signature)).status, 200); assert.equal((await send(signature)).status, 200);
    assert.equal((await Product.findById(product._id)).countInStock, 98);
    const mismatch = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { ...payment, amount: 1 } } } });
    assert.equal((await fetch(base + '/api/payment/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': crypto.createHmac('sha256', hookSecret).update(mismatch).digest('hex') }, body: mismatch })).status, 400);
    hookConfigured = false; assert.equal((await send(signature)).status, 503); hookConfigured = true;
    const pending = await request('/api/payment/create-order', body, token);
    const second = { ...payment, id: 'pay_webhookfixture', order_id: pending.data.order.id };
    payments.set(second.id, second);
    const secondRaw = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: second } } });
    const secondSignature = crypto.createHmac('sha256', hookSecret).update(secondRaw).digest('hex');
    const deliver = () => fetch(base + '/api/payment/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': secondSignature }, body: secondRaw });
    assert((await Promise.all([deliver(), deliver()])).every(r => r.status === 200));
    assert.equal((await Order.findById(pending.data.dbOrderId)).isPaid, true);
    assert.equal((await Product.findById(product._id)).countInStock, 96);
  });
  await t.test('guest capability scoped to the single existing order; secrets never returned', async () => {
    const guest = await request('/api/payment/create-order', body); assert.equal(guest.status, 201); assert(guest.data.orderToken);
    const id = guest.data.dbOrderId;
    assert.equal((await request('/api/payment/check-status/' + id)).status, 403);
    const ok = await request('/api/payment/check-status/' + id, undefined, null, { 'X-Order-Token': guest.data.orderToken }); assert.equal(ok.status, 200); assert(!JSON.stringify(ok.data).includes('guestOrderTokenHash'));
    assert.equal((await request('/api/payment/check-status/' + created.data.dbOrderId, undefined, null, { 'X-Order-Token': guest.data.orderToken })).status, 403);
  });
  await t.test('gateway failure fails closed without simulated success', async () => {
    gatewayDown = true; const r = await request('/api/payment/create-order', body, token); assert.equal(r.status, 503); assert.equal(r.data.success, false); gatewayDown = false;
  });
  await t.test('alternate order/catalog/role routes cannot bypass security', async () => {
    assert.equal((await request('/api/orders', { ...body, isPaid: true }, token)).status, 403);
    assert.equal((await request('/api/orders/' + created.data.dbOrderId, undefined, otherToken)).status, 403);
    assert.equal((await request('/api/orders', undefined)).status, 401);
    assert.equal((await request('/api/products', { price: 1 }, token)).status, 403);
    const role = await fetch(base + '/api/users/bulk-role', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ ids: [String(customer._id)], role: 'admin' }) }); assert.equal(role.status, 403);
  });
  await t.test('database unavailable does not create an order', async () => {
    await mongoose.connection.dropDatabase(); await mongoose.disconnect();
    assert.equal((await request('/api/payment/create-order', body, token)).status, 503);
  });
});
