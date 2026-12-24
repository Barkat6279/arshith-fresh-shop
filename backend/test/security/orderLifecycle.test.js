const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('orders: cancelling, stock, refunds, coins and the courier', async t => {
  const db = await connectTestDatabase('lifecycle');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const notify = require('../../utils/notificationService'), courier = require('../../utils/shiprocketService');
  const sent = [], courierCancels = [];
  for (const name of Object.keys(notify)) if (typeof notify[name] === 'function') t.mock.method(notify, name, async value => { sent.push({ name, value }); });
  let courierAnswer = null;
  t.mock.method(courier, 'cancelShiprocketOrder', async order => { courierCancels.push(String(order._id)); return courierAnswer; });
  t.mock.method(courier, 'createShiprocketOrder', async () => null);
  delete require.cache[require.resolve('../../utils/orderLifecycle')]; // pick up the replaced courier functions
  const { createPaymentRouter } = require('../../routes/securePaymentRouter');
  const { createQuoter } = require('../../utils/orderQuote');
  const { createReconciler } = require('../../utils/securePayment');
  const { issueSession } = require('../../utils/sessionAuth');
  const { paymentFulfillment } = require('../../utils/paymentFulfillment');
  const Order = require('../../models/Order'), Product = require('../../models/Product'), User = require('../../models/User');
  const Coupon = require('../../models/Coupon'), DeliverySettings = require('../../models/DeliverySettings');
  await Promise.all([Order.init(), User.init()]);
  const keySecret = crypto.randomBytes(32).toString('hex'), payments = new Map();
  let serial = 0, followUp = Promise.resolve();
  const client = {
    orders: { create: async body => ({ id: 'order_t' + (++serial), amount: body.amount, currency: 'INR' }), fetchPayments: async id => ({ items: [...payments.values()].filter(p => p.order_id === id) }) },
    payments: { fetch: async id => payments.get(id) }
  };
  const app = express();
  app.use(express.json());
  app.use('/api/payment', createPaymentRouter({ Order, mongoose: db, quote: createQuoter({ Product, Coupon, DeliverySettings }), reconcile: createReconciler({ Order, Product, mongoose: db }),
    gateway: () => ({ client, keyId: 'rzp_test_isolated', keySecret }), maintenance: () => false, publicKey: () => '', webhookSecret: () => '', onPaid: id => (followUp = paymentFulfillment(id)) }));
  app.use('/api/orders', require('../../routes/orderRoutes'));
  app.use('/api/users', require('../../routes/userRoutes'));
  app.use('/api/analytics', require('../../routes/analyticsRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await db.connection.dropDatabase(); await db.disconnect(); });
  const api = async (method, path, status, auth, body, headers = {}) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + auth } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await r.json();
    assert.equal(r.status, status, `${method} ${path}: ${JSON.stringify(data).slice(0, 200)}`);
    return data;
  };
  const account = async (name, extra) => { const user = await User.create({ name, email: name + '@example.invalid', password: 'hash-' + name, ...extra }); return { id: user._id, token: issueSession(user) }; };
  const buyer = await account('buyer'), other = await account('other'), admin = await account('manager', { role: 'admin' });
  const oil = await Product.create({ name: 'Groundnut Oil', category: 'Oils', price: 200, unit: '1 L', countInStock: 50, variants: [{ key: 'one', unit: '1 L', price: 200, countInStock: 20 }, { key: 'five', unit: '5 L', price: 900, countInStock: 30 }] });
  const lookalike = await Product.create({ name: 'Groundnut Raw', category: 'Seeds', price: 100, unit: '1 kg', countInStock: 7 });
  await DeliverySettings.create({ key: 'default', bangaloreCharge: 50, freeShippingThreshold: 2000 });
  const stock = async () => { const p = await Product.findById(oil._id); return [p.countInStock, p.variants[0].countInStock, p.variants[1].countInStock]; };
  const coins = async () => (await User.findById(buyer.id)).coins;
  const cart = (qty = 2, extra = {}) => ({ customerName: 'Buyer', customerEmail: 'buyer@example.invalid', customerPhone: '+91 98765 43210', shippingAddress: { address: 'Test', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' }, orderItems: [{ product: String(oil._id), qty, unit: '1 L' }], ...extra });
  const start = async (body, auth = buyer.token) => { const d = await api('POST', 'payment/create-order', 201, auth, body); return { id: d.dbOrderId, amount: d.order.amount, gatewayId: d.order.id, guest: d.orderToken }; };
  const pay = async (order, status = 200, auth = buyer.token) => {
    const id = 'pay_' + order.gatewayId.slice(6);
    payments.set(id, { id, order_id: order.gatewayId, amount: order.amount, currency: 'INR', status: 'captured', captured: true });
    const data = await api('POST', 'payment/verify', status, auth, { dbOrderId: order.id, razorpay_order_id: order.gatewayId, razorpay_payment_id: id, razorpay_signature: crypto.createHmac('sha256', keySecret).update(order.gatewayId + '|' + id).digest('hex') });
    await followUp;
    return data;
  };
  const buy = async body => { const order = await start(body); await pay(order); return order; };
  const settle = () => new Promise(ok => setTimeout(ok, 40));

  await t.test('a customer cancels their own paid order once; size stock comes back and a refund is due', async () => {
    const order = await buy(cart(3));
    assert.deepEqual(await stock(), [47, 17, 30]);
    await api('PUT', `orders/${order.id}/cancel`, 403, other.token);
    await api('PUT', `orders/${order.id}/cancel`, 403);
    sent.length = 0;
    const replies = await Promise.all([1, 2].map(() => api('PUT', `orders/${order.id}/cancel`, 200, buyer.token)));
    assert(replies.every(r => r.order.status === 'Cancelled' && r.order.refundStatus === 'due' && /refund/i.test(r.message)));
    await settle();
    assert.deepEqual(await stock(), [50, 20, 30]);
    assert.equal(sent.filter(m => m.name === 'sendOrderCancelledNotification').length, 1, 'one email, not two');
    assert.equal(sent.filter(m => m.name === 'sendAdminEventAlert').length, 1, 'the owner is told a refund is due');
    await api('PUT', `orders/${order.id}/refunded`, 403, buyer.token);
    assert.equal((await api('PUT', `orders/${order.id}/refunded`, 200, admin.token)).refundStatus, 'refunded');
    await api('PUT', `orders/${order.id}/refunded`, 409, admin.token);
    await api('PUT', `orders/${order.id}/status`, 409, admin.token, { status: 'Confirmed' });
    await pay(order, 409); // a repeated payment message changes nothing
    assert.equal((await Order.findById(order.id)).refundStatus, 'refunded');
    assert.deepEqual(await stock(), [50, 20, 30]);
  });
  await t.test('after dispatch only the shop can cancel, and never after delivery', async () => {
    const order = await buy(cart(1));
    await api('PUT', `orders/${order.id}/status`, 200, admin.token, { status: 'Dispatched' });
    assert.match((await api('PUT', `orders/${order.id}/cancel`, 409, buyer.token)).message, /already been dispatched/);
    await api('PUT', `orders/${order.id}/status`, 200, admin.token, { status: 'Delivered' });
    await api('PUT', `orders/${order.id}/cancel`, 409, admin.token);
    await api('PUT', `orders/${order.id}/status`, 409, admin.token, { status: 'Cancelled' });
    assert.equal((await Order.findById(order.id)).status, 'Delivered');
    await Product.updateOne({ _id: oil._id, 'variants.key': 'one' }, { $inc: { countInStock: 1, 'variants.$.countInStock': 1 } });
  });
  await t.test('a wrong order number never changes another order', async () => {
    const newest = await buy(cart(1));
    for (const id of [String(new db.Types.ObjectId()), 'nonsense', newest.id.slice(-8)]) {
      await api('PUT', `orders/${id}/status`, 404, admin.token, { status: 'Cancelled' });
      await api('PUT', `orders/${id}/cancel`, 404, admin.token);
    }
    assert.equal((await Order.findById(newest.id)).status, 'Confirmed');
    await api('PUT', `orders/${newest.id}/status`, 400, admin.token, { status: 'Nonsense' });
    const bulk = await api('PUT', 'orders/bulk-status', 200, admin.token, { ids: [newest.id, newest.id, String(new db.Types.ObjectId())], status: 'Cancelled', reason: 'Test' });
    assert.equal(bulk.count, 1); assert.equal(bulk.problems.length, 1);
    assert.deepEqual(await stock(), [50, 20, 30]);
    await api('PUT', `orders/${newest.id}/status`, 200, admin.token, { status: 'Confirmed' });
    assert.deepEqual(await stock(), [49, 19, 30], 'reopening takes the stock again');
    await api('DELETE', `orders/${newest.id}`, 200, admin.token);
    assert.deepEqual(await stock(), [50, 20, 30]);
    assert.equal((await Product.findById(lookalike._id)).countInStock, 7, 'a similar name is never touched');
  });
  await t.test('an unpaid order cancels without moving stock; a late payment becomes a refund due', async () => {
    const order = await start(cart(2));
    const reply = await api('PUT', `orders/${order.id}/cancel`, 200, buyer.token);
    assert.equal(reply.order.refundStatus, ''); assert(!/refund/i.test(reply.message));
    assert.deepEqual(await stock(), [50, 20, 30]);
    await settle(); sent.length = 0;
    const paid = await pay(order, 409);
    assert(paid.cancelled && paid.isPaid); assert.match(paid.message, /returned to your original payment method/);
    const status = await api('GET', `payment/check-status/${order.id}`, 200, buyer.token);
    assert.equal(status.success, false); assert.equal(status.cancelled, true);
    assert.equal((await Order.findById(order.id)).refundStatus, 'due');
    assert.equal(sent.filter(m => m.name === 'sendAdminEventAlert').length, 1);
  });
  await t.test('sold out while paying: nothing goes negative, the customer and owner are told', async () => {
    const [first, second] = [await start(cart(15)), await start(cart(15))];
    await pay(first); sent.length = 0;
    await pay(second, 409);
    assert.deepEqual(await stock(), [35, 5, 30]);
    assert.deepEqual(sent.map(m => m.name).sort(), ['sendAdminEventAlert', 'sendOrderCancelledNotification']);
    await api('PUT', `orders/${first.id}/cancel`, 200, buyer.token);
    assert.deepEqual(await stock(), [50, 20, 30]);
  });
  await t.test('a guest can cancel only with that order’s own key', async () => {
    const order = await start(cart(1), null);
    await api('PUT', `orders/${order.id}/cancel`, 403, buyer.token);
    assert.equal((await api('PUT', `orders/${order.id}/cancel`, 200, null, null, { 'X-Order-Token': order.guest })).order.status, 'Cancelled');
  });
  await t.test('the owner is warned when the courier booking could not be cancelled', async () => {
    const order = await buy(cart(1)); courierAnswer = false; sent.length = 0;
    await api('PUT', `orders/${order.id}/status`, 200, admin.token, { status: 'Cancelled', cancellationReason: 'Test' });
    await settle(); courierAnswer = null;
    assert(courierCancels.includes(order.id));
    assert(sent.find(m => m.name === 'sendAdminEventAlert').value.rows.some(row => row.label === 'Shiprocket'));
  });
  await t.test('coins: credited once on delivery, spent once, returned on cancel', async () => {
    await User.updateOne({ _id: buyer.id }, { coins: 0 });
    const order = await buy(cart(3)); // items 600
    assert.equal(await coins(), 0, 'nothing before delivery');
    for (const status of ['Delivered', 'Dispatched', 'Delivered']) await api('PUT', `orders/${order.id}/status`, 200, admin.token, { status });
    assert.equal(await coins(), 6);
    assert.equal((await api('GET', 'users/session', 200, buyer.token)).coins, 6);
    await api('PUT', `users/profile/${buyer.id}`, 200, buyer.token, { name: 'buyer', coins: 9999 });
    assert.equal(await coins(), 6, 'a customer cannot give themselves coins');
    const quote = await api('POST', 'payment/create-order', 409, buyer.token, cart(1, { redeemCoins: true, totalPrice: 250 }));
    assert.equal(quote.quote.totalPrice, 244); assert.equal(quote.quote.coinsRedeemed, 6);
    const [one, two] = [await start(cart(1, { redeemCoins: true, totalPrice: 244 })), await start(cart(1, { redeemCoins: true, coinsRedeemed: 500 }))];
    assert.deepEqual([one.amount, two.amount], [24400, 24400]);
    assert.equal(await coins(), 6, 'only a completed payment spends coins');
    await pay(one); assert.equal(await coins(), 0);
    await pay(two, 409); // the same coins cannot be used twice
    assert.equal((await Order.findById(two.id)).refundStatus, 'due'); assert.equal(await coins(), 0);
    await api('PUT', `orders/${one.id}/cancel`, 200, buyer.token);
    await api('PUT', `orders/${one.id}/cancel`, 200, buyer.token);
    assert.equal(await coins(), 6);
    assert.equal((await start(cart(1, { redeemCoins: true }), null)).amount, 25000, 'guests have no coins');
  });
  await t.test('coins never reduce the payment below one rupee', async () => {
    await User.updateOne({ _id: buyer.id }, { coins: 100000 });
    assert.equal((await start(cart(11, { redeemCoins: true }))).amount, 100); // free delivery
    assert.equal((await start(cart(1, { redeemCoins: true }))).amount, 5000); // delivery is still paid
  });
  await t.test('sales totals count paid orders only', async () => {
    const paid = (await Order.find({ isPaid: true, status: { $ne: 'Cancelled' } })).reduce((n, o) => n + o.totalPrice, 0);
    assert(await Order.countDocuments({ isPaid: false }) > 0);
    const text = JSON.stringify(await api('GET', 'analytics/summary', 200, admin.token));
    assert(text.includes(`"totalRevenue":${paid}`), text.slice(0, 300));
  });
});
