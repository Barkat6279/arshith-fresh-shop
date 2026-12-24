// Removes a customer and what belongs only to them. Order records stay: the shop needs them
// for delivery, refunds and tax. pages/delete-account.html and the privacy policy say so.
const mongoose = require('mongoose');
const User = require('../models/User');
const Review = require('../models/Review');
const ChatConversation = require('../models/ChatConversation');
const NewsletterSubscriber = require('../models/NewsletterSubscriber');
const EmailChallenge = require('../models/EmailChallenge');
const Enquiry = require('../models/Enquiry');
const { updateProductRatingStats } = require('./productRating');

async function deleteCustomerAccount(user) {
  const email = String(user.email).toLowerCase();
  // A review written without signing in belongs to the person with that email address.
  const ownReviews = { $or: [{ userId: user._id }, { userId: null, customerEmail: email }] };
  const anyCase = new RegExp('^' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
  const session = await mongoose.startSession();
  let products = [], deleted = false;
  try {
    await session.withTransaction(async () => {
      products = await Review.distinct('productId', ownReviews).session(session);
      deleted = (await User.deleteOne({ _id: user._id, role: { $ne: 'admin' } }, { session })).deletedCount === 1;
      if (!deleted) return;
      await Review.deleteMany(ownReviews, { session });
      await Review.updateMany({ helpfulUsers: email }, { $pull: { helpfulUsers: email } }, { session });
      await ChatConversation.deleteMany({ customerEmail: anyCase }, { session });
      await NewsletterSubscriber.deleteMany({ email }, { session });
      await Enquiry.deleteMany({ email }, { session });
      await EmailChallenge.deleteMany({ _id: { $in: [email, 'reset:' + email] } }, { session });
    });
  } finally { await session.endSession(); }
  if (deleted) for (const id of products) await updateProductRatingStats(id);
  return deleted;
}
module.exports = { deleteCustomerAccount };
