const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
function storage() { const data = new Map(); return { removeItem: key => data.delete(key), getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) }; }
test('website and Android transport preserve payloads/public single-flight reads and scope credentials', async () => {
  const root = path.resolve(__dirname, '../../..');
  const source = fs.readFileSync(path.join(root, 'assets/js/security-transport.js'), 'utf8');
  // The app's own copy exists only in the full project, not in the uploaded website.
  const appCopy = path.join(root, 'www/assets/js/security-transport.js');
  if (fs.existsSync(appCopy)) assert.equal(source, fs.readFileSync(appCopy, 'utf8'));
  for (const origin of ['http://localhost:5000', 'https://localhost']) {
    const calls = [], localStorage = storage(), sessionStorage = storage();
    const payload = { sub: 'customer', exp: Math.floor(Date.now() / 1000) + 600 };
    const token = Buffer.from(JSON.stringify(payload)).toString('base64url') + '.signed';
    localStorage.setItem('arshith_user', JSON.stringify({ _id: payload.sub, token }));
    const window = { fetch: async (url, opts) => { calls.push({ url: String(url), opts }); return new Response(JSON.stringify(String(url).includes('create-order') ? { success: true, dbOrderId: 'order1', orderToken: 'test-order-capability' } : { success: true })); } };
    const context = { window, location: { href: origin + '/pages/checkout.html', origin, pathname: '/pages/checkout.html' }, localStorage, sessionStorage, URL, Headers, JSON, atob };
    vm.runInNewContext(source, context);
    const api = 'https://arshith-fresh-3wcw.onrender.com';
    await window.fetch(api + '/api/products', { cache: 'no-store' }); assert(!calls.at(-1).opts.headers);
    const body = JSON.stringify({ totalPrice: 250, dbOrderId: 'order1' });
    await window.fetch(api + '/api/payment/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    assert.equal(calls.at(-1).opts.body, body); assert.equal(calls.at(-1).opts.headers.get('Authorization'), 'Bearer ' + token);
    await window.fetch(api + '/api/payment/check-status/order1'); assert.equal(calls.at(-1).opts.headers.get('X-Order-Token'), 'test-order-capability');
    await window.fetch('https://third-party.invalid/api/orders/test', { method: 'GET' }); assert(!calls.at(-1).opts.headers);
    assert.equal(calls.length, 4);
  }
});
