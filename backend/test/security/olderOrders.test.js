const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { connectTestDatabase } = require('./localMongo');

test('older orders reach a customer only after the mailbox is proved', async t => {
  const mongoose = await connectTestDatabase('older_orders');
  t.after(() => mongoose.disconnect());
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const User = require('../../models/User');
  const Order = require('../../models/Order');
  const app = express().use(express.json()).use('/api/users', require('../../routes/userRoutes'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const call = async (path, body, token) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/users/${path}`, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }
    });
    return { status: response.status, data: await response.json() };
  };
  const seen = async password => {
    const login = await call('login', { email: 'buyer@example.invalid', password });
    assert.equal(login.status, 200);
    return (await call('profile/' + login.data._id, undefined, login.data.token)).data.orders.length;
  };
  const other = new mongoose.Types.ObjectId();
  const buyer = await User.create({
    name: 'Buyer', email: 'buyer@example.invalid', password: await bcrypt.hash('first-pass-1', 4)
  });
  const order = extra => ({
    orderItems: [{ name: 'Oil', qty: 1, price: 10 }], totalPrice: 10,
    shippingAddress: { address: 'a', city: 'Bengaluru', postalCode: '560001' }, ...extra
  });
  await Order.create([
    order({ customerEmail: 'Buyer@Example.invalid' }),
    order({ customerEmail: 'buyer@example.invalid', user: other }),
    order({ customerEmail: 'buyer@example.invalid', guestOrderTokenHash: 'a'.repeat(64) }),
    order({ customerEmail: 'buyer2@example.invalid' }),
    order({ customerEmail: '' })
  ]);

  assert.equal(await seen('first-pass-1'), 0, 'an unproved email shows nothing');
  const { code } = await require('../../utils/emailCodes').createCode('reset:' + buyer.email);
  assert.equal((await call('reset-password', { email: buyer.email, code, password: 'Second-pass-1' })).status, 200);
  assert.equal(await seen('Second-pass-1'), 1, 'only the matching older order is linked');
  assert.equal(await Order.countDocuments({ user: other }), 1, 'another account keeps its order');
  assert.equal(await Order.countDocuments({ user: buyer._id }), 1);
});
