// Confirms the email address on the checkout page with a 6-digit code.
const router = require('express').Router();
const { normalizeEmail, validEmail } = require('../utils/customerValidation');
const emailDomain = require('../utils/emailDomain');
const { createCode, codeGuard, checkCode, claimCode, validCode } = require('../utils/emailCodes');
const { clientIp, createLimiter, refuse } = require('../utils/rateLimit');
const { createMailer, mailConfigured } = require('../utils/mailer');
const { authenticate, errorResponse } = require('../utils/sessionAuth');
const { createNote } = require('../utils/orderEmail');

const mailsByVisitor = createLimiter({ max: 20, windowMs: 15 * 60000 });
const mailsByAddress = createLimiter({ max: 5, windowMs: 15 * 60000 });
const NOT_REAL = 'This email address does not exist. Check the spelling after the @.';

router.post('/email-code', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ code: 'EMAIL_REQUIRED', message: 'Please enter a valid email address.' });
  if (!process.env.SESSION_SECRET || !mailConfigured()) return res.status(503).json({ message: 'We cannot send codes right now. Please sign in to order, or try again later.' });
  const visitor = clientIp(req);
  if (mailsByVisitor.add(visitor) > 20) return refuse(res, mailsByVisitor.waitMs(visitor));
  try {
    if (!await emailDomain.canReceiveMail(email)) return res.status(400).json({ code: 'EMAIL_NOT_REAL', message: NOT_REAL });
    if (mailsByAddress.blocked(email)) return refuse(res, mailsByAddress.waitMs(email));
    const sent = await createCode('order:' + email);
    if (!sent) return res.json({ success: true, alreadySent: true });
    mailsByAddress.add(email);
    try {
      await createMailer().sendMail({
        from: `"Arshith Fresh" <${process.env.EMAIL_USER}>`, to: email, subject: 'Your Arshith Fresh order code',
        text: `Enter this code at checkout to confirm your email.\n\nYour code is ${sent.code}. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email. Never share this code with anyone.`,
        html: `<div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; color: #1e293b;">
      <h1 style="color: #0f7139; margin: 0 0 20px; font-size: 24px; text-align: center;">Arshith Fresh</h1>
      <p style="font-size: 15px; line-height: 1.6;">Enter this code at checkout to confirm your email.</p>
      <p style="margin: 24px 0; padding: 16px; background: #f1f8f3; border-radius: 10px; text-align: center; color: #0f7139; font-size: 34px; font-weight: bold; letter-spacing: 8px;">${sent.code}</p>
      <p style="color: #64748b; font-size: 13px; line-height: 1.6; margin-bottom: 0;">This code works for 15 minutes. If you did not ask for it, ignore this email. Never share this code with anyone.</p>
    </div>`
      });
    } catch (_) {
      await sent.cancel();
      return res.status(503).json({ message: 'The code could not be sent. Check your email address and try again.' });
    }
    res.json({ success: true });
  } catch (_) { res.status(503).json({ message: 'The code could not be sent. Please try again.' }); }
});

router.post('/email-confirm', async (req, res) => {
  const email = normalizeEmail(req.body?.email), code = req.body?.code, id = 'order:' + email;
  if (!validEmail(email) || !validCode(code)) return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
  const guard = codeGuard(req, email);
  if (guard.waitMs()) return refuse(res, guard.waitMs());
  try {
    const user = await authenticate(req);
    if (!await checkCode(id, code) || !await claimCode(id, code)) {
      guard.failed();
      return res.status(400).json({ message: 'This code is wrong or has expired. After 5 wrong tries, ask for a new code.' });
    }
    // An older account whose email was never proved is proved now, so it is not asked again.
    if (user && user.email === email && user.emailVerified !== true) {
      await user.constructor.updateOne({ _id: user._id }, { $set: { emailVerified: true, emailVerifiedAt: new Date() } });
    }
    res.json({ success: true, emailNote: createNote(email) });
  } catch (error) { errorResponse(error, res); }
});

module.exports = router;
