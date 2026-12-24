(() => {
  'use strict';

  const phone = matchMedia('(max-width: 900px)');
  const zone = 'Asia/Kolkata';
  const unavailable = 'Not available';
  const stageLabels = { new: 'New', confirmed: 'Confirmed', dispatched: 'Dispatched', delivered: 'Delivered', cancelled: 'Cancelled', unpaid: 'Unpaid', unknown: unavailable };
  const isPaid = order => order.isPaid === true || order.paymentStatus === 'paid';
  const isCOD = order => /cod|cash/i.test(order.paymentMethod || '');
  const orderCode = order => order?._id ? '#AF-' + String(order._id).slice(-8).toUpperCase() : unavailable;
  const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
  const formatMoney = value => {
    const amount = number(value);
    if (amount === null) return unavailable;
    const decimals = Number.isInteger(amount) ? 0 : 2;
    return '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };
  function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
    const date = value == null ? null : new Date(value);
    return date && Number.isFinite(+date) ? new Intl.DateTimeFormat('en-IN', { ...options, timeZone: zone }).format(date) : unavailable;
  }
  function dayKey(value) {
    const date = value == null ? null : new Date(value);
    return date && Number.isFinite(+date)
      ? new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone }).format(date)
      : '';
  }
  function orderStage(order) {
    switch (String(order.status || '').toLowerCase()) {
      case 'cancelled': return 'cancelled';
      case 'delivered': return 'delivered';
      case 'dispatched': case 'shipped': return 'dispatched';
      case 'confirmed': case 'processing': return 'confirmed';
      case 'placed': case 'pending': return isPaid(order) || isCOD(order) ? 'new' : 'unpaid';
      default: return 'unknown';
    }
  }
  const isTodo = order => ['new', 'confirmed'].includes(orderStage(order));
  const isSale = order => isPaid(order) && orderStage(order) !== 'cancelled';
  function countStages(orders) {
    const counts = Object.fromEntries(Object.keys(stageLabels).map(stage => [stage, 0]));
    orders.forEach(order => counts[orderStage(order)]++);
    return { ...counts, todo: counts.new + counts.confirmed, all: orders.length };
  }
  const stock = product => number(product?.countInStock ?? product?.stock);
  const lowStockLimit = 10;
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  function imageUrl(value) {
    if (!value || typeof value !== 'string') return '';
    value = value.replace(/^\/+(?=data:image\/)/, '');
    try {
      const url = new URL(value, location.href);
      return ['http:', 'https:'].includes(url.protocol) || /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(value) ? url.href : '';
    } catch { return ''; }
  }
  const photoUrl = product => imageUrl(product?.image || product?.images?.[0]?.url || product?.images?.[0]);
  function photo(value, className = 'am-photo') {
    const url = imageUrl(value);
    return '<span class="' + className + '">' + (url ? '<img src="' + escapeHtml(url) + '" alt="" loading="lazy">' : icon('box')) + '</span>';
  }
  const icons = {
    menu: 'M4 6h16M4 12h16M4 18h11', back: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7', close: 'm6 6 12 12M18 6 6 18',
    search: 'm16 16 5 5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9m-8 12h4',
    home: 'm3 10 9-7 9 7v10h-6v-7H9v7H3z', bag: 'M5 8h14l2 12H3zM9 8V6a3 3 0 0 1 6 0v2',
    box: 'm12 3 9 5-9 5-9-5 9-5Zm9 5v8l-9 5-9-5V8m9 5v8', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8',
    more: 'M4 12h.1m7.9 0h.1m7.9 0h.1', dots: 'M12 5v.1m0 6.9v.1m0 6.9v.1', check: 'm5 12 4 4L19 6',
    phone: 'M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2A18 18 0 0 1 3 5c0-1 1-2 2-2Z',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7', pin: 'M20 9c0 5-8 12-8 12S4 14 4 9a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    filter: 'M3 6h18M6 12h12m-9 6h6', truck: 'M3 4h12v12H3zM15 9h4l3 4v3h-7M9 17a2 2 0 1 1-4 0m15 0a2 2 0 1 1-4 0',
    refresh: 'M20 11a8 8 0 1 0-2 7m2-14v7h-7', alert: 'm12 3 10 17H2L12 3Zm0 6v4m0 3v.1',
    report: 'M3 3v18h18M7 15l4-5 4 2 5-6', minus: 'M5 12h14', plus: 'M5 12h14m-7-7v14', eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (['more','dots'].includes(name) ? '3' : '1.8') + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (icons[name] || icons.next) + '"/></svg>';
  }
  const iconButton = (name, label, extra = '') => '<button type="button" class="am-icon ' + extra + '" aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '">' + icon(name) + '</button>';
  const pill = stage => '<span class="am-pill am-stage-' + stage + '">' + stageLabels[stage] + '</span>';
  async function get(route) {
    const response = await fetch(window.storeApiOrigin + '/api/' + route);
    if (!response.ok) throw Error('Request failed');
    return response.json();
  }
  async function getList(route) {
    const data = await get(route);
    if (!Array.isArray(data)) throw Error('Invalid list');
    return data;
  }

  let sheet, drawer;
  let closeDetail = null;
  const legacyLayers = '.modal-overlay, .admin-modal-overlay, .modal-backdrop, #cancelOrderModal';
  let legacyLayer = null;
  const skeleton = (count = 3) => '<div class="am-skeletons" aria-hidden="true">' + '<div class="am-card am-skeleton"><div></div><section><i></i><span><b></b><b></b><b></b></span></section><footer></footer></div>'.repeat(count) + '</div>';
  function startLoading(host, label, showSkeleton = true) {
    host.setAttribute('aria-busy','true');
    host.innerHTML = '<p class="am-load-label" role="status">' + escapeHtml(label) + '</p>' + (showSkeleton ? skeleton() : '');
    const timeout = setTimeout(() => {
      const status = host.querySelector('.am-load-label');
      if (status) status.textContent = 'The server is starting. This can take up to a minute.';
      host.classList.add('am-slow');
    }, 8000);
    return () => {
      clearTimeout(timeout);
      host.removeAttribute('aria-busy');
      host.classList.remove('am-slow');
    };
  }
  function tableError(body, columns, message, retry, preserve) {
    body.querySelector('.am-table-error')?.remove();
    if (!preserve) body.replaceChildren();
    const row = body.insertRow(0);
    row.className = 'am-table-error';
    const cell = row.insertCell();
    cell.colSpan = columns;
    showError(cell,message,retry);
  }
  function showError(host, message, retry) {
    host.innerHTML = '<div class="am-card am-message" role="alert"><p>' + escapeHtml(message) + '</p><button type="button" class="am-primary">Retry</button></div>';
    host.querySelector('button').onclick = retry;
  }

  function dialog(className, label) {
    const node = document.createElement('dialog');
    node.className = className;
    node.innerHTML = '<div class="am-dialog-head"><h2></h2>' + iconButton('close', label) + '</div><div class="am-dialog-body"></div><div class="am-dialog-footer"></div>';
    node.addEventListener('click', event => {
      if (event.target === node && !node.dataset.saving) node.close();
    });
    node.querySelector('button').onclick = () => node.close();
    node.addEventListener('cancel', event => { if (node.dataset.saving) event.preventDefault(); });
    document.body.append(node);
    return node;
  }
  function openSheet(title, content, action) {
    if (!sheet) {
      sheet = dialog('am-sheet', 'Close sheet');
      sheet.querySelector('h2').id = 'am-sheet-title';
      sheet.setAttribute('aria-labelledby', 'am-sheet-title');
    }
    if (sheet.dataset.saving) return sheet;
    sheet.querySelector('h2').textContent = title;
    const body = sheet.querySelector('.am-dialog-body');
    body.replaceChildren();
    if (typeof content === 'string') body.innerHTML = content;
    else if (content) body.append(content);
    const footer = sheet.querySelector('.am-dialog-footer');
    footer.replaceChildren();
    if (action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = action.danger ? 'am-primary am-danger-button' : 'am-primary';
      button.textContent = action.label;
      button.onclick = async () => {
        if (sheet.dataset.saving) return;
        const previousError = body.querySelector('.am-save-error');
        previousError?.remove();
        sheet.dataset.saving = 'true';
        button.disabled = sheet.querySelector('.am-dialog-head button').disabled = true;
        button.textContent = action.pending || 'Saving…';
        try {
          const afterClose = await action.run(body);
          sheet.close();
          if (typeof afterClose === 'function') afterClose();
        } catch (error) {
          const warning = document.createElement('p');
          warning.className = 'am-save-error am-danger-text';
          warning.setAttribute('role','alert');
          warning.textContent = error.message || 'Something went wrong. Please try again.';
          body.append(warning);
          warning.scrollIntoView({block:'nearest'});
        } finally {
          delete sheet.dataset.saving;
          button.disabled = sheet.querySelector('.am-dialog-head button').disabled = false;
          button.textContent = body.querySelector('.am-save-error') ? 'Retry' : action.label;
        }
      };
      footer.append(button);
    }
    if (!sheet.open) sheet.showModal();
    sheet.querySelector('.am-dialog-head button').focus({preventScroll:true});
    return sheet;
  }

  const pages = {
    dashboard: ['Dashboard', 'Store performance', 'home'],
    analytics: ['Reports', 'Sales and order performance', 'report'],
    orders: ['Orders', 'Loading your orders', 'bag'],
    'orders-drafts': ['Draft orders', '', 'bag'], 'orders-abandoned': ['Abandoned checkouts', '', 'bag'],
    products: ['Products', 'Manage your catalogue', 'box'], 'product-detail': ['Product details', 'Catalogue', 'box'],
    collections: ['Collections', 'Organize your catalogue', 'box'], 'collection-detail': ['Collection details', 'Catalogue', 'box'],
    inventory: ['Inventory', 'Track stock levels', 'box'], transfers: ['Transfers', '', 'box'],
    'purchase-orders': ['Purchase orders', '', 'bag'], 'gift-cards': ['Gift cards', '', 'bag'],
    customers: ['Customers', 'Manage customer accounts', 'users'], 'customer-companies': ['Companies', '', 'users'],
    'customer-segments': ['Customer segments', '', 'users'],
    discounts: ['Discounts', 'Offers and coupons', 'bag'], reviews: ['Reviews', 'Customer feedback', 'users'],
    enquiries: ['Enquiries', 'Messages and applications', 'users'],
    blog: ['Blog articles', 'Write and publish articles', 'report'],
    'support-chat': ['AI Support & Chatbot', 'Conversations and help content', 'users'],
    banners: ['Home page banners', 'Manage store promotions', 'home'],
    'delivery-settings': ['Delivery charges', 'Manage shipping rules', 'truck']
  };
  const groupLinks = {
    Sales: ['dashboard', 'analytics', 'orders', 'discounts'],
    Catalogue: ['products', 'collections', 'inventory'],
    Customers: ['customers', 'reviews', 'enquiries', 'support-chat'],
    Store: ['banners', 'blog', 'delivery-settings', 'store']
  };
  const screen = location.pathname.split('/').at(-1).replace('.html','');
  let orderSnapshot = null, productSnapshot = null, header, nav, menuButton, bellButton, desktopBell;
  const attentionLinks = () => {
    const counts = orderSnapshot;
    const quantities = productSnapshot?.map(stock).filter(value => value !== null);
    return [
      ['Orders to confirm', counts?.new, 'orders.html?filter=placed'],
      ['Orders to dispatch', counts?.confirmed, 'orders.html?filter=confirmed'],
      ['Products out of stock', quantities?.filter(value => value <= 0).length, 'inventory.html?filter=out'],
      ['Products low in stock', quantities?.filter(value => value > 0 && value < lowStockLimit).length, 'inventory.html?filter=low']
    ];
  };
  const badge = (value, cls = '') => '<span class="am-badge ' + cls + '"' + (value > 0 ? '' : ' hidden') + '>' + (value > 0 ? value : '') + '</span>';
  function updateAttention(orders, products) {
    if (orders) orderSnapshot = Array.isArray(orders) ? countStages(orders) : orders;
    if (products) productSnapshot = products;
    const todo = orderSnapshot?.todo;
    const attention = attentionLinks().filter(row => row[1] > 0).length;
    document.querySelectorAll('.am-order-badge, #sidebarOrdersBadge, [data-am-sidebar-orders]').forEach(node => {
      node.hidden = !(todo > 0);
      node.textContent = todo > 0 ? todo : '';
    });
    for (const button of [bellButton, desktopBell]) {
      const node = button?.querySelector('.am-badge');
      if (node) {
        node.hidden = attention === 0;
        node.textContent = attention || '';
      }
    }
  }
  function attentionSheet() {
    const links = attentionLinks().filter(row => row[1] > 0);
    openSheet('Needs attention', links.length
      ? links.map(([name, count, href]) => '<a class="am-sheet-row" href="' + href + '"><span>' + name + '</span><strong>' + count + '</strong>' + icon('next') + '</a>').join('')
      : '<p>' + (orderSnapshot && productSnapshot ? 'You’re all caught up.' : 'Attention counts are currently unavailable.') + '</p>');
  }
  function setHeader(title, subtitle, back = null) {
    closeDetail = back;
    if (!header) return;
    header.querySelector('.am-title').textContent = title;
    header.querySelector('.am-subtitle').textContent = subtitle || '';
    menuButton.innerHTML = icon(back ? 'back' : 'menu');
    menuButton.setAttribute('aria-label', back ? 'Go back' : 'Open admin menu');
    menuButton.title = menuButton.getAttribute('aria-label');
  }
  function defaultHeader() {
    const [title, subtitle] = pages[screen];
    const back = { 'product-detail': 'products.html', 'collection-detail': 'collections.html' }[screen];
    setHeader(title, screen === 'dashboard' ? '' : subtitle,
      back ? () => { location.href = back; return true; } : null);
  }
  function showDrawer() {
    drawer.showModal();
    drawer.querySelector('.am-dialog-head button').focus({preventScroll:true});
  }
  function withPageSearch(main) {
    const liveSearch = () => [...main.querySelectorAll('input[type="search"], input[id*="Search"], input[id*="search"]')]
      .find(input => input.getClientRects().length);
    const button = header.querySelector('.am-search-button');
    const field = header.querySelector('.am-header-search');
    const input = field.querySelector('input');
    const menuSearch = destination => Object.entries(pages).filter(([key,page]) => Object.values(groupLinks).flat().includes(key) && page[0].toLowerCase().includes(destination));
    const results = field.querySelector('.am-search-links');
    const close = () => {
      if (field.hidden) return false;
      field.hidden = true;
      document.body.classList.remove('am-searching');
      button.setAttribute('aria-expanded','false');
      return true;
    };
    button.onclick = () => {
      if (close()) return button.focus();
      input.value = liveSearch()?.value || '';
      input.placeholder = liveSearch()?.placeholder || 'Find an admin page';
      field.hidden = false;
      document.body.classList.add('am-searching');
      button.setAttribute('aria-expanded','true');
      input.focus();
    };
    input.addEventListener('input', () => {
      const target = liveSearch();
      if (target) {
        target.value = input.value;
        target.dispatchEvent(new Event('input', {bubbles:true}));
      } else {
        results.innerHTML = input.value.trim() ? menuSearch(input.value.trim().toLowerCase()).map(([key,[title]]) =>
          '<a class="am-sheet-row" href="' + key + '.html">' + title + icon('next') + '</a>').join('') || '<p>No admin pages matched.</p>' : '';
      }
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        close();
        button.focus();
      }
    });
    main.addEventListener('pointerdown', close);
    return close;
  }

  function installFrame() {
    const topbar = document.querySelector('.global-topbar');
    const main = document.querySelector('.main-viewport');
    if (!pages[screen] || !topbar || !main) return;
    document.body.dataset.amPage = screen;
    header = document.createElement('header');
    header.className = 'am-header';
    header.innerHTML = iconButton('menu','Open admin menu','am-menu-button') +
      (screen === 'dashboard' ? '<img class="am-logo" src="../assets/images/arshith_logo_transparent.png" alt="Arshith Fresh">' : '') +
      '<div class="am-heading"><strong class="am-title"></strong><span class="am-subtitle"></span></div>' +
      iconButton('search','Search this page','am-search-button') +
      '<button type="button" class="am-icon am-bell" aria-label="Needs attention">' + icon('bell') + badge(0) + '</button>' +
      '<div class="am-header-search" hidden><input type="search" aria-label="Search admin"><div class="am-search-links"></div></div>';
    topbar.after(header);
    menuButton = header.querySelector('.am-menu-button');
    bellButton = header.querySelector('.am-bell');
    bellButton.onclick = attentionSheet;
    const right = topbar.querySelector('.topbar-right');
    if (right) {
      desktopBell = right.querySelector('.notification-btn') || document.createElement('button');
      desktopBell.type = 'button';
      desktopBell.className = 'notification-btn am-bell';
      desktopBell.setAttribute('aria-label','Needs attention');
      desktopBell.innerHTML = icon('bell') + badge(0);
      desktopBell.onclick = attentionSheet;
      if (!desktopBell.isConnected) right.prepend(desktopBell);
    }

    drawer = dialog('am-drawer','Close menu');
    drawer.querySelector('h2').textContent = 'Admin menu';
    drawer.querySelector('h2').id = 'am-drawer-title';
    drawer.setAttribute('aria-labelledby','am-drawer-title');
    const drawerBody = drawer.querySelector('.am-dialog-body');
    drawerBody.innerHTML = Object.entries(groupLinks).map(([group, links]) => '<section><h3>' + group + '</h3>' + links.map(key => {
      if (key === 'store') return '<a href="../index.html">' + icon('home') + 'View store</a>';
      const [title, , graphic] = pages[key];
      return '<a href="' + key + '.html"' + (screen === key ? ' aria-current="page"' : '') + '>' + icon(graphic) + title + (key === 'orders' ? badge(0,'am-order-badge') : '') + '</a>';
    }).join('') + '</section>').join('');
    header.querySelector('.am-search-button').setAttribute('aria-controls','am-header-search');
    header.querySelector('.am-header-search').id = 'am-header-search';
    const knownLinks = new Set([...Object.values(groupLinks).flat().map(key => key + '.html'), '../index.html']);
    for (const anchor of document.querySelectorAll('.app-sidebar a[href]')) {
      const href = anchor.getAttribute('href');
      if (href === '#' || knownLinks.has(href)) continue;
      const link = anchor.cloneNode(true);
      link.removeAttribute('class');
      drawerBody.lastElementChild.append(link);
      knownLinks.add(href);
    }
    const logout = document.createElement('button');
    logout.type = 'button';
    logout.className = 'am-sheet-row am-danger-text';
    logout.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/></svg>Log out';
    logout.onclick = () => window.StoreSession?.logout();
    drawer.querySelector('.am-dialog-footer').append(logout);
    const person = document.createElement('div');
    person.className = 'am-drawer-person';
    person.innerHTML = '<span aria-hidden="true"></span><p><strong></strong><small>Administrator</small></p>';
    window.StoreSession?.ready.then(user => {
      const name = String(user?.name || '').trim();
      if (!name) return;
      person.querySelector('span').textContent = [...name][0].toUpperCase();
      person.querySelector('strong').textContent = name;
      drawer.querySelector('.am-dialog-head').after(person);
    }).catch(() => {});
    let touchStart;
    drawer.addEventListener('touchstart', event => { touchStart = event.changedTouches[0].clientX; }, {passive:true});
    drawer.addEventListener('touchend', event => { if (touchStart - event.changedTouches[0].clientX > 70) drawer.close(); }, {passive:true});

    const shortcuts = [
      ['dashboard','Home','home', ['dashboard']], ['orders','Orders','bag',['orders','orders-drafts','orders-abandoned']],
      ['products','Products','box',['products','product-detail']], ['customers','Customers','users',['customers','customer-companies','customer-segments']]
    ];
    nav = document.createElement('nav');
    nav.className = 'am-nav';
    nav.setAttribute('aria-label','Admin shortcuts');
    nav.innerHTML = shortcuts.map(([key,label,graphic,active]) =>
      '<a href="' + key + '.html"' + (active.includes(screen) ? ' aria-current="page"' : '') + '><span>' + icon(graphic) +
      (key === 'orders' ? badge(0,'am-order-badge') : '') + '</span>' + label + '</a>').join('') +
      '<button type="button" ' + (shortcuts.some(entry => entry[3].includes(screen)) ? '' : 'aria-current="page" ') + 'aria-haspopup="dialog"><span>' + icon('more') + '</span>More</button>';
    document.body.append(nav);
    const measureFrame = new ResizeObserver(() => {
      if (phone.matches) {
        const height = header.getBoundingClientRect().height;
        document.body.style.setProperty('--am-frame-top', height + 'px');
        const navHeight = nav.getBoundingClientRect().height;
        if (navHeight) document.body.style.setProperty('--am-frame-bottom', navHeight + 'px');
      }
    });
    measureFrame.observe(header);
    measureFrame.observe(nav);
    nav.querySelector('button').onclick = showDrawer;
    menuButton.onclick = () => closeDetail ? closeDetail() : showDrawer();
    defaultHeader();
    const closeSearch = withPageSearch(main);
    menuButton.addEventListener('click', closeSearch);
    bellButton.addEventListener('click', closeSearch);
    phone.addEventListener('change', () => {
      if (!phone.matches) {
        if (drawer.open) drawer.close();
        closeSearch();
      }
      observeLayers();
    });
    const previousBack = window.ArshithAndroidBack;
    window.ArshithAndroidBack = () => {
      if (sheet?.open) { if (!sheet.dataset.saving) sheet.close(); return true; }
      if (legacyLayer) { dismissLegacy(legacyLayer); return true; }
      if (drawer.open) { drawer.close(); return true; }
      if (document.body.classList.contains('am-order-open') && closeDetail?.()) return true;
      return closeSearch() || previousBack?.() || false;
    };
    document.querySelectorAll('.app-sidebar a[href="orders.html"] .badge-count').forEach(node => node.dataset.amSidebarOrders = '');
    updateAttention();
    if (screen !== 'orders' && !['dashboard','analytics'].includes(screen)) get('orders/admin-counts').then(counts => updateAttention(counts)).catch(() => {});
    if (!['dashboard','analytics'].includes(screen)) getList('products').then(products => updateAttention(null, products)).catch(() => {});
    const viewport = window.visualViewport;
    const keyboard = () => {
      const editable = document.activeElement?.matches('textarea, input:not([type=checkbox],[type=radio],[type=button],[type=submit])');
      const inset = editable && viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      document.body.classList.toggle('am-keyboard', inset > 100);
      document.body.style.setProperty('--am-keyboard-inset', inset + 'px');
    };
    viewport?.addEventListener('resize',keyboard);
    viewport?.addEventListener('scroll',keyboard);
    document.addEventListener('focusin',keyboard);
    document.addEventListener('focusout',() => setTimeout(keyboard, 0));
    installLegacyLayers();
    prepareTableCards(main);
    prepareForms(main);
    simpleScreen(main);
  }

  function dismissLegacy(layer) {
    layer.querySelector('.modal-header button, .modal-close-btn, #closeFaqModalBtn, #closeConvModalBtn, button')?.click();
  }
  let layerOpener = null;
  function observeLayers() {
    const open = phone.matches && [...document.querySelectorAll(legacyLayers)].reverse().find(layer => {
      if (layer.id === 'bannerModalOverlay') return layer.classList.contains('active');
      const style = getComputedStyle(layer);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
    if (open === legacyLayer || !open && !legacyLayer) return;
    const frame = document.querySelector('.app-container');
    if (legacyLayer) {
      legacyLayer.removeAttribute('aria-modal');
      for (const host of [frame, header, nav]) if (host) host.inert = false;
      if (!open) layerOpener?.focus({preventScroll:true});
    }
    legacyLayer = open || null;
    if (!open) return;
    layerOpener = document.activeElement;
    open.setAttribute('role','dialog');
    open.setAttribute('aria-modal','true');
    const heading = open.querySelector('h2,h3');
    if (heading?.id) open.setAttribute('aria-labelledby', heading.id);
    const button = open.querySelector('.modal-header button, .modal-close-btn, #closeFaqModalBtn, #closeConvModalBtn, button');
    if (button) {
      if (!button.hasAttribute('aria-label')) button.setAttribute('aria-label','Close');
      button.focus({preventScroll:true});
    }
    for (const host of [frame, header, nav]) if (host && !host.contains(open)) host.inert = true;
  }
  function installLegacyLayers() {
    const observer = new MutationObserver(observeLayers);
    for (const layer of document.querySelectorAll(legacyLayers)) {
      observer.observe(layer,{attributes:true,attributeFilter:['class','style']});
      layer.addEventListener('click', event => {
        if (phone.matches && event.target === layer) dismissLegacy(layer);
      });
    }
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && legacyLayer && !sheet?.open) dismissLegacy(legacyLayer);
      if (event.key !== 'Tab' || !legacyLayer || sheet?.open) return;
      const focusable = [...legacyLayer.querySelectorAll('button, a[href], input, select, textarea')].filter(node => !node.disabled && node.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    observeLayers();
  }

  const cardColumns = {
    productsTableBody: [1,2,3,4,5], inventoryTbody: [1,5,6], collectionsTableBody: [1,2,3],
    customersTableBody: [1,2,3,4,6], couponsTableBody: [1,2,3,4,5], bannersTableBody: [0,1,2,4],
    reviewsTableBody: [0,1,2,3,4,5], convTbody: [1,2,3,4,5], unresolvedTbody: [1,2,0],
    sellersTableBody: [0,1,2,3,4,5], subscribersTableBody: [0,1],
    faqsTbody: [2,1,3,4,5], summaryTableBody: [0,1,2,3], ledgerBody: [0,1,2,5,6]
  };
  function prepareTableCards(main) {
    for (const [id, visible] of Object.entries(cardColumns)) {
      const body = document.getElementById(id);
      if (!body || !main.contains(body)) continue;
      const table = body.closest('table');
      table.classList.add('am-table-cards');
      const headings = [...table.querySelectorAll('thead th')];
      const actionColumn = headings.findIndex(heading => /^(action|save quantity)/i.test(heading.textContent.trim()));
      const selectAll = headings[0]?.querySelector('input[type=checkbox]');
      if (selectAll) {
        const label = document.createElement('label');
        label.className = 'am-select-visible';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, ' Select all shown');
        table.before(label);
        checkbox.addEventListener('change', () => {
          selectAll.checked = checkbox.checked;
          selectAll.dispatchEvent(new Event('change',{bubbles:true}));
        });
        table.addEventListener('change', () => requestAnimationFrame(() => {
          checkbox.checked = selectAll.checked;
          checkbox.indeterminate = selectAll.indeterminate;
        }));
      }
      const annotate = () => {
        for (const row of body.rows) {
          if (row.dataset.amCard) continue;
          row.dataset.amCard = 'true';
          const cells = [...row.cells];
          if (cells.length < 2) {
            const content = cells[0];
            if (!content) continue;
            const message = content.textContent.trim();
            if (/^(loading|fetching)/i.test(message)) {
              const holder = document.createElement('div');
              holder.className = 'am-inline-skeleton';
              content.append(holder);
              const stop = startLoading(holder,message);
              const untilRemoved = new MutationObserver(() => {
                if (!holder.isConnected) { stop(); untilRemoved.disconnect(); }
              });
              untilRemoved.observe(body,{childList:true,subtree:true});
            } else if (/^(no |there are no |all customer)/i.test(message) && !content.querySelector('button,a')) {
              const mainAction = {
                productsTableBody:'#openAddProductModalBtn',
                collectionsTableBody:'#openAddCollectionModalBtn',
                bannersTableBody:'button[onclick="openBannerModal()"]',
                couponsTableBody:'#openAddCouponModalBtn',
                faqsTbody:'#openAddFaqModalBtn'
              }[id];
              const control = mainAction && main.querySelector(mainAction);
              const search = [...main.querySelectorAll('input[type=search],input[id*="Search"]')].find(input => input.value);
              const action = document.createElement('button');
              action.type = 'button';
              action.className = 'am-mobile am-primary';
              action.textContent = search ? 'Clear search' : control ? control.textContent.trim() : 'Refresh';
              action.onclick = () => {
                if (search) {
                  search.value = '';
                  search.dispatchEvent(new Event('input',{bubbles:true}));
                  if (id === 'reviewsTableBody') search.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',bubbles:true}));
                } else if (control) control.click();
                else location.reload();
              };
              const footer = document.createElement('div');
              footer.className = 'am-empty-action';
              footer.append(action);
              content.append(footer);
            }
            continue;
          }
          cells.forEach((cell, index) => {
            cell.dataset.amLabel = headings[index]?.textContent.trim() || '';
            cell.classList.toggle('am-card-fact', visible.includes(index));
            cell.classList.toggle('am-card-lead', visible[0] === index);
            if (actionColumn !== index && !cell.querySelector('input[type=checkbox]') && !visible.includes(index)) cell.classList.add('am-card-optional');
            cell.querySelectorAll('input[type=checkbox]').forEach(control => {
              if (!control.getAttribute('aria-label')) control.setAttribute('aria-label','Select row');
            });
          });
          const actions = cells[actionColumn];
          if (actions) {
            actions.classList.add('am-card-actions');
            const controls = [...actions.querySelectorAll('a,button')];
            const text = control => (control.textContent.trim() || control.title || control.getAttribute('aria-label') || '').trim();
            const first = controls.find(control => control.matches('[data-edit-banner]')) || controls.find(control => control.getAttribute('role') !== 'switch' && !/delete|remove/i.test(text(control)));
            if (first) {
              first.classList.add('am-card-main-action');
              if (!first.textContent.trim() && text(first)) {
                const label = document.createElement('span');
                label.className = 'am-mobile';
                label.textContent = text(first);
                first.append(label);
              }
            }
            const remaining = controls.filter(control => control !== first && control.getAttribute('role') !== 'switch');
            if (remaining.length) {
              const more = document.createElement('span');
              more.className = 'am-row-more';
              more.innerHTML = iconButton('dots','More actions');
              more.querySelector('button').onclick = () => {
                const items = document.createElement('div');
                for (const control of remaining) {
                  const button = document.createElement('button');
                  button.type = 'button';
                  button.className = 'am-sheet-row' + (/delete|remove/i.test(text(control)) ? ' am-danger-text' : '');
                  button.textContent = text(control) || 'Open';
                  button.onclick = () => { sheet.close(); control.click(); };
                  items.append(button);
                }
                openSheet('Actions',items);
              };
              actions.append(more);
              remaining.forEach(control => control.classList.add('am-card-secondary-action'));
            }
          }
        }
        if (selectAll) {
          const copy = table.previousElementSibling?.querySelector('input');
          if (copy) { copy.checked = selectAll.checked; copy.indeterminate = selectAll.indeterminate; }
        }
      };
      new MutationObserver(annotate).observe(body,{childList:true,subtree:true});
      annotate();
    }
  }

  function simpleScreen(main) {
    const destinations = {
      'orders-drafts':['orders.html','View orders'],'orders-abandoned':['orders.html','View orders'],
      'customer-segments':['customers.html','View customers'],'customer-companies':['customers.html','View customers'],
      'gift-cards':['products.html','View products'],'purchase-orders':['inventory.html','View inventory'],
      transfers:['inventory.html','View inventory']
    };
    if (!destinations[screen]) return;
    const [href,label] = destinations[screen];
    main.firstElementChild?.classList.add('am-desktop');
    main.insertAdjacentHTML('beforeend','<section class="am-mobile am-card am-message"><h2>' + pages[screen][0] +
      '</h2><p>This feature is currently under development.</p><a href="' + href + '" class="am-primary">' + label + '</a></section>');
  }
  function prepareForms(main) {
    for (const label of document.querySelectorAll('label:not([for])')) {
      if (label.querySelector('input,select,textarea')) continue;
      const control = label.parentElement.querySelector('input[id]:not([type=hidden]),select[id],textarea[id]');
      if (control) label.htmlFor = control.id;
    }
    const save = main.querySelector('#btnSave, #btnSaveSettings');
    if (save) {
      save.classList.add('am-fixed-save');
      document.body.classList.add('am-editing');
    }
    if (screen === 'product-detail') {
      const leave = () => {
        location.href = 'products.html';
        return true;
      };
      setHeader(pages[screen][0],pages[screen][1],leave);
    }
    if (screen === 'products') {
      const form = document.getElementById('addProductForm');
      const fields = form?.querySelectorAll('.modal-body > div');
      if (fields?.length) {
        const headings = [['prodName','Basic details'],['prodPrice','Price'],['prodStock','Stock and sizes'],['modalImagesGrid','Photos']];
        for (const [id,text] of headings) {
          const field = document.getElementById(id);
          const section = [...fields].find(node => node.contains(field));
          if (section && !section.querySelector('.am-section-heading')) section.insertAdjacentHTML('afterbegin','<h4 class="am-mobile am-section-heading">' + text + '</h4>');
        }
      }
    }
  }

  function installLogin() {
    const password = document.querySelector('#adminPassword');
    if (!password) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'am-password';
    password.before(wrapper);
    wrapper.append(password);
    wrapper.insertAdjacentHTML('beforeend',iconButton('eye','Show password'));
    const button = wrapper.querySelector('button');
    button.onclick = () => {
      const show = password.type === 'password';
      password.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed',String(show));
      button.title = button.getAttribute('aria-label');
    };
  }
  document.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.closest('.am-photo')) return;
    const holder = image.parentElement;
    holder.innerHTML = icon('box');
  }, true);

  window.AdminMobile = { phone, unavailable, stageLabels, isPaid, isCOD, isSale, isTodo, orderCode, number, formatMoney, formatDate, dayKey, orderStage, countStages, stock, lowStockLimit, escapeHtml, imageUrl, photoUrl, photo, icon, iconButton, pill, get, getList, openSheet, startLoading, showError, tableError, setHeader, defaultHeader, updateAttention };
  document.addEventListener('DOMContentLoaded', () => {
    installFrame();
    installLogin();
  });
})();
