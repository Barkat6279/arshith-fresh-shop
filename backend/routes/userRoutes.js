const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('../utils/passwordWorkers');
const User = require('../models/User');
const EmailChallenge = require('../models/EmailChallenge');
const usernamePattern = /^[a-z0-9_]{3,32}$/;
// An old sample admin password was published with the project files. It must never open the admin portal.
const PUBLISHED_ADMIN_PASSWORD = '426848eb68bf6aa07212a4070863dbe30d92456cf011e238252ddfd86a247856';
const Order = require('../models/Order');
const { normalizeEmail, validEmail, normalizePhone, passwordProblem } = require('../utils/customerValidation');
const { accountRestriction, issueSession, revokeSession, requireUser } = require('../utils/sessionAuth');
const { streamList } = require('../utils/streamList');
const { createMailer, mailConfigured } = require('../utils/mailer');
const { verifyGoogleIdentity } = require('../utils/googleIdentity');
const { clientIp, createLimiter, passwordGuard, refuse } = require('../utils/rateLimit');
const { createCode, codeGuard, checkCode, claimCode, validCode } = require('../utils/emailCodes');
const emailDomain = require('../utils/emailDomain');
const { linkOlderOrders } = require('../utils/olderOrders');
const { deleteCustomerAccount } = require('../utils/deleteAccount');
const escapeHtml = text => String(text).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const EMAIL_USED = 'This email already has an Arshith Fresh account. Sign in, or use Forgot password.';
// The admin login name may not be a real mailbox. ADMIN_RECOVERY_EMAIL, set only on the server, receives its codes.
const recoveryMailbox = user => {
  const address = String(process.env.ADMIN_RECOVERY_EMAIL || '').trim();
  return user.role === 'admin' && validEmail(address) ? normalizeEmail(address) : user.email;
};
const WRONG_CODE = 'This code is wrong or has expired. After 5 wrong tries, ask for a new code.';
// One look for every email that carries a code.
const codeMail = ({ to, name, subject, reason, code }) => ({
  from: `"Arshith Fresh" <${process.env.EMAIL_USER}>`, to, subject,
  text: `${reason}\n\nYour code is ${code}. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email. Never share this code with anyone.`,
  html: `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; color: #1e293b;">
      <h1 style="color: #0f7139; margin: 0 0 20px; font-size: 24px; text-align: center;">Arshith Fresh</h1>
      <p style="font-size: 15px; line-height: 1.6;">Hello ${escapeHtml(name || 'there')},<br>${reason}</p>
      <p style="margin: 24px 0; padding: 16px; background: #f1f8f3; border-radius: 10px; text-align: center; color: #0f7139; font-size: 34px; font-weight: bold; letter-spacing: 8px;">${code}</p>
      <p style="color: #64748b; font-size: 13px; line-height: 1.6; margin-bottom: 0;">This code works for 15 minutes. If you did not ask for it, ignore this email. Never share this code with anyone.</p>
    </div>`
});
// Each of these sends an email, so they are limited per visitor and per address.
const codeMails = createLimiter({ max: 30, windowMs: 15 * 60000 });
const resetMailsByVisitor = createLimiter({ max: 20, windowMs: 15 * 60000 });
const resetMailsByAddress = createLimiter({ max: 5, windowMs: 15 * 60000 });
// Very old accounts may still hold a plain password; everything newer is a bcrypt hash.
const passwordMatches = async (user, password) => await bcrypt.compare(password, user.password) ||
  (!user.password.startsWith('$2') && user.password === password);
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PUT'].includes(req.method) && req.path !== '/logout' &&
      (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ message: 'A valid request body is required.' });
  }
  next();
});
router.use(['/register', '/register-verified', '/login', '/google-auth'], (req,res,next) => { if (!process.env.SESSION_SECRET || Buffer.byteLength(process.env.SESSION_SECRET)<32) return res.status(503).json({ message: 'SESSION_SECRET_NOT_CONFIGURED' }); next(); });

const {
  sendWelcomeRegistrationNotification,
  sendAdminEventAlert
} = require('../utils/notificationService');

// @route   POST /api/users/register
// @desc    Register a new customer account
router.post(['/register', '/register-verified'], async (req, res) => {
  let claimedChallenge;
  let accountCreated = false;
  try {
    const { name, email, password, phone } = req.body;

    if (typeof name !== 'string' || !name.trim() || name.length > 200) {
      return res.status(400).json({ message: 'Please enter your full name' });
    }

    if (!validEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) return res.status(400).json({ code: 'PHONE_REQUIRED', message: 'Please enter a valid 10-digit mobile number' });

    if (passwordProblem(password)) return res.status(400).json({ code: 'WEAK_PASSWORD', message: passwordProblem(password) });

    const cleanEmail = normalizeEmail(email);

    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(400).json({ code: 'EMAIL_USED', message: EMAIL_USED });
    }

    const username = typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    if (username && !usernamePattern.test(username)) return res.status(400).json({ message: 'Use 3 to 32 letters, numbers or underscores for your username.' });
    if (username && await User.exists({ username })) return res.status(400).json({ message: 'Choose a different username.' });
    const code = req.body.verificationCode;
    if (code === undefined || code === '') {
      if (!mailConfigured()) return res.status(503).json({ code: 'VERIFICATION_UNAVAILABLE' });
      const visitor = clientIp(req);
      if (codeMails.add(visitor) > 30) return refuse(res, codeMails.waitMs(visitor));
      if (!await emailDomain.canReceiveMail(cleanEmail)) return res.status(400).json({ code: 'EMAIL_NOT_REAL', message: 'This email address does not exist. Check the spelling after the @.' });
      const sent = await createCode(cleanEmail);
      if (!sent) return res.status(429).json({ code: 'VERIFICATION_PENDING', message: 'Use the code already sent or retry in one minute.' });
      try {
        await createMailer().sendMail(codeMail({ to: cleanEmail, name: name.trim(), code: sent.code,
          subject: 'Your Arshith Fresh sign-up code', reason: 'Enter this code to create your account.' }));
      } catch (error) {
        await sent.cancel();
        return res.status(503).json({ code: 'VERIFICATION_DELIVERY_FAILED' });
      }
      return res.status(202).json({ verificationRequired: true });
    }
    if (!validCode(code)) return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    const guard = codeGuard(req, cleanEmail);
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    // Check the code before hashing and claim it atomically before inserting the account.
    if (!await checkCode(cleanEmail, code)) {
      guard.failed();
      return res.status(400).json({ message: WRONG_CODE });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    claimedChallenge = await claimCode(cleanEmail, code);
    if (!claimedChallenge) return res.status(400).json({ message: WRONG_CODE });

    const user = await User.create({
      name: name ? name.trim() : cleanEmail.split('@')[0],
      email: cleanEmail,
      ...(username && { username }),
      emailVerifiedAt: new Date(),
      emailVerified: true,
      password: hashedPassword,
      phone: cleanPhone,
      role: 'customer',
    });

    accountCreated = true;
    await linkOlderOrders(user);

    // Trigger non-blocking Welcome Registration Email to user with website link button
    sendWelcomeRegistrationNotification({ user }).catch(() => {
        console.warn('Welcome notification unavailable');
      });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      token: issueSession(user),
    });
  } catch (error) {
    if (claimedChallenge && !accountCreated && claimedChallenge.expiresAt > new Date()) {
      // Keep the same code available after a failed insert. Preserve any newer resend.
      const { _id, digest, issuedAt, expiresAt } = claimedChallenge;
      await EmailChallenge.updateOne({ _id }, { $setOnInsert: { digest, issuedAt, expiresAt } }, { upsert: true }).catch(() => {});
    }
    if (error.code === 11000) {
      const message = error.keyPattern?.username ? 'Choose a different username.'
        : EMAIL_USED;
      return res.status(400).json({ message });
    }
    res.status(503).json({ message: 'Registration is temporarily unavailable. Please try again.' });
  }
});

// @route   POST /api/users/login
// @desc    Authenticate user with email & password
let activeLogins = 0;
function loginBusy(res) {
  return res.set('Retry-After', '3').status(503).json({
    code: 'LOGIN_BUSY', message: 'Sign-in is busy. Please try again in a few seconds.'
  });
}
router.post('/login', async (req, res) => {
  if (activeLogins >= bcrypt.loginCapacity) return loginBusy(res);
  activeLogins++;
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || (!validEmail(email) && !usernamePattern.test(email.trim().toLowerCase())) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Enter a valid email or username and password.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne(validEmail(cleanEmail) ? { email: cleanEmail } : { username: cleanEmail });
    // The email and the username of one account share the same count.
    const guard = passwordGuard(req, user ? String(user._id) : cleanEmail);
    if (guard.waitMs()) return refuse(res, guard.waitMs());

    if (!user) {
      guard.failed();
      return res.status(401).json({ message: 'Invalid email, username or password' });
    }

    // Compare password with bcrypt
    let isMatch = await bcrypt.compare(password, user.password);
    if (guard.waitMs()) return refuse(res, guard.waitMs());

    if (user.role === 'admin' && crypto.createHash('sha256').update(password).digest('hex') === PUBLISHED_ADMIN_PASSWORD) {
      guard.failed();
      return res.status(401).json({ message: 'Invalid email, username or password' });
    }

    // Fallback for legacy plain-text password upgrade
    if (!isMatch && !user.password.startsWith('$2') && user.password === password) {
      isMatch = true;
      const previous = user.password;
      const upgraded = await bcrypt.hash(password, 10);
      const result = await User.updateOne({ _id: user._id, password: previous }, { $set: { password: upgraded } });
      if (result.modifiedCount !== 1) return res.status(401).json({ message: 'Please sign in again.' });
      user.password = upgraded;
    }

    if (isMatch) {
      guard.passed();
      const restriction = accountRestriction(user);
      if (restriction) return res.status(403).json({ message: restriction });
      await linkOlderOrders(user);

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        street: user.street,
        city: user.city,
        postalCode: user.postalCode,
        token: issueSession(user),
      });
    } else {
      guard.failed();
      res.status(401).json({ message: 'Invalid email, username or password' });
    }
  } catch (error) {
    if (error.code === 'LOGIN_BUSY') return loginBusy(res);
    res.status(503).json({ message: 'Sign-in is temporarily unavailable. Please try again.' });
  } finally {
    activeLogins--;
  }
});

// @route   POST /api/users/google-auth
// @desc    One-click Google / Gmail sign in & registration
router.post('/google-auth', async (req, res) => {
  try {
    const identity = await verifyGoogleIdentity(req.body.credential);
    const { email, name, picture } = identity;
    const googleId = identity.sub;

    if (!email) {
      return res.status(400).json({ message: 'Email from Google is required' });
    }

    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // Create new user automatically from Google Profile
      const randomPassword = crypto.randomBytes(16).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      user = await User.create({
        name: name || email.split('@')[0],
        email: email.toLowerCase(),
        password: hashedPassword,
        avatar: picture || '',
        googleId: googleId || '',
        emailVerified: true,
        emailVerifiedAt: new Date(),
        role: 'customer'
      });

      // Trigger Welcome Registration Email to user with website link button
      sendWelcomeRegistrationNotification({ user }).catch(() => {
        console.warn('Welcome notification unavailable');
      });
    } else {
      if (accountRestriction(user)) return res.status(403).json({ message: accountRestriction(user) });
      if (user.googleId !== googleId) return res.status(401).json({ message: 'Sign in with your password to link this Google account securely.' });
      // Google has just confirmed this email.
      if (picture && !user.avatar) user.avatar = picture;
      if (user.emailVerified !== true) {
        user.emailVerified = true;
        user.emailVerifiedAt = new Date();
      }
      if (user.isModified()) await user.save();
    }
    await linkOlderOrders(user);

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      avatar: user.avatar,
      street: user.street,
      city: user.city,
      postalCode: user.postalCode,
      token: issueSession(user),
      isGoogleAuth: true
    });
  } catch (error) {
    res.status(500).json({ message: 'Google authentication error' });
  }
});

// Check both the signature and the current database role on each protected page.
function sessionInfo(req, res) {
  const { _id, name, email, role, phone, avatar, street, city, postalCode, country, coins } = req.user;
  res.json({ _id, name, email, role, phone, avatar, street, city, postalCode, country, coins: coins || 0 });
}
router.get('/session', requireUser(), sessionInfo);
router.get('/session/admin', requireUser(true), sessionInfo);

router.post('/logout', requireUser(), async (req, res, next) => {
  try {
    await revokeSession(req.session);
    res.sendStatus(204);
  } catch (error) { next(error); }
});


// @route   POST /api/users/forgot-password
// @desc    Email a 6-digit code for choosing a new password (customers and admins)
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!validEmail(email)) {
      return res.status(400).json({ message: 'Please enter your registered email' });
    }
    if (!mailConfigured()) return res.status(503).json({ message: 'Password recovery is temporarily unavailable. Please contact support.' });
    const visitor = clientIp(req), address = normalizeEmail(email);
    // The answer says whether the email has an account, so the number of tries is limited.
    if (resetMailsByVisitor.add(visitor) > 20) return refuse(res, resetMailsByVisitor.waitMs(visitor));
    if (resetMailsByAddress.add(address) > 5) return refuse(res, resetMailsByAddress.waitMs(address));
    const user = await User.findOne({ email: address });

    if (!user) {
      return res.status(400).json({ code: 'EMAIL_NOT_USED', message: 'This email is not used in Arshith Fresh. Check the spelling, or create a new account.' });
    }

    // A code sent less than a minute ago is still the right one.
    const sent = await createCode('reset:' + address);
    if (!sent) return res.json({ message: 'A code was already sent to this email less than a minute ago. Use that code.' });
    const mailbox = recoveryMailbox(user), elsewhere = mailbox !== user.email;
    try {
      await createMailer().sendMail(codeMail({ to: mailbox, name: user.name, code: sent.code,
        subject: 'Your Arshith Fresh password code', reason: 'Enter this code to choose a new password for ' + escapeHtml(user.email) + '.' }));
    } catch {
      await sent.cancel();
      return res.status(503).json({ message: 'The email could not be sent. Please try again.' });
    }
    sendAdminEventAlert({
      subject: `🔐 [Admin] Password Reset Requested: ${user.email}`,
      heading: '🔐 Password Reset Requested',
      rows: [
        { label: 'Customer', value: user.name || 'Customer' },
        { label: 'Email', value: user.email }
      ],
      note: 'A password reset code was requested.'
    }).catch(() => {});
    res.json({ message: elsewhere ? "We sent a 6-digit code to the shop owner's own email. Check the spam folder too." : 'We sent a 6-digit code to this email. Check the spam folder too.' });
  } catch (error) {
    res.status(500).json({ message: 'Error processing forgot password request' });
  }
});

// @route   POST /api/users/reset-password
// @desc    Set a new password with the emailed code
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, password } = req.body;
    if (!validEmail(email)) return res.status(400).json({ message: 'Please enter your registered email' });
    if (passwordProblem(password)) return res.status(400).json({ code: 'WEAK_PASSWORD', message: passwordProblem(password) });
    if (!validCode(code)) return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    const address = normalizeEmail(email), id = 'reset:' + address;
    const guard = codeGuard(req, address);
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    if (!await checkCode(id, code)) {
      guard.failed();
      return res.status(400).json({ message: WRONG_CODE });
    }
    const user = await User.findOne({ email: address });
    // This one was published with the project files, and the admin login refuses it.
    if (user?.role === 'admin' && crypto.createHash('sha256').update(password).digest('hex') === PUBLISHED_ADMIN_PASSWORD) {
      return res.status(400).json({ message: 'That password is public. Choose a different one.' });
    }
    const hashed = await bcrypt.hash(password, 10);
    if (!user || !await claimCode(id, code)) return res.status(400).json({ message: WRONG_CODE });

    user.password = hashed;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    // The code came from the customer's own mailbox, which proves the email.
    if (user.emailVerified !== true && recoveryMailbox(user) === user.email) {
      user.emailVerified = true;
      user.emailVerifiedAt = new Date();
    }
    await user.save();
    // Earlier wrong passwords should not block the new one.
    passwordGuard(req, String(user._id)).passed();
    await linkOlderOrders(user);

    res.json({ message: 'Your password is changed. Sign in with the new one.', admin: user.role === 'admin' });
  } catch (error) {
    res.status(500).json({ message: 'The password could not be changed. Please ask for a new code.' });
  }
});

// @route   GET /api/users/profile/:id
// @desc    Get user profile with their order history
router.get('/profile/:id', requireUser(), (req,res,next) => { if (String(req.user._id)!==req.params.id && req.user.role!=='admin') return res.status(403).json({message:'Access denied'}); next(); }, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password -resetPasswordToken -resetPasswordExpires -sessionVersion');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Email is a shipping/contact field, not proof of order ownership.
    const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 });

    res.json({
      user,
      orders
    });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving profile' });
  }
});

// @route   PUT /api/users/profile/:id
// @desc    Update user profile details
router.put('/profile/:id', requireUser(), (req,res,next) => { if (String(req.user._id)!==req.params.id && req.user.role!=='admin') return res.status(403).json({message:'Access denied'}); next(); }, async (req, res) => {
  try {
    const { name, phone, street, city, postalCode, country } = req.body;
    // A saved number can be changed but not removed.
    if (phone !== undefined && !normalizePhone(phone)) return res.status(400).json({ code: 'PHONE_REQUIRED', message: 'Please enter a valid 10-digit mobile number' });

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name }),
        ...(phone !== undefined && { phone: normalizePhone(phone) }),
        ...(street !== undefined && { street }),
        ...(city !== undefined && { city }),
        ...(postalCode !== undefined && { postalCode }),
        ...(country !== undefined && { country }),
      },
      { returnDocument: 'after' }
    ).select('-password -resetPasswordToken -resetPasswordExpires -sessionVersion');

    if (!updated) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Error updating profile' });
  }
});

// @route   PUT /api/users/change-password/:id
// @desc    Change password from user profile
router.put('/change-password/:id', requireUser(), (req,res,next) => { if (String(req.user._id)!==req.params.id && req.user.role!=='admin') return res.status(403).json({message:'Access denied'}); next(); }, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (typeof currentPassword !== 'string') return res.status(400).json({ message: 'Enter your current password.' });
    if (passwordProblem(newPassword)) return res.status(400).json({ code: 'WEAK_PASSWORD', message: passwordProblem(newPassword) });

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const guard = passwordGuard(req, String(user._id));
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    const isMatch = await passwordMatches(user, currentPassword);
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    if (!isMatch) {
      guard.failed();
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    guard.passed();
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password updated successfully!' });
  } catch (error) {
    res.status(500).json({ message: 'Error changing password' });
  }
});

// @route   POST /api/users/delete-account
// @desc    A customer deletes their own account, in the app or on the web page, signed in or not.
//          The email and password prove who they are.
router.post('/delete-account', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!validEmail(email) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Enter your account email and password.' });
    }
    if (req.body.confirm !== true) return res.status(400).json({ message: 'Please confirm that you want to delete your account.' });
    const address = normalizeEmail(email);
    const user = await User.findOne({ email: address });
    const guard = passwordGuard(req, user ? String(user._id) : address);
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    const correct = !!user && await passwordMatches(user, password);
    if (guard.waitMs()) return refuse(res, guard.waitMs());
    if (!correct) {
      guard.failed();
      return res.status(400).json({ message: 'The email or password is incorrect.' });
    }
    guard.passed();
    if (user.role === 'admin') return res.status(403).json({ message: 'An administrator account cannot be deleted here.' });
    if (!await deleteCustomerAccount(user)) return res.status(409).json({ message: 'This account was already deleted.' });
    res.json({ success: true, message: 'Your account has been deleted.' });
  } catch (error) {
    res.status(503).json({ message: 'Your account could not be deleted right now. Please try again.' });
  }
});

// @route   GET /api/users
// @desc    Get all users (Admin view)
router.get('/', requireUser(true), async (req, res) => {
  try {
    await streamList(res, User.find({}).select('name username email phone role street city postalCode country createdAt updatedAt').sort({ createdAt: -1 }));
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving users' });
  }
});

// @route   POST /api/users/bulk-delete
// @desc    Bulk delete users by IDs (Admin)
router.post('/bulk-delete', requireUser(true), async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Please provide an array of user IDs to delete' });
    }
    const result = await User.deleteMany({ _id: { $in: ids } });
    res.json({ success: true, message: `Successfully deleted ${result.deletedCount} users`, count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error performing bulk delete' });
  }
});

// @route   PUT /api/users/bulk-role
// @desc    Bulk update user roles (Admin)
router.put('/bulk-role', requireUser(true), async (req, res) => {
  try {
    const { ids, role } = req.body;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)) || !['customer','admin'].includes(role)) {
      return res.status(400).json({ message: 'Please provide user IDs and a valid role' });
    }
    const result = await User.updateMany(
      { _id: { $in: ids }, role: { $ne: role } },
      { $set: { role }, $inc: { sessionVersion: 1 } }
    );
    res.json({ success: true, message: `Updated role to ${role} for ${result.modifiedCount} users`, count: result.modifiedCount });
  } catch (error) {
    res.status(500).json({ message: 'Error updating user roles' });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete single user (Admin)
router.delete('/:id', requireUser(true), async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ success: true, message: 'User deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting user' });
  }
});

module.exports = router;


