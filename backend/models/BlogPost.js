const mongoose = require('mongoose');

// `body` is plain text with a few marks (see backend/data/blogArticles.js). It is never treated as HTML.
const blogPostSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, maxlength: 80 },
  title: { type: String, required: true, maxlength: 160 },
  excerpt: { type: String, required: true, maxlength: 400 },
  category: { type: String, default: '', maxlength: 40 },
  author: { type: String, default: '', maxlength: 80 },
  image: { type: String, default: '', maxlength: 600 },
  body: { type: String, required: true, maxlength: 40000 },
  published: { type: Boolean, default: false },
  publishedAt: Date,
}, { timestamps: true });

module.exports = mongoose.models.BlogPost || mongoose.model('BlogPost', blogPostSchema);
