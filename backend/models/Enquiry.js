const mongoose = require('mongoose');

// Customer questions and franchise applications share this collection.
// `type` is set by the server from the address used, never by the sender, so the two never mix.
const enquirySchema = new mongoose.Schema({
  type: { type: String, enum: ['support', 'franchise'], required: true, immutable: true },
  // Made by the form. Sending the same form twice (slow network, double tap) saves it once.
  requestId: { type: String, required: true, unique: true, maxlength: 64 },
  name: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, maxlength: 254 },
  phone: { type: String, required: true, maxlength: 10 },
  message: { type: String, default: '', maxlength: 2000 },
  status: { type: String, enum: ['new', 'in-progress', 'closed'], default: 'new' },
  // Customer questions
  topic: String,
  orderId: String,
  // Franchise applications
  city: String,
  state: String,
  pincode: String,
  experience: String,
  space: String,
  budget: String,
}, { timestamps: true });
enquirySchema.index({ type: 1, createdAt: -1 });

module.exports = mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema);
