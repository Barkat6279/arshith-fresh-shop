/* Native horizontal gallery using the product's real image thumbnails. */
(function () {
  'use strict';

  let gallery;
  const originalSwitch = window.switchDetailImage;
  window.switchDetailImage = function (url, thumb) {
    if (!gallery || !gallery.track.isConnected) return originalSwitch(url, thumb);
    const index = gallery.urls.indexOf(new URL(url, location.href).href);
    if (index >= 0) gallery.select(index, true);
  };

  function install() {
    const main = document.getElementById('mainDetailProductImg');
    if (!main || main.closest('.detail-gallery-track')) return;
    const thumbs = [...document.querySelectorAll('.detail-thumb-item')];
    if (thumbs.length < 2) return;

    const frame = main.parentElement;
    const selectedImage = main.src;
    const name = main.alt;
    const urls = thumbs.map(thumb => thumb.querySelector('img').src);
    const track = document.createElement('div');
    track.className = 'detail-gallery-track';
    track.setAttribute('aria-label', 'Product images');
    track.tabIndex = 0;

    urls.forEach((url, index) => {
      const slide = document.createElement('div');
      slide.className = 'detail-gallery-slide';
      const image = index === 0 ? main : document.createElement('img');
      image.src = url;
      image.alt = name + ', image ' + (index + 1);
      slide.appendChild(image);
      track.appendChild(slide);
    });
    frame.appendChild(track);
    const counter = document.createElement('div');
    counter.className = 'detail-gallery-counter';
    counter.setAttribute('aria-live', 'polite');
    frame.appendChild(counter);

    let selected = Math.max(0, urls.indexOf(selectedImage));
    let timer;
    function select(index, scroll, instant = false) {
      selected = index;
      thumbs.forEach((thumb, i) => {
        thumb.classList.toggle('active', i === index);
        thumb.setAttribute('aria-current', String(i === index));
      });
      counter.textContent = (index + 1) + ' / ' + urls.length;
      if (scroll) track.scrollTo({
        left: index * track.clientWidth,
        behavior: instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    }
    gallery = { track, urls, select };
    track.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (track.clientWidth) select(Math.min(urls.length - 1, Math.round(track.scrollLeft / track.clientWidth)), false);
      }, 90);
    }, { passive: true });
    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      select(Math.max(0, Math.min(urls.length - 1, selected + (event.key === 'ArrowRight' ? 1 : -1))), true);
    });
    select(selected, true, true);
  }

  new MutationObserver(install).observe(document.body, { childList: true, subtree: true });
  install();
})();
