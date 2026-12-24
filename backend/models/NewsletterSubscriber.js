const mongoose = require('mongoose');

const subscriberSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
}, { timestamps: true });

module.exports = mongoose.models.NewsletterSubscriber || mongoose.model('NewsletterSubscriber', subscriberSchema);
