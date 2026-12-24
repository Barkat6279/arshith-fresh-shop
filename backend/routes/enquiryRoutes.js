const router = require('express').Router();
const Enquiry = require('../models/Enquiry');
const { validEmail, normalizeEmail, normalizePhone } = require('../utils/customerValidation');
const { requireUser } = require('../utils/sessionAuth');
const { limitRequests } = require('../utils/rateLimit');
const notifications = require('../utils/notificationService');

const TOPICS = { general: 'General enquiry', order: 'Order related', payment: 'Payment related', delivery: 'Delivery related', returns: 'Returns and refunds', product: 'Product related', other: 'Other enquiry' };
const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const STATUSES = ['new', 'in-progress', 'closed'];
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reference = item => 'EQ-' + String(item._id).slice(-8).toUpperCase();

// Reads one form. Returns the clean values, or the first problem with the box it belongs to.
function readForm(type, body) {
  const data = {};
  const fail = (field, message) => { throw Object.assign(new Error(message), { field }); };
  const text = (field, { min = 0, max, message }) => {
    const value = body[field] ?? '';
    if (typeof value !== 'string') fail(field, message);
    const clean = value.trim();
    if (clean.length < min || clean.length > max) fail(field, message);
    if (clean) data[field] = clean;
  };
  text('name', { min: 2, max: 100, message: 'Enter your full name.' });
  if (!validEmail(body.email)) fail('email', 'Enter a valid email address, such as name@example.com.');
  data.email = normalizeEmail(body.email);
  data.phone = normalizePhone(body.phone);
  if (!data.phone) fail('phone', 'Enter a valid 10-digit Indian mobile number.');
  if (type === 'support') {
    if (typeof body.topic !== 'string' || !Object.hasOwn(TOPICS, body.topic)) fail('topic', 'Choose what your enquiry is about.');
    data.topic = body.topic;
    text('orderId', { max: 60, message: 'Enter a shorter order ID.' });
    text('message', { min: 10, max: 2000, message: 'Write your message in 10 to 2,000 characters.' });
  } else {
    text('city', { min: 2, max: 80, message: 'Enter the city you are interested in.' });
    if (!STATES.includes(body.state)) fail('state', 'Choose your state.');
    data.state = body.state;
    text('pincode', { max: 6, message: 'Enter a valid 6-digit PIN code.' });
    if (!/^[1-9]\d{5}$/.test(data.pincode || '')) fail('pincode', 'Enter a valid 6-digit PIN code.');
    text('experience', { max: 500, message: 'Keep your business experience under 500 characters.' });
    text('space', { max: 200, message: 'Keep the space details under 200 characters.' });
    text('budget', { max: 100, message: 'Keep the budget under 100 characters.' });
    text('message', { max: 2000, message: 'Keep your message under 2,000 characters.' });
  }
  if (typeof body.requestId !== 'string' || !/^[\w-]{16,64}$/.test(body.requestId)) fail('', 'Please reload the page and try again.');
  data.requestId = body.requestId;
  return data;
}

function alertAdmin(item) {
  const franchise = item.type === 'franchise';
  const rows = [['Reference', reference(item)], ['Name', item.name], ['Phone', item.phone], ['Email', item.email],
    ...(franchise
      ? [['City', item.city], ['State', item.state], ['PIN code', item.pincode], ['Business experience', item.experience], ['Commercial space', item.space], ['Budget', item.budget]]
      : [['About', TOPICS[item.topic]], ['Order ID', item.orderId]]),
    ['Message', item.message]];
  return notifications.sendAdminEventAlert({
    subject: franchise ? 'New franchise application' : 'New customer enquiry',
    heading: franchise ? 'New franchise application' : 'New customer enquiry',
    rows: rows.filter(([, value]) => value).map(([label, value]) => ({ label, value: escapeHtml(value) })),
    note: 'This is also saved in the admin portal.',
    buttonText: 'Open in admin', buttonPath: '/admin/enquiries.html?tab=' + item.type,
  });
}

// Anyone can write to us. Only an administrator can read what was sent.
const receive = type => [limitRequests({ max: 20, windowMs: 10 * 60000 }), async (req, res) => {
  let data;
  try { data = readForm(type, req.body && typeof req.body === 'object' ? req.body : {}); }
  catch (error) { return res.status(400).json({ message: error.message, field: error.field }); }
  try {
    let item, created = false;
    try {
      item = await Enquiry.findOne({ requestId: data.requestId });
      if (!item) { item = await Enquiry.create({ ...data, type }); created = true; }
    } catch (error) {
      // The same form arrived twice at the same moment; the first copy is already saved.
      if (error.code !== 11000) throw error;
      item = await Enquiry.findOne({ requestId: data.requestId });
    }
    if (!item || item.type !== type || item.email !== data.email) return res.status(409).json({ message: 'Please reload the page and try again.' });
    res.status(created ? 201 : 200).json({ success: true, reference: reference(item) });
    // Sent after the answer, so a slow or missing email service never blocks the sender.
    if (created) Promise.resolve(alertAdmin(item)).catch(() => {});
  } catch { res.status(503).json({ message: 'Your enquiry could not be saved. Please try again.' }); }
}];
router.post('/support', receive('support'));
router.post('/franchise', receive('franchise'));

router.get('/', requireUser(true), async (req, res) => {
  if (!['support', 'franchise'].includes(req.query.type)) return res.status(400).json({ message: 'Choose customer or franchise enquiries.' });
  try {
    const list = await Enquiry.find({ type: req.query.type }).select('-__v -requestId').sort({ createdAt: -1 }).lean();
    res.json(list.map(item => ({ ...item, reference: reference(item), ...(item.topic && { topicName: TOPICS[item.topic] || item.topic }) })));
  } catch { res.status(500).json({ message: 'Enquiries could not be loaded.' }); }
});

router.patch('/:id', requireUser(true), async (req, res) => {
  if (!STATUSES.includes(req.body?.status)) return res.status(400).json({ message: 'Choose a valid status.' });
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(404).json({ message: 'This enquiry no longer exists.' });
  try {
    const item = await Enquiry.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ message: 'This enquiry no longer exists.' });
    res.json({ success: true, status: item.status });
  } catch { res.status(500).json({ message: 'The status could not be saved.' }); }
});
module.exports = router;
