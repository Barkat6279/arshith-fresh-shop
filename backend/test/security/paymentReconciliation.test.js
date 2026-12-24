const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { connectTestDatabase } = require('./localMongo');
const { createReconciler, verifyHmac } = require('../../utils/securePayment');

test('signature validation requires exact bytes, valid HMAC, and configured secret', () => {
  const secret = crypto.randomBytes(32).toString('hex');
  const body = Buffer.from('{ "event": "payment.captured" }');
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  assert(verifyHmac(body, signature, secret));
  assert(!verifyHmac(Buffer.from(JSON.stringify(JSON.parse(body))), signature, secret));
  for (const invalid of [undefined, '', 'simulated_valid_signature', '0'.repeat(64), signature + ' ']) assert(!verifyHmac(body, invalid, secret));
  assert(!verifyHmac(body, signature, ''));
});

test('isolated MongoDB: captured reconciliation is atomic, strict and idempotent', async t => {
  const mongoose = await connectTestDatabase('payments');
  const Order = require('../../models/Order');
  const Product = require('../../models/Product');
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  await Order.init();
  const reconcile = createReconciler({ mongoose, Order, Product });
  const product = await Product.create({ name: 'Isolated security fixture', category: 'Test', price: 100, unit: '1 kg', countInStock: 10 });
  let serial = 0;
  async function pending(qty = 2) {
    return Order.create({ user: new mongoose.Types.ObjectId(), orderItems: [{ product: product._id, name: product.name, qty, price: 100 }], shippingAddress: { address: 'Test address', city: 'Bengaluru', postalCode: '560001' }, status: 'Pending', paymentSchemaVersion: 2, paymentAmountPaise: qty * 10000, paymentCurrency: 'INR', razorpayOrderId: 'order_fixture' + (++serial) });
  }
  const order = await pending();
  const captured = { id: 'pay_fixture1', order_id: order.razorpayOrderId, amount: 20000, currency: 'INR', status: 'captured', captured: true };
  for (const change of [{ amount: 1 }, { currency: 'USD' }, { order_id: 'order_unrelated' }, { status: 'authorized', captured: false }, { captured: false }]) {
    await assert.rejects(reconcile(order._id, { ...captured, ...change }), /PAYMENT_NOT_CAPTURED_OR_MISMATCHED/);
  }
  await assert.rejects(reconcile(new mongoose.Types.ObjectId(), captured), /ORDER_NOT_FOUND/);
  assert.equal((await Product.findById(product._id)).countInStock, 10);
  await Promise.all([reconcile(order._id, captured), reconcile(order._id, captured)]);
  assert.equal((await Product.findById(product._id)).countInStock, 8);
  assert.equal((await Order.findById(order._id)).isPaid, true);
  await reconcile(order._id, captured); // duplicate webhook/status/verify path
  assert.equal((await Product.findById(product._id)).countInStock, 8);
  await assert.rejects(reconcile(order._id, { ...captured, id: 'pay_other' }), /PAYMENT_STATE_CONFLICT/);
  const unavailable = await pending(9);
  await reconcile(unavailable._id, { ...captured, id: 'pay_insufficient', order_id: unavailable.razorpayOrderId, amount: 90000 });
  assert.equal((await Product.findById(product._id)).countInStock, 8);
  const owed = await Order.findById(unavailable._id); // the money was taken, so it must be visible as owed
  assert.deepEqual([owed.isPaid, owed.status, owed.refundStatus, owed.inventoryDeducted], [true, 'Cancelled', 'due', false]);
  const empty = await Product.create({ name: 'Out of stock fixture', category: 'Test', price: 100, countInStock: 0 });
  const atomic = await pending(1);
  atomic.orderItems.push({ product: empty._id, name: empty.name, qty: 1, price: 100 });
  await atomic.save();
  await reconcile(atomic._id, { ...captured, id: 'pay_atomic', order_id: atomic.razorpayOrderId, amount: 10000 });
  assert.equal((await Product.findById(product._id)).countInStock, 8, 'earlier stock decrement rolled back with later item failure');
  assert.equal((await Order.findById(atomic._id)).refundStatus, 'due');
  const legacy = await pending();
  await Order.updateOne({ _id: legacy._id }, { $set: { paymentSchemaVersion: 0 } });
  await assert.rejects(reconcile(legacy._id, { ...captured, order_id: legacy.razorpayOrderId }), /ORDER_REQUIRES_SECURE_REQUOTE/);
});
