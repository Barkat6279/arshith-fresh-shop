const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const path = require('node:path');
const { mountPublicFrontend } = require('../../utils/publicFrontend');

test('public frontend allowlist preserves assets and denies project/private files', async t => {
  const app = express();
  app.get('/api/test', (_, res) => res.json({ success: true }));
  mountPublicFrontend(app, path.resolve(__dirname, '../../..'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(() => new Promise(ok => server.close(ok)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const url of ['/', '/index.html', '/pages/cart.html', '/pages/auth/login.html', '/assets/js/script.js', '/assets/images/Arshithlogo111.jpg', '/admin/dashboard.html', '/api/test']) {
    assert.equal((await fetch(base + url)).status, 200, url);
  }
  for (const url of ['/backend/server.js', '/backend/routes/paymentRoutes.js', '/backend/.env', '/.env', '/node_modules/express/package.json', '/package.json', '/package-lock.json', '/capacitor.config.json', '/render.yaml', '/ALL_CODE.md', '/project_codebase.zip', '/android-audit/final-dns.json', '/www/index.html', '/assets/.env', '/assets/../backend/server.js', '/assets/%2e%2e%2fbackend%2fserver.js', '/assets/%5c..%5cbackend%5cserver.js']) {
    assert.equal((await fetch(base + url)).status, 404, url);
  }
});
