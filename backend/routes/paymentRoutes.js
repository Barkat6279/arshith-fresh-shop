const mongoose = require('mongoose');
const Razorpay = require('razorpay');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const DeliverySettings = require('../models/DeliverySettings');
const { createPaymentRouter } = require('./securePaymentRouter');
const { createQuoter } = require('../utils/orderQuote');
const { createReconciler, fail } = require('../utils/securePayment');
const maintenance = () => !['false','0','no','off'].includes(String(process.env.PAYMENT_MAINTENANCE ?? 'true').trim().toLowerCase());
function gateway() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const mode = process.env.RAZORPAY_MODE || 'test';
  if (!['test','live'].includes(mode) || !keyId?.startsWith('rzp_' + mode + '_') || !keySecret) fail(503, 'PAYMENT_GATEWAY_NOT_CONFIGURED');
  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  client.api.rq.defaults.timeout = 15000; // Razorpay's library waits forever by default.
  return { client, keyId, keySecret };
}
module.exports = createPaymentRouter({ Order, mongoose,
  quote: createQuoter({ Product, Coupon, DeliverySettings }),
  reconcile: createReconciler({ Order, Product, mongoose }), gateway, maintenance,
  publicKey: () => process.env.RAZORPAY_KEY_ID,
  webhookSecret: () => process.env.RAZORPAY_WEBHOOK_SECRET,
  onPaid: orderId => require('../utils/paymentFulfillment').paymentFulfillment(orderId)
});
