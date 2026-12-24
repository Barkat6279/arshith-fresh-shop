const { fail } = require('./securePayment');
const { calculateDeliveryFee } = require('./deliveryPricing');
const { validateBangaloreDelivery } = require('./bangaloreLocation');
function paise(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(Math.round(n * 100))) fail(400, 'INVALID_MONEY');
  return Math.round(n * 100);
}
const unitKey = value => String(value || '').toLowerCase().replace(/\s+/g, '').replace(/kilograms?/g, 'kg').replace(/litres?|liters?/g, 'l').replace(/grams?/g, 'g');
function createQuoter({ Product, Coupon, DeliverySettings }) {
  return async (body, user) => {
    if (!Array.isArray(body.orderItems) || !body.orderItems.length || body.orderItems.length > 100) fail(400, 'INVALID_CART');
    const shippingAddress = body.shippingAddress;
    if (!shippingAddress || !String(shippingAddress.address || '').trim() || !String(shippingAddress.city || '').trim() || !/^\d{6}$/.test(String(shippingAddress.postalCode || ''))) fail(400, 'INVALID_ADDRESS');
    if (!validateBangaloreDelivery(shippingAddress).valid) fail(400, 'LOCATION_NOT_SERVICEABLE');
    const map = new Map();
    for (const item of body.orderItems) {
      const qty = Number(item.qty ?? item.quantity);
      if (!Number.isSafeInteger(qty) || qty <= 0) fail(400, 'INVALID_QUANTITY');
      const id = String(item.product || item.productId || item.id || '');
      if (!/^[a-f\d]{24}$/i.test(id)) fail(400, 'UNKNOWN_PRODUCT');
      const product = await Product.findById(id);
      if (!product) fail(400, 'UNKNOWN_PRODUCT');
      if (!Number.isSafeInteger(product.countInStock) || product.countInStock < 0) fail(503, 'INVENTORY_UNAVAILABLE');
      const variants = product.variants || [];
      let variant;
      if (variants.length) {
        const matches = variants.filter(v => item.variantKey ? v.key === item.variantKey : unitKey(v.unit) === unitKey(item.unit));
        if (matches.length !== 1) fail(409, 'AUTHORITATIVE_VARIANT_REQUIRED');
        variant = matches[0];
        if (!Number.isSafeInteger(variant.countInStock) || variant.countInStock < 0) fail(503, 'INVENTORY_UNAVAILABLE');
      } else if (unitKey(item.unit) !== unitKey(product.unit)) fail(409, 'AUTHORITATIVE_VARIANT_REQUIRED');
      const key = id + ':' + (variant?.key || '');
      const previous = map.get(key);
      const totalQty = qty + (previous?.qty || 0);
      if (product.countInStock < totalQty || (variant && variant.countInStock < totalQty)) fail(409, 'INSUFFICIENT_STOCK');
      map.set(key, { product: product._id, productId: id, name: product.name, qty: totalQty, price: paise(variant ? variant.price : product.price) / 100, unit: variant?.unit || product.unit, variantKey: variant?.key || '', image: product.image });
    }
    const orderItems = [...map.values()];
    // Also check shared inventory when multiple variants of one product occur.
    const combined = new Map();
    for (const item of orderItems) combined.set(String(item.product), (combined.get(String(item.product)) || 0) + item.qty);
    for (const [id, qty] of combined) if ((await Product.findById(id)).countInStock < qty) fail(409, 'INSUFFICIENT_STOCK');
    const itemsPaise = orderItems.reduce((n, item) => n + paise(item.price) * item.qty, 0);
    let discountPaise = 0;
    const couponCode = String(body.couponCode || '').trim().toUpperCase();
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode, isActive: true });
      if (!coupon || (coupon.expiresAt && coupon.expiresAt <= new Date()) || itemsPaise < paise(coupon.minOrderAmount)) fail(400, 'INVALID_COUPON');
      // Preserve the existing whole-rupee coupon rounding rule.
      discountPaise = Math.round((itemsPaise / 100) * coupon.discountPercent / 100) * 100;
    }
    const settings = await DeliverySettings.findOne({ key: 'default' });
    if (!settings) fail(503, 'DELIVERY_SETTINGS_UNAVAILABLE');
    const delivery = calculateDeliveryFee(itemsPaise / 100, shippingAddress, settings);
    if (!delivery.isServiceable) fail(400, 'LOCATION_NOT_SERVICEABLE');
    const shippingPaise = paise(delivery.charge);
    const donationPaise = paise(body.donationAmount || 0);
    // Prices are tax-inclusive. 1 Fresh Coin = Rs 1 off the items, from the balance
    // stored on the account. Razorpay needs a payment of at least Rs 1.
    const goodsPaise = Math.max(0, itemsPaise - discountPaise);
    const extrasPaise = shippingPaise + donationPaise;
    const coinsRedeemed = body.redeemCoins === true && user
      ? Math.max(0, Math.min(Math.floor(user.coins || 0), Math.floor((goodsPaise - (extrasPaise < 100 ? 100 : 0)) / 100))) : 0;
    const coinsEarned = user ? Math.floor(itemsPaise / 10000) : 0;
    const amount = goodsPaise - coinsRedeemed * 100 + extrasPaise;
    if (!Number.isSafeInteger(amount) || amount <= 0) fail(400, 'INVALID_ORDER_AMOUNT');
    const quote = { orderItems, shippingAddress, billingAddress: body.billingAddress || shippingAddress, itemsPrice: itemsPaise / 100, discountPrice: discountPaise / 100, shippingPrice: shippingPaise / 100, taxPrice: 0, donationPrice: donationPaise / 100, totalPrice: amount / 100, paymentAmountPaise: amount, paymentCurrency: 'INR', couponCode, coinsRedeemed, coinsEarned };
    if (body.totalPrice !== undefined && paise(body.totalPrice) !== amount) {
      const error = new (require('./securePayment').PaymentError)(409, 'QUOTE_CHANGED');
      error.quote = { totalPrice: quote.totalPrice, itemsPrice: quote.itemsPrice, shippingPrice: quote.shippingPrice, discountPrice: quote.discountPrice, coinsRedeemed };
      throw error;
    }
    return quote;
  };
}
module.exports = { createQuoter, paise };
