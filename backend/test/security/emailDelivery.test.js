const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('every email can go over HTTPS without SMTP', async t => {
  const db = await connectTestDatabase('email_https');
  const key = crypto.randomBytes(20).toString('hex');
  Object.assign(process.env, { SESSION_SECRET: crypto.randomBytes(48).toString('hex'), PUBLIC_SITE_URL: 'https://store.example.invalid',
    FRONTEND_URL: 'https://store.example.invalid', EMAIL_USER: 'shop@example.invalid', ADMIN_EMAIL: 'owner@example.invalid', BREVO_API_KEY: key });
  delete process.env.EMAIL_PASS;
  t.mock.method(require('nodemailer'), 'createTransport', () => { throw Error('SMTP must not be used'); });
  const logs = [];
  for (const level of ['log', 'warn', 'error']) t.mock.method(console, level, (...args) => logs.push(args.join(' ')));
  const sent = [], realFetch = globalThis.fetch;
  let refuse = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url) !== 'https://api.brevo.com/v3/smtp/email') return realFetch(url, options);
    if (refuse) return Response.json({ code: 'unauthorized', message: 'private detail' }, { status: 401 });
    assert.equal(options.headers['api-key'], key);
    const mail = JSON.parse(options.body);
    assert.equal(mail.sender.email, 'shop@example.invalid');
    assert(mail.sender.name && mail.subject && mail.htmlContent);
    assert(mail.to.length && mail.to.every(item => /^[^\s<>]+@example\.invalid$/.test(item.email)));
    sent.push(mail);
    return Response.json({ messageId: 'fixture' }, { status: 201 });
  });
  const app = express();
  app.use(express.json());
  app.use('/api/users', require('../../routes/userRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await db.disconnect(); delete process.env.BREVO_API_KEY; });
  const post = async (route, body) => {
    const response = await realFetch('http://127.0.0.1:' + server.address().port + '/api/users/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  const person = { name: 'Buyer', email: 'buyer@example.invalid', phone: '9876543210', password: 'Fixture-pass-1' };

  await t.test('a refused email is reported and does not block a retry', async () => {
    refuse = true;
    const failed = await post('register', person);
    assert.equal(failed.status, 503);
    assert.equal(failed.body.code, 'VERIFICATION_DELIVERY_FAILED');
    assert.equal(await db.models.EmailChallenge.countDocuments(), 0);
    refuse = false;
  });
  await t.test('sign-up code and welcome email', async () => {
    assert.equal((await post('register', person)).status, 202);
    const verificationCode = /\d{6}/.exec(sent[0].textContent)[0];
    assert(sent[0].htmlContent.includes(verificationCode));
    assert.equal((await post('register', { ...person, verificationCode })).status, 201);
  });
  await t.test('password reset email', async () => {
    assert.equal((await post('forgot-password', { email: person.email })).status, 200);
    assert(sent.some(mail => /password code/.test(mail.subject) && /code is \d{6}\./.test(mail.textContent)));
  });
  await t.test('order and stock emails', async () => {
    const notify = require('../../utils/notificationService'), user = await db.models.User.findOne({ email: person.email });
    const order = { _id: '65f000000000000000000001', user: user._id, customerName: 'Buyer', customerEmail: person.email, isPaid: true, totalPrice: 100, itemsPrice: 100, shippingPrice: 0,
      status: 'Delivered', createdAt: new Date(), orderItems: [{ name: 'Oil', qty: 1, price: 100 }], shippingAddress: { address: 'a', city: 'b', postalCode: '560001' } };
    const product = { _id: '65f000000000000000000002', name: 'Oil', countInStock: 0, price: 100 };
    const calls = { sendOrderPlacedNotification: { order }, sendOrderCancelledNotification: { order, reason: 'x' }, sendAdminOrderPlacedNotification: { order },
      sendAdminOrderLifecycleNotification: { order, statusLabel: 'Delivered' }, sendAdminEventAlert: { subject: 's', heading: 'h' }, sendStockAlertNotification: { product, newStock: 0, oldStock: 3 },
      sendWelcomeRegistrationNotification: { user }, sendOrderDeliveredNotification: { order }, sendOrderStatusUpdateNotification: { order, newStatus: 'Dispatched' } };
    assert.deepEqual(Object.keys(notify).sort(), Object.keys(calls).sort());
    for (const [name, input] of Object.entries(calls)) {
      const before = sent.length;
      await notify[name](input);
      assert(sent.length > before, name + ' sent nothing');
    }
  });
  await t.test('the key and customer addresses of failed emails stay out of the log', () => {
    assert(!logs.some(line => line.includes(key) || line.includes('private detail')));
    assert(logs.some(line => /refused the message \(401, unauthorized\)/.test(line)));
  });
});
