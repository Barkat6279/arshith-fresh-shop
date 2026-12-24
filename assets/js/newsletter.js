/* Footer newsletter box: saves the email address and says so only once the server has it. */
(function () {
  'use strict';
  document.addEventListener('submit', async event => {
    const form = event.target.closest?.('.newsletter-form');
    if (!form) return;
    event.preventDefault();
    const input = form.querySelector('input[type="email"]');
    let status = form.querySelector('.newsletter-status');
    if (!status) {
      status = document.createElement('p');
      status.className = 'newsletter-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      form.append(status);
    }
    const email = input.value.trim();
    if (form.dataset.sending) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'Enter a valid email address.'; input.focus(); return; }
    const button = form.querySelector('button');
    form.dataset.sending = 'true';
    if (button) button.disabled = true;
    status.textContent = 'Saving…';
    try {
      const response = await fetch(window.storeApiOrigin + '/api/newsletter/subscribers', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        status.textContent = [400, 429].includes(response.status) && result.message ? result.message : 'Your email could not be saved. Please try again.';
        return;
      }
      status.textContent = 'Thank you. You are on our newsletter list.';
      input.value = '';
      input.blur();
    } catch (_) {
      status.textContent = 'No connection to the store. Please try again.';
    } finally { delete form.dataset.sending; if (button) button.disabled = false; }
  });
})();
