const express = require('express');
const cors = require('cors');
const path = require('path');

// Ensure .env is loaded from backend directory, backend/utils, and current working directory
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config({ path: path.join(__dirname, 'utils', '.env') });
require('dotenv').config();

const connectDB = require('./config/db');

// Route Imports
const productRoutes    = require('./routes/productRoutes');
const orderRoutes      = require('./routes/orderRoutes');
const userRoutes       = require('./routes/userRoutes');
const collectionRoutes = require('./routes/collectionRoutes');
const couponRoutes     = require('./routes/couponRoutes');
const reviewRoutes     = require('./routes/reviewRoutes');
const analyticsRoutes  = require('./routes/analyticsRoutes');
const paymentRoutes    = require('./routes/paymentRoutes');
const shiprocketRoutes = require('./routes/shiprocketRoutes');
const bannerRoutes     = require('./routes/bannerRoutes');
const chatRoutes       = require('./routes/chatRoutes');
const locationRoutes   = require('./routes/locationRoutes');
const deliverySettingsRoutes = require('./routes/deliverySettingsRoutes');

const app = express();
const PORT = process.env.PORT || 5000;


// Middlewares
app.use(cors({
  origin: '*', // Allow frontend HTML pages to call the API
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-dev', 'X-Order-Token', 'x-razorpay-signature']
}));
app.use('/api/payment/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
// Anyone can post to these, so they accept only what a real form needs. The first parser that
// matches reads the request; the large limit below stays for product photos in the admin portal.
app.use('/api/reviews', express.json({ limit: '6mb' }));
app.use(['/api/orders', '/api/payment'], express.json({ limit: '5mb' }));
app.use(['/api/users', '/api/sellers', '/api/newsletter', '/api/enquiries', '/api/blog', '/api/chat', '/api/coupons', '/api/location', '/api/products/:id/reviews'], express.json({ limit: '1mb' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// API Routes
app.use('/api/products',    productRoutes);
app.use('/api/orders',      orderRoutes);
app.use('/api/users',       userRoutes);
app.use('/api/sellers',     require('./routes/sellerRoutes'));
app.use('/api/newsletter',  require('./routes/newsletterRoutes'));
app.use('/api/enquiries',   require('./routes/enquiryRoutes'));
app.use('/api/blog',        require('./routes/blogRoutes'));
app.use('/api/collections', collectionRoutes);
app.use('/api/coupons',     couponRoutes);
app.use('/api/reviews',     reviewRoutes);
app.use('/api/analytics',   analyticsRoutes);
app.use('/api/payment',     require('./routes/orderEmailRoutes'));
app.use('/api/payment',     paymentRoutes);
app.use('/api/shiprocket',  shiprocketRoutes);
app.use('/api/banners',     bannerRoutes);
app.use('/api/chat',        chatRoutes);
app.use('/api/location',    locationRoutes);
app.use('/api/settings/delivery', deliverySettingsRoutes);
app.use('/api/app',         require('./routes/appVersionRoutes'));


// Never return Express error pages or parser details with account data.
app.use('/api', (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON request.' });
  if (err.status === 413) return res.status(413).json({ message: 'Request too large.' });
  res.status(503).json({ message: 'Service temporarily unavailable.' });
});

// Root Healthcheck
app.get('/api', (req, res) => {
  const connected = require('mongoose').connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ status: connected ? 'healthy' : 'unavailable', database: connected ? 'connected' : 'unavailable' });
});

app.get('/api/health', (req, res) => {
  const connected = require('mongoose').connection.readyState === 1;
  res.status(connected ? 200 : 503).json({ status: connected ? 'healthy' : 'unavailable', database: connected ? 'connected' : 'unavailable' });
});

// Explicit public frontend mounts; never expose server files or project archives.
require('./utils/publicFrontend').mountPublicFrontend(app, path.join(__dirname, '..'));

// Short addresses for the information pages: /contact-us -> /pages/contact-us.html
for (const [address, page] of Object.entries({
  'contact-us': 'contact-us', franchise: 'franchise', blog: 'blog', rewards: 'rewards', 'about-us': 'about-us', 'track-order': 'track-order',
  'privacy-policy': 'policies/privacy-policy', 'shipping-info': 'policies/shipping-policy', 'returns-refunds': 'policies/refund-policy', 'terms-of-service': 'policies/terms-of-service',
})) app.get('/' + address, (req, res) => res.redirect('/pages/' + page + '.html'));

// Explicit search route redirect to support legacy /search URLs
app.get('/search', (req, res) => {
  const query = req.query.q || req.query.search || '';
  res.redirect(`/pages/collections.html?search=${encodeURIComponent(query)}`);
});

// Explicit product URL routing: /products/:id -> /pages/product.html?id=:id
app.get('/products/:id', (req, res) => {
  res.redirect(`/pages/product.html?id=${encodeURIComponent(req.params.id)}`);
});

// Explicit collection URL routing: /collections/:category -> /pages/collections.html?category=:category
app.get('/collections/:category', (req, res) => {
  res.redirect(`/pages/collections.html?category=${encodeURIComponent(req.params.category)}`);
});

// Start Server
async function start({ host = '0.0.0.0', port = PORT, databaseOptions } = {}) {
  await connectDB(databaseOptions);
  return app.listen(port, host, () => {
    console.log('ARSHITH Fresh backend listening on ' + host + ':' + port);
  });
}
if (require.main === module) {
  const usb = process.argv.includes('--usb');
  start(usb ? { host: '127.0.0.1', port: 5001, databaseOptions: { autoCreate: false, autoIndex: false } } : undefined).catch(() => {
    console.error('Backend startup failed: database configuration or connection unavailable.');
    process.exitCode = 1;
  });
}
module.exports = { app, start };
