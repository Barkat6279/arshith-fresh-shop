const express = require('express');
const router = express.Router();
const { requireUser, authenticate } = require('../utils/sessionAuth');
router.use('/admin', requireUser(true));
// Reading and posting reviews also works for guests, so a missing or expired sign-in is not an error here.
const viewerOf = req => authenticate(req).catch(() => null);
const ownsReview = (review, user) => !!user && (review.userId
  ? String(review.userId) === String(user._id)
  : String(review.customerEmail || '').toLowerCase() === user.email);
// Never publish the email addresses or account ids of other customers.
function publicReview(review, viewer) {
  const { customerEmail, userId, helpfulUsers, ...rest } = review.toObject();
  return ownsReview(review, viewer) ? { ...rest, customerEmail } : rest;
}
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { generateOilReviews } = require('../oilReviewsGenerator');
const { sendAdminEventAlert } = require('../utils/notificationService');
const { updateProductRatingStats } = require('../utils/productRating');
const { cleanReviewPictures, PictureError } = require('../utils/reviewPictures');
const { clientIp, limitRequests } = require('../utils/rateLimit');
const writeLimit = limitRequests({ max: 20, windowMs: 15 * 60000, extra: { success: false } });

// Helper to check if a user purchased the product
async function checkVerifiedPurchase(userEmail, userId, productId, productName) {
  try {
    if (!userEmail && !userId) return false;
    
    let queryConditions = [];
    if (userEmail) {
      queryConditions.push({ 'customer.email': userEmail.toLowerCase() });
      queryConditions.push({ customerEmail: userEmail.toLowerCase() });
    }
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      queryConditions.push({ user: new mongoose.Types.ObjectId(userId) });
    }

    if (queryConditions.length === 0) return false;

    const orders = await Order.find({
      $or: queryConditions,
      status: { $nin: ['Cancelled'] }
    });

    for (const order of orders) {
      if (Array.isArray(order.orderItems)) {
        for (const item of order.orderItems) {
          if (item.product && String(item.product) === String(productId)) {
            return true;
          }
          if (productId && String(item._id) === String(productId)) {
            return true;
          }
          if (productName && item.name && item.name.toLowerCase().trim() === productName.toLowerCase().trim()) {
            return true;
          }
        }
      }
    }
    return false;
  } catch (err) {
    console.error('Error checking verified purchase:', err);
    return false;
  }
}

// @route   GET /api/reviews/latest
// @desc    Get latest real customer reviews across all products for homepage showcase
router.get('/latest', async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 12;
    const reviews = await Review.find({})
      .populate('productId', 'name image price category')
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({
      success: true,
      reviews: reviews.map(review => publicReview(review))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching latest reviews', error: error.message });
  }
});

// @route   GET /api/reviews/product/:productId
// @desc    Get all reviews for a product with filtering, sorting, and summary stats
router.get('/product/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const { sort, rating, verifiedOnly } = req.query;

    let targetProductId = productId;
    let product = null;

    if (mongoose.Types.ObjectId.isValid(productId)) {
      try { product = await Product.findById(productId); } catch(e) {}
    }
    if (!product && productId) {
      product = await Product.findOne({
        $or: [{ handle: productId }, { slug: productId }, { id: productId }]
      });
    }
    if (!product && productId) {
      const cleanKey = productId.toLowerCase().replace(/[^a-z0-9]/g, '');
      const allDocs = await Product.find({});
      product = allDocs.find(p => {
        const pIdKey = String(p.id || p._id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const pHandleKey = String(p.handle || p.slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const pNameKey = String(p.name || p.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return (pIdKey && pIdKey === cleanKey) || (pHandleKey && pHandleKey === cleanKey) || (pNameKey && pNameKey === cleanKey);
      });
    }

    if (product) {
      targetProductId = product._id;
    }

    if (!product && !mongoose.Types.ObjectId.isValid(targetProductId)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Auto-seed reviews if product exists and DB has no reviews yet
    const existingCount = await Review.countDocuments({ productId: targetProductId });
    if (existingCount === 0 && product) {
      const prodImg = product.image || (product.images && product.images[0] ? (typeof product.images[0] === 'string' ? product.images[0] : product.images[0].url) : null);
      const generated = generateOilReviews(product.name, targetProductId, null, prodImg);
      await Review.insertMany(generated);
      await updateProductRatingStats(targetProductId);
    }

    // Build filter query
    let filter = { productId: targetProductId };
    if (rating && !isNaN(Number(rating))) {
      filter.rating = Number(rating);
    }
    if (verifiedOnly === 'true') {
      filter.verifiedPurchase = true;
    }

    // Build sort options
    let sortQuery = { createdAt: -1 }; // default most recent
    if (sort === 'rating_desc') {
      sortQuery = { rating: -1, createdAt: -1 };
    } else if (sort === 'rating_asc') {
      sortQuery = { rating: 1, createdAt: -1 };
    } else if (sort === 'helpful') {
      sortQuery = { helpfulCount: -1, createdAt: -1 };
    }

    const reviews = await Review.find(filter).sort(sortQuery);

    const viewer = await viewerOf(req);

    // Calculate rating distribution & breakdown for ALL reviews on this product
    const allReviews = await Review.find({ productId: targetProductId });
    const totalReviews = allReviews.length;

    const distributionCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let totalScore = 0;

    allReviews.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      distributionCounts[star] = (distributionCounts[star] || 0) + 1;
      totalScore += (r.rating || 5);
    });

    const averageRating = totalReviews > 0 ? Math.round((totalScore / totalReviews) * 10) / 10 : 5.0;

    const ratingDistribution = {
      5: totalReviews > 0 ? Math.round((distributionCounts[5] / totalReviews) * 100) : 0,
      4: totalReviews > 0 ? Math.round((distributionCounts[4] / totalReviews) * 100) : 0,
      3: totalReviews > 0 ? Math.round((distributionCounts[3] / totalReviews) * 100) : 0,
      2: totalReviews > 0 ? Math.round((distributionCounts[2] / totalReviews) * 100) : 0,
      1: totalReviews > 0 ? Math.round((distributionCounts[1] / totalReviews) * 100) : 0,
    };

    res.json({
      success: true,
      productId: targetProductId,
      productName: product ? product.name : '',
      averageRating,
      totalReviews,
      distributionCounts,
      ratingDistribution,
      reviews: reviews.map(review => publicReview(review, viewer))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching product reviews', error: error.message });
  }
});

// @route   POST /api/reviews
// @desc    Submit a new customer review (Checks verified purchase & duplicate review)
router.post('/', writeLimit, async (req, res) => {
  try {
    const { productId, rating, title, comment, customerName, images } = req.body;
    // The account comes from the signed session, never from an id or email typed into the request.
    const viewer = await viewerOf(req);
    const customerEmail = viewer ? viewer.email : req.body.customerEmail;

    if ([title, comment, customerName, customerEmail, productId].some(value => value && typeof value !== 'string')) {
      return res.status(400).json({ success: false, message: 'Please check the review details and try again.' });
    }

    if (!productId || !rating || !title || !comment || !customerEmail || !customerName) {
      return res.status(400).json({
        success: false,
        message: 'Please provide rating, title, review comment, name, and email'
      });
    }

    const numRating = Number(rating);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be a number between 1 and 5' });
    }

    if (comment.trim().length < 5) {
      return res.status(400).json({ success: false, message: 'Review comment must be at least 5 characters long' });
    }
    if (comment.trim().length > 2000 || title.trim().length > 150 || customerName.trim().length > 100 || customerEmail.trim().length > 254) {
      return res.status(400).json({ success: false, message: 'This review is too long. Please make it shorter.' });
    }

    let targetProductId = productId;
    let product = null;

    if (mongoose.Types.ObjectId.isValid(productId)) {
      product = await Product.findById(productId);
    }
    if (!product && productId) {
      const cleanSlug = productId.replace(/-/g, ' ').trim();
      product = await Product.findOne({ name: { $regex: cleanSlug, $options: 'i' } });
      if (product) targetProductId = product._id;
    }

    if (!product && !mongoose.Types.ObjectId.isValid(targetProductId)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const sanitizedImages = await cleanReviewPictures(images);

    // Check verified purchase
    const isVerified = !!viewer && await checkVerifiedPurchase(
      viewer.email,
      viewer._id,
      targetProductId,
      product ? product.name : ''
    );


    const newReview = new Review({
      productId: targetProductId,
      productName: product ? product.name : '',
      userId: viewer ? viewer._id : null,
      customerName: customerName.trim(),
      customerEmail: customerEmail.toLowerCase().trim(),
      rating: numRating,
      title: title.trim(),
      comment: comment.trim(),
      images: sanitizedImages,
      verifiedPurchase: isVerified,
    });

    await newReview.save();

    // Recalculate product rating stats
    await updateProductRatingStats(targetProductId);

    // Notify admin of new product review
    sendAdminEventAlert({
      subject: `⭐ [Admin] New ${numRating}★ Review on ${product ? product.name : 'Product'}`,
      heading: '⭐ New Customer Review Submitted',
      rows: [
        { label: 'Product', value: product ? product.name : String(targetProductId) },
        { label: 'Rating', value: `${numRating} / 5` },
        { label: 'Customer', value: `${customerName.trim()} (${customerEmail.toLowerCase().trim()})` },
        { label: 'Verified Buyer', value: isVerified ? 'Yes' : 'No' },
        { label: 'Title', value: title.trim() },
        { label: 'Comment', value: comment.trim() }
      ],
      buttonText: 'Open Admin Dashboard',
      buttonPath: '/admin/dashboard.html'
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: '🎉 Review submitted successfully! Thank you for your feedback.',
      review: newReview
    });
  } catch (error) {
    if (error instanceof PictureError) return res.status(400).json({ success: false, message: error.message });
    res.status(500).json({ success: false, message: 'Error creating review', error: error.message });
  }
});

// @route   PUT /api/reviews/:id
// @desc    Update an existing review (own review)
router.put('/:id', writeLimit, requireUser(), async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, title, comment, images } = req.body;

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    if (req.user.role !== 'admin' && !ownsReview(review, req.user)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own reviews' });
    }

    if (rating !== undefined) review.rating = Number(rating);
    if (title !== undefined) review.title = title.trim();
    if (comment !== undefined) review.comment = comment.trim();
    if (Array.isArray(images)) review.images = await cleanReviewPictures(images, review.images);

    await review.save();

    // Recalculate product rating stats
    await updateProductRatingStats(review.productId);

    res.json({
      success: true,
      message: 'Review updated successfully!',
      review
    });
  } catch (error) {
    if (error instanceof PictureError) return res.status(400).json({ success: false, message: error.message });
    res.status(500).json({ success: false, message: 'Error updating review', error: error.message });
  }
});

// @route   DELETE /api/reviews/:id
// @desc    Delete own review
router.delete('/:id', requireUser(), async (req, res) => {
  try {
    const { id } = req.params;

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    if (req.user.role !== 'admin' && !ownsReview(review, req.user)) {
      return res.status(403).json({ success: false, message: 'You can only delete your own reviews' });
    }

    const productId = review.productId;
    await Review.findByIdAndDelete(id);

    // Recalculate product rating stats
    await updateProductRatingStats(productId);

    res.json({ success: true, message: 'Review deleted successfully', id });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting review', error: error.message });
  }
});

// @route   POST /api/reviews/:id/helpful
// @desc    Mark review as helpful (Toggle / vote once)
router.post('/:id/helpful', async (req, res) => {
  try {
    const { id } = req.params;
    const { userIdentifier } = req.body; // email or IP
    const voterId = String(userIdentifier || clientIp(req)).toLowerCase().trim().slice(0, 254);

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    if (!Array.isArray(review.helpfulUsers)) {
      review.helpfulUsers = [];
    }

    const alreadyVoted = review.helpfulUsers.includes(voterId);
    if (alreadyVoted) {
      // Un-vote
      review.helpfulUsers = review.helpfulUsers.filter(u => u !== voterId);
      review.helpfulCount = Math.max(0, (review.helpfulCount || 1) - 1);
    } else {
      // Vote helpful
      review.helpfulUsers.push(voterId);
      review.helpfulCount = (review.helpfulCount || 0) + 1;
    }

    await review.save();

    res.json({
      success: true,
      helpfulCount: review.helpfulCount,
      isHelpful: !alreadyVoted,
      message: alreadyVoted ? 'Helpful vote removed' : 'Thank you for your feedback!'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error voting helpful', error: error.message });
  }
});

// ==========================================
// ADMIN REVIEWS MANAGEMENT ENDPOINTS
// ==========================================

// @route   GET /api/reviews/admin/all
// @desc    Get all reviews across all products for admin
router.get('/admin/all', async (req, res) => {
  try {
    const { search, rating, page = 1, limit = 50 } = req.query;
    let query = {};

    if (rating && !isNaN(Number(rating))) {
      query.rating = Number(rating);
    }

    if (search) {
      query.$or = [
        { productName: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { customerEmail: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { comment: { $regex: search, $options: 'i' } },
      ];
    }

    const reviews = await Review.find(query)
      .populate('productId', 'name image price category')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const totalReviews = await Review.countDocuments(query);
    // The database adds these up, so review photos are not loaded just to count.
    const [totals] = await Review.aggregate([{ $group: {
      _id: null,
      count: { $sum: 1 },
      ratings: { $sum: { $cond: [{ $gt: ['$rating', 0] }, '$rating', 5] } },
      five: { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
      verified: { $sum: { $cond: [{ $eq: ['$verifiedPurchase', true] }, 1, 0] } }
    } }]);

    const totalAll = totals?.count || 0;
    const avgStoreRating = totalAll > 0
      ? Math.round((totals.ratings / totalAll) * 10) / 10
      : 5.0;

    const fiveStarCount = totals?.five || 0;
    const verifiedCount = totals?.verified || 0;

    res.json({
      success: true,
      reviews,
      total: totalReviews,
      stats: {
        totalAll,
        avgStoreRating,
        fiveStarCount,
        verifiedCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching admin reviews', error: error.message });
  }
});

// @route   DELETE /api/reviews/admin/:id
// @desc    Admin delete a review
router.delete('/admin/:id', async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found to delete' });
    }
    await updateProductRatingStats(review.productId);
    res.json({ success: true, message: 'Review deleted by admin successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting review', error: error.message });
  }
});

module.exports = router;
