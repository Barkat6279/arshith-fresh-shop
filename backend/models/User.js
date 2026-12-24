const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter full name'],
  },
  username: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
  sessionVersion: { type: Number, default: 0 },
  coins: { type: Number, default: 0, min: 0 },
  emailVerifiedAt: Date,
  // Legacy accounts predate email verification. An explicit pending state blocks sign-in.
  emailVerified: Boolean,
  disabled: { type: Boolean, default: false },
  email: {
    type: String,
    required: [true, 'Please enter an email'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Please enter a password'],
  },
  phone: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    enum: ['customer', 'admin'],
    default: 'customer',
  },
  avatar: {
    type: String,
    default: '',
  },
  googleId: {
    type: String,
    default: '',
  },
  street: {
    type: String,
    default: '',
  },
  city: {
    type: String,
    default: '',
  },
  postalCode: {
    type: String,
    default: '',
  },
  country: {
    type: String,
    default: 'India',
  },
  resetPasswordToken: {
    type: String,
  },
  resetPasswordExpires: {
    type: Date,
  }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
