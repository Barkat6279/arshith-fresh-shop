(function () {
  'use strict';
  const rules = window.CustomerValidation;
  const NEW_PASSWORD = '#newPassword,#regPassword,#newPass', CONFIRM_PASSWORD = '#confirmPassword,#regConfirm,#confirmNewPass';
  window.validateCustomerForm = function (form) {
    let valid = true;
    form.querySelectorAll('input,select').forEach(input => {
      let message = '';
      if (input.type === 'password' && new TextEncoder().encode(input.value).length > 72) message = 'Password must be no longer than 72 bytes.';
      if (input.matches(NEW_PASSWORD)) message = input.value ? rules.passwordProblem(input.value) : 'Choose a password.';
      if (input.type === 'email') {
        input.value = rules.normalizeEmail(input.value);
        if (input.required && !input.value) message = 'Enter your email address.';
        else if (input.value && !rules.validEmail(input.value)) message = 'Enter a valid email address, such as name@example.com.';
      }
      if (input.type === 'tel') {
        const phone = rules.normalizePhone(input.value);
        if (input.required && phone === '') message = 'Enter your mobile number.';
        else if (phone === null) message = 'Enter a valid 10-digit Indian mobile number (optional +91).';
        else input.value = phone;
      }
      input.setCustomValidity(message);
      if (!message && !input.validity.valid) message = input.validationMessage;
      input.setAttribute('aria-invalid', String(!!message));
      const feedback = document.getElementById(input.id + '-error');
      if (feedback) feedback.textContent = message;
      if (message) valid = false;
    });
    const password = form.querySelector(NEW_PASSWORD), confirm = form.querySelector(CONFIRM_PASSWORD);
    if (confirm && password.value !== confirm.value) {
      confirm.setCustomValidity('Passwords do not match.'); confirm.setAttribute('aria-invalid','true');
      document.getElementById(confirm.id + '-error').textContent = 'Passwords do not match.'; valid = false;
    }
    if (!valid) {
      // A missing detail on the other half of the account form: open that half, or nothing would seem to happen.
      const view = form.querySelector('input:invalid,select:invalid')?.closest('[data-view][hidden]');
      if (view) document.querySelector('[data-tab="' + view.dataset.view + '"]')?.click();
      // Each box shows its own message; the browser's bubble would cover the password rules.
      const first = form.querySelector('input:invalid,select:invalid');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'center' });
    }
    return valid;
  };
  document.querySelectorAll('#loginForm,#registerForm,#sellerApplicationForm,#profileForm,#setNewPasswordForm,.reset-password-form,#passwordForm').forEach(form => {
    form.noValidate = true;
    form.querySelectorAll('input,select').forEach((input, index) => {
      input.id ||= form.id + '-field-' + index;
      if (!input.closest('.form-group')?.querySelector('label') && !document.querySelector('label[for="' + input.id + '"]') && input.getAttribute('aria-label')) {
        const label = document.createElement('label'); label.htmlFor = input.id;
        label.className = 'customer-field-label'; label.textContent = input.getAttribute('aria-label') + (input.required ? ' *' : '');
        input.before(label);
      }
      const label = input.closest('.form-group')?.querySelector('label');
      if (label) label.htmlFor = input.id;
      if (input.type === 'password') {
        const toggle = input.parentElement.querySelector('.password-toggle-btn,.mobile-password-toggle');
        if (toggle) {
          const wrapper = document.createElement('div'); wrapper.className = 'customer-password-control';
          input.before(wrapper); wrapper.append(input,toggle);
        }
      }
      if (input.type === 'email') { input.maxLength = 254; input.autocomplete = 'email'; input.inputMode = 'email'; }
      if (input.type === 'tel') { input.maxLength = 20; input.autocomplete = 'tel'; input.inputMode = 'tel'; }
      const error = document.createElement('span');
      error.id = input.id + '-error'; error.className = 'field-validation-error'; error.setAttribute('aria-live', 'polite');
      input.setAttribute('aria-describedby', error.id);
      input.after(error);
      if (input.matches(NEW_PASSWORD)) {
        // The rules stay visible and tick off while typing.
        const list = document.createElement('ul');
        list.className = 'password-rules'; list.id = input.id + '-rules';
        const items = rules.passwordRules.map(rule => {
          const item = document.createElement('li'); item.textContent = rule.label; list.append(item);
          return () => item.classList.toggle('is-met', rule.ok(input.value));
        });
        error.after(list);
        input.setAttribute('aria-describedby', list.id + ' ' + error.id);
        input.addEventListener('input', () => items.forEach(check => check()));
        form.addEventListener('reset', () => list.querySelectorAll('.is-met').forEach(item => item.classList.remove('is-met')));
      }
      input.addEventListener('input', () => { input.setCustomValidity(''); error.textContent = ''; input.removeAttribute('aria-invalid'); });
    });
    form.addEventListener('submit', event => {
      const password = form.querySelector(NEW_PASSWORD), confirm = form.querySelector(CONFIRM_PASSWORD);
      if (confirm) confirm.setCustomValidity(password.value === confirm.value ? '' : 'Passwords do not match.');
      if (!window.validateCustomerForm(form)) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
  });
  const seller = document.getElementById('sellerApplicationForm');
  if (seller) seller.addEventListener('submit', async event => {
    event.preventDefault();
    const button = seller.querySelector('[type="submit"]');
    if (button.disabled || !window.validateCustomerForm(seller)) return;
    const status = document.getElementById('sellerApplicationStatus');
    button.disabled = true; status.textContent = 'Submitting application…';
    try {
      const host = window.getApiHost ? window.getApiHost() : window.storeApiOrigin;
      const response = await fetch(host + '/api/sellers/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(seller))) });
      if (!response.ok) throw new Error('Application could not be submitted. Please try again or contact support.');
      const result = await response.json();
      if (!result.applicationId) throw new Error('Application was not confirmed. Please contact support.');
      status.textContent = 'Application received. Our team will contact you.'; seller.reset();
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
})();
