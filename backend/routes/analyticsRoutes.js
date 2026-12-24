const express = require('express');
const router = express.Router();
const { requireUser } = require('../utils/sessionAuth');
router.use(requireUser(true));
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Collection = require('../models/Collection');

// ============================================================
// GET /api/analytics/summary
// Full financial & sales analytics from all MongoDB collections
// ============================================================
router.get('/summary', async (req, res) => {
  try {
    // ── 1. Products (needed to name each sale's category) ─────
    const allProducts = await Product.find({}).select('name category price countInStock').lean();
    const productMap  = Object.create(null);
    allProducts.forEach(p => {
      productMap[String(p._id)] = p;
      productMap[p.name]        = p; // name fallback
    });

    // ── 2. All orders, newest first, in one pass ──────────────
    // Only the fields the totals need; photos and addresses would make this very heavy.
    // Orders are read a few at a time, so memory stays small however many there are.
    let totalOrders = 0, activeOrders = 0, cancelledOrders = 0, deliveredOrders = 0;
    let totalRevenue = 0, totalDiscount = 0, totalUnitsSold = 0;
    const statusCounts       = Object.create(null);
    const paymentCounts      = Object.create(null);
    const revenueByDate      = Object.create(null);
    const customerOrderMap   = Object.create(null);
    const couponUsageMap     = Object.create(null);
    const categoryRevenueMap = Object.create(null);
    const photoSources       = Object.create(null);
    const productSalesMap    = Object.create(null); // { productName: { units, revenue, product } }

    const orders = Order.find({})
      .select('customerName customerEmail status isPaid paymentMethod totalPrice discountPrice couponCode createdAt orderItems.product orderItems.name orderItems.qty orderItems.price')
      .sort({ createdAt: -1 }).lean().cursor({ batchSize: 500 });

    for await (const o of orders) {
      const cancelled = o.status === 'Cancelled';
      // A sale is paid for, or delivered (older cash orders). Unpaid checkouts do not count.
      const sale = !cancelled && (o.isPaid || o.status === 'Delivered');
      const total = Number(o.totalPrice || 0);

      totalOrders += 1;
      if (cancelled) cancelledOrders += 1;
      if (o.status === 'Delivered') deliveredOrders += 1;

      const status = o.status || 'Placed';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
      const mode = (o.paymentMethod || 'Razorpay Secure').trim();
      paymentCounts[mode] = (paymentCounts[mode] || 0) + 1;
      if (o.couponCode) couponUsageMap[o.couponCode] = (couponUsageMap[o.couponCode] || 0) + 1;

      // Timeline. Legacy orders without a timestamp count toward totals only.
      const date = o.createdAt ? new Date(o.createdAt) : null;
      if (date && Number.isFinite(date.getTime())) {
        const key = date.toISOString().split('T')[0]; // YYYY-MM-DD
        if (!revenueByDate[key]) revenueByDate[key] = { date: key, revenue: 0, orders: 0, cancelled: 0 };
        if (sale) revenueByDate[key].revenue += total;
        else if (cancelled) revenueByDate[key].cancelled += 1;
        revenueByDate[key].orders += 1;
      }

      // Customers who ordered
      const name = o.customerName ?? 'Customer', email = o.customerEmail ?? '';
      const buyer = email || name || String(o._id);
      if (!customerOrderMap[buyer]) customerOrderMap[buyer] = { name, email, orders: 0, spent: 0 };
      customerOrderMap[buyer].orders += 1;

      if (!sale) continue;
      activeOrders += 1;
      totalRevenue += total;
      totalDiscount += Number(o.discountPrice || 0);
      customerOrderMap[buyer].spent += total;

      if (!Array.isArray(o.orderItems)) continue;
      o.orderItems.forEach(item => {
        const qty   = Number(item.qty || 1);
        const price = Number(item.price || 0);
        const lineTotal = qty * price;
        totalUnitsSold += qty;

        // Resolve category
        let category = 'Uncategorized';
        const prod = (item.product && productMap[String(item.product)])
          || productMap[item.name];
        if (prod && prod.category) {
          category = prod.category;
        }

        // Category revenue
        categoryRevenueMap[category] = (categoryRevenueMap[category] || 0) + lineTotal;

        // Product revenue leaderboard
        const productName = item.name || (prod ? prod.name : 'Unknown');
        if (!productSalesMap[productName]) {
          productSalesMap[productName] = {
            name:     productName,
            category: prod ? (prod.category || 'General') : 'General',
            units:    0,
            revenue:  0,
            image:    '',
            stock:    prod ? Number(prod.countInStock ?? 15) : 0,
            price:    prod ? Number(prod.price || 0) : price,
          };
          photoSources[productName] = prod ? { product: prod._id } : { order: o._id };
        }
        productSalesMap[productName].units   += qty;
        productSalesMap[productName].revenue += lineTotal;
      });
    }

    // Average Order Value
    const aov = activeOrders > 0 ? totalRevenue / activeOrders : 0;

    // Delivery rate
    const deliveryRate = totalOrders > 0
      ? Math.round((deliveredOrders / totalOrders) * 100)
      : 0;

    const timeline = Object.values(revenueByDate).sort((a, b) =>
      new Date(a.date) - new Date(b.date)
    );

    // ── 3. Categories and best sellers ─────────────────────────
    const categoryRevenue = Object.entries(categoryRevenueMap)
      .map(([name, revenue]) => ({ name, revenue: Math.round(revenue * 100) / 100 }))
      .sort((a, b) => b.revenue - a.revenue);

    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // ── 4. Photos, read only for the products actually shown ───
    await Promise.all(topProducts.map(async row => {
      const source = photoSources[row.name];
      if (source.product) {
        const prod = await Product.findById(source.product).select('image images').lean();
        row.image = prod?.image || prod?.images?.[0]?.url || '';
      } else {
        const order = await Order.findById(source.order).select('orderItems.name orderItems.image').lean();
        row.image = order?.orderItems?.find(item => (item.name || 'Unknown') === row.name)?.image || '';
      }
    }));

    // ── 5. Products summary ───────────────────────────────────
    let inventoryValue = 0;
    let outOfStock     = 0;
    let lowStock       = 0;

    allProducts.forEach(p => {
      const stock = Number(p.countInStock ?? 15);
      const price = Number(p.price || 0);
      inventoryValue += stock * price;
      if (stock === 0) outOfStock++;
      else if (stock < 10) lowStock++;
    });

    // ── 6. Users / Customers ──────────────────────────────────
    const [totalUsers, adminUsers] = await Promise.all([User.countDocuments({}), User.countDocuments({ role: 'admin' })]);

    const topCustomers = Object.values(customerOrderMap)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5);

    // ── 7. Coupons ────────────────────────────────────────────
    const allCoupons      = await Coupon.find({});
    const activeCoupons   = allCoupons.filter(c => c.isActive);
    const topCoupons = Object.entries(couponUsageMap)
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // ── 8. Collections ────────────────────────────────────────
    const allCollections = await Collection.find({});

    // ── 9. Recent orders for the ledger table ────────────────
    const latestOrders = await Order.find({}).sort({ createdAt: -1 }).limit(20);
    const recentOrders = latestOrders.map(o => ({
      _id:           String(o._id),
      customerName:  o.customerName || 'Customer',
      customerEmail: o.customerEmail || '',
      customerPhone: o.customerPhone || '',
      status:        o.status || 'Placed',
      paymentMethod: o.paymentMethod || 'Razorpay Secure',
      totalPrice:    Number(o.totalPrice || 0),
      itemsPrice:    Number(o.itemsPrice || 0),
      shippingPrice: Number(o.shippingPrice || 0),
      discountPrice: Number(o.discountPrice || 0),
      couponCode:    o.couponCode || '',
      isPaid:        o.isPaid || false,
      orderItems:    o.orderItems || [],
      createdAt:     o.createdAt,
    }));

    // ── Final combined response ───────────────────────────────
    res.json({
      // Overview KPIs
      kpis: {
        totalRevenue:    Math.round(totalRevenue * 100) / 100,
        totalOrders,
        activeOrders,
        cancelledOrders,
        deliveredOrders,
        deliveryRate,
        aov:             Math.round(aov * 100) / 100,
        totalUnitsSold,
        totalDiscount:   Math.round(totalDiscount * 100) / 100,
      },

      // Products
      products: {
        total:          allProducts.length,
        inventoryValue: Math.round(inventoryValue),
        outOfStock,
        lowStock,
      },

      // Customers
      customers: {
        total:     totalUsers,
        customers: totalUsers - adminUsers,
        admins:    adminUsers,
        topCustomers,
      },

      // Coupons
      coupons: {
        total:       allCoupons.length,
        active:      activeCoupons.length,
        inactive:    allCoupons.length - activeCoupons.length,
        topCoupons,
      },

      // Collections
      collections: {
        total: allCollections.length,
        names: allCollections.map(c => c.title || c.name),
      },

      // Chart Data
      charts: {
        // Orders & Revenue over time
        timeline,

        // Revenue split by product category
        categoryRevenue,

        // Order status distribution
        statusCounts,

        // Payment method distribution
        paymentCounts,
      },

      // Top performing products
      topProducts,

      // Recent orders ledger
      recentOrders,

      // Generated at
      generatedAt: new Date().toISOString(),
    });

  } catch (err) {
    console.error('[Analytics API Error]');
    res.status(500).json({ message: 'Failed to compute analytics' });
  }
});

module.exports = router;
