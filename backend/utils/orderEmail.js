// An order needs a mailbox the customer can really open. A signed-in customer proved it already.
// Everyone else types a code we send, and the phone then keeps a signed note for that address.
const crypto = require('node:crypto');
const NOTE_DAYS = 90;
const sign = text => crypto.createHmac('sha256', process.env.SESSION_SECRET).update('order-email|' + text).digest('hex');

function createNote(email) {
  const until = Date.now() + NOTE_DAYS * 86400000;
  return until + '.' + sign(email + '|' + until);
}
function validNote(email, note) {
  const parts = /^(\d{13})\.([a-f\d]{64})$/.exec(typeof note === 'string' ? note : '');
  return !!parts && Number(parts[1]) > Date.now() &&
    crypto.timingSafeEqual(Buffer.from(parts[2]), Buffer.from(sign(email + '|' + parts[1])));
}
const isConfirmed = (email, user, note) => (user?.emailVerified === true && user.email === email) || validNote(email, note);

module.exports = { createNote, isConfirmed };
