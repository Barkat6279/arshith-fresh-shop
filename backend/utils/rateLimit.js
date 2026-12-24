// Counts attempts per visitor. Kept in memory: one small server handles all requests.
const net = require('node:net');

// Render and Cloudflare stand in front of the live server, so the connection itself always
// belongs to them. Their headers are believed only when the request really came through a proxy.
const behindProxy = address => !!process.env.RENDER || /^(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|::1$)/.test(address);
function clientIp(req) {
  const plain = value => String(value || '').trim().replace(/^::ffff:/i, '');
  let address = plain(req.socket?.remoteAddress);
  if (behindProxy(address)) {
    // Cloudflare always writes its own value here. The forwarded list is only the second choice.
    const sent = [req.get('cf-connecting-ip'), String(req.get('x-forwarded-for') || '').split(',')[0]].map(plain).find(value => net.isIP(value));
    if (sent) address = sent;
  }
  // One home or phone owns a whole IPv6 block, so the block counts as one visitor.
  if (net.isIPv6(address)) {
    const [head, tail] = address.toLowerCase().split('::');
    const start = head ? head.split(':') : [], end = tail ? tail.split(':') : [];
    const full = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
    address = full.slice(0, 4).map(part => part.replace(/^0+(?=.)/, '')).join(':') + '::/64';
  }
  return address || 'unknown';
}

const MAX_ENTRIES = 20000;
function createLimiter({ max, windowMs }) {
  const entries = new Map();
  const current = key => {
    const entry = entries.get(key);
    if (entry && entry.until <= Date.now()) { entries.delete(key); return undefined; }
    return entry;
  };
  return {
    blocked: key => (current(key)?.count || 0) >= max,
    // Returns the number of attempts in this window, this one included.
    add(key) {
      let entry = current(key);
      if (!entry) {
        if (entries.size >= MAX_ENTRIES) {
          for (const [name, item] of entries) if (item.until <= Date.now()) entries.delete(name);
          // Still full: the oldest entries leave first, so memory use stays small.
          for (const name of entries.keys()) { if (entries.size < MAX_ENTRIES) break; entries.delete(name); }
        }
        entry = { count: 0, until: Date.now() + windowMs };
        entries.set(key, entry);
      }
      return ++entry.count;
    },
    clear: key => entries.delete(key),
    waitMs: key => Math.max(0, (current(key)?.until || 0) - Date.now())
  };
}

function refuse(res, waitMs, extra = {}) {
  const minutes = Math.max(1, Math.ceil(waitMs / 60000));
  res.set('Retry-After', String(Math.max(1, Math.ceil(waitMs / 1000))));
  return res.status(429).json({ message: `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, ...extra });
}

// Middleware: at most `max` requests per visitor in each window.
function limitRequests({ max, windowMs, extra }) {
  const limiter = createLimiter({ max, windowMs });
  return (req, res, next) => {
    const key = clientIp(req);
    return limiter.add(key) > max ? refuse(res, limiter.waitMs(key), extra) : next();
  };
}

// Wrong passwords. Eight tries for one account from one place, and wider totals for a guesser
// who changes accounts or addresses. Mobile networks share addresses, so those totals are higher.
const QUARTER_HOUR = 15 * 60000;
const pair = createLimiter({ max: 8, windowMs: QUARTER_HOUR });
const place = createLimiter({ max: 100, windowMs: QUARTER_HOUR });
const wholeAccount = createLimiter({ max: 100, windowMs: QUARTER_HOUR });
function passwordGuard(req, account) {
  const ip = clientIp(req), both = ip + ' ' + account;
  const checks = [[pair, both], [place, ip], [wholeAccount, account]];
  return {
    // Ask before the password check, and again after it: many guesses can arrive at once.
    waitMs() { return Math.max(0, ...checks.filter(([limiter, key]) => limiter.blocked(key)).map(([limiter, key]) => limiter.waitMs(key))); },
    failed() { for (const [limiter, key] of checks) limiter.add(key); },
    passed() { pair.clear(both); }
  };
}

module.exports = { clientIp, createLimiter, limitRequests, passwordGuard, refuse };
