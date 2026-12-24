const router = require('express').Router();
const mongoose = require('mongoose');
const { validEmail, normalizeEmail, normalizePhone } = require('../utils/customerValidation');
const { requireUser } = require('../utils/sessionAuth');
const notifications = require('../utils/notificationService');
const { limitRequests } = require('../utils/rateLimit');
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const categories = { oils: 'Oils', 'dry-fruits': 'Dry fruits', seeds: 'Seeds', ghee: 'Ghee', spices: 'Spices' };
const schema = new mongoose.Schema({ businessName: String, contactName: String, phone: String, email: String, category: String, location: String }, { timestamps: true });
const Application = mongoose.models.SellerApplication || mongoose.model('SellerApplication', schema);
// Anyone can apply. Only an administrator can read the applications.
router.post('/applications', limitRequests({ max: 10, windowMs: 60000 }), async (req, res) => {
  const b = req.body;
  if (!['businessName','contactName','location'].every(k => typeof b[k] === 'string' && b[k].trim().length > 1 && b[k].length <= 200) || !validEmail(b.email) || !normalizePhone(b.phone) || typeof b.category !== 'string' || !Object.hasOwn(categories, b.category)) return res.status(400).json({message:'Please enter valid application details.'});
  try {
    const application = await Application.create({ businessName:b.businessName.trim(), contactName:b.contactName.trim(), phone:normalizePhone(b.phone), email:normalizeEmail(b.email), category:b.category, location:b.location.trim() });
    res.status(201).json({ applicationId:application._id });
    // Sent after the answer, so a slow or missing email service never blocks the applicant.
    Promise.resolve(notifications.sendAdminEventAlert({
      subject: 'New seller application',
      heading: 'New seller application',
      rows: [
        ['Business', application.businessName], ['Contact person', application.contactName], ['Phone', application.phone],
        ['Email', application.email], ['Products', categories[application.category]], ['Location', application.location],
      ].map(([label, value]) => ({ label, value: escapeHtml(value) })),
      note: 'Please contact the applicant. The application is also saved in the admin portal.',
      buttonText: 'Open applications', buttonPath: '/admin/enquiries.html',
    })).catch(() => {});
  } catch { res.status(503).json({message:'Application could not be saved. Please try again.'}); }
});
router.get('/applications', requireUser(true), async (req, res) => {
  try {
    const applications = await Application.find({}).sort({ createdAt: -1 }).lean();
    res.json(applications.map(({ __v, updatedAt, ...item }) => ({ ...item, categoryName: categories[item.category] || item.category })));
  } catch { res.status(500).json({message:'Seller applications could not be loaded.'}); }
});
module.exports = router;
