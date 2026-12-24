const Order = require('../models/Order');
// Claim after the payment transaction commits, never inside a retryable callback.
// A crashed/failed claim remains visible for operator review rather than silently
// replaying an external shipping operation that may already have succeeded.
async function paymentFulfillment(orderId) {
  // Paid, but it could not be fulfilled: tell the customer and the owner once.
  const refund = await Order.findOneAndUpdate({ _id: orderId, isPaid: true, status: 'Cancelled', refundStatus: 'due', paymentEffectsState: 'pending' }, { $set: { paymentEffectsState: 'complete' } }, { returnDocument: 'after' });
  if (refund) return require('./orderLifecycle').announceChange({ order: refund, changed: true });
  const order = await Order.findOneAndUpdate({ _id: orderId, isPaid: true, inventoryDeducted: true, paymentEffectsState: 'pending' }, { $set: { paymentEffectsState: 'processing' } }, { returnDocument: 'after' });
  if (!order) return;
  try {
    const { sendOrderPlacedNotification, sendAdminOrderPlacedNotification, sendStockAlertNotification } = require('./notificationService');
    const { createShiprocketOrder } = require('./shiprocketService');
    await Promise.all([sendOrderPlacedNotification({ order }), sendAdminOrderPlacedNotification({ order }), createShiprocketOrder(order)]);
    // The customer may have cancelled while the parcel was being booked.
    const latest = await Order.findById(orderId);
    if (latest?.status === 'Cancelled') await require('./shiprocketService').cancelShiprocketOrder(latest);
    const Product = require('../models/Product');
    for (const id of new Set(order.orderItems.map(item => String(item.product)))) {
      const product = await Product.findById(id);
      if (product && product.countInStock <= 10) {
        const quantity = order.orderItems.filter(item => String(item.product) === id).reduce((n, item) => n + item.qty, 0);
        await sendStockAlertNotification({ product, newStock: product.countInStock, oldStock: product.countInStock + quantity });
      }
    }
    await Order.updateOne({ _id: orderId }, { $set: { paymentEffectsState: 'complete' } });
  } catch (_) {
    await Order.updateOne({ _id: orderId }, { $set: { paymentEffectsState: 'review' } });
  }
}
module.exports = { paymentFulfillment };
