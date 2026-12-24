/* Track Order page: orders placed on this phone without signing in. */
(async function () {
  'use strict';
  const place = document.getElementById('guestOrders');
  const store = window.GuestOrders;
  if (!place || !store) return;
  const ids = Object.keys(store.read()).reverse();
  if (!ids.length) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = value => '₹' + Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const number = order => 'AF-' + String(order._id).slice(-8).toUpperCase();
  const step = order => {
    const status = String(order.status || '').toLowerCase();
    if (status === 'cancelled') return 0;
    if (status === 'delivered' || order.isDelivered) return 4;
    if (['shipped', 'dispatched', 'out for delivery'].includes(status)) return 3;
    return ['placed', 'pending'].includes(status) ? 1 : 2;
  };
  const card = order => {
    const refund = order.refundStatus === 'due' ? 'Refund on the way (5 to 7 working days)' : order.refundStatus === 'refunded' ? 'Refunded' : '';
    return `
      <article class="order-card" data-order="${esc(order._id)}">
        <header class="order-head">
          <div><strong>#${esc(number(order))}</strong><span>${esc(new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
          <span class="order-pill is-${['cancelled', 'open', 'open', 'moving', 'done'][step(order)]}">${esc(order.status || 'Confirmed')}</span>
        </header>
        <ul class="guest-order-items">${(order.orderItems || []).map(item => `<li>${esc(item.name)} × ${esc(item.qty || 1)}</li>`).join('')}</ul>
        <div class="guest-order-end"><span>${refund || 'Total'}</span><strong>${money(order.totalPrice)}</strong></div>
        ${[1, 2].includes(step(order)) ? '<button type="button" class="guest-order-cancel">Cancel order</button>' : ''}
      </article>`;
  };
  // An online order that was never paid is not an order the customer placed.
  const placed = order => order.isPaid || /cash|cod/i.test(order.paymentMethod || '');

  async function load() {
    const results = await Promise.all(ids.map(async id => {
      try {
        const response = await fetch(window.storeApiOrigin + '/api/orders/' + id);
        // Forget an order only when the shop itself says it is closed, not when something on the way blocks us.
        if ([403, 404].includes(response.status)) {
          const answer = await response.json().catch(() => null);
          if (!answer?.message) return 'offline';
          store.forget(id); return null;
        }
        return response.ok ? await response.json() : 'offline';
      } catch { return 'offline'; }
    }));
    const orders = results.filter(order => order && order !== 'offline' && placed(order));
    const offline = results.includes('offline');
    if (!orders.length && !offline) { place.hidden = true; return; }
    place.hidden = false;
    place.innerHTML = '<h2>Orders from this phone</h2>' + orders.map(card).join('') +
      (offline ? '<p class="guest-order-note" role="alert">Some orders could not be loaded. Check your connection and open this page again.</p>' : '');
  }
  place.addEventListener('click', async event => {
    const button = event.target.closest('.guest-order-cancel');
    if (!button) return;
    const id = button.closest('[data-order]').dataset.order;
    if (!(await appConfirm('Cancel order #' + number({ _id: id }) + '? This cannot be undone.', { ok: 'Cancel order', cancel: 'Keep it', danger: true }))) return;
    button.disabled = true;
    try {
      const response = await fetch(window.storeApiOrigin + '/api/orders/' + id + '/cancel', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.message || 'Could not cancel this order.');
      await load();
      appAlert(data.message || 'Order cancelled.');
    } catch (error) { button.disabled = false; appAlert(error.message); }
  });
  await load();
})();
