const express = require('express');
const crypto = require('node:crypto');
const { fail, verifyHmac } = require('../utils/securePayment');
const { normalizeEmail, validEmail, normalizePhone } = require('../utils/customerValidation');
const emailDomain = require('../utils/emailDomain');
const { isConfirmed } = require('../utils/orderEmail');
const { GUEST_ORDER_DAYS, authenticate, ownsOrder, errorResponse } = require('../utils/sessionAuth');
const safeOrder = order => {
  const value = order.toObject ? order.toObject() : { ...order };
  delete value.guestOrderTokenHash;
  delete value.guestOrderTokenExpiresAt;
  delete value.razorpaySignature;
  return value;
};
// The reason in the server log, never a key, customer or payment detail.
const logGateway = (step, error) => console.error(`[Payment] ${step} failed:`, error?.statusCode || error?.code || error?.name || 'unknown', String(error?.error?.description || '').slice(0, 200));
const refundDue = order => order.status === 'Cancelled' && order.isPaid;
const refundMessage = 'We received your payment, but this order was cancelled: it was sold out, or cancelled before the payment finished. Your money will be returned to your original payment method within 5 to 7 working days.';
function createPaymentRouter({ Order, mongoose, quote, reconcile, gateway, maintenance, publicKey, webhookSecret, onPaid = async () => {} }) {
  const router = express.Router();
  const action = fn => async (req, res) => {
    try { await fn(req, res); } catch (error) {
      if (error.quote) return res.status(409).json({ success: false, code: error.code, message: 'Current server quote differs; review your cart before paying.', quote: error.quote });
      errorResponse(error, res);
    }
  };
  const findOrder = async id => {
    if (!/^[a-f\d]{24}$/i.test(String(id || ''))) fail(404, 'ORDER_NOT_FOUND');
    return Order.findById(id).select('+guestOrderTokenHash +guestOrderTokenExpiresAt');
  };
  const requireDatabase = () => { if (mongoose.connection.readyState !== 1) fail(503, 'DATABASE_UNAVAILABLE'); };
  router.get('/status', (_, res) => res.json({ success: true, maintenance: maintenance(), message: maintenance() ? 'Our online payment server is currently under service. Please try again later.' : 'Online payments active' }));
  router.get('/key', (_, res) => res.json({ success: true, key: publicKey() || '', configured: !!publicKey(), maintenance: maintenance() }));
  router.post('/create-order', action(async (req, res) => {
    if (maintenance()) return res.status(503).json({ success: false, maintenance: true, message: 'Our online payment server is currently under service. Please try again later.' });
    requireDatabase();
    const user = await authenticate(req); // invalid supplied sessions are never treated as guests
    // Every order needs an email for the receipt and a mobile number for the delivery.
    const customerEmail = normalizeEmail(req.body.customerEmail) || user?.email || '';
    const customerPhone = String(req.body.customerPhone || '').trim() || user?.phone || '';
    if (!validEmail(customerEmail)) return res.status(400).json({ success: false, code: 'EMAIL_REQUIRED', message: 'Please enter a valid email address.' });
    if (!normalizePhone(customerPhone)) return res.status(400).json({ success: false, code: 'PHONE_REQUIRED', message: 'Please enter a valid 10-digit mobile number.' });
    const customerName = String(req.body.customerName || user?.name || '').trim().slice(0, 150);
    if (!customerName) return res.status(400).json({ success: false, code: 'NAME_REQUIRED', message: 'Please enter your full name.' });
    if (!isConfirmed(customerEmail, user, req.body.emailNote)) {
      if (!await emailDomain.canReceiveMail(customerEmail)) return res.status(400).json({ success: false, code: 'EMAIL_NOT_REAL', message: 'This email address does not exist. Check the spelling after the @.' });
      // App version 1.1 and older has no place to type the code, so only newer versions are asked for it.
      if (req.body.emailCodes === true) return res.status(403).json({ success: false, code: 'EMAIL_NOT_CONFIRMED', message: 'Please confirm your email address with the code we send.' });
    }
    const pricing = await quote(req.body, user);
    const provider = gateway();
    const token = user ? null : crypto.randomBytes(32).toString('hex');
    const order = await Order.create({ ...pricing, user: user?._id,
      customerName,
      customerEmail,
      customerPhone,
      status: 'Pending', paymentStatus: 'pending', paymentSchemaVersion: 2,
      guestOrderTokenHash: token ? crypto.createHash('sha256').update(token).digest('hex') : undefined,
      guestOrderTokenExpiresAt: token ? new Date(Date.now() + GUEST_ORDER_DAYS * 86400000) : undefined
    });
    try {
      const paymentOrder = await provider.client.orders.create({ amount: pricing.paymentAmountPaise, currency: 'INR', receipt: String(order._id) });
      if (!paymentOrder || !/^order_[A-Za-z0-9]+$/.test(paymentOrder.id) || paymentOrder.amount !== pricing.paymentAmountPaise || paymentOrder.currency !== 'INR') fail(503, 'INVALID_GATEWAY_ORDER');
      order.razorpayOrderId = paymentOrder.id;
      await order.save();
      res.status(201).json({ success: true, order: paymentOrder, dbOrderId: String(order._id), key: provider.keyId, orderToken: token || undefined, quote: { totalPrice: pricing.totalPrice } });
    } catch (error) {
      logGateway('create-order', error);
      await Order.updateOne({ _id: order._id, isPaid: false }, { $set: { paymentStatus: 'failed' } }).catch(() => {});
      fail(503, 'PAYMENT_GATEWAY_UNAVAILABLE');
    }
  }));
  router.post('/verify', action(async (req, res) => {
    requireDatabase();
    const order = await findOrder(req.body.dbOrderId);
    await ownsOrder(req, order);
    const provider = gateway();
    const { razorpay_payment_id: id, razorpay_signature: signature, razorpay_order_id: suppliedOrder } = req.body;
    if (!/^pay_[A-Za-z0-9]+$/.test(String(id || '')) || suppliedOrder !== order.razorpayOrderId
        || !verifyHmac(order.razorpayOrderId + '|' + id, signature, provider.keySecret)) fail(400, 'INVALID_PAYMENT_SIGNATURE');
    const payment = await provider.client.payments.fetch(id).catch(error => { logGateway('verify', error); throw error; });
    const updated = await reconcile(order._id, payment);
    void onPaid(order._id).catch(() => {});
    if (refundDue(updated)) return res.status(409).json({ success: false, isPaid: true, cancelled: true, code: 'ORDER_CANCELLED_REFUND_DUE', message: refundMessage, order: safeOrder(updated) });
    res.json({ success: true, order: safeOrder(updated) });
  }));
  router.get('/check-status/:dbOrderId', action(async (req, res) => {
    requireDatabase();
    const order = await findOrder(req.params.dbOrderId);
    await ownsOrder(req, order);
    if (order.paymentSchemaVersion !== 2) fail(409, 'ORDER_REQUIRES_SECURE_REQUOTE');
    const paid = value => res.json(refundDue(value) ? { success: false, isPaid: true, cancelled: true, message: refundMessage, order: safeOrder(value) } : { success: true, isPaid: true, order: safeOrder(value) });
    if (order.isPaid) return paid(order);
    if (!order.razorpayOrderId) return res.json({ success: true, isPaid: false });
    const payments = await gateway().client.orders.fetchPayments(order.razorpayOrderId).catch(error => { logGateway('check-status', error); throw error; });
    const captured = payments.items?.find(payment => payment.status === 'captured' && payment.captured === true);
    if (!captured) return res.json({ success: true, isPaid: false, order: safeOrder(order) });
    const updated = await reconcile(order._id, captured);
    void onPaid(order._id).catch(() => {});
    paid(updated);
  }));
  router.post('/webhook', action(async (req, res) => {
    const secret = webhookSecret();
    if (!secret) fail(503, 'WEBHOOK_SECRET_NOT_CONFIGURED');
    if (!Buffer.isBuffer(req.body) || !verifyHmac(req.body, req.get('x-razorpay-signature'), secret)) fail(400, 'INVALID_WEBHOOK_SIGNATURE');
    let event;
    try { event = JSON.parse(req.body.toString('utf8')); } catch (_) { fail(400, 'INVALID_WEBHOOK_BODY'); }
    if (!['payment.captured', 'order.paid'].includes(event.event)) return res.json({ success: true, ignored: true });
    requireDatabase();
    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id) fail(400, 'INVALID_WEBHOOK_PAYMENT');
    const order = await Order.findOne({ razorpayOrderId: payment.order_id });
    if (!order) fail(404, 'ORDER_NOT_FOUND');
    // Re-fetch from Razorpay; a signed notification alone cannot substitute a
    // different amount, order association or captured status.
    const confirmed = await gateway().client.payments.fetch(payment.id).catch(error => { logGateway('webhook', error); throw error; });
    if (confirmed.order_id !== payment.order_id || confirmed.id !== payment.id || confirmed.amount !== payment.amount || confirmed.currency !== payment.currency || confirmed.status !== payment.status || payment.captured !== true) fail(400, 'WEBHOOK_PAYMENT_MISMATCH');
    await reconcile(order._id, confirmed);
    void onPaid(order._id).catch(() => {});
    res.json({ success: true });
  }));
  router.post('/payment-incomplete', action(async (req, res) => {
    requireDatabase();
    const order = await findOrder(req.body.dbOrderId);
    await ownsOrder(req, order);
    // Closing the browser is not authoritative payment failure. A captured
    // payment may still arrive via webhook/status; leave its pending state intact.
    res.json({ success: true, isPaid: order.isPaid, message: 'Payment dismissal recorded by client; server confirmation still required.' });
  }));
  return router;
}
module.exports = { createPaymentRouter, safeOrder };
