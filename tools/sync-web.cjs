/* Copies the website source in the project root (index.html, pages, admin,
 * assets, frontend) into www/ and into the Android app's bundled copy.
 * Run "npm run sync:web" after every edit, before building the app. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const entries = ['index.html', 'pages', 'admin', 'assets', 'frontend'];
const targets = ['www', 'android/app/src/main/assets/public'].map(dir => path.join(root, dir));

const missing = entries.filter(name => !fs.existsSync(path.join(root, name)));
if (missing.length) {
  console.error('Nothing copied. Missing in the project root: ' + missing.join(', '));
  process.exit(1);
}
let copied = 0, removed = 0;
function same(a, b) {
  const x = fs.statSync(a), y = fs.statSync(b, { throwIfNoEntry: false });
  return y?.isFile() && x.size === y.size && fs.readFileSync(a).equals(fs.readFileSync(b));
}
function mirror(from, to) {
  if (fs.statSync(from).isFile()) {
    if (!same(from, to)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); copied++; }
    return;
  }
  fs.mkdirSync(to, { recursive: true });
  const names = new Set(fs.readdirSync(from));
  for (const name of fs.readdirSync(to)) if (!names.has(name)) { fs.rmSync(path.join(to, name), { recursive: true }); removed++; }
  for (const name of names) mirror(path.join(from, name), path.join(to, name));
}
for (const target of targets) for (const name of entries) mirror(path.join(root, name), path.join(target, name));
console.log(`Web files in sync: ${copied} copied, ${removed} removed.`);
