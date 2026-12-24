// Runs the real page code for reviews, related products and donations with a small stand-in for the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const script = fs.readFileSync(path.join(root, 'assets/js/script.js'), 'utf8').replace(/\r\n/g, '\n');
const checkout = fs.readFileSync(path.join(root, 'pages/checkout.html'), 'utf8').replace(/\r\n/g, '\n');
function between(source, start, end) {
  const from = source.indexOf(start), to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `code not found: ${start}`);
  return source.slice(from, to);
}

test('reviews: a failure offers a retry, a success is drawn, and one product is asked for once', async () => {
  let calls = 0, drawn = 0, answer = async () => { throw new Error('offline'); }, retry;
  const container = { innerHTML: '', querySelector: () => ({ addEventListener: (_, fn) => { retry = fn; } }) };
  const context = vm.createContext({
    console: { warn() {} }, AbortSignal, URLSearchParams, encodeURIComponent,
    localStorage: { getItem: () => null }, document: { getElementById: () => container },
    window: { storeApiOrigin: '', resolveApiImages: x => x },
    fetch: (...args) => { calls++; return answer(...args); },
    updateTopProductRatingDisplay() {}, renderAmazonReviewsUI() { drawn++; container.innerHTML = 'drawn'; },
  });
  vm.runInContext(between(script, 'let amazonReviewState = {', '\nconst ratingLabelsMap')
    + between(script, 'window.initAmazonProductReviews = function', '\nfunction updateTopProductRatingDisplay')
    + '\n;globalThis.start = window.initAmazonProductReviews;', context);
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));
  context.start({ _id: 'p1', name: 'Oil' }); await settle();
  assert.match(container.innerHTML, /could not be loaded/); assert.equal(drawn, 0); assert.equal(typeof retry, 'function');
  answer = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await retry(); await settle(); assert.match(container.innerHTML, /Try again/);
  answer = async () => ({ ok: true, json: async () => ({ success: true, reviews: [], stats: { averageRating: 0, totalReviews: 0 } }) });
  await retry(); await settle(); assert.equal(container.innerHTML, 'drawn');
  const before = calls;
  context.start({ _id: 'p1', name: 'Oil' }); await settle(); assert.equal(calls, before);
  context.start({ _id: 'p2', name: 'Nuts' }); await settle(); assert.equal(calls, before + 1);
});

test('related products: same category first and "nut" does not match groundnut', () => {
  const source = between(script, '    function relatedRank(item) {', '    const otherProducts');
  const rank = vm.runInNewContext(`(() => { const currCat = 'dry fruits & nuts', currTitle = 'cashew nuts'; ${source} return relatedRank; })()`);
  assert.equal(rank({ category: 'Dry Fruits & Nuts', name: 'Walnuts' }), 0);
  assert.equal(rank({ category: 'Oils', name: 'Groundnut Oil' }), 2);
});

test('donation: the chosen amount is marked, can change, and can be removed', () => {
  const chip = amount => ({ classes: new Set(), attrs: {}, textContent: '',
    getAttribute: () => String(amount), dataset: { amount: String(amount) }, setAttribute(k, v) { this.attrs[k] = v; },
    classList: { toggle(name, on) { on ? this.owner.classes.add(name) : this.owner.classes.delete(name); } } });
  const chips = [10, 20, 50].map(chip); chips.forEach(c => { c.classList.owner = c; });
  const parts = {}; const get = id => (parts[id] ||= { style: {}, textContent: '', hidden: false });
  const context = vm.createContext({ document: { getElementById: get, querySelectorAll: () => chips }, updateCheckoutTotals() {}, renderOrderSummary() {} });
  vm.runInContext('let selectedDonationAmount = 0;' + between(checkout, 'function updateDonationUI()', '\n        }\n') + '\n}\n;globalThis.show = n => { selectedDonationAmount = n; updateDonationUI(); };', context);
  const marked = () => chips.filter(c => c.classes.has('active') && c.attrs['aria-pressed'] === 'true').map(c => c.textContent);
  context.show(10); assert.deepEqual(marked(), ['✓ ₹10']); assert.equal(parts.donationChosen.hidden, false); assert.match(parts.donationChosenText.textContent, /₹10 donation added/);
  context.show(50); assert.deepEqual(marked(), ['✓ ₹50']);
  context.show(0); assert.deepEqual(marked(), []); assert.equal(parts.donationChosen.hidden, true);
  assert.match(checkout, /\.feed-chip\.active \{/);
});

// Payment waiting: the store is asked once at a time, at once after a UPI app, and never for ever.
function paymentPage(answers) {
  const seen = { finished: [], cancelled: [], reset: 0, closed: 0, calls: 0, open: 0, mostOpen: 0 }, listeners = {}, timers = [];
  const context = vm.createContext({
    console: { warn() {} }, AbortSignal, Date, JSON, Promise, Error, API_BASE: '',
    setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout: id => { if (timers[id - 1]) timers[id - 1].fn = null; },
    localStorage: { removeItem() {} },
    document: { hidden: false, getElementById: () => ({ checked: true }), addEventListener: (n, fn) => { listeners[n] = fn; }, removeEventListener: n => { delete listeners[n]; } },
    fetch: async (url, options) => {
      seen.calls++; seen.last = { url, options }; seen.mostOpen = Math.max(seen.mostOpen, ++seen.open);
      await new Promise(setImmediate); seen.open--;
      const next = answers.length > 1 ? answers.shift() : answers[0];
      if (next instanceof Error) throw next;
      return { ok: next.status === undefined, json: async () => next };
    },
    finishOrder: (...a) => seen.finished.push(a), showPaidButCancelled: m => seen.cancelled.push(m)
  });
  vm.runInContext(between(checkout, '        async function paymentRequest(', '        // The payment window script is fetched again')
    + between(checkout, '        let stopPaymentWatch', '        // Money was taken but'), context);
  seen.next = async () => { const t = timers.filter(x => x.fn).at(-1), fn = t.fn; t.fn = null; await fn(); };
  return { seen, context, listeners, watch: () => context.watchPayment('o1', 165, () => seen.closed++, () => seen.reset++) };
}
test('payment: coming back from the UPI app finishes the order at once, and only once', async () => {
  const page = paymentPage([{ success: true, isPaid: false }, { success: true, isPaid: true, order: { _id: 'o1', razorpayPaymentId: 'pay_1' } }]);
  const watch = page.watch();
  await page.seen.next();
  assert.equal(page.seen.finished.length, 0);
  page.listeners.visibilitychange(); page.listeners.visibilitychange();
  await watch.look();
  assert.deepEqual([page.seen.finished.length, page.seen.closed, page.seen.mostOpen, page.seen.calls], [1, 1, 1, 2]);
  assert.equal(watch.stopped(), true);
  assert.equal(page.listeners.visibilitychange, undefined);
  await watch.look();
  assert.equal(page.seen.calls, 2);
});
test('payment: a lost connection is asked again, a refund is explained, and waiting ends', async () => {
  const page = paymentPage([new TypeError('Failed to fetch'), { success: false, isPaid: true, cancelled: true, message: 'refund' }]);
  page.watch();
  await page.seen.next(); await page.seen.next();
  assert.deepEqual([...page.seen.cancelled], ['refund']);
  assert.deepEqual([page.seen.finished.length, page.seen.reset], [0, 1]);
  const never = paymentPage([{ success: true, isPaid: false }]), watch = never.watch();
  let ended = 0;
  watch.endAfter(-1, () => ended++);
  await watch.look();
  assert.deepEqual([ended, watch.stopped(), never.seen.finished.length], [1, true, 0]);
});
test('payment: every payment call has a time limit and no pop-up freezes the Razorpay window', () => {
  const flow = between(checkout, '            // RAZORPAY PAYMENT FLOW', '        // Every payment call has a time limit');
  assert.doesNotMatch(flow, /await fetch\(/);
  assert.doesNotMatch(between(flow, "'payment.failed'", '});'), /alert\(/);
  assert.match(fs.readFileSync(path.join(root, 'backend/routes/paymentRoutes.js'), 'utf8'), /defaults\.timeout = 15000/);
});
test('checkout news box: a ticked box saves the address, an unticked one sends nothing', async () => {
  const page = paymentPage([{ success: true }]);
  page.context.saveNewsChoice('a@example.invalid');
  assert.equal(page.seen.last.url, '/api/newsletter/subscribers');
  assert.deepEqual(JSON.parse(page.seen.last.options.body), { email: 'a@example.invalid' });
  page.context.document.getElementById = () => ({ checked: false });
  page.context.saveNewsChoice('b@example.invalid');
  assert.equal(page.seen.calls, 1);
});
