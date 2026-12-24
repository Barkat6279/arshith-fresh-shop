/* Phase 2: existing cart, wishlist, support and account actions; no API requests. */
(function () {
  'use strict';
  if (/\/pages\/auth\//.test(location.pathname) && matchMedia('(max-width:991px)').matches) { document.body.classList.add('auth-focused','phase2-fullscreen'); return; }
  if (!document.querySelector('.main-header.header-phase1')) {
    document.body.classList.add('phase2-fullscreen');
    return;
  }
  document.body.classList.add('phase2-shopping');
  const mobile = matchMedia('(max-width: 991px)');
  const oldNavs = Array.from(document.querySelectorAll('.mobile-bottom-nav'));
  const oldContact = oldNavs.map(nav => nav.querySelector('a[href*="whatsapp"]')).find(Boolean);
  const originalWhatsApp = document.querySelector('.whatsapp-float-btn');
  const whatsapp = originalWhatsApp || oldContact?.cloneNode(true) || Object.assign(document.createElement('a'), {
    href: 'https://api.whatsapp.com/send/?phone=918618471424&text=Hi%20Arshith%20Fresh!', target: '_blank'
  });
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
    shop: '<path d="M3 9h18l-2-6H5L3 9Zm1 0v12h16V9M9 21v-7h6v7"/><path d="M3 9c0 3 4 3 4 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 4 3 4 0"/>',
    wishlist: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
    cart: '<path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/>',
    account: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>'
  };
  const svg = name => `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const nav = document.createElement('nav');
  nav.className = 'mobile-bottom-nav phase2-bottom-nav';
  nav.setAttribute('aria-label', 'Primary shopping navigation');
  for (const [key, label, href] of [['home', 'Home', '/index.html'], ['shop', 'Shop', '/pages/collections.html?category=all'], ['wishlist', 'Wishlist', null], ['cart', 'Cart', '/pages/cart.html'], ['account', 'Account', '/pages/profile.html']]) {
    const item = document.createElement(href ? 'a' : 'button');
    item.className = 'phase2-nav-item';
    item.dataset.section = key;
    if (href) item.href = href; else item.type = 'button';
    item.innerHTML = `<span class="phase2-nav-icon">${svg(key)}${key === 'cart' ? '<span class="cart-count phase2-cart-badge" aria-hidden="true" hidden>0</span>' : ''}</span><span>${label}</span>`;
    nav.appendChild(item);
  }
  if (oldNavs.length) oldNavs[0].replaceWith(nav); else document.body.appendChild(nav);
  oldNavs.slice(1).forEach(el => el.remove());
  let wishlistOpen = false;
  function activeSection() {
    if (wishlistOpen) return 'wishlist';
    const path = location.pathname;
    if (path === '/' || path.endsWith('/index.html')) return 'home';
    if (path.endsWith('/cart.html')) return 'cart';
    if (path.endsWith('/profile.html')) return 'account';
    if (/\/categories\/|\/(collections|product)\.html$/.test(path)) return 'shop';
    return '';
  }
  function updateActive() {
    const current = activeSection();
    nav.querySelectorAll('.phase2-nav-item').forEach(item => {
      const active = item.dataset.section === current;
      item.classList.toggle('active', active);
      if (item.tagName === 'A' && active) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
      if (item.tagName === 'BUTTON') item.setAttribute('aria-pressed', String(active));
    });
  }
  function updateCart() {
    let items = [];
    try { const stored = JSON.parse(localStorage.getItem('arshith_cart') || '[]'); if (Array.isArray(stored)) items = stored; } catch (_) {}
    const count = items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || item.qty || 1) || 1), 0);
    const badge = nav.querySelector('.phase2-cart-badge');
    badge.textContent = count;
    badge.hidden = count === 0;
    nav.querySelector('[data-section="cart"]').setAttribute('aria-label', `Cart, ${count} item${count === 1 ? '' : 's'}`);
  }
  // Keep the five existing tabs mounted; only animate their position.
  let hiddenByScroll = false;
  let scrollFrame = 0;
  let lastScrollY = Math.max(0, window.scrollY);
  let scrollTravel = 0;
  function syncScrollPosition() {
    const root = document.scrollingElement;
    const max = Math.max(0, root.scrollHeight - root.clientHeight);
    lastScrollY = Math.max(0, Math.min(root.scrollTop, max));
    scrollTravel = 0;
  }
  function setScrollHidden(hidden) {
    if (hiddenByScroll === hidden) return;
    hiddenByScroll = hidden;
    nav.classList.toggle('phase2-scroll-hidden', hidden);
    document.body.classList.toggle('phase2-nav-scroll-hidden', hidden);
    nav.inert = hidden;
    nav.setAttribute('aria-hidden', String(hidden));
    // Changing the reserved footer space can clamp the scroll position at
    // the end of the document. That is a layout adjustment, not an up-swipe.
    syncScrollPosition();
  }
  function resetScrollNavigation() {
    setScrollHidden(false);
    syncScrollPosition();
  }
  function checkScrollDirection() {
    scrollFrame = 0;
    const root = document.scrollingElement;
    const maxScroll = Math.max(0, root.scrollHeight - root.clientHeight);
    const y = Math.max(0, Math.min(window.scrollY, maxScroll));
    const delta = y - lastScrollY;
    lastScrollY = y;
    if (!mobile.matches || y <= 12 || maxScroll <= 12 ||
        (!hiddenByScroll && maxScroll <= nav.offsetHeight + 12)) {
      scrollTravel = 0;
      setScrollHidden(false);
      return;
    }
    if (wishlistOpen || document.body.classList.contains('phase2-keyboard-open') ||
        document.querySelector('#mobileDrawer.open, #filterDrawerPanel.active, .wishlist-modal.show, .wishlist-modal.active')) {
      scrollTravel = 0;
      return;
    }
    if (delta === 0) return;
    // Count only consecutive travel in the same direction, so little
    // accidental movements and elastic overscroll do not toggle the bar.
    if (Math.sign(delta) !== Math.sign(scrollTravel)) scrollTravel = 0;
    scrollTravel += delta;
    if (scrollTravel >= 16) { setScrollHidden(true); scrollTravel = 0; }
    else if (scrollTravel <= -12) { setScrollHidden(false); scrollTravel = 0; }
  }
  window.addEventListener('scroll', () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(checkScrollDirection);
  }, {passive: true});
  window.addEventListener('pageshow', resetScrollNavigation);
  window.addEventListener('popstate', resetScrollNavigation);
  mobile.addEventListener('change', resetScrollNavigation);
  nav.addEventListener('focusin', resetScrollNavigation);
  nav.addEventListener('click', event => {
    const item = event.target.closest('.phase2-nav-item');
    if (!item) return;
    if (item.dataset.section === 'wishlist') {
      window.openWishlistModal?.();
    } else if (!event.ctrlKey && !event.metaKey && !event.shiftKey && item.href) {
      const url = new URL(item.href);
      if (item.dataset.section === 'home' && /^\/(index\.html)?$/.test(location.pathname)) {
        // Already at home: load the newest products and offers, from the top.
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: 'instant' });
        location.reload();
      } else if (url.pathname === location.pathname && url.search === location.search) event.preventDefault();
    }
  });
  document.addEventListener('arshith:cartChanged', updateCart);
  document.addEventListener('arshith:wishlistVisibility', event => { wishlistOpen = !!event.detail.open; updateActive(); resetScrollNavigation(); });
  window.addEventListener('storage', event => { if (!event.key || event.key === 'arshith_cart') updateCart(); });
  window.addEventListener('pageshow', () => { updateCart(); updateActive(); });
  window.addEventListener('popstate', updateActive);

  const moved = new Map();
  let support;
  function positionSupport() {
    const drawer = document.querySelector('#mobileDrawer .drawer-body');
    if (!drawer) return;
    if (!support) { support = document.createElement('div'); support.className = 'phase2-support-links'; drawer.appendChild(support); }
    for (const [key, node, label] of [['whatsapp', whatsapp, 'WhatsApp'], ['assistant', document.getElementById('arshithAiLauncherBtn'), 'Shopping Assistant']]) {
      if (!node) continue;
      if (mobile.matches && !moved.has(key)) {
        const marker = node.parentNode ? document.createComment('Original support shortcut position') : null;
        if (marker) node.before(marker);
        moved.set(key, { node, marker, originalClass: node.className });
        node.classList.add('phase2-menu-shortcut');
        node.setAttribute('aria-label', label);
        if (key === 'whatsapp' && !node.querySelector('svg')) node.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-9.5 9L3 22l1.5-8.5A9 9 0 1 1 21 11.5Z"/><path d="M8 7c-2 2 3 8 6 8l2-2-3-2-1 1-3-3 1-1Z"/></svg>';
        const text = document.createElement('span'); text.className = 'phase2-support-label'; text.textContent = label; node.appendChild(text);
        support.appendChild(node);
      } else if (!mobile.matches && moved.has(key)) {
        const original = moved.get(key);
        original.node.querySelector('.phase2-support-label')?.remove();
        original.node.className = original.originalClass;
        if (original.marker) original.marker.replaceWith(original.node); else original.node.remove();
        moved.delete(key);
      }
    }
    if (mobile.matches) document.getElementById('stickyCartBar')?.remove();
  }
  // Closing the menu in capture phase preserves the existing original click handlers.
  document.getElementById('mobileDrawer')?.addEventListener('click', event => {
    if (event.target.closest('.phase2-menu-shortcut')) window.toggleMobileDrawer?.(false);
  }, true);
  let stableHeight = window.visualViewport?.height || innerHeight;
  let lastWidth = innerWidth;
  function updateKeyboard() {
    const editable = document.activeElement?.matches('input:not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]');
    const visible = window.visualViewport?.height || innerHeight;
    const wasOpen = document.body.classList.contains('phase2-keyboard-open');
    if (innerWidth !== lastWidth) {
      stableHeight = Math.max(innerHeight, visible);
      lastWidth = innerWidth;
    } else {
      stableHeight = Math.max(stableHeight, innerHeight, visible);
    }
    const keyboardOpen = (editable || wasOpen) && stableHeight - visible > 120;
    document.body.classList.toggle('phase2-keyboard-open', keyboardOpen);
    if (keyboardOpen !== wasOpen) resetScrollNavigation();
    if (!keyboardOpen && !editable) stableHeight = Math.max(innerHeight, visible);
    document.body.style.setProperty('--phase2-visible-height', visible + 'px');
  }
  window.visualViewport?.addEventListener('resize', updateKeyboard, { passive: true });
  window.addEventListener('resize', updateKeyboard, { passive: true });
  document.addEventListener('focusin', updateKeyboard);
  document.addEventListener('focusout', () => setTimeout(updateKeyboard, 0));
  mobile.addEventListener('change', () => { positionSupport(); updateKeyboard(); window.updateCartCountBadge?.(); });
  function finish() {
    positionSupport(); updateCart(); updateActive();
    // Measuring here would lay the page out twice before its first picture; no keyboard is open yet.
    requestAnimationFrame(() => requestAnimationFrame(updateKeyboard));
  }
  updateCart(); updateActive();
  if (document.readyState === 'complete') finish(); else document.addEventListener('DOMContentLoaded', finish, { once: true });
})();
