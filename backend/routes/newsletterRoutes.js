const router = require('express').Router();
const { validEmail, normalizeEmail } = require('../utils/customerValidation');
const { requireUser } = require('../utils/sessionAuth');
const Subscriber = require('../models/NewsletterSubscriber');
const { limitRequests } = require('../utils/rateLimit');

// Public sign-up. The answer is the same for a new and a known address, so nobody
// can use it to find out who has already subscribed.
router.post('/subscribers', limitRequests({ max: 30, windowMs: 60000 }), async (req, res) => {
  const address = req.body?.email;
  if (!validEmail(address)) return res.status(400).json({ message: 'Enter a valid email address, such as name@example.com.' });
  const email = normalizeEmail(address);
  try {
    await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
  } catch (error) {
    // Two taps at the same moment: the address is saved either way.
    if (error.code !== 11000) return res.status(503).json({ message: 'Your email could not be saved. Please try again.' });
  }
  res.status(201).json({ success: true });
});

router.get('/subscribers', requireUser(true), async (req, res) => {
  try {
    res.json(await Subscriber.find({}).select('email createdAt').sort({ createdAt: -1 }).lean());
  } catch { res.status(500).json({ message: 'Newsletter emails could not be loaded.' }); }
});

// For people who ask to be taken off the list.
router.delete('/subscribers/:id', requireUser(true), async (req, res) => {
  try {
    const removed = await Subscriber.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ message: 'This email is no longer on the list.' });
    res.json({ success: true });
  } catch { res.status(400).json({ message: 'This email could not be removed.' }); }
});

module.exports = router;
