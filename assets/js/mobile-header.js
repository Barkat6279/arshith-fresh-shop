/* Shared shopping header. Reuses existing search, auth, cart and wishlist actions. */
(function () {
  'use strict';
  if (/\/pages\/auth\//.test(location.pathname) && matchMedia('(max-width:991px)').matches) { document.body.classList.add('auth-focused','phase2-fullscreen'); return; }
  const header = document.querySelector('.main-header.header-phase1');
  if (!header) return;
  let menu = header.querySelector('.mobile-menu-btn');
  if (!menu) {
    menu = document.createElement('button'); menu.type = 'button'; menu.className = 'mobile-menu-btn';
    header.querySelector('.header-container').prepend(menu);
  }
  const actions = header.querySelector('.header-actions');
  const mobile = matchMedia('(max-width: 991px)');
  let drawer = document.getElementById('mobileDrawer');
  let overlay = document.getElementById('drawerOverlay');

  // Some shopping pages had a menu button but no drawer. Reuse their own links.
  if (!drawer) {
    drawer = document.createElement('div');
    drawer.id = 'mobileDrawer';
    drawer.className = 'mobile-drawer';
    drawer.innerHTML = '<div class="drawer-header"><h3>Menu</h3><button type="button" class="drawer-close-btn" aria-label="Close menu">&times;</button></div><div class="drawer-body"></div>';
    const links = header.querySelector('.nav-links')?.cloneNode(true);
    if (links) {
      links.querySelectorAll('.nav-location-item, #navLocationLi').forEach(el => el.remove());
      links.className = 'drawer-nav-links';
      links.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      links.querySelectorAll('.dropdown').forEach(el => { el.className = 'drawer-has-submenu'; });
      links.querySelectorAll('.dropdown-trigger').forEach(el => { el.className = 'submenu-toggle'; });
      links.querySelectorAll('.dropdown-menu').forEach(el => { el.className = 'drawer-submenu'; });
      drawer.querySelector('.drawer-body').appendChild(links);
    }
    document.body.appendChild(drawer);
  }
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'drawerOverlay';
    overlay.className = 'drawer-overlay';
    document.body.appendChild(overlay);
  }
  const drawerHeading = drawer.querySelector('.drawer-header h3');
  const brandImage = header.querySelector('.header-logo .logo-img');
  if (drawerHeading && brandImage) {
    const logo = brandImage.cloneNode();
    logo.removeAttribute('id');
    logo.className = 'drawer-brand-logo';
    logo.removeAttribute('onerror');
    logo.src = brandImage.currentSrc || brandImage.src;
    logo.alt = 'Arshith Fresh';
    drawerHeading.replaceChildren(logo);
  }
  const line = path => '<svg class="drawer-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
  // Who is signed in stays under the logo; Log out stays at the bottom, away from the shopping links.
  const accountArea = document.createElement('div');
  accountArea.className = 'drawer-account';
  drawer.querySelector('.drawer-header')?.after(accountArea);
  const drawerLinks = drawer.querySelector('.drawer-nav-links');
  if (drawerLinks) {
    const shopLink = [...drawerLinks.children].find(item => item.querySelector(':scope > a')?.textContent.trim().toLowerCase() === 'shop') || document.createElement('li');
    if (!shopLink.isConnected) {
      shopLink.innerHTML = '<a href="/pages/collections.html?category=all">Shop</a>';
      const home = drawerLinks.querySelector('a[href="/"], a[href$="index.html"]');
      if (home?.parentElement?.parentElement === drawerLinks) home.parentElement.after(shopLink);
      else drawerLinks.prepend(shopLink);
    }
    const homeLink = drawerLinks.querySelector('a[href="/"], a[href$="index.html"]');
    drawerLinks.querySelectorAll('a[href$="login.html"], a[href$="profile.html"]').forEach(link => (link.closest('li') || link).remove());
    const path = location.pathname;
    const section = path === '/' || path.endsWith('/index.html') ? 'home' :
      /\/pages\/(collections\.html|categories\/|product\.html)/.test(path) ? 'shop' : '';
    const current = section === 'home' ? homeLink : section === 'shop' ? shopLink.querySelector('a') : null;
    current?.setAttribute('aria-current','page');
    const graphics = [[/^home/, 'm3 10 9-7 9 7v10h-6v-7H9v7H3z'], [/^shop/, 'M5 8h14l2 12H3zM9 8V6a3 3 0 0 1 6 0v2'],
      [/^collections/, 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'], [/seller/, 'M4 10v10h16V10M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M10 20v-5h4v5']];
    for (const link of drawerLinks.querySelectorAll(':scope > li > a')) {
      const text = link.textContent.trim().toLowerCase();
      link.insertAdjacentHTML('afterbegin', line((graphics.find(([name]) => name.test(text)) || [0, 'm9 5 7 7-7 7'])[1]));
    }
  }
  drawer.classList.add('header-phase1-drawer');
  overlay.classList.add('header-phase1-overlay');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', 'Shopping menu');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-hidden', 'true');
  drawer.inert = true;
  overlay.setAttribute('aria-hidden', 'true');
  menu?.setAttribute('aria-controls', 'mobileDrawer');
  menu?.setAttribute('aria-expanded', 'false');
  menu?.setAttribute('aria-label', 'Open shopping menu');
  if (menu) menu.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  header.querySelector('.login-btn')?.setAttribute('aria-label', 'Account');

  const brand = header.querySelector('.header-logo');
  brand?.classList.add('reference-logo');
  if (brand && !brand.querySelector('.reference-tagline')) {
    const tagline = document.createElement('span');
    tagline.className = 'reference-tagline';
    tagline.textContent = 'Goodness in Every Bite';
    brand.append(tagline);
  }
  const leaf = document.querySelector('.reference-featured .reference-leaf');
  if (leaf) {
    const sprig = leaf.cloneNode(true);
    sprig.setAttribute('data-brand-artwork', '');
    sprig.querySelectorAll('path').forEach(path => {
      if (path.hasAttribute('fill')) path.setAttribute('fill', '#547631');
      if (path.hasAttribute('stroke')) path.setAttribute('stroke', '#547631');
    });
    for (const side of ['start','end']) {
      const copy = sprig.cloneNode(true);
      copy.setAttribute('class', 'header-sprig ' + side);
      header.querySelector('.header-container').append(copy);
    }
    document.querySelectorAll('.instamart-card-badge').forEach(badge => badge.prepend(sprig.cloneNode(true)));
  }
  const shortcuts = document.createElement('div');
  shortcuts.className = 'phase1-drawer-shortcuts';
  drawer.querySelector('.drawer-body').appendChild(shortcuts);
  const moved = new Map();
  function positionShortcuts() {
    for (const [selector, label] of [['.cart-btn', 'Cart'], ['.wishlist-btn', 'Wishlist']]) {
      if (mobile.matches) {
        const button = actions?.querySelector(selector);
        if (!button || moved.has(selector)) continue;
        const marker = document.createComment('Original ' + label + ' header position');
        button.before(marker);
        moved.set(selector, { button, marker });
        button.classList.add('phase1-menu-shortcut');
        const text = document.createElement('span');
        text.className = 'phase1-menu-label';
        text.textContent = label;
        const badge = button.querySelector('.cart-count, .wishlist-count');
        if (badge) button.insertBefore(text, badge);
        else button.appendChild(text);
        button.setAttribute('aria-label', label);
        shortcuts.appendChild(button);
      } else {
        const original = moved.get(selector);
        if (!original) continue;
        original.marker.replaceWith(original.button);
        original.button.querySelector('.phase1-menu-label')?.remove();
        original.button.classList.remove('phase1-menu-shortcut');
        moved.delete(selector);
      }
    }
  }
  positionShortcuts();
  mobile.addEventListener('change', () => {
    window.toggleMobileDrawer?.(false);
    positionShortcuts();
  });

  // Close the menu before invoking the original cart/wishlist/navigation action.
  drawer.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link && !link.classList.contains('submenu-toggle')) window.toggleMobileDrawer?.(false);
  }, true);
  document.addEventListener('keydown', event => {
    if (!drawer.classList.contains('open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      window.toggleMobileDrawer?.(false);
    } else if (event.key === 'Tab') {
      const focusable = Array.from(drawer.querySelectorAll('a[href], button, [tabindex="0"]')).filter(el => el.getClientRects().length);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  function finishHeader() {
    // The original initializer creates and binds this same search input/form.
    positionShortcuts();
    if (!window.StoreSession) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Account unavailable. Retry';
      retry.onclick = () => location.reload();
      (document.querySelector('main') || document.body).prepend(retry);
      return;
    }
    StoreSession.ready.then(user => {
      const account = header.querySelector('.login-btn');
      const destination = user?.role === 'admin' ? '/admin/dashboard.html' : '/pages/profile.html';
      for (const link of [account, document.querySelector('.phase2-nav-item[data-section="account"]')]) {
        if (link) link.href = destination;
      }
      let saved;
      try { saved = JSON.parse(localStorage.getItem('arshith_user')); } catch (_) {}
      if (!user && !saved) {
        accountArea.innerHTML = '<p class="drawer-greeting">Welcome to Arshith Fresh</p><div class="drawer-auth-buttons"><a class="drawer-sign-in" href="/pages/auth/login.html">Sign in</a><a class="drawer-create" href="/pages/auth/register.html">Create account</a></div>';
        return;
      }
      const name = String((user || saved).name || '').trim() || 'My account';
      accountArea.innerHTML = '<a class="drawer-user"><span class="drawer-avatar" aria-hidden="true"></span><span class="drawer-user-text"><strong></strong><small></small></span>' + line('m9 5 7 7-7 7') + '</a>';
      accountArea.firstChild.href = destination;
      accountArea.querySelector('.drawer-avatar').textContent = [...name][0].toUpperCase();
      accountArea.querySelector('strong').textContent = name;
      accountArea.querySelector('small').textContent = user?.role === 'admin' ? 'Admin dashboard' : 'View my account';
      if (location.pathname.endsWith('/profile.html')) accountArea.firstChild.setAttribute('aria-current', 'page');
      const footer = document.createElement('div');
      footer.className = 'drawer-signout';
      footer.innerHTML = '<button type="button">' + line('M10 4H4v16h6M15 8l4 4-4 4M19 12H9') + '<span>Log out</span></button>';
      footer.firstChild.onclick = () => {
        footer.firstChild.disabled = true;
        footer.querySelector('span').textContent = 'Logging out...';
        StoreSession.logout();
      };
      drawer.append(footer);
    });
    const form = header.querySelector('.mobile-search-form');
    form?.setAttribute('role', 'search');
    form?.setAttribute('aria-label', 'Product search');
    const input = form?.querySelector('input');
    if (input) {
      input.type = 'search';
      input.placeholder = 'Search products';
      input.setAttribute('aria-label', 'Search products');
      input.setAttribute('enterkeyhint', 'search');
    }
    form?.querySelector('svg')?.setAttribute('aria-hidden', 'true');
  }
  if (document.readyState === 'complete') finishHeader();
  else document.addEventListener('DOMContentLoaded', finishHeader, { once: true });
})();
