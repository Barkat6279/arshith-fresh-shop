const Order = require('../models/Order');

// Orders from the first server never stored which account placed them. An email typed at
// checkout is not proof of ownership, so they are linked only once the customer has proved
// the mailbox is theirs. Newer guest orders keep their own private code and are left alone.
async function linkOlderOrders(user) {
  if (user.emailVerified !== true || !user.email) return;
  try {
    await Order.updateMany(
      { user: null, customerEmail: user.email, guestOrderTokenHash: { $exists: false } },
      { $set: { user: user._id } },
      { collation: { locale: 'en', strength: 2 }, timestamps: false }
    );
  } catch { console.warn('Older orders could not be linked; the next sign-in tries again.'); }
}

module.exports = { linkOlderOrders };
