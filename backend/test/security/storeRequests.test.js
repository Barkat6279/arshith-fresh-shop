const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('coupon check, seller applications, newsletter and live banner', async t => {
  const mongoose = await connectTestDatabase('store_requests');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const alerts = [];
  require('../../utils/notificationService').sendAdminEventAlert = async alert => { alerts.push(alert); };
  const { issueSession } = require('../../utils/sessionAuth');
  const User = require('../../models/User'), Coupon = require('../../models/Coupon');
  const app = express();
  app.use(express.json());
  for (const [name, file] of [['coupons', 'coupon'], ['sellers', 'seller'], ['newsletter', 'newsletter'], ['banners', 'banner']]) app.use('/api/' + name, require('../../routes/' + file + 'Routes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await mongoose.disconnect(); delete process.env.SESSION_SECRET; });
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const call = async (method, route, data, token) => {
    const r = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: data && JSON.stringify(data) });
    return { status: r.status, body: await r.json() };
  };
  const token = async role => {
    const user = await User.create({ name: role, email: role + '@example.invalid', emailVerified: true, phone: role === 'admin' ? '9876543211' : '9876543212', password: 'fixture-password', role });
    return issueSession(user);
  };
  const admin = await token('admin'), customer = await token('customer');

  const day = 86400000;
  await Coupon.create([
    { code: 'OPEN10', discountPercent: 10, minOrderAmount: 500 },
    { code: 'LATER10', discountPercent: 10, expiresAt: new Date(Date.now() + day) },
    { code: 'ENDED10', discountPercent: 10, expiresAt: new Date(Date.now() - day) },
    { code: 'OFF10', discountPercent: 10, isActive: false },
  ]);
  await t.test('guests and customers can check a code, but not change coupons', async () => {
    for (const who of [undefined, customer, admin]) {
      const good = await call('POST', '/coupons/validate', { code: ' open10 ', subtotal: 1000 }, who);
      assert.equal(good.status, 200); assert.equal(good.body.coupon.discountAmount, 100);
    }
    assert.equal((await call('POST', '/coupons/validate', { code: 'OPEN10', subtotal: 100 })).status, 400);
    for (const code of ['ENDED10', 'OFF10', 'NONE', '', { $ne: null }]) assert.equal((await call('POST', '/coupons/validate', { code, subtotal: 1000 })).status, 400, String(code));
    assert.deepEqual((await call('GET', '/coupons')).body.map(c => c.code).sort(), ['LATER10', 'OPEN10']);
    assert.equal((await call('GET', '/coupons/all', undefined, admin)).body.length, 4);
    for (const who of [undefined, customer]) for (const [method, route] of [['POST', '/coupons'], ['POST', '/coupons/bulk-delete'], ['PUT', '/coupons/validate'], ['POST', '/coupons/validate/x']]) {
      assert([401, 403].includes((await call(method, route, { code: 'HACK90', discountPercent: 90 }, who)).status), method + route);
    }
    assert.equal(await Coupon.countDocuments(), 4);
  });

  await t.test('an admin can set, change and remove an end date', async () => {
    const india = offset => new Date(Date.now() + 5.5 * 3600000 + offset * day).toISOString().slice(0, 10);
    const make = (code, expiresAt) => call('POST', '/coupons', { code, discountPercent: 10, expiresAt }, admin);
    const check = code => call('POST', '/coupons/validate', { code, subtotal: 1000 }).then(r => r.status);
    const today = await make('TODAY10', india(0));
    assert.equal(today.status, 201);
    assert.equal(new Date(today.body.data.expiresAt).toISOString(), new Date(india(0) + 'T23:59:59.999+05:30').toISOString());
    assert.equal(await check('TODAY10'), 200);
    for (const bad of [india(-1), '2027-02-30', 'soon', 5, { $gt: '' }]) assert.equal((await make('BAD10', bad)).status, 400, String(bad));
    assert.equal(await Coupon.countDocuments({ code: 'BAD10' }), 0);
    for (const none of [undefined, null, '']) {
      assert.equal((await make('FREE10', none)).status, 201);
      assert.equal((await Coupon.findOneAndDelete({ code: 'FREE10' })).expiresAt, undefined);
    }
    const url = '/coupons/' + today.body.data._id;
    const change = data => call('PUT', url, data, admin).then(r => r.status);
    assert.equal(await change({ expiresAt: india(-1) }), 400);
    assert.equal(await change({ expiresAt: india(3) }), 200);
    assert.equal(await change({ description: 'No date sent' }), 200);
    assert.equal((await Coupon.findOne({ code: 'TODAY10' })).expiresAt.toISOString(), new Date(india(3) + 'T23:59:59.999+05:30').toISOString());
    // Once it has ended: refused at checkout, still editable, and usable again without the date.
    await Coupon.updateOne({ code: 'TODAY10' }, { expiresAt: new Date(india(-1) + 'T12:30:00+05:30') });
    assert.equal(await check('TODAY10'), 400);
    assert.equal(await change({ description: 'Ended', expiresAt: india(-1) }), 200);
    assert.equal(await check('TODAY10'), 400);
    assert.equal(await change({ expiresAt: null }), 200);
    assert.equal(await check('TODAY10'), 200);
    await Coupon.deleteOne({ code: 'TODAY10' });
  });

  await t.test('the owner is told about a seller application and only an admin can read it', async () => {
    const sent = await call('POST', '/sellers/applications', { businessName: '<b>Farm</b>', contactName: 'Fixture seller', email: 'seller@example.invalid', phone: '9876543210', category: 'dry-fruits', location: 'Bengaluru' });
    assert.equal(sent.status, 201);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].rows[0].value, '&lt;b&gt;Farm&lt;/b&gt;');
    assert.equal((await call('POST', '/sellers/applications', { businessName: 'Farm', contactName: 'Seller', email: 'seller@example.invalid', phone: '9876543210', category: 'constructor', location: 'Bengaluru' })).status, 400);
    assert.equal((await call('GET', '/sellers/applications')).status, 401);
    assert.equal((await call('GET', '/sellers/applications', undefined, customer)).status, 403);
    const list = await call('GET', '/sellers/applications', undefined, admin);
    assert.equal(list.body.length, 1); assert.equal(list.body[0].categoryName, 'Dry fruits'); assert.equal(list.body[0].phone, '9876543210');
  });

  await t.test('newsletter emails are saved once and stay private', async () => {
    for (const email of ['Reader@Example.invalid', 'reader@example.invalid ']) {
      const saved = await call('POST', '/newsletter/subscribers', { email });
      assert.equal(saved.status, 201); assert.deepEqual(saved.body, { success: true });
    }
    for (const email of ['bad', '', { $ne: null }]) assert.equal((await call('POST', '/newsletter/subscribers', { email })).status, 400);
    assert.equal((await call('GET', '/newsletter/subscribers')).status, 401);
    assert.equal((await call('GET', '/newsletter/subscribers', undefined, customer)).status, 403);
    const list = await call('GET', '/newsletter/subscribers', undefined, admin);
    assert.deepEqual(list.body.map(s => s.email), ['reader@example.invalid']);
    assert.equal((await call('DELETE', '/newsletter/subscribers/' + list.body[0]._id, undefined, customer)).status, 403);
    assert.equal((await call('DELETE', '/newsletter/subscribers/' + list.body[0]._id, undefined, admin)).status, 200);
    assert.equal((await call('DELETE', '/newsletter/subscribers/' + list.body[0]._id, undefined, admin)).status, 404);
  });

  await t.test('the live banner only shows a code that works', async () => {
    assert.equal((await call('GET', '/banners/active')).body.banner, null);
    const made = await call('POST', '/banners', { title: 'Sale', couponCode: 'ENDED10', isActive: true }, admin);
    assert.equal(made.status, 201); assert.equal(made.body.codeMissing, true);
    assert.equal((await call('GET', '/banners/active')).body.banner.couponCode, '');
    const fixed = await call('PUT', '/banners/' + made.body.banner._id, { title: 'Sale', couponCode: 'OPEN10', isActive: true }, admin);
    assert.equal(fixed.body.codeMissing, false);
    assert.equal((await call('GET', '/banners/active')).body.banner.couponCode, 'OPEN10');
    assert.equal((await call('PATCH', '/banners/' + made.body.banner._id + '/toggle', {}, admin)).body.codeMissing, false);
    assert.equal((await call('GET', '/banners/active')).body.banner, null);
    assert.equal((await call('POST', '/banners', { title: 'No', isActive: true }, customer)).status, 403);
  });
});
