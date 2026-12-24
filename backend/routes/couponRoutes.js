const express = require('express');
const router = express.Router();
const { requireUser } = require('../utils/sessionAuth');
router.use((req,res,next) => {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  // Customers and guests check a code at checkout. This only reads the coupon.
  if (req.method === 'POST' && req.path === '/validate') return next();
  if (/\/reviews$/.test(req.path)) return requireUser()(req,res,next);
  return requireUser(true)(req,res,next);
});
const Coupon = require('../models/Coupon');

// The admin picks a calendar day; the code works until the end of that day in India.
// undefined = not sent, null = no end date, false = not a real day.
function endOfDay(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) return false;
  return new Date(value + 'T23:59:59.999+05:30');
}
const indiaDay = date => date ? new Date(date.getTime() + 5.5 * 3600000).toISOString().slice(0, 10) : '';
const BAD_DAY = 'Please choose a correct end date';
const PAST_DAY = 'The end date has already passed. Choose today or a later day.';

// @route   GET /api/coupons
// @desc    Get all active coupons for storefront (from MongoDB only)
router.get('/', async (req, res) => {
  try {
    const coupons = await Coupon.find(Coupon.usable()).sort({ minOrderAmount: 1 });
    res.json(coupons || []);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching coupons', error: error.message });
  }
});

// @route   GET /api/coupons/all
// @desc    Get all coupons (active & inactive) for Admin Management
router.get('/all', requireUser(true), async (req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ minOrderAmount: 1 });
    res.json(coupons || []);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching coupons', error: error.message });
  }
});

// =========================================================================
// VALIDATION & BULK OPERATIONS (MUST BE DEFINED BEFORE /:id ROUTES)
// =========================================================================

// @route   POST or GET /api/coupons/validate
// @desc    Validate a coupon code against active MongoDB coupons & cart subtotal
router.all('/validate', async (req, res) => {
  try {
    const code = req.body?.code || req.query.code;
    const subtotal = req.body?.subtotal || req.query.subtotal;
    const cleanCode = (typeof code === 'string' ? code : '').trim().slice(0, 60).toUpperCase();
    const numSubtotal = Number(subtotal) || 0;

    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Please enter a coupon code.' });
    }

    // Validate strictly against active coupons in MongoDB (managed in Admin)
    const coupon = await Coupon.findOne({ code: cleanCode, ...Coupon.usable() });

    if (!coupon) {
      return res.status(400).json({
        success: false,
        message: `Invalid or expired coupon code "${cleanCode}".`
      });
    }

    // Check minimum order amount if subtotal is provided
    if (numSubtotal > 0 && numSubtotal < coupon.minOrderAmount) {
      const remaining = coupon.minOrderAmount - numSubtotal;
      return res.status(400).json({
        success: false,
        message: `Coupon "${coupon.code}" requires a minimum order of ₹${coupon.minOrderAmount.toLocaleString('en-IN')}. Add ₹${remaining.toLocaleString('en-IN')} more to unlock ${coupon.discountPercent}% OFF!`,
        minOrderAmount: coupon.minOrderAmount,
        remaining
      });
    }

    // Calculate discount amount
    const discountAmount = numSubtotal > 0 ? Math.round((numSubtotal * coupon.discountPercent) / 100) : 0;
    const newTotal = Math.max(0, numSubtotal - discountAmount);

    res.json({
      success: true,
      message: `🎉 Coupon "${coupon.code}" applied! Saved ${coupon.discountPercent}% OFF (₹${discountAmount.toLocaleString('en-IN')}).`,
      coupon: {
        code: coupon.code,
        discountPercent: coupon.discountPercent,
        discountAmount,
        minOrderAmount: coupon.minOrderAmount,
        description: coupon.description,
        newTotal
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: 'Error validating coupon', error: error.message });
  }
});

// @route   POST /api/coupons/bulk-delete
// @desc    Bulk delete coupons (Admin)
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Please provide an array of coupon IDs' });
    }
    const result = await Coupon.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: `Successfully deleted ${result.deletedCount} coupons`, count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error performing bulk coupon delete', error: error.message });
  }
});

// @route   PUT /api/coupons/bulk-status
// @desc    Bulk update coupon active status (Admin)
router.put('/bulk-status', async (req, res) => {
  try {
    const { ids, isActive } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Please provide coupon IDs' });
    }
    const result = await Coupon.updateMany(
      { _id: { $in: ids } },
      { $set: { isActive: !!isActive } }
    );
    res.json({ success: true, message: `Updated status for ${result.modifiedCount} coupons`, count: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error updating bulk coupon status', error: error.message });
  }
});

// @route   POST /api/coupons
// @desc    Create a new coupon (Admin)
router.post('/', async (req, res) => {
  try {
    const { code, discountPercent, minOrderAmount, description, isActive, expiresAt } = req.body;
    const cleanCode = (code || '').trim().toUpperCase();

    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }

    if (!discountPercent || Number(discountPercent) <= 0 || Number(discountPercent) > 100) {
      return res.status(400).json({ success: false, message: 'Discount percentage must be between 1 and 100' });
    }

    const ends = endOfDay(expiresAt);
    if (ends === false) return res.status(400).json({ success: false, message: BAD_DAY });
    if (ends && ends <= new Date()) return res.status(400).json({ success: false, message: PAST_DAY });

    // Check if code already exists
    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ success: false, message: `Coupon code "${cleanCode}" already exists` });
    }

    const newCoupon = new Coupon({
      code: cleanCode,
      discountPercent: Number(discountPercent),
      minOrderAmount: Number(minOrderAmount) || 0,
      description: description || `${discountPercent}% OFF on orders above ₹${Number(minOrderAmount) || 0}`,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      expiresAt: ends || undefined
    });

    const saved = await newCoupon.save();
    res.status(201).json({ success: true, message: 'Coupon created successfully!', data: saved, ...saved.toObject() });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error creating coupon', error: error.message });
  }
});

// =========================================================================
// PARAMETERIZED /:id ROUTES
// =========================================================================

// @route   GET /api/coupons/:id
// @desc    Get single coupon by ID
router.get('/:id', async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }
    res.json({ success: true, data: coupon, ...coupon.toObject() });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error retrieving coupon', error: error.message });
  }
});

// @route   PUT /api/coupons/:id
// @desc    Update a coupon (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { code, discountPercent, minOrderAmount, description, isActive, expiresAt } = req.body;
    const coupon = await Coupon.findById(req.params.id);

    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }

    const ends = endOfDay(expiresAt);
    if (ends === false) return res.status(400).json({ success: false, message: BAD_DAY });
    // An ended coupon can still be edited while its old end date stays as it was.
    const ended = ends && ends <= new Date();
    if (ended && indiaDay(ends) !== indiaDay(coupon.expiresAt)) {
      return res.status(400).json({ success: false, message: PAST_DAY });
    }
    if (ends !== undefined && !ended) coupon.expiresAt = ends || undefined;

    if (code) coupon.code = code.trim().toUpperCase();
    if (discountPercent !== undefined) coupon.discountPercent = Number(discountPercent);
    if (minOrderAmount !== undefined) coupon.minOrderAmount = Number(minOrderAmount);
    if (description !== undefined) coupon.description = description;
    if (isActive !== undefined) coupon.isActive = Boolean(isActive);

    const updated = await coupon.save();
    res.json({ success: true, message: 'Coupon updated successfully!', data: updated, ...updated.toObject() });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating coupon', error: error.message });
  }
});

// @route   DELETE /api/coupons/:id
// @desc    Delete a coupon (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Coupon.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Coupon not found' });
    }
    res.json({ success: true, message: 'Coupon deleted successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting coupon', error: error.message });
  }
});

module.exports = router;
