'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { PNG } = require('pngjs');
const { connectTestDatabase } = require('./localMongo');

test('storefront photos, admin order pages and login admission use isolated data', async t => {
  const db = await connectTestDatabase('launch_readiness');
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  const app = express();
  app.use(express.json());
  app.use('/api/products', require('../../routes/productRoutes'));
  app.use('/api/orders', require('../../routes/orderRoutes'));
  app.use('/api/users', require('../../routes/userRoutes'));
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await db.disconnect();
    delete process.env.SESSION_SECRET;
  });
  const { Order, Product, User } = db.models;
  const password = crypto.randomBytes(12).toString('hex');
  const hash = await bcrypt.hash(password, 4);
  const admin = await User.create({ name: 'Fixture admin', email: 'admin@example.invalid', role: 'admin', password: hash });
  const customer = await User.create({ name: 'Fixture customer', email: 'customer@example.invalid', password: hash });
  const { issueSession } = require('../../utils/sessionAuth');
  const base = 'http://127.0.0.1:' + server.address().port;
  const fetchWith = (path, token) => fetch(base + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  const auth = issueSession(admin);
  const member = issueSession(customer);

  const png = new PNG({ width: 2, height: 2 });
  png.data.fill(170);
  const original = PNG.sync.write(png);
  const dataUrl = 'data:image/png;base64,' + original.toString('base64');
  const upload = await fetch(base + '/api/products', {
    method: 'POST', headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Fixture Chia', price: 120, category: 'Seeds', description: 'Fixture description', images: [dataUrl, '/assets/images/sample.jpg', dataUrl] })
  });
  assert.equal(upload.status, 201);
  const product = await upload.json();
  const list = await (await fetchWith('/api/products?view=listing')).json();
  assert.equal(list.length, 1);
  assert.equal(list[0]._id, product._id);
  assert.equal(list[0].price, 120);
  assert.equal(list[0].description, 'Fixture description');
  assert.equal(list[0].hoverImage, '/assets/images/sample.jpg');
  assert(!list[0].images && !list[0].imageUrls && !list[0].reviews);
  const photo = await fetchWith(list[0].image);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), original);
  const detail = await (await fetchWith('/api/products/' + product._id + '?view=detail')).json();
  assert.equal(detail.images.length, 2);
  assert.equal(detail.images[0].url, list[0].image);
  assert(!JSON.stringify(detail).includes('base64'));
  assert.equal((await Product.findById(product._id)).image, dataUrl);
  await Product.updateOne({ _id: product._id }, { status: 'archived' });
  assert.equal((await fetchWith(list[0].image)).status, 404);

  const common = { customerName: 'Duplicate name', status: 'Placed', paymentMethod: 'Razorpay', shippingPrice: 0, itemsPrice: 30, totalPrice: 30,
    shippingAddress: { address: 'Fixture address', city: 'Bengaluru', postalCode: '560001' } };
  const orders = await Order.insertMany([
    ...Array.from({ length: 25 }, (_, i) => ({ ...common, createdAt: new Date('2026-02-21T10:00:00Z'), totalPrice: 100 + i })),
    { ...common, customerName: 'Late-night fixture', customerPhone: '+91 999 000 1111', status: 'Confirmed', paymentMethod: 'COD', createdAt: new Date('2026-02-21T19:30:00Z'), totalPrice: 900 },
    { ...common, customerName: 'After boundary', createdAt: new Date('2026-02-22T18:30:00Z'), status: 'Dispatched', isPaid: true }
  ]);
  const listOrders = (query, token = auth) => fetchWith('/api/orders/admin-page?' + query, token);
  assert.equal((await listOrders('', member)).status, 403);
  assert.equal((await listOrders('limit=90')).status, 400);
  assert.equal((await listOrders('tab=all&tab=unpaid')).status, 400);
  assert.equal((await listOrders('start=2026-02-30')).status, 400);
  const first = await (await listOrders('limit=10')).json();
  const second = await (await listOrders('limit=10&page=2')).json();
  assert.equal(first.total, 27);
  assert.equal(first.counts.todo, 1);
  assert.equal(first.counts.unpaid, 25);
  assert.equal(second.orders.length, 10);
  assert.equal(new Set([...first.orders, ...second.orders].map(order => order._id)).size, 20);
  const search = await (await listOrders('q=9990001111&tab=todo&start=2026-02-22&end=2026-02-22&payment=cod&sort=highest')).json();
  assert.equal(search.total, 1);
  assert.equal(search.orders[0].customerName, 'Late-night fixture');
  const id = orders[0].id;
  const idResult = await (await listOrders('q=%23AF-' + id.slice(-8))).json();
  assert.equal(idResult.orders[0]._id, id);
  assert.equal((await fetchWith('/api/orders/' + id, auth)).status, 200);
  const highest = await (await listOrders('limit=1&sort=highest')).json();
  assert.equal(highest.orders[0].totalPrice, 900);
  const clamped = await (await listOrders('limit=10&page=99')).json();
  assert.equal(clamped.page, 3);
  assert.equal(clamped.orders.length, 7);

  const requests = Array.from({ length: 20 }, () => fetch(base + '/api/users/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: customer.email, password })
  }));
  const responses = await Promise.all(requests);
  assert(responses.some(response => response.status === 200));
  assert(responses.some(response => response.status === 503 && response.headers.get('Retry-After') === '3'));
  assert(responses.every(response => [200, 503].includes(response.status)));
  await Promise.all(responses.map(response => response.arrayBuffer()));
});
