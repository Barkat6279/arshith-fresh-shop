const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { connectTestDatabase } = require('./localMongo');

test('reviews, delivery partner and sample admin password are protected', async t => {
  const db = await connectTestDatabase('reviews_shiprocket');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const notifications = require('../../utils/notificationService');
  for (const name of Object.keys(notifications)) if (typeof notifications[name] === 'function') t.mock.method(notifications, name, async () => {});
  const app = express();
  app.use(express.json());
  for (const [url, name] of [['users', 'user'], ['reviews', 'review'], ['shiprocket', 'shiprocket']]) app.use('/api/' + url, require('../../routes/' + name + 'Routes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await db.disconnect(); });
  const api = async (path, status, { token, method = 'GET', body, headers = {} } = {}) => {
    if (token) headers = { ...headers, Authorization: 'Bearer ' + token };
    if (body) headers = { ...headers, 'Content-Type': 'application/json' };
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, { method, headers, body: body && JSON.stringify(body) });
    assert.equal(response.status, status, method + ' ' + path);
    return response.json();
  };
  const { User, Product, Order, Review } = db.models;
  const password = crypto.randomBytes(16).toString('hex'), hash = await bcrypt.hash(password, 4);
  const account = async (name, extra) => {
    const user = await User.create({ name, email: name + '@example.invalid', password: hash, ...extra });
    return { user, token: (await api('users/login', 200, { method: 'POST', body: { email: user.email, password } })).token };
  };
  const buyer = await account('buyer'), other = await account('other'), admin = await account('manager', { role: 'admin' });
  const product = await Product.create({ name: 'Test Oil', price: 100, category: 'oils', image: 'x.png', description: 'Test' });
  const order = await Order.create({ user: buyer.user._id, customerName: 'buyer', customerEmail: buyer.user.email, status: 'Delivered', totalPrice: 100,
    orderItems: [{ product: product._id, name: product.name, qty: 1, price: 100, image: 'x.png' }], shippingAddress: { address: 'a', city: 'b', postalCode: '560001' } });
  const review = extra => ({ productId: String(product._id), rating: 5, title: 'Good', comment: 'Very good oil', customerName: 'Someone', customerEmail: buyer.user.email, userId: String(buyer.user._id), ...extra });

  await t.test('only a signed-in buyer gets the verified mark', async () => {
    assert.equal((await api('reviews', 201, { method: 'POST', body: review() })).review.verifiedPurchase, false);
    const mine = (await api('reviews', 201, { method: 'POST', token: buyer.token, body: review({ customerEmail: 'typed@example.invalid' }) })).review;
    assert.equal(mine.verifiedPurchase, true);
    assert.equal(mine.customerEmail, buyer.user.email);
  });
  await t.test('public reviews hide customer details', async () => {
    for (const token of [undefined, other.token, 'invalid']) {
      const text = JSON.stringify((await api('reviews/product/' + product._id, 200, { token })).reviews);
      assert(!/example\.invalid|userId|helpfulUsers/.test(text));
    }
    assert(!/example\.invalid|userId|helpfulUsers/.test(JSON.stringify(await api('reviews/latest', 200))));
    const own = (await api('reviews/product/' + product._id, 200, { token: buyer.token })).reviews;
    assert(own.some(item => item.customerEmail === buyer.user.email));
    await api('reviews/admin/all', 401);
    assert(/example\.invalid/.test(JSON.stringify(await api('reviews/admin/all', 200, { token: admin.token }))));
  });
  await t.test('only the owner or an admin can change a review', async () => {
    const mine = await Review.findOne({ userId: buyer.user._id }), path = 'reviews/' + mine._id;
    for (const method of ['PUT', 'DELETE']) {
      await api(path, 401, { method, body: { title: 'Changed' } });
      await api(path, 403, { method, token: other.token, body: { title: 'Changed', customerEmail: buyer.user.email } });
    }
    assert.equal((await api(path, 200, { method: 'PUT', token: buyer.token, body: { title: 'Mine' } })).review.title, 'Mine');
    await api(path, 200, { method: 'DELETE', token: admin.token });
  });
  await t.test('delivery partner needs the private key', async () => {
    delete process.env.SHIPROCKET_API_KEY;
    await api('shiprocket/orders', 503);
    const key = process.env.SHIPROCKET_API_KEY = crypto.randomBytes(24).toString('hex');
    await api('shiprocket/orders', 401);
    await api('shiprocket/orders', 401, { headers: { 'x-api-key': 'arshith_shiprocket_key' } });
    assert.equal((await api('shiprocket/orders', 200, { headers: { 'x-api-key': key } })).count, 1);
    const update = current_status => ({ method: 'POST', body: { order_id: String(order._id), current_status } });
    await api('shiprocket/webhook', 401, update('Cancelled'));
    await Order.updateOne({ _id: order._id }, { status: 'Confirmed', transactionId: 'pay_kept' });
    const send = (text, extra = {}) => { const value = update(text); Object.assign(value.body, extra); return api('shiprocket/webhook', 200, { ...value, headers: { 'x-api-key': key } }); };
    await send('In Transit', { awb: 'AWB1' });
    let saved = await Order.findById(order._id);
    assert.deepEqual([saved.status, saved.awbCode, saved.transactionId], ['Dispatched', 'AWB1', 'pay_kept']);
    await api('shiprocket/webhook', 200, { ...update('Undelivered'), headers: { 'x-api-key': key } });
    assert.equal((await Order.findById(order._id)).status, 'Dispatched');
    await api('shiprocket/webhook', 200, { ...update('Delivered'), headers: { 'x-api-key': key } });
    assert.equal((await Order.findById(order._id)).status, 'Delivered');
    for (const late of ['Shipped', 'Cancelled', 'Something new']) await send(late);
    assert.equal((await Order.findById(order._id)).status, 'Delivered', 'late courier updates never move an order back');
  });
});
