// The only place that moves an order between statuses. Status, stock, coins and the
// refund flag change together in one MongoDB transaction, so none can be applied twice.
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { PaymentError, fail } = require('./securePayment');
const { cancelShiprocketOrder } = require('./shiprocketService');

const BEFORE_DISPATCH = ['Placed', 'Pending', 'Confirmed', 'Processing'];
const refuse = (code, message) => { const error = new PaymentError(409, code); error.publicMessage = message; throw error; };

// Accept only an exact order id or payment id. Never guess at a similar order.
async function findOrder(value) {
  const id = String(value || '').trim().replace(/^AF-/i, '');
  if (/^[a-f\d]{24}$/i.test(id)) return Order.findById(id).select('+guestOrderTokenHash +guestOrderTokenExpiresAt');
  return id ? Order.findOne({ transactionId: id }).select('+guestOrderTokenHash +guestOrderTokenExpiresAt') : null;
}

async function moveStock(items, direction, session) {
  for (const item of items || []) {
    const qty = Number(item.qty) || 1;
    let id = item.product;
    if (!id && item.name) id = (await Product.findOne({ name: item.name }).session(session))?._id; // orders from before product ids
    if (!id) continue;
    const enough = direction < 0 ? { countInStock: { $gte: qty } } : {};
    let done = 0;
    if (item.variantKey) {
      done = (await Product.updateOne({ _id: id, ...enough, variants: { $elemMatch: { key: item.variantKey, ...enough } } },
        { $inc: { countInStock: direction * qty, 'variants.$.countInStock': direction * qty } }, { session })).modifiedCount;
    }
    // A variant or product removed from the shop must not block a cancellation.
    if (!done && (direction > 0 || !item.variantKey)) {
      done = (await Product.updateOne({ _id: id, ...enough }, { $inc: { countInStock: direction * qty } }, { session })).modifiedCount;
    }
    if (!done && direction < 0) refuse('INSUFFICIENT_STOCK', 'There is not enough stock to reopen this order.');
  }
}

async function moveCoins(order, amount, session) {
  if (!order.user || !amount) return true;
  const filter = { _id: order.user, ...(amount < 0 ? { coins: { $gte: -amount } } : {}) };
  return (await User.updateOne(filter, { $inc: { coins: amount } }, { session })).modifiedCount === 1;
}

async function changeStatus(orderId, status, { reason = '', byCustomer = false } = {}) {
  if (!Order.schema.path('status').enumValues.includes(status)) fail(400, 'INVALID_STATUS');
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) fail(404, 'ORDER_NOT_FOUND');
      const previous = order.status;
      result = { order, previous, changed: previous !== status };
      if (!result.changed) return;
      if (status === 'Cancelled') {
        if (previous === 'Delivered' || order.isDelivered) refuse('ORDER_DELIVERED', 'Delivered orders cannot be cancelled.');
        if (byCustomer && !BEFORE_DISPATCH.includes(previous)) refuse('ORDER_DISPATCHED', 'This order has already been dispatched, so it can no longer be cancelled. Please contact us for help.');
        if (order.inventoryDeducted) await moveStock(order.orderItems, 1, session);
        if (order.coinsSpent) await moveCoins(order, order.coinsRedeemed, session);
        order.inventoryDeducted = false;
        order.coinsSpent = false;
        order.cancellationReason = String(reason || 'Cancelled by store administration').slice(0, 500);
        if (order.isPaid) order.refundStatus = 'due';
        // Already announced here, so the payment follow-up must not announce it again.
        if (order.isPaid && order.paymentEffectsState === 'pending') order.paymentEffectsState = 'complete';
        if (order.coinsCredited) {
          await User.updateOne({ _id: order.user }, [{ $set: { coins: { $max: [0, { $subtract: ['$coins', order.coinsEarned] }] } } }], { session, updatePipeline: true });
          order.coinsCredited = false;
        }
      } else if (previous === 'Cancelled') {
        if (order.refundStatus === 'refunded') refuse('ORDER_REFUNDED', 'This order was already refunded, so it cannot be reopened.');
        // An unpaid online order takes its stock only when the payment arrives.
        if (order.isPaid || order.paymentSchemaVersion !== 2) {
          await moveStock(order.orderItems, -1, session);
          order.inventoryDeducted = true;
          if (order.coinsRedeemed) {
            if (!await moveCoins(order, -order.coinsRedeemed, session)) refuse('INSUFFICIENT_COINS', 'The customer has already used the coins from this order, so it cannot be reopened.');
            order.coinsSpent = true;
          }
        }
        order.refundStatus = '';
        order.cancellationReason = '';
      }
      order.status = status;
      order.isDelivered = status === 'Delivered';
      if (status === 'Delivered' && order.isPaid && !order.coinsCredited) {
        await moveCoins(order, order.coinsEarned, session);
        order.coinsCredited = true;
      }
      await order.save({ session });
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  } finally { await session.endSession(); }
  return result;
}

// Emails and the courier are told after the change is saved. They never undo it.
async function announceChange({ order, changed }) {
  if (!changed) return;
  const notify = require('./notificationService');
  if (order.status === 'Delivered') return notify.sendOrderDeliveredNotification({ order });
  if (order.status !== 'Cancelled') return notify.sendOrderStatusUpdateNotification({ order, newStatus: order.status });
  const courier = await cancelShiprocketOrder(order);
  await notify.sendOrderCancelledNotification({ order, reason: order.cancellationReason });
  if (order.refundStatus === 'due' || courier !== null) {
    await notify.sendAdminEventAlert({
      subject: 'Action needed: cancelled order AF-' + String(order._id).slice(-8).toUpperCase(),
      heading: 'Cancelled order needs your attention',
      rows: [
        ...(order.refundStatus === 'due' ? [{ label: 'Refund to make', value: '₹' + Number(order.totalPrice).toFixed(2) }, { label: 'Razorpay payment', value: order.razorpayPaymentId || 'See the order' }] : []),
        ...(courier === null ? [] : [{ label: 'Shiprocket', value: courier ? 'Cancel request sent. Please check that it shows as cancelled in Shiprocket.' : 'Could not cancel automatically. Cancel this order in Shiprocket.' }])
      ],
      note: order.refundStatus === 'due' ? 'Make the refund in Razorpay, then press "Mark as refunded" on the order.' : ''
    });
  }
}
const announce = result => { void announceChange(result).catch(error => console.error('Order notification failed:', error.message)); };

module.exports = { findOrder, moveStock, changeStatus, announce, announceChange };
