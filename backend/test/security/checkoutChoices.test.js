const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const checkout = read('pages/checkout.html');
const cut = (from, to) => checkout.slice(checkout.indexOf(from), checkout.indexOf(to, checkout.indexOf(from)));

test('only a payment method the server accepts can be chosen', () => {
  const box = { selectedPayment: '', paymentStatusKnown: true, isPaymentMaintenanceHold: false, payableTotal: 279.6 };
  vm.createContext(box);
  vm.runInContext(cut('function payButtonLabel()', 'async function fetchPaymentMaintenanceStatus') + cut('function paymentMethodProblem(', 'function showPaymentMethod('), box);
  assert.match(box.paymentMethodProblem('COD'), /pay online/);
  assert.equal(box.paymentMethodProblem('Razorpay'), '');
  assert.equal(box.payButtonLabel(), 'Select payment method');
  box.selectedPayment = 'Razorpay';
  assert.equal(box.payButtonLabel(), 'Pay Now ₹280');
  box.isPaymentMaintenanceHold = true;
  assert.match(box.paymentMethodProblem('Razorpay'), /Paused/);
  assert.match(read('backend/routes/orderRoutes.js'), /Cash on Delivery option has been removed/);
});

test('choosing a payment method does not start an order', () => {
  const choose = cut('function selectPaymentMethod(', 'function setupPaymentMethod(');
  assert.ok(choose.length > 100);
  assert.doesNotMatch(choose, /handlePlaceOrder|Razorpay\(|fetch\(/);
  assert.match(cut('async function handlePlaceOrder(', '// 7. Validate Cart Items'), /selectedPayment !== "Razorpay"\) return askForPaymentMethod\(\)/);
});

test('filling the address by program does not search again, and no places are made up', () => {
  const field = read('assets/js/address-field.js');
  assert.doesNotMatch(field, /input\.dispatchEvent\(/);
  assert.doesNotMatch(field, /560076/);
  assert.doesNotMatch(checkout, /POPULAR_INDIAN_ADDRESSES/);
  assert.doesNotMatch(read('assets/js/locationModal.js'), /getElementById\('locateAddressBtn'\)/);
});
