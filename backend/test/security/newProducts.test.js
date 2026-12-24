'use strict';
// The answer phones use for "new product" notifications.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const crypto = require('node:crypto');
const { connectTestDatabase } = require('./localMongo');

test('new products are announced once, and only when customers can see them', async t => {
  const db = await connectTestDatabase('new_products');
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  const app = express();
  app.use(express.json());
  app.use('/api/products', require('../../routes/productRoutes'));
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await db.disconnect();
    delete process.env.SESSION_SECRET;
  });
  const { Product, User } = db.models;
  const admin = await User.create({ name: 'Fixture admin', email: 'admin@example.invalid', role: 'admin', password: crypto.randomBytes(12).toString('hex') });
  const auth = require('../../utils/sessionAuth').issueSession(admin);
  const base = 'http://127.0.0.1:' + server.address().port + '/api/products';
  const send = (method, path, body, token = auth) => fetch(base + path, { method, body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) } });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const ask = async since => { // steps past the ten second memory
    t.mock.timers.tick(11000);
    const r = await fetch(base + '/new' + (since === undefined ? '' : '?since=' + since));
    const answer = { status: r.status, ...(await r.json()) };
    t.mock.timers.tick(1000);
    return answer;
  };
  // On sale before this feature existed: no publishedAt.
  await Product.collection.insertOne({ name: 'Old Oil', category: 'Oils', price: 10, status: 'active', createdAt: new Date(), updatedAt: new Date() });
  const old = await Product.findOne({ name: 'Old Oil' });

  const first = await ask();
  assert.deepEqual(first.products, []);
  assert.equal((await ask('soon')).status, 400);
  assert.equal((await send('POST', '', { name: 'Refused', price: 1 }, null)).status, 401);

  const made = await (await send('POST', '', { name: 'Fresh Honey', category: 'Ghee & Honey', price: 200, publishedAt: '2001-01-01' })).json();
  const hidden = await (await send('POST', '', { name: 'Hidden Nuts', category: 'Dry Fruits', price: 300, status: 'draft' })).json();
  const second = await ask(first.now);
  assert.deepEqual(second.products, [{ id: made._id, name: 'Fresh Honey' }]);
  assert.deepEqual((await ask(second.now)).products, []);

  // A price change, or hiding and showing an old product, is not news.
  await send('PUT', '/' + made._id, { price: 210 });
  await send('PUT', '/' + old._id, { status: 'archived' });
  await send('PUT', '/' + old._id, { status: 'active' });
  await send('PUT', '/bulk-status', { ids: [String(old._id)], status: 'draft' });
  await send('PUT', '/bulk-status', { ids: [String(old._id)], status: 'active' });
  const third = await ask(second.now);
  assert.deepEqual(third.products, []);

  // A draft becomes news the moment it goes on sale.
  await send('PUT', '/bulk-status', { ids: [hidden._id], status: 'active' });
  const fourth = await ask(third.now);
  assert.deepEqual(fourth.products.map(p => p.name), ['Hidden Nuts']);
  await send('PUT', '/' + hidden._id, { status: 'archived' });
  assert.deepEqual((await ask(third.now)).products, []);
});
