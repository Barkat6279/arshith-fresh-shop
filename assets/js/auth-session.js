/* All storefront and admin entry points use the same server-signed bearer session. */
(() => {
  'use strict';
  const path = location.pathname;
  const admin = path.startsWith('/admin/');
  const adminLogin = path === '/admin/login.html';
  const restricted = admin && !adminLogin;
  const authForm = /\/auth\/(login|register|create-account)\.html$/.test(path);
  const dashboard = '/admin/dashboard.html';
  const profile = '/pages/profile.html';
  const key = 'arshith_user';
  const root = document.documentElement;
  const offline = window.arshithWifiApiOrigin
    ? 'The store computer is not answering. Check that its server window says READY and that this phone is on the same Wi-Fi, then try again.'
    : 'Could not reach the account service. Check your connection and try again.';
  function read() {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }
  function clear() {
    opened = activeId = null;
    for (const item of [key, 'arshith_user_orders', 'arshith_wishlist', 'arshith_cart', 'arshith_product_ratings',
      'arshith_admin_session', 'arshith_admin_email', 'arshith_admin_logged_in']) localStorage.removeItem(item);
    localStorage.removeItem('arshith_user_coins');
    localStorage.removeItem('arshith_checkout_details');
    // No payment reminder for somebody who signed out.
    if (native) Promise.resolve().then(() => window.Capacitor.nativePromise('Reminders', 'paymentDone', {})).catch(() => {});
  }
  const native = window.Capacitor?.getPlatform?.() === 'android';
  const invalid = () => Object.assign(Error('Sign in again.'), {status:401});
  const storageError = 'Secure session storage is unavailable. Unlock your device and retry.';
  const identity = record => record?.sealed?.data || record?.token;
  const account = record => window.storeApiOrigin + '/' + record._id;
  let opened, activeId, leaving = false;
  function navigate(url) {
    if (leaving) return;
    leaving = true;
    location.replace(url);
  }
  async function credential(record = read()) {
    if (!record) return null;
    if (record.token) return record.token; // Web or migration from an older APK.
    if (!native || !record.sealed?.iv || !record.sealed?.data) throw invalid();
    if (!opened || activeId !== identity(record)) {
      activeId = identity(record);
      opened = window.Capacitor.nativePromise('SessionVault', 'open', {
        ...record.sealed, account: account(record)
      }).then(result => result.token).catch(error => {
        opened = null;
        throw error.code === 'INVALID_RECORD' ? invalid() : Error(storageError);
      });
    }
    return opened;
  }
  async function expire(authorization) {
    const record = read();
    if (!record || authorization !== 'Bearer ' + await credential(record) ||
        identity(record) !== identity(read()) || signingOut) return;
    clear();
    navigate('/pages/auth/login.html?notice=expired');
  }
  async function request(route, body, token) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    let response;
    // A sleeping server can take most of a minute to answer its first request.
    const slow = setTimeout(() => document.dispatchEvent(new Event('session-slow')), 5000);
    // A phone can lose its network for a few seconds. Signing in and checking a session are safe
    // to repeat; requests that send an email or create an account are not.
    const waits = /^(login|session|session\/admin)$/.test(route) ? [700, 1500, 2500, 4000] : [];
    const signal = AbortSignal.timeout(60000);
    try {
      for (let attempt = 0; !response; attempt++) {
        try {
          response = await fetch(window.storeApiOrigin + '/api/users/' + route, {
            method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body),
            cache: 'no-store', signal
          });
        } catch (error) {
          if (signal.aborted || attempt >= waits.length) throw error;
          await new Promise(resolve => setTimeout(resolve, waits[attempt]));
        }
      }
    } catch (error) {
      throw Error(error.name === 'TimeoutError' ? 'The server is taking too long to answer. Please try again in a minute.' : offline);
    } finally { clearTimeout(slow); }
    if (response.status === 204 && route === 'logout') return null;
    const data = await response.json().catch(() => null);
    if (!data && response.ok) throw Error('Account service returned an invalid response. Please retry.');
    if (!response.ok || !data || typeof data !== 'object') {
      let message = typeof data?.message === 'string' && response.status < 500
        ? data.message : 'Account service unavailable. Please retry later.';
      if (route === 'login' && response.status === 503 && data?.code === 'LOGIN_BUSY') {
        const seconds = Number(response.headers.get('Retry-After')) || 3;
        message = 'Sign-in is busy. Try again in ' + seconds + ' seconds.';
      }
      if (route === 'login' && response.status === 403) message = data?.message?.startsWith?.('Verify')
        ? 'Verify your email before signing in.' : 'Account disabled or restricted. Contact support.';
      if (response.status === 401) message = route === 'login' ? 'The email, username or password is incorrect.' : 'Your session expired. Sign in again.';
      if (response.status === 403 && data?.code === 'ADMIN_REQUIRED') message = 'Administrator access is required.';
      if (response.status === 404) message = admin
        ? 'The online server is running an older version, so it cannot confirm admin access. Update the server, then sign in again.'
        : 'The account service needs an update. Please contact support.';
      if (response.status === 503 && route === 'forgot-password' && data?.message) message = data.message;
      if (response.status === 503 && /^register(?:-verified)?$/.test(route)) {
        message = {
          VERIFICATION_UNAVAILABLE: 'Email verification is temporarily unavailable. Please try again later.',
          VERIFICATION_DELIVERY_FAILED: 'The email with your code could not be sent. Please try again.'
        }[data?.code] || 'Registration is temporarily unavailable. Please retry.';
      }
      throw Object.assign(Error(message), { status: response.status, code: typeof data?.code === 'string' ? data.code : undefined });
    }
    return data;
  }
  async function validate(record, requireAdmin) {
    if (!record?._id) throw invalid();
    const token = await credential(record);
    if (!token || typeof token !== 'string') throw invalid();
    const verified = await request(requireAdmin ? 'session/admin' : 'session', null, token);
    if (verified._id !== record._id || !['customer','admin'].includes(verified.role) ||
        (requireAdmin && verified.role !== 'admin')) throw Error('Could not verify account permissions. Please retry.');
    const { _id, name, email, role, phone, avatar, street, city, postalCode, country, coins } = verified;
    const user = { _id, name, email, role, phone, avatar, street, city, postalCode, country, coins };
    if (native) {
      try {
        user.sealed = record.sealed || await window.Capacitor.nativePromise('SessionVault', 'seal', {
          account: account(user), token
        });
      } catch { throw Error(storageError); }
    } else user.token = token;
    return user;
  }
  function save(user) {
    try { localStorage.setItem(key, JSON.stringify(user)); }
    catch { throw Error(storageError); }
  }
  async function accept(data) {
    if (!data?.token || !data._id) throw Error('The server did not issue a signed session. Please contact support.');
    const user = await validate({_id:data._id, token:data.token}, adminLogin);
    const prior = read();
    if (prior && prior._id !== user._id) clear();
    save(user);
    return user;
  }
  function destination(user, redirect) {
    if (user.role === 'admin') return dashboard;
    try {
      const url = new URL(redirect || '/index.html', location.href);
      if (url.origin === location.origin && !/^\/(admin|pages\/auth)\//i.test(url.pathname)) return url.href;
    } catch { /* Invalid redirect defaults to Home. */ }
    return '/index.html';
  }
  let signingOut = false;
  async function logout() {
    if (signingOut) return;
    signingOut = true;
    const record = read();
    let failed = false;
    try {
      const token = await credential(record);
      if (token) await request('logout', {}, token);
    } catch (error) { failed = error.status !== 401; }
    if (identity(read()) !== identity(record)) return location.reload();
    clear();
    navigate(failed ? '/pages/auth/login.html?notice=offlineLogout' : '/index.html');
  }
  let noticeSequence = 0;
  function notice(message, retry = false, blocking = false) {
    const sequence = ++noticeSequence;
    const show = () => {
      if (leaving || sequence !== noticeSequence) return;
      document.getElementById('session-status')?.remove();
      const status = document.createElement('div');
      status.id = 'session-status';
      status.setAttribute('role',retry ? 'alert' : 'status');
      status.style.cssText = 'background:#FDF3E4;color:#013230;padding:16px;text-align:center;';
      status.textContent = message;
      if (retry) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Retry';
        button.style.cssText = 'margin:8px;padding:10px 18px;border-radius:12px;background:#013230;color:#FDF3E4;';
        button.onclick = () => { button.disabled = true; location.reload(); };
        status.append(button);
      }
      if (blocking) {
        status.dataset.gate = 'true';
        status.style.cssText += 'visibility:visible;position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;';
        document.body.prepend(status);
      } else (document.querySelector('main') || document.body).prepend(status);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, { once:true });
  }

  // Validate legacy admin records with the same server before displaying any protected content.
  if (!read() && localStorage.getItem('arshith_admin_session')) localStorage.setItem(key, localStorage.getItem('arshith_admin_session'));
  for (const name of ['arshith_admin_session','arshith_admin_logged_in','arshith_admin_email']) localStorage.removeItem(name);
  if (!read() && localStorage.getItem(key)) localStorage.removeItem(key);
  const start = read();
  const entry = ['/', '/index.html'].includes(path) && !document.referrer;
  const gate = restricted || !!(start && (authForm || adminLogin || (path === profile && start.role !== 'customer') || (entry && start.role === 'admin')));
  let current = identity(start), checking, unavailable = false;
  if (gate) {
    root.style.visibility = 'hidden';
    notice('Checking your session...', false, true);
    document.addEventListener('session-slow', () => {
      const status = document.querySelector('#session-status[data-gate]');
      if (status && !status.querySelector('button')) status.textContent = 'Still connecting. This can take up to a minute...';
    });
  }
  async function restore() {
    const stored = read();
    if (!stored) {
      if (restricted) navigate('/admin/login.html');
      return null;
    }
    try {
      const user = await validate(stored, restricted);
      if (signingOut || identity(read()) !== identity(stored)) return null;
      save(user);
      current = identity(user);
      if (authForm || (user.role === 'admin' && (adminLogin || path === profile || entry))) {
        navigate(destination(user, new URLSearchParams(location.search).get('redirect')));
      }
      return user;
    } catch (error) {
      if (signingOut || identity(read()) !== identity(stored)) return null;
      if (error.status === 401) {
        clear();
        current = undefined;
        if (!authForm && !adminLogin) navigate('/pages/auth/login.html?notice=expired');
        else notice('Your session expired. Sign in again.');
      } else if (restricted && error.status === 403) {
        navigate('/pages/profile.html?notice=denied');
      } else {
        unavailable = true;
        if (gate) root.style.visibility = 'hidden';
        notice(error.message, true, gate);
      }
      return null;
    }
  }
  function check() {
    if (!checking) checking = restore().finally(() => { checking = null; });
    return checking;
  }
  const ready = check();
  // Start waking a sleeping server while the customer is still typing.
  if ((authForm || adminLogin) && !start) fetch(window.storeApiOrigin + '/api/health', { cache: 'no-store' }).catch(() => {});
  window.StoreSession = { ready, accept, request, logout, clear, expire, destination, credential };
  window.clearCustomerSession = clear;
  window.handleLogout = logout;
  const messages = { expired:'Your session expired. Please sign in again.', denied:'Administrator access is required.',
    offlineLogout:'Signed out on this device. The server could not confirm session revocation.' };
  document.addEventListener('DOMContentLoaded', async () => {
    const user = await ready;
    if (leaving || unavailable || (restricted && user?.role !== 'admin')) return;
    if (gate) document.querySelector('#session-status[data-gate]')?.remove();
    root.style.visibility = '';
    const reason = new URLSearchParams(location.search).get('notice');
    if (Object.hasOwn(messages, reason)) notice(messages[reason]);
    if (restricted) {
      const host = document.querySelector('.topbar-right') || document.querySelector('header') || document.body;
      const name = host.querySelector('.store-name-text');
      if (name) name.textContent = user.name;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'admin-signout';
      button.textContent = 'Logout';
      button.onclick = logout;
      host.prepend(button);
    }
  });
  window.addEventListener('storage', event => {
    if ((!event.key || event.key === key) && identity(read()) !== current) location.reload();
  });
  window.addEventListener('pagehide', () => { if (gate) root.style.visibility = 'hidden'; });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || leaving || signingOut) return;
    if (identity(read()) !== current) location.reload();
    else if (current && !unavailable) check();
  });
})();
