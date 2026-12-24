const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Coupon = require('../models/Coupon');
const { findOrder, moveStock, changeStatus, announce } = require('../utils/orderLifecycle');
const { authenticate, requireUser, ownsOrder, errorResponse } = require('../utils/sessionAuth');

// @route   PUT or POST /api/orders/:id/cancel
// @desc    The customer who placed the order can cancel before dispatch; an admin before delivery.
const cancelOrderHandler = async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    await ownsOrder(req, order);
    const admin = (await authenticate(req))?.role === 'admin';
    const reason = req.body?.cancellationReason || req.body?.reason;
    const result = await changeStatus(order._id, 'Cancelled', {
      byCustomer: !admin, reason: admin ? reason : 'Cancelled by customer' + (reason ? ': ' + String(reason).slice(0, 200) : '')
    });
    announce(result);
    const refund = result.order.refundStatus === 'due' ? ' Your refund will reach your original payment method within 5 to 7 working days.' : '';
    res.json({ success: true, message: (result.changed ? 'Order cancelled.' : 'This order is already cancelled.') + (admin ? '' : refund), order: result.order });
  } catch (error) { errorResponse(error, res); }
};
router.put('/:id/cancel', cancelOrderHandler);
router.post('/:id/cancel', cancelOrderHandler);

router.use((req,res,next) => {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  return requireUser(true)(req,res,() => {
    if (req.body && Object.hasOwn(req.body,'isPaid')) return res.status(400).json({message:'Payment state may only be changed by verified reconciliation.'});
    next();
  });
});
const { 
  sendOrderPlacedNotification, 
  sendAdminOrderPlacedNotification
} = require('../utils/notificationService');
const { createShiprocketOrder } = require('../utils/shiprocketService');
const { validateBangaloreDelivery } = require('../utils/bangaloreLocation');

const { parseOrderPage, countOrderStages, findOrderPage } = require('../utils/adminOrderList');
const { streamList } = require('../utils/streamList');
const { reportQuery, reportOrder } = require('../utils/adminOrderReport');

router.get('/admin-page', requireUser(true), async (req, res) => {
  const options = parseOrderPage(req.query);
  if (!options) return res.status(400).json({ message: 'Invalid order filters or page.' });
  res.set('Cache-Control', 'no-store');
  try {
    const [page, counts] = await Promise.all([findOrderPage(Order, options), countOrderStages(Order)]);
    res.json({ ...page, counts });
  } catch (error) { errorResponse(error, res); }
});

router.get('/admin-counts', requireUser(true), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try { res.json(await countOrderStages(Order)); }
  catch (error) { errorResponse(error, res); }
});

// @route   GET /api/orders
// @desc    Get all orders (Admin overview)
router.get('/', requireUser(), async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      res.set('Cache-Control', 'no-store');
      // The dashboard and reports ask for the short version of every order.
      if (req.query.view === 'report') return await streamList(res, reportQuery(Order), reportOrder(Order));
      return await streamList(res, Order.find({}).sort({ createdAt: -1 }));
    }
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching orders' });
  }
});

// @route   POST /api/orders
// @desc    Create a new order (Checkout) & automatically decrement inventory
router.post('/', async (req, res) => {
  try {
    const {
      user,
      customerName,
      customerEmail,
      customerPhone,
      orderItems,
      shippingAddress,
      billingAddress,
      transactionId,
      paymentMethod,
      totalPrice,
      itemsPrice,
      shippingPrice,
      discountPrice,
      discountAmount,
      couponCode,
      isPaid,
      status
    } = req.body;

    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ message: 'No order items provided' });
    }

    if (paymentMethod === 'Cash on Delivery' || paymentMethod === 'COD') {
      return res.status(400).json({ message: 'Cash on Delivery option has been removed. Please complete payment online via Razorpay.' });
    }

    const locationCheck = validateBangaloreDelivery(shippingAddress || {});
    if (!locationCheck.valid) {
      return res.status(400).json({ message: locationCheck.message });
    }

    const validUser = (user && mongoose.Types.ObjectId.isValid(user)) ? user : undefined;

    // Consolidate duplicate products into single item entries with combined quantity
    const itemMap = new Map();
    (orderItems || []).forEach(item => {
      if (!item) return;
      const key = String(item.product || item.name || item.title || '').trim().toLowerCase();
      const qty = Math.max(1, Number(item.qty || item.quantity || 1));
      const price = Number(item.price || 0);
      if (itemMap.has(key)) {
        const existing = itemMap.get(key);
        existing.qty = (Number(existing.qty || 1)) + qty;
      } else {
        itemMap.set(key, {
          ...item,
          product: (item.product && mongoose.Types.ObjectId.isValid(item.product)) ? item.product : undefined,
          name: item.name || item.title || 'Fresh Product',
          qty: qty,
          price: price
        });
      }
    });
    const sanitizedItems = Array.from(itemMap.values());
    const computedItemsSum = sanitizedItems.reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.qty || 1)), 0);

    const cleanCoupon = String(couponCode || '').trim().toUpperCase();
    let verifiedDiscount = discountPrice || discountAmount || 0;
    if (cleanCoupon) {
      const dbCoupon = await Coupon.findOne({ code: cleanCoupon, isActive: true });
      if (!dbCoupon) {
        return res.status(400).json({ message: `Coupon "${cleanCoupon}" is invalid or no longer active.` });
      }
      if (computedItemsSum < (dbCoupon.minOrderAmount || 0)) {
        return res.status(400).json({ message: `Coupon "${cleanCoupon}" requires a minimum order of ₹${dbCoupon.minOrderAmount}.` });
      }
      verifiedDiscount = Math.round((computedItemsSum * dbCoupon.discountPercent) / 100);
    }

    const orderStatus = status || 'Placed';

    const order = new Order({
      user: validUser,
      customerName: customerName || 'Customer',
      customerEmail: customerEmail || '',
      customerPhone: customerPhone || '',
      orderItems: sanitizedItems,
      shippingAddress,
      billingAddress: billingAddress || shippingAddress,
      transactionId: transactionId || '',
      paymentMethod: paymentMethod || 'Razorpay Secure',
      itemsPrice: itemsPrice || computedItemsSum || totalPrice,
      discountPrice: cleanCoupon ? verifiedDiscount : (discountPrice || discountAmount || 0),
      couponCode: cleanCoupon,
      shippingPrice: shippingPrice || 0,
      totalPrice,
      isPaid: isPaid || false,
      status: orderStatus,
      inventoryDeducted: orderStatus !== 'Cancelled'
    });

    await mongoose.connection.transaction(async session => {
      if (order.inventoryDeducted) await moveStock(order.orderItems, -1, session);
      await order.save({ session });
    });
    const createdOrder = order;

    // Trigger non-blocking email notifications & Shiprocket order push
    if (orderStatus !== 'Cancelled') {
      sendOrderPlacedNotification({ order: createdOrder }).catch(err => {
        console.error('Error dispatching order placement email to customer');
      });
      sendAdminOrderPlacedNotification({ order: createdOrder }).catch(err => {
        console.error('Error dispatching order placement email to admin');
      });
      createShiprocketOrder(createdOrder).catch(err => {
        console.warn('[Shiprocket] Auto push notice');
      });
    }

    res.status(201).json(createdOrder);
  } catch (error) {
    if (error.publicMessage) return errorResponse(error, res);
    res.status(400).json({ message: 'Error placing order' });
  }
});

// =========================================================================
// BULK ORDER OPERATIONS (MUST BE DEFINED BEFORE /:id ROUTES)
// =========================================================================

// @route   POST /api/orders/bulk-delete
// @desc    Bulk delete orders (Admin)
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Please provide an array of order IDs' });
    }
    
    let deletedCount = 0;
    for (const id of new Set(ids.map(String))) if (await deleteOrder(id)) deletedCount++;
    const result = { deletedCount };
    res.json({ success: true, message: `Successfully deleted ${result.deletedCount} orders`, count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error performing bulk order delete' });
  }
});

// An order that never left the shop gives its stock back when it is deleted.
async function deleteOrder(id) {
  if (!/^[a-f\d]{24}$/i.test(id)) return false;
  return mongoose.connection.transaction(async session => {
    const order = await Order.findByIdAndDelete(id, { session });
    if (order?.inventoryDeducted && !['Dispatched', 'Shipped', 'Delivered'].includes(order.status)) await moveStock(order.orderItems, 1, session);
    return !!order;
  });
}

// @route   PUT /api/orders/bulk-status
// @desc    Bulk update order statuses (Admin)
router.put('/bulk-status', async (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0 || !status) {
      return res.status(400).json({ message: 'Please provide order IDs and a new status' });
    }

    const reason = req.body.cancellationReason || req.body.reason;
    let updatedCount = 0;
    const problems = [];
    for (const id of new Set(ids.map(String))) {
      try {
        const result = await changeStatus(id, status, { reason });
        announce(result);
        updatedCount++;
      } catch (error) {
        if (error.code === 'INVALID_STATUS') throw error;
        problems.push({ id, message: error.publicMessage || 'This order could not be updated.' });
      }
    }
    if (!updatedCount) return res.status(409).json({ message: problems[0].message, problems });
    res.json({ success: true, message: `Successfully updated ${updatedCount} orders to "${status}"`, count: updatedCount, problems });
  } catch (error) {
    errorResponse(error, res);
  }
});

// =========================================================================
// PARAMETERIZED /:id ROUTES
// =========================================================================

// @route   GET /api/orders/:id
// @desc    Get single order details by ID
router.get('/:id', async (req, res) => {
  try {
    const owned = /^[a-f\d]{24}$/i.test(req.params.id) ? await Order.findById(req.params.id).select('+guestOrderTokenHash +guestOrderTokenExpiresAt') : null;
    await ownsOrder(req,owned);
    const order = await Order.findById(req.params.id).populate('orderItems.product', 'name price image');
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json(order);
  } catch (error) {
    return errorResponse(error,res);
  }
});

// @route   PUT /api/orders/:id/status
// @desc    Update order status (Confirmed, Dispatched, Delivered, Cancelled) & auto adjust stock
router.put('/:id/status', async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const result = await changeStatus(order._id, req.body.status || order.status, { reason: req.body.cancellationReason || req.body.reason });
    announce(result);
    res.json(result.order);
  } catch (error) { errorResponse(error, res); }
});

// @route   PUT /api/orders/:id/refunded
// @desc    Record that the owner has made the refund in Razorpay (Admin)
router.put('/:id/refunded', async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    const updated = order && await Order.findOneAndUpdate({ _id: order._id, status: 'Cancelled', refundStatus: 'due' },
      { $set: { refundStatus: 'refunded', refundedAt: new Date() } }, { returnDocument: 'after' });
    if (!updated) return res.status(409).json({ message: 'This order has no refund waiting.' });
    res.json(updated);
  } catch (error) { errorResponse(error, res); }
});

// @route   DELETE /api/orders/:id
// @desc    Delete single order (Admin)
router.delete('/:id', async (req, res) => {
  try {
    if (!await deleteOrder(req.params.id)) return res.status(404).json({ message: 'Order not found' });
    res.json({ success: true, message: 'Order deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting order' });
  }
});

// @route   POST /api/orders/:id/send-invoice
// @desc    Manually trigger email invoice to customer (Admin action)
router.post('/:id/send-invoice', async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    await sendOrderPlacedNotification({ order });
    sendAdminOrderPlacedNotification({ order }).catch(() => {});
    res.json({ success: true, message: `Invoice email dispatched to ${order.customerEmail || 'customer'}` });
  } catch (error) {
    res.status(500).json({ message: 'Error sending invoice email' });
  }
});

module.exports = router;
