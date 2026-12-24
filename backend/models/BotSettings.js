const mongoose = require('mongoose');

const botSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    default: 'default'
  },
  greeting: {
    type: String,
    default: "Hii! 👋 Welcome to Arshith Fresh! I'm your AI shopping assistant. How can I help you today?"
  },
  quickActions: [
    {
      label: { type: String, required: true },
      action: { type: String, default: 'chat' },
      value: { type: String, default: '' }
    }
  ],
  storePolicies: {
    freeShippingThreshold: { type: Number, default: 2000 },
    deliveryTimeDays: { type: String, default: '1 to 2 business days' },
    returnWindowDays: { type: Number, default: 1 },
    supportEmail: { type: String, default: 'support@arshithfresh.com' },
    supportPhone: { type: String, default: '+91 8618471424' },
    supportHours: { type: String, default: 'Mon-Sat, 9:00 AM - 7:00 PM IST' },
    whatsappUrl: { type: String, default: 'https://api.whatsapp.com/send/?phone=918618471424&text=Hi%20Arshith%20Fresh!' }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('BotSettings', botSettingsSchema);
