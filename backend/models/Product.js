const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter your name'],
    trim: true,
  },
  rating: {
    type: Number,
    required: [true, 'Please select a star rating'],
    min: 1,
    max: 5,
  },
  title: {
    type: String,
    default: '',
    trim: true,
  },
  comment: {
    type: String,
    required: [true, 'Please enter review description'],
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter a product name'],
    trim: true,
  },
  handle: {
    type: String,
    default: '',
    trim: true,
  },
  category: {
    type: String,
    required: [true, 'Please select a category'],
    trim: true,
  },
  subcategory: {
    type: String,
    default: '',
    trim: true,
  },
  tags: [{
    type: String,
    trim: true
  }],
  price: {
    type: Number,
    required: [true, 'Please enter a price'],
    min: 0,
  },
  originalPrice: {
    type: Number,
    default: 0,
  },
  unit: {
    type: String,
    default: '1 kg', // e.g. '1 Litre', '500 g', '250 g', '1 dozen'
  },
  countInStock: {
    type: Number,
    default: 15,
    min: 0,
  },
  // Optional owner-maintained authoritative variants. No frontend constants or
  // fallback prices are imported into this server-side catalog.
  variants: [{
    key: { type: String, required: true },
    unit: { type: String, required: true },
    price: { type: Number, min: 0, required: true },
    countInStock: { type: Number, min: 0, required: true }
  }],
  brand: {
    type: String,
    default: 'Arshith Fresh',
  },
  image: {
    type: String,
    default: '',
  },
  images: [{
    url: { type: String, default: '' },
    alt: { type: String, default: '' }
  }],
  hoverImage: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    default: '',
  },
  rating: {
    type: Number,
    default: 4.9,
  },
  numReviews: {
    type: Number,
    default: 12,
  },
  reviews: [reviewSchema],
  status: { type: String, enum: ['active', 'draft', 'archived'], lowercase: true, trim: true, default: 'active' },
  // When customers could first see it. Phones use this to announce new products.
  publishedAt: { type: Date },
  isFeatured: {
    type: Boolean,
    default: false,
  }
}, { timestamps: true });

// A product added as active, or a draft made active, is new to customers once.
// One that was already on sale is marked so that hiding and showing it again is not announced.
productSchema.pre('save', function () {
  if (this.publishedAt || !(this.isNew || this.isModified('status'))) return;
  if ((this.status || 'active') === 'active') this.publishedAt = new Date();
  else if (!this.isNew) this.publishedAt = new Date(0);
});

productSchema.pre('save', function() {
  if (Array.isArray(this.images) && this.images.length > 0) {
    const first = this.images.find(img => img && img.url);
    if (first && first.url) {
      this.image = first.url;
    }
  }
});

module.exports = mongoose.model('Product', productSchema);
