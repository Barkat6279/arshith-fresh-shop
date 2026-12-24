(() => {
  'use strict';

  const sidebar = document.querySelector('.app-sidebar');
  const topbar = document.querySelector('.global-topbar');
  const main = document.querySelector('.main-viewport');
  const loginLogo = document.querySelector('.login-brand-logo');
  if (loginLogo) {
    const image = document.createElement('img');
    image.src = '../assets/images/Arshithlogo111_transparent.png';
    image.alt = '';
    loginLogo.replaceChildren(image);
  }
  if (!sidebar || !topbar || !main) return;

  const logo = topbar.querySelector('.shopify-logo');
  const logoImage = document.createElement('img');
  logoImage.src = '../assets/images/Arshithlogo111_transparent.png';
  logoImage.alt = 'Arshith Fresh';
  const brandLabel = document.createElement('span');
  brandLabel.textContent = 'Admin';
  logo?.replaceChildren(logoImage, brandLabel);

  // Menu entries for every admin page, placed after Reviews.
  let previous = sidebar.querySelector('a[href*="reviews.html"]');
  for (const [page, icon, name] of [['enquiries', 'fa-envelope-open-text', 'Enquiries'], ['blog', 'fa-newspaper', 'Blog articles']]) {
    if (sidebar.querySelector(`a[href*="${page}.html"]`)) continue;
    const entry = document.createElement('a');
    entry.href = page + '.html';
    entry.className = 'menu-item' + (location.pathname.endsWith('/' + page + '.html') ? ' active' : '');
    entry.innerHTML = `<div class="menu-item-left"><i class="fa-solid ${icon}"></i><span>${name}</span></div>`;
    if (previous) previous.after(entry);
    else sidebar.querySelector('.sidebar-menu')?.append(entry);
    previous = entry;
  }
  sidebar.querySelector('.menu-item.active[href]')?.setAttribute('aria-current', 'page');
  sidebar.setAttribute('aria-label', 'Admin sections');
  // These pages are not built yet, so they stay out of the menu.
  for (const name of ['gift-cards', 'transfers', 'purchase-orders', 'orders-drafts', 'orders-abandoned', 'customer-segments', 'customer-companies']) {
    sidebar.querySelectorAll(`a[href*="${name}.html"]`).forEach(link => link.remove());
  }

  for (const table of main.querySelectorAll('table')) {
    let scrollbox = table.closest('.table-scroll-container, .table-wrapper');
    if (!scrollbox) {
      scrollbox = document.createElement('div');
      table.before(scrollbox);
      scrollbox.append(table);
    }
    scrollbox.classList.add('admin-table-scroll');
    scrollbox.setAttribute('role', 'region');
    const heading = main.querySelector('h1')?.textContent.trim() || 'Admin';
    scrollbox.setAttribute('aria-label', table.caption?.textContent.trim() || heading + ' table');
    function checkScroll() {
      const overflows = scrollbox.scrollWidth > scrollbox.clientWidth + 1;
      scrollbox.dataset.scrollable = String(overflows);
      if (overflows) scrollbox.tabIndex = 0;
      else scrollbox.removeAttribute('tabindex');
    }
    const observer = new ResizeObserver(checkScroll);
    observer.observe(scrollbox);
    observer.observe(table);
  }
})();
