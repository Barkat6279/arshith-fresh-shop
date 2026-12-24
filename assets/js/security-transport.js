/* Security transport only: same pages/UI/cart logic, no extra API requests. */
(function () {
  'use strict';
  if (window.ArshithSecurityTransport) return;
  window.ArshithSecurityTransport = true;
  const adminPage = location.pathname.startsWith('/admin/');
  const remote = 'https://arshith-fresh-3wcw.onrender.com';
  // Capacitor and static previews have no API server on their own origin.
  const bundled = location.origin === 'https://localhost' || location.origin.startsWith('capacitor:');
  const staticPreview = ['localhost','127.0.0.1','[::1]'].includes(location.hostname) &&
    ['8765','5500','8080','3000'].includes(location.port);
  const wifiOrigin = bundled && window.arshithWifiApiOrigin;
  window.storeApiOrigin = wifiOrigin || (bundled || staticPreview ? remote : location.origin);
  const original = window.fetch.bind(window);
  // The key to each order placed without signing in. Kept on the phone, so the order can still be
  // opened after the app is closed. Orders saved by an older version are moved over once.
  const guestKey = 'arshith_guest_orders';
  const parse = text => { try { return JSON.parse(text) || {}; } catch (_) { return {}; } };
  const guestOrders = window.GuestOrders = {
    read: () => ({ ...parse(sessionStorage.getItem(guestKey)), ...parse(localStorage.getItem(guestKey)) }),
    write(orders) {
      localStorage.setItem(guestKey, JSON.stringify(Object.fromEntries(Object.entries(orders).slice(-20))));
      sessionStorage.removeItem(guestKey);
    },
    forget(id) { const orders = guestOrders.read(); delete orders[id]; guestOrders.write(orders); }
  };
  window.fetch = async function (input, options) {
    const url = new URL(typeof input === 'string' ? input : input.url || String(input), location.href);
    // Legacy pages use several absolute URLs. All API calls share one environment.
    if (!url.pathname.startsWith('/api/') ||
        ![location.origin, window.storeApiOrigin, remote, 'http://localhost:5000', 'http://127.0.0.1:5000'].includes(url.origin)) {
      return original(input, options);
    }
    if (url.origin !== window.storeApiOrigin) {
      const target = window.storeApiOrigin + url.pathname + url.search;
      input = typeof Request !== 'undefined' && input instanceof Request ? new Request(target, input) : target;
    }
    const opts = { ...(options || {}) };
    const method = String(opts.method || input.method || 'GET').toUpperCase();
    const paymentPublic = /^\/api\/payment\/(key|status)$/.test(url.pathname);
    const needsAuth = !paymentPublic && (/^\/api\/(orders|users\/profile|users\/change-password|payment)(\/|$)/.test(url.pathname) || adminPage || !['GET', 'HEAD', 'OPTIONS'].includes(method));
    if ((method === 'GET' || adminPage || url.pathname.startsWith('/api/users/')) && !opts.signal && !input.signal && typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(20000);
    }
    // Reviews are public. A valid sign-in only lets the server mark the customer's own review.
    const reviewRead = method === 'GET' && /^\/api\/reviews\/product\//.test(url.pathname);
    if (reviewRead && !adminPage && window.StoreSession) {
      const token = await window.StoreSession.credential().catch(() => null);
      if (token) {
        const headers = new Headers(opts.headers);
        headers.set('Authorization', 'Bearer ' + token);
        opts.headers = headers;
      }
    }
    let body;
    if (typeof opts.body === 'string') { try { body = JSON.parse(opts.body); } catch (_) {} }
    if (needsAuth && !/^\/api\/users\/(login|register|forgot-password|reset-password|google-auth|delete-account)/.test(url.pathname)) {
      const headers = new Headers(opts.headers || (typeof input !== 'string' ? input.headers : undefined));
      if (adminPage) headers.delete('x-admin-dev');
      try {
        const key = 'arshith_user';
        const user = JSON.parse(localStorage.getItem(key) || '{}');
        if (!headers.has('Authorization') && user.token) headers.set('Authorization', 'Bearer ' + user.token);
        const id = body?.dbOrderId || /^\/api\/payment\/check-status\/([^/]+)$/.exec(url.pathname)?.[1] || /^\/api\/orders\/([^/]+)(?:\/cancel)?$/.exec(url.pathname)?.[1];
        const token = id && guestOrders.read()[id];
        if (token) headers.set('X-Order-Token', token);
      } catch (_) {}
      if (!headers.has('Authorization') && window.StoreSession) {
        const token = await window.StoreSession.credential();
        if (token) headers.set('Authorization', 'Bearer ' + token);
      }
      opts.headers = headers;
    }
    if (adminPage && !location.pathname.endsWith('/login.html') && !url.pathname.startsWith('/api/users/session') && window.StoreSession) {
      const user = await window.StoreSession.ready;
      if (user?.role !== 'admin') return Response.json({ message: 'Administrator access is required.' }, { status: 403 });
    }
    const response = await original(input, opts);
    if (response.status === 401 && opts.headers?.has?.('Authorization') && !/^\/api\/users\/(session|login|logout|register)/.test(url.pathname)) {
      await window.StoreSession?.expire(opts.headers.get('Authorization'));
    }
    if (url.pathname === '/api/payment/create-order' && response.ok) {
      try {
        const data = await response.clone().json();
        if (data.orderToken && data.dbOrderId) {
          guestOrders.write({ ...guestOrders.read(), [data.dbOrderId]: data.orderToken });
        }
      } catch (_) {}
    }
    return response;
  };
})();
