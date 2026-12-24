/* Small authentication-only shell: no catalog, reviews, search or chat fetches. */
(function () {
  'use strict';
  document.body.classList.add('auth-focused');
  window.getApiHost = () => window.storeApiOrigin;
  window.safeAuthRedirect = value => {
    try { const url = new URL(value || '/pages/profile.html', location.href);
      return url.origin === location.origin && !/\/auth\//.test(url.pathname) ? url.href : '/pages/profile.html';
    } catch (_) { return '/pages/profile.html'; }
  };
  window.showToast = function (message) {
    let status = document.getElementById('authStatus');
    if (!status) { status = document.createElement('p'); status.id = 'authStatus'; status.setAttribute('role','status'); document.querySelector('main')?.appendChild(status); }
    status.textContent = message;
  };
  // Remove shopping-only content rather than downloading hidden footer images.
  document.querySelectorAll('.announcement-bar,.main-footer,.footer-banner-wrapper,.mobile-bottom-nav,.whatsapp-float-btn,.mobile-page-navigation').forEach(e=>e.remove());
  const header = document.querySelector('.header-container');
  if (header) [...header.children].forEach(e=>{if(!e.classList.contains('header-logo'))e.remove();});
  document.querySelectorAll('.header-logo a').forEach(a=>{a.removeAttribute('href');a.setAttribute('aria-label','Arshith Fresh');});
  const titles = {loginForm:['Welcome back','Sign in to manage your orders and account.'],registerForm:['Create your account','Join Arshith Fresh for easier shopping.']};
  for(const [id,[title,description]] of Object.entries(titles)) {
    const form=document.getElementById(id); if(!form)continue;
    const main=form.closest('main'); const heading=main.querySelector('h1'); if(heading)heading.textContent=title;
    if(heading){const note=document.createElement('p');note.className='auth-intro';note.textContent=description;heading.after(note);}
    form.querySelectorAll('input[type=password]').forEach(i=>i.autocomplete=id==='loginForm'?'current-password':'new-password');
  }
})();
