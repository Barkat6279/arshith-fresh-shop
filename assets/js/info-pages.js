/* Blog, policies, Contact Us, Franchise and Rewards pages. */
(function () {
  'use strict';
  const page = document.querySelector('.info-page');
  if (!page) return;
  const origin = () => window.storeApiOrigin || '';
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const niceDate = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
  async function get(path) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try {
      const response = await fetch(origin() + path, { signal: stop.signal, cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw Object.assign(new Error(data?.message || ''), { status: response.status });
      return data;
    } finally { clearTimeout(timer); }
  }

  // Back goes to the page the customer came from. Opened directly, it goes to the home page.
  page.querySelector('.info-back')?.addEventListener('click', () => {
    let inside = false;
    try { inside = new URL(document.referrer).origin === location.origin; } catch (_) { /* opened directly */ }
    if (inside && history.length > 1) history.back();
    else location.href = '/index.html';
  });

  function message(text, retry) {
    const box = el('div', 'info-message'); box.setAttribute('role', 'status');
    box.append(el('p', '', text));
    if (retry) { const button = el('button', 'info-btn', 'Try again'); button.type = 'button'; button.onclick = retry; box.append(button); }
    return box;
  }

  /* ---- Shipping: the same charges the checkout uses ---- */
  if (page.querySelector('[data-delivery]')) (async () => {
    try {
      const { settings } = await get('/api/settings/delivery');
      if (!settings) return;
      const rupees = value => '₹' + Number(value).toLocaleString('en-IN');
      const values = { limit: rupees(settings.freeShippingThreshold ?? 2000), charge: rupees(settings.bangaloreCharge ?? 50), days: settings.estimatedDeliveryDays };
      page.querySelectorAll('[data-delivery]').forEach(node => { if (values[node.dataset.delivery]) node.textContent = values[node.dataset.delivery]; });
      page.querySelectorAll('[data-free-for-all]').forEach(node => { node.hidden = (node.dataset.freeForAll === 'yes') !== !!settings.isFreeShippingForAll; });
    } catch (_) { /* The published charges stay on the page. */ }
  })();

  /* ---- Blog ---- */
  function photo(post, className) {
    const box = el('span', className);
    if (post.image) {
      const image = el('img'); image.alt = ''; image.loading = 'lazy'; image.decoding = 'async';
      image.onerror = () => image.remove();
      image.src = post.image; box.append(image);
    }
    return box;
  }
  function meta(post) {
    const row = el('span', 'blog-meta');
    if (post.category) row.append(el('b', '', post.category));
    row.append(el('span', '', [niceDate(post.publishedAt), post.minutes + ' min read'].filter(Boolean).join(' • ')));
    return row;
  }
  function blogCard(post, heading = 'h2') {
    const card = el('a', 'blog-item'); card.href = 'blog-article.html?post=' + encodeURIComponent(post.slug);
    const text = el('span', 'blog-text');
    text.append(meta(post), el(heading, '', post.title), el('p', '', post.excerpt), el('span', 'blog-more', 'Read more →'));
    card.append(photo(post, 'blog-photo'), text);
    return card;
  }
  const list = document.getElementById('blogList');
  if (list) {
    const more = page.querySelector('[data-more]'), KEY = 'arshith_blog_list';
    let shown = [], pageNumber = 1;
    const draw = (posts, hasMore) => { list.replaceChildren(...posts.map(post => blogCard(post))); list.removeAttribute('aria-busy'); more.hidden = !hasMore; };
    const remember = hasMore => { try { sessionStorage.setItem(KEY, JSON.stringify({ shown, pageNumber, hasMore })); } catch (_) { /* storage is optional */ } };
    // Coming back from an article: show the same list at once, so the phone returns to the same place.
    let kept = null;
    try { if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (_) { /* load it again */ }
    async function load() {
      more.disabled = true;
      try {
        const data = await get('/api/blog?page=' + pageNumber);
        shown = pageNumber === 1 ? data.posts : [...shown, ...data.posts.filter(post => !shown.some(old => old.slug === post.slug))];
        if (shown.length) draw(shown, data.hasMore); else { list.replaceChildren(message('No articles yet. Please check again soon.')); more.hidden = true; }
        remember(data.hasMore);
      } catch (_) {
        if (shown.length) { pageNumber--; window.appAlert?.('More articles could not be loaded. Please check your internet and try again.'); }
        else { list.replaceChildren(message('Articles could not be loaded. Please check your internet and try again.', load)); more.hidden = true; }
      } finally { more.disabled = false; list.removeAttribute('aria-busy'); }
    }
    more.addEventListener('click', () => { pageNumber++; load(); });
    if (kept?.shown?.length) { shown = kept.shown; pageNumber = kept.pageNumber; draw(shown, kept.hasMore); } else load();
  }

  // Article text is written with a few plain marks. Everything is added as text, never as HTML.
  function inline(target, text) {
    for (const part of text.split(/(\*\*[^*]+\*\*|(?<![\w])_[^_\n]+_(?![\w])|https?:\/\/[^\s<>"']+)/)) {
      if (/^\*\*.+\*\*$/s.test(part)) target.append(el('strong', '', part.slice(2, -2)));
      else if (/^_.+_$/.test(part)) target.append(el('em', '', part.slice(1, -1)));
      else if (/^https?:\/\//.test(part)) { const link = el('a', '', part); link.href = part; link.target = '_blank'; link.rel = 'noopener noreferrer'; target.append(link); }
      else if (part) target.append(part);
    }
    return target;
  }
  function articleBody(text) {
    const box = el('div', 'article-body');
    for (const block of text.split(/\n{2,}/)) {
      let bullets = null, lines = [];
      const flush = () => { if (lines.length) box.append(inline(el('p'), lines.join(' '))); lines = []; };
      for (const line of block.split('\n').map(item => item.trim()).filter(Boolean)) {
        if (line.startsWith('- ')) { flush(); if (!bullets) { bullets = el('ul'); box.append(bullets); } bullets.append(inline(el('li'), line.slice(2))); continue; }
        bullets = null;
        if (line.startsWith('## ')) { flush(); box.append(inline(el('h2'), line.slice(3))); }
        else if (line.startsWith('> ')) { flush(); box.append(inline(el('p', 'info-note'), line.slice(2))); }
        else lines.push(line);
      }
      flush();
    }
    return box;
  }
  const article = document.getElementById('blogArticle');
  if (article) {
    const title = page.querySelector('h1'), slug = new URLSearchParams(location.search).get('post') || '';
    const load = async () => {
      article.replaceChildren(el('div', 'blog-skeleton'));
      try {
        const post = await get('/api/blog/' + encodeURIComponent(slug));
        title.textContent = post.title; document.title = post.title + ' | Arshith Fresh';
        const parts = [meta(post)];
        if (post.author) parts.push(el('p', 'info-author', 'By ' + post.author));
        if (post.image) parts.push(photo(post, 'blog-photo article-photo'));
        parts.push(articleBody(post.body));
        if (post.related?.length) {
          const related = el('section', 'article-related'), cards = el('div', 'blog-list');
          cards.append(...post.related.map(item => blogCard(item, 'h3'))); related.append(el('h2', '', 'More articles'), cards); parts.push(related);
        }
        article.replaceChildren(...parts);
      } catch (error) {
        const gone = error.status === 404;
        title.textContent = gone ? 'Article not found' : 'Article';
        const box = message(gone ? 'This article is not available any more.' : 'This article could not be loaded. Please check your internet and try again.', gone ? null : load);
        if (gone) { const link = el('a', 'info-btn', 'See all articles'); link.href = 'blog.html'; box.append(link); }
        article.replaceChildren(box);
      }
    };
    load();
  }

  /* ---- Contact Us and Franchise forms ---- */
  const form = page.querySelector('form[data-enquiry]');
  if (form) {
    const rules = window.CustomerValidation, status = form.querySelector('.info-status'), button = form.querySelector('[type="submit"]'), done = document.getElementById('enquiryDone');
    const fields = [...form.elements].filter(field => field.name), errorOf = field => document.getElementById(field.id + '-error');
    const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
    let requestId = newId(), sending = false;
    for (const field of fields) {
      const error = el('span', 'info-error'); error.id = field.id + '-error'; error.setAttribute('aria-live', 'polite');
      field.after(error); field.setAttribute('aria-describedby', error.id);
      field.addEventListener('input', () => { requestId = newId(); setError(field, ''); });
    }
    function setError(field, text) { errorOf(field).textContent = text; if (text) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid'); }
    function problem(field) {
      const value = field.value.trim();
      if (field.closest('[hidden]')) return '';
      if (field.required && !value) return field.dataset.missing;
      if (!value) return '';
      if (field.type === 'email' && !rules.validEmail(value)) return 'Enter a valid email address, such as name@example.com.';
      if (field.type === 'tel' && !rules.normalizePhone(value)) return 'Enter a valid 10-digit Indian mobile number.';
      if (field.name === 'pincode' && !/^[1-9]\d{5}$/.test(value)) return 'Enter a valid 6-digit PIN code.';
      if (field.minLength > 0 && value.length < field.minLength) return field.dataset.short;
      return '';
    }
    function showFirst(field) { field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'center' }); }
    const topic = form.elements.topic, orderBox = form.querySelector('[data-order-box]');
    const showOrderBox = () => { if (orderBox) orderBox.hidden = !['order', 'payment', 'delivery', 'returns'].includes(topic.value); };
    if (topic) {
      const wanted = new URLSearchParams(location.search).get('topic');
      if ([...topic.options].some(option => option.value === wanted)) topic.value = wanted;
      topic.addEventListener('change', showOrderBox); showOrderBox();
    }
    // Signed in: fill the empty boxes with the details the account already has.
    window.StoreSession?.ready.then(user => {
      if (!user || user.role === 'admin') return;
      for (const [name, value] of [['name', user.name], ['email', user.email], ['phone', user.phone]]) if (value && !form.elements[name].value) form.elements[name].value = value;
    }).catch(() => {});
    form.noValidate = true;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending) return;
      status.hidden = true;
      let first = null;
      for (const field of fields) { const text = problem(field); setError(field, text); if (text) first ||= field; }
      if (first) return showFirst(first);
      const label = button.textContent, data = { requestId };
      for (const field of fields) if (!field.closest('[hidden]')) data[field.name] = field.value.trim();
      sending = true; button.disabled = true; button.textContent = 'Sending…';
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
      try {
        const response = await fetch(origin() + '/api/enquiries/' + form.dataset.enquiry, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: stop.signal });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.reference) {
          const field = result.field && form.elements[result.field];
          if (response.status === 400 && field) { setError(field, result.message); showFirst(field); return; }
          throw new Error([400, 409, 429].includes(response.status) && result.message ? result.message : 'We could not save your enquiry. Your details are still here, so please try again in a moment.');
        }
        done.querySelector('[data-reference]').textContent = result.reference;
        form.reset(); showOrderBox(); requestId = newId();
        form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); done.scrollIntoView({ block: 'center' });
      } catch (error) {
        status.textContent = error.name === 'AbortError' || error instanceof TypeError ? 'No connection to the store. Your details are still here. Please check your internet and try again.' : error.message;
        status.hidden = false; status.scrollIntoView({ block: 'center' });
      } finally { clearTimeout(timer); sending = false; button.disabled = false; button.textContent = label; }
    });
    done.querySelector('[data-again]').addEventListener('click', () => { done.hidden = true; form.hidden = false; form.scrollIntoView({ block: 'start' }); });
  }

  /* ---- Rewards ---- */
  const coins = document.getElementById('coinsPanel');
  if (coins) {
    const show = async () => {
      coins.replaceChildren(el('div', 'coins-balance', 'Loading your coins…'));
      let user;
      try { user = await window.StoreSession.ready; } catch (_) { user = null; }
      if (!user) {
        const box = message('Sign in to see your Fresh Coins.'), link = el('a', 'info-btn is-main', 'Sign in');
        link.href = 'auth/login.html'; box.append(link); coins.replaceChildren(box); return;
      }
      try {
        const orders = await get('/api/orders'); // the balance was checked by the server with the sign-in
        const mine = orders.filter(order => !order.user || String(order.user._id || order.user) === String(user._id));
        const rows = [], total = { earned: 0, waiting: 0, used: 0 };
        for (const order of mine) {
          const add = (text, amount, kind) => { rows.push([order, text, amount]); total[kind] += Math.abs(amount); };
          if (order.coinsCredited && order.coinsEarned) add('Earned', order.coinsEarned, 'earned');
          else if (order.coinsEarned && order.isPaid && order.status !== 'Cancelled') add('Added after delivery', order.coinsEarned, 'waiting');
          if (order.coinsSpent && order.coinsRedeemed) add('Used at checkout', -order.coinsRedeemed, 'used');
        }
        const number = value => Number(value).toLocaleString('en-IN'), balance = Math.floor(user.coins || 0);
        const card = el('div', 'coins-balance'); card.append(el('p', '', 'Your Fresh Coins'), el('strong', '', number(balance)), el('p', '', 'Worth ₹' + number(balance) + ' at checkout'));
        const totals = el('div', 'coins-totals');
        for (const [name, key] of [['Earned', 'earned'], ['On the way', 'waiting'], ['Used', 'used']]) { const box = el('div', '', name); box.prepend(el('b', '', number(total[key]))); totals.append(box); }
        const history = el('section', 'info-card'); history.append(el('h2', '', 'Coin history'));
        if (!rows.length) history.append(el('p', '', 'No coins yet. They appear here after your first order.'));
        for (const [order, text, amount] of rows) {
          const row = el('div', 'coins-row'), left = el('span', '', text);
          left.append(el('small', '', niceDate(order.createdAt) + ' • Order #AF-' + String(order._id).slice(-8).toUpperCase()));
          row.append(left, el('b', '', (amount > 0 ? '+' : '−') + number(Math.abs(amount)))); history.append(row);
        }
        coins.replaceChildren(card, totals, history);
      } catch (_) { coins.replaceChildren(message('Your coins could not be loaded. Please check your internet and try again.', show)); }
    };
    show();
  }
})();
