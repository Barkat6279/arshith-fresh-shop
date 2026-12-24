const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false, // Supports guest checkout
  },
  customerName: {
    type: String,
    default: 'Customer',
  },
  customerEmail: {
    type: String,
    default: '',
  },
  customerPhone: {
    type: String,
    default: '',
  },
  orderItems: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: false,
      },
      productId: { type: String, default: '' },
      name: { type: String, required: true },
      qty: { type: Number, required: true, default: 1 },
      price: { type: Number, required: true },
      unit: { type: String, default: '1 kg' },
      variantKey: { type: String, default: '' },
      image: { type: String },
    }
  ],
  shippingAddress: {
    address: { type: String, required: true },
    apartment: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, default: '' },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'India' },
  },
  billingAddress: {
    address: { type: String, default: '' },
    apartment: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    country: { type: String, default: 'India' },
  },
  transactionId: {
    type: String,
    default: '',
  },
  paymentMethod: {
    type: String,
    default: 'Razorpay Secure',
  },
  itemsPrice: {
    type: Number,
    required: true,
    default: 0.0,
  },
  discountPrice: {
    type: Number,
    default: 0.0,
  },
  taxPrice: { type: Number, default: 0 },
  donationPrice: { type: Number, default: 0 },
  couponCode: {
    type: String,
    default: '',
  },
  shippingPrice: {
    type: Number,
    required: true,
    default: 0.0,
  },
  totalPrice: {
    type: Number,
    required: true,
    default: 0.0,
  },
  status: {
    type: String,
    enum: ['Placed', 'Pending', 'Confirmed', 'Processing', 'Dispatched', 'Shipped', 'Delivered', 'Cancelled'],
    default: 'Placed',
  },
  cancellationReason: {
    type: String,
    default: '',
  },
  isPaid: {
    type: Boolean,
    default: false,
  },
  paidAt: {
    type: Date,
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed'],
    default: 'pending',
  },
  razorpayOrderId: {
    type: String,
  },
  razorpayPaymentId: {
    type: String,
  },
  razorpaySignature: {
    type: String,
  },
  paymentSchemaVersion: { type: Number, default: 0 },
  paymentEffectsState: { type: String, enum: ['pending', 'processing', 'complete', 'review'], default: 'pending' },
  // Razorpay refunds are made by the store owner; this records what is still owed.
  refundStatus: { type: String, enum: ['', 'due', 'refunded'], default: '' },
  refundedAt: Date,
  coinsRedeemed: { type: Number, default: 0, min: 0 },
  coinsSpent: { type: Boolean, default: false },
  coinsEarned: { type: Number, default: 0, min: 0 },
  coinsCredited: { type: Boolean, default: false },
  shiprocketOrderId: { type: String, default: '' },
  awbCode: { type: String, default: '' },
  paymentAmountPaise: { type: Number, min: 1 },
  paymentCurrency: { type: String, enum: ['INR'] },
  guestOrderTokenHash: { type: String, select: false },
  guestOrderTokenExpiresAt: { type: Date, select: false },
  isDelivered: {
    type: Boolean,
    default: false,
  },
  inventoryDeducted: {
    type: Boolean,
    default: false,
  }
}, { timestamps: true });

// Admin pagination uses a stable secondary key for orders placed at the same time.
orderSchema.index({ createdAt: -1, _id: -1 });
orderSchema.index({ totalPrice: -1, createdAt: -1, _id: -1 });
// A customer's own orders, a guest order looked up by its number, and older orders matched by email.
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ transactionId: 1 });
orderSchema.index({ customerEmail: 1 });
orderSchema.index({ 'customer.email': 1 }, { sparse: true });
orderSchema.index({ customerEmail: 1 }, { name: 'customerEmail_any_case', collation: { locale: 'en', strength: 2 } });

// Deployment requires a duplicate-data/index preflight; never build these on
// production as part of the local test runner.
orderSchema.index({ razorpayPaymentId: 1 }, {
  unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string', $gt: '' } }
});
orderSchema.index({ razorpayOrderId: 1 }, {
  unique: true, partialFilterExpression: { razorpayOrderId: { $type: 'string', $gt: '' } }
});

module.exports = mongoose.model('Order', orderSchema);
