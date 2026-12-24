const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('catalog never presents fallback stock/prices as live during database failure', async t => {
  const mongoose = await connectTestDatabase('catalog');
  const Product = require('../../models/Product');
  const app = express();
  app.use('/api/products', require('../../routes/productRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api/products`;
  assert.deepEqual(await (await fetch(base)).json(), []);
  const product = await Product.create({ name: 'Catalog test fixture', price: 25, category: 'Test', countInStock: 3 });
  assert.equal((await (await fetch(base)).json())[0].price, 25);
  assert.equal((await fetch(base + '/does-not-exist')).status, 404);
  const original = Product.find;
  Product.find = async () => { throw Error('isolated database outage'); };
  try {
    const failed = await fetch(base);
    assert.equal(failed.status, 503);
    assert.equal((await failed.json()).provenance, 'unavailable');
  } finally { Product.find = original; }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  const offline = await fetch(base + '/' + product._id);
  assert.equal(offline.status, 503);
  assert.equal((await offline.json()).code, 'CATALOG_UNAVAILABLE');
});
