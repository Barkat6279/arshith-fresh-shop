const crypto = require('node:crypto');

class PaymentError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
function fail(status, code) { throw new PaymentError(status, code); }
function verifyHmac(message, signature, secret) {
  if (!secret || typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(message).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
function validateCapturedPayment(order, payment) {
  if (!order || order.paymentSchemaVersion !== 2) fail(409, 'ORDER_REQUIRES_SECURE_REQUOTE');
  if (!payment || typeof payment.id !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(payment.id)
      || payment.order_id !== order.razorpayOrderId
      || payment.currency !== 'INR' || payment.currency !== order.paymentCurrency
      || !Number.isSafeInteger(payment.amount) || payment.amount !== order.paymentAmountPaise
      || payment.status !== 'captured' || payment.captured !== true) fail(400, 'PAYMENT_NOT_CAPTURED_OR_MISMATCHED');
}

// Used by verification, status reconciliation and webhooks. All order and stock
// writes share one MongoDB transaction: a retry cannot deduct inventory twice.
function createReconciler({ Order, Product, mongoose }) {
  // Razorpay already holds the money in these cases, so the order is recorded as
  // paid and cancelled with a refund due. Nobody's payment may simply disappear.
  const refundReasons = {
    INSUFFICIENT_STOCK: 'Sold out before the payment was completed',
    INSUFFICIENT_COINS: 'The Fresh Coins on this order were already used',
    ORDER_CANCELLED: ''
  };
  return async function reconcile(orderId, payment) {
    try { return await settle(orderId, payment); } catch (error) {
      if (!Object.hasOwn(refundReasons, error.code)) throw error;
      return settle(orderId, payment, refundReasons[error.code]);
    }
  };
  async function settle(orderId, payment, refundReason) {
    const session = await mongoose.startSession();
    let result;
    try {
      await session.withTransaction(async () => {
        const order = await Order.findById(orderId).session(session);
        if (!order) fail(404, 'ORDER_NOT_FOUND');
        validateCapturedPayment(order, payment);
        if (order.isPaid) {
          if (order.razorpayPaymentId !== payment.id) fail(409, 'PAYMENT_STATE_CONFLICT');
          result = order;
          return;
        }
        if (order.inventoryDeducted || order.paymentStatus !== 'pending') fail(409, 'ORDER_NOT_PENDING');
        order.isPaid = true;
        order.paymentStatus = 'paid';
        order.paidAt = new Date();
        order.razorpayPaymentId = payment.id;
        order.transactionId = payment.id;
        if (refundReason !== undefined) {
          order.status = 'Cancelled';
          order.refundStatus = 'due';
          order.cancellationReason = refundReason || order.cancellationReason;
          await order.save({ session });
          result = order;
          return;
        }
        if (order.status === 'Cancelled') fail(409, 'ORDER_CANCELLED');
        const quantities = new Map();
        for (const item of order.orderItems) {
          if (!item.product || !Number.isSafeInteger(item.qty) || item.qty <= 0) fail(409, 'INVALID_ORDER_ITEM');
          const id = String(item.product) + ':' + (item.variantKey || '');
          quantities.set(id, (quantities.get(id) || 0) + item.qty);
        }
        if (!quantities.size) fail(409, 'INVALID_ORDER_ITEM');
        for (const [key, qty] of quantities) {
          const [id, variantKey] = key.split(':');
          const filter = { _id: id, countInStock: { $gte: qty } };
          const inc = { countInStock: -qty };
          if (variantKey) {
            filter.variants = { $elemMatch: { key: variantKey, countInStock: { $gte: qty } } };
            inc['variants.$.countInStock'] = -qty;
          }
          const updated = await Product.updateOne(filter, { $inc: inc }, { session });
          if (updated.modifiedCount !== 1) fail(409, 'INSUFFICIENT_STOCK');
        }
        if (order.coinsRedeemed) {
          const User = require('../models/User');
          const spent = await User.updateOne({ _id: order.user, coins: { $gte: order.coinsRedeemed } }, { $inc: { coins: -order.coinsRedeemed } }, { session });
          if (spent.modifiedCount !== 1) fail(409, 'INSUFFICIENT_COINS');
          order.coinsSpent = true;
        }
        if (['Pending', 'Placed'].includes(order.status)) order.status = 'Confirmed';
        order.inventoryDeducted = true;
        await order.save({ session });
        result = order;
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
      return result;
    } finally { await session.endSession(); }
  }
}
module.exports = { PaymentError, fail, verifyHmac, validateCapturedPayment, createReconciler };
