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
