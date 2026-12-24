'use strict';
// Phone reminders about an unfinished payment, and the Home button that refreshes the home page.
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const fs = require('node:fs'), path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../../..', file), 'utf8').replaceAll('\r\n', '\n');
const checkout = read('pages/checkout.html'), navigation = read('assets/js/mobile-navigation.js');
const between = (text, from, to) => { const a = text.indexOf(from), b = text.indexOf(to, a); assert(a >= 0 && b > a, from); return text.slice(a, b); };

test('a payment reminder never stops the checkout, with or without the Android app', async () => {
  const source = between(checkout, 'function paymentReminder(', '// Every payment call has a time limit');
  const calls = [];
  const run = Capacitor => { const context = vm.createContext({ window: { Capacitor }, Promise }); vm.runInContext(source, context); context.paymentReminder('paymentStopped', { amount: 280 }); };
  run(undefined);
  run({ getPlatform: () => 'web', nativePromise: () => assert.fail('not on the website') });
  run({ getPlatform: () => 'android' }); // An older app without the reminders.
  run({ getPlatform: () => 'android', nativePromise: () => Promise.reject(new Error('not implemented')) });
  run({ getPlatform: () => 'android', nativePromise: async (...args) => { calls.push(JSON.stringify(args)); } });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(calls, ['["Reminders","paymentStopped",{"amount":280}]']);
});

test('the customer is reminded only after the store was asked whether the payment arrived', () => {
  const closed = between(checkout, 'ondismiss: async function', 'resetButton();');
  assert(closed.indexOf('await watch.look()') < closed.indexOf('if (watch.stopped()) return;\n                            paymentReminder("paymentStopped"'));
  assert.match(between(checkout, 'function finishOrder(', '// 1. Thoroughly'), /paymentReminder\("paymentDone"\)/);
});

test('an earlier payment is looked up before a new payment starts', () => {
  const place = between(checkout, 'async function handlePlaceOrder(', '// Every payment call has a time limit');
  const check = place.indexOf('if (await window.earlierPaymentCheck) return resetButton();');
  assert(check > 0 && check < place.indexOf('/api/payment/create-order'));
});

test('Home refreshes the home page and opens it from every other page', () => {
  const body = between(navigation, "nav.addEventListener('click', event => {", "\n  });") .replace("nav.addEventListener('click', event => {", '');
  const click = (pathname, section, href) => {
    const seen = [];
    const item = { dataset: { section }, href: 'https://localhost' + href };
    vm.runInNewContext(`(event => {${body}})`, { URL, window: { scrollTo: () => seen.push('top') }, location: { pathname, search: '', reload: () => seen.push('reload') } })(
      { target: { closest: () => item }, preventDefault: () => seen.push('stay') });
    return seen.join();
  };
  assert.equal(click('/', 'home', '/index.html'), 'stay,top,reload');
  assert.equal(click('/index.html', 'home', '/index.html'), 'stay,top,reload');
  assert.equal(click('/pages/cart.html', 'home', '/index.html'), '');
  assert.equal(click('/pages/cart.html', 'cart', '/pages/cart.html'), 'stay');
});
