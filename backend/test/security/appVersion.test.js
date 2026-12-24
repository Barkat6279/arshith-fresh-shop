const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { app } = require('../../server');

test('the app can ask for the newest version without signing in', async t => {
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(() => new Promise(ok => server.close(ok)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/app/version`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const info = await response.json();
  assert.ok(Number.isInteger(info.versionCode) && info.versionCode >= 2);
  // Either nothing is announced yet, or everything needed for a safe download is there.
  if (info.url || info.sha256) {
    assert.equal(info.url, `https://raw.githubusercontent.com/Barkat6279/arshith-fresh-shop/app-v${info.versionCode}/Arshith-Fresh-${info.versionCode}.apk`);
    assert.match(info.sha256, /^[a-f0-9]{64}$/);
  }
});

test('no update message on the payment and login pages, without the Android app, or for the same version', async () => {
  const code = fs.readFileSync(path.join(__dirname, '../../../assets/js/app-update.js'), 'utf8');
  async function open(pathname, { android = true, latest = 3 } = {}) {
    let asked = 0, shown = 0;
    const element = () => new Proxy({}, { get: (_, key) => key === 'append' ? () => { shown++; } : key === 'firstElementChild' ? { focus() {} } : key === 'querySelector' ? () => ({ focus() {} }) : () => {}, set: () => true });
    const window = { storeApiOrigin: '' };
    if (android) window.Capacitor = { Plugins: { AppUpdate: { version: async () => ({ versionCode: 2 }), addListener() {} } } };
    await vm.runInNewContext(code, {
      window, location: { pathname }, AbortSignal, Date, JSON, Math, localStorage: { getItem: () => null, setItem() {} },
      fetch: async () => { asked++; return Response.json({ versionCode: latest, url: 'https://x', sha256: 'a'.repeat(64), size: 1 }); },
      document: { activeElement: null, head: { append() {} }, body: { append: () => { shown++; } }, createElement: element },
    });
    await new Promise(done => setTimeout(done, 20));
    return { asked, shown };
  }
  assert.deepEqual(await open('/index.html'), { asked: 1, shown: 1 });
  for (const page of ['/pages/checkout.html', '/pages/auth/login.html', '/admin/login.html']) assert.deepEqual(await open(page), { asked: 0, shown: 0 }, page);
  assert.deepEqual(await open('/index.html', { android: false }), { asked: 0, shown: 0 });
  assert.deepEqual(await open('/index.html', { latest: 2 }), { asked: 1, shown: 0 });
});
