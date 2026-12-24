// Shared by the Node routes and the bundled browser forms.
(function (root) {
  'use strict';
  const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
  function validEmail(value) {
    const email = normalizeEmail(value);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
    const [local, domain] = email.split('@');
    return local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') &&
      /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) && domain.split('.').every(label =>
        label.length > 0 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label));
  }
  function normalizePhone(value) {
    if (typeof value !== 'string' || !/^[+\d\s()-]*$/.test(value)) return null;
    let phone = value.trim().replace(/[\s()-]/g, '');
    if (!phone) return '';
    if (phone.startsWith('+91')) phone = phone.slice(3);
    return /^[6-9]\d{9}$/.test(phone) ? phone : null;
  }
  // Every NEW password follows these. Signing in never checks them, so older passwords keep working.
  const passwordRules = [
    { label: 'At least 8 characters', ok: text => text.length >= 8 },
    { label: '1 capital letter (A-Z)', ok: text => /[A-Z]/.test(text) },
    { label: '1 number (0-9)', ok: text => /[0-9]/.test(text) },
    { label: '1 special character (like @ # !)', ok: text => /[^\p{L}\p{N}\s]/u.test(text) }
  ];
  const PASSWORD_HELP = 'Use at least 8 characters with 1 capital letter, 1 number and 1 special character, like @ or #.';
  function passwordProblem(value) {
    if (typeof value !== 'string' || !passwordRules.every(rule => rule.ok(value))) return PASSWORD_HELP;
    return new TextEncoder().encode(value).length > 72 ? 'This password is too long. Use 72 characters or fewer.' : '';
  }
  const api = { normalizeEmail, validEmail, normalizePhone, passwordRules, passwordProblem };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CustomerValidation = api;
})(typeof window === 'object' ? window : globalThis);
