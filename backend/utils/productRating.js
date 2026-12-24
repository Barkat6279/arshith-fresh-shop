const mongoose = require('mongoose');
const Review = require('../models/Review');
const Product = require('../models/Product');

// Helper to recalculate average rating and review count on a product
async function updateProductRatingStats(productId) {
  try {
    if (!productId) return;
    const stats = await Review.aggregate([
      { $match: { productId: new mongoose.Types.ObjectId(productId) } },
      {
        $group: {
          _id: '$productId',
          avgRating: { $avg: '$rating' },
          numReviews: { $sum: 1 }
        }
      }
    ]);

    if (stats.length > 0) {
      const avg = Math.round(stats[0].avgRating * 10) / 10;
      await Product.findByIdAndUpdate(productId, {
        rating: avg,
        numReviews: stats[0].numReviews
      });
    } else {
      await Product.findByIdAndUpdate(productId, {
        rating: 5.0,
        numReviews: 0
      });
    }
  } catch (err) {
    console.error('Error updating product rating stats:', err);
  }
}

module.exports = { updateProductRatingStats };
