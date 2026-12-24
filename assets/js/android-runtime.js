/* Android web asset compatibility. No persistent cache of prices or inventory. */
(function () {
  'use strict';
  // Android's SystemBars plugin sizes the WebView around the native bars.
  // The CSS must not reserve those same insets a second time.
  if (window.Capacitor?.getPlatform?.() === 'android') {
    document.documentElement.classList.add('android-native-insets');
    // Tells the customer when a newer version of the app can be installed.
    window.addEventListener('load', async () => {
      await window.ArshithOpening;
      const script = document.createElement('script');
      script.src = '/assets/js/app-update.js';
      document.head.append(script);
    });
    // The opening video lies over the first page. Tell it when this page is drawn; the answer comes
    // when the video is gone, so offers and other messages wait for that.
    const opening = window.Capacitor.Plugins?.Opening || window.Capacitor.registerPlugin?.('Opening');
    window.ArshithOpening = new Promise(resolve => {
      const drawn = () => requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!opening?.ready) return resolve();
        opening.ready().then(resolve, resolve);
      }));
      document.addEventListener('DOMContentLoaded', () => {
        // A slow picture must not hold the page back.
        const late = setTimeout(drawn, 1500);
        window.addEventListener('load', () => { clearTimeout(late); drawn(); }, { once: true });
      }, { once: true });
      setTimeout(resolve, 12000);
    });
  }
  const remote = 'https://arshith-fresh-app.onrender.com';
  const bundledPaths = /* BUNDLED_IMAGES */ ["/assets/images/seller-harvest.jpg","/assets/images/Arshithlogo111.jpg","/assets/images/Arshithlogo111.png","/assets/images/Arshithlogo111_green.jpg","/assets/images/Arshithlogo111_transparent.png","/assets/images/arshith-logo.png","/assets/images/arshith_executive_suite.jpg","/assets/images/arshith_footer_logo.png","/assets/images/arshith_logo_cropped.png","/assets/images/arshith_logo_transparent.png","/assets/images/arshith_official_logo_badge.jpg","/assets/images/arshith_team_workspace.jpg","/assets/images/banners/collection_cooking_essentials_banner.jpg","/assets/images/banners/collection_dry_fruits_banner.jpg","/assets/images/banners/collection_dry_seeds_banner.jpg","/assets/images/banners/collection_ghee_honey_banner.jpg","/assets/images/banners/collection_oils_banner.jpg","/assets/images/banners/collection_spices_banner.jpg","/assets/images/banners/collection_whole_spices_banner.jpg","/assets/images/banners/cooking_essentials_banner_blue.png","/assets/images/banners/cooking_essentials_banner_pouches.png","/assets/images/banners/dry_fruits_5_pouches_lineup.jpg","/assets/images/banners/dry_fruits_banner_bowls.jpg","/assets/images/banners/dry_fruits_banner_pouches.jpg","/assets/images/banners/ghee_honey_5_jars_lineup.jpg","/assets/images/banners/ghee_honey_banner_buffalo.png","/assets/images/banners/ghee_honey_banner_jars.png","/assets/images/banners/green_banner_desktop.jpg","/assets/images/banners/green_banner_mobile.jpg","/assets/images/banners/oils_5_bottles_lineup.jpg","/assets/images/banners/oils_banner_desktop.jpg","/assets/images/banners/oils_banner_hero_golden.png","/assets/images/banners/oils_banner_mobile.jpg","/assets/images/banners/oils_banner_why_arshith.png","/assets/images/banners/seeds_5_pouches_lineup.jpg","/assets/images/banners/seeds_banner_blue_bowls.png","/assets/images/banners/seeds_banner_pouches.png","/assets/images/banners/seeds_hero_banner_lux.jpg","/assets/images/banners/spice_powders_5_pouches_lineup.jpg","/assets/images/banners/spice_powders_banner_blue.png","/assets/images/banners/spice_powders_banner_pouches.png","/assets/images/banners/spices_5_pouches_lineup.jpg","/assets/images/banners/spices_banner_blue.png","/assets/images/banners/spices_banner_pouches.png","/assets/images/banners/test_output.jpg","/assets/images/farook_nurubasha_chairman.jpg","/assets/images/festive-dussehra-banner.jpg","/assets/images/festive-hamper-banner.jpg","/assets/images/footer-banner-transparent.png","/assets/images/lastban.png","/assets/images/nelli_pallavi_md.jpg","/assets/images/placeholder.svg","/assets/images/products/almond_oil_back.jpg","/assets/images/products/almonds_bowl.jpg","/assets/images/products/besan-flour.jpg","/assets/images/products/black_pepper.jpg","/assets/images/products/black_pepper_bowl.jpg","/assets/images/products/black_pepper_front.jpg","/assets/images/products/buffalo_ghee_back.jpg","/assets/images/products/buffalo_ghee_bowl.jpg","/assets/images/products/buffalo_ghee_front.jpg","/assets/images/products/byadgi_chillies_comparison.jpg","/assets/images/products/cardamom_bowl.jpg","/assets/images/products/cashews_bowl.jpg","/assets/images/products/castor_oil.jpg","/assets/images/products/castor_oil_250ml.jpg","/assets/images/products/castor_oil_250ml.png","/assets/images/products/castor_oil_back.jpg","/assets/images/products/castor_oil_benefits.jpg","/assets/images/products/castor_oil_comparison.jpg","/assets/images/products/castor_oil_comparison.png","/assets/images/products/castor_oil_front.jpg","/assets/images/products/castor_oil_front.png","/assets/images/products/chana_dal_spice_powder_benefits.jpg","/assets/images/products/chia_seeds.jpg","/assets/images/products/chilli-powder.jpg","/assets/images/products/chilli_powder_benefits.jpg","/assets/images/products/cinnamon_sticks_bowl.jpg","/assets/images/products/cloves_bowl.jpg","/assets/images/products/coconut_oil_250ml.jpg","/assets/images/products/coconut_oil_500ml.jpg","/assets/images/products/coconut_oil_bowl.jpg","/assets/images/products/coriander_powder_benefits.jpg","/assets/images/products/coriander_powder_front.jpg","/assets/images/products/coriander_seeds.jpg","/assets/images/products/coriander_seeds_raw.jpg","/assets/images/products/cow_ghee_back.jpg","/assets/images/products/cow_ghee_front.jpg","/assets/images/products/cow_ghee_spoon.jpg","/assets/images/products/cumin_seeds.jpg","/assets/images/products/dates_bowl.jpg","/assets/images/products/figs_anjeer.jpg","/assets/images/products/flax_seeds.jpg","/assets/images/products/flax_seeds_bowl_spoon.jpg","/assets/images/products/garam_masala_back.jpg","/assets/images/products/garam_masala_front.jpg","/assets/images/products/garlic_powder_back.jpg","/assets/images/products/groundnut_oil_back.jpg","/assets/images/products/groundnut_oil_pouring.jpg","/assets/images/products/guntur_chillies_back.jpg","/assets/images/products/guntur_chillies_benefits.jpg","/assets/images/products/guntur_chillies_benefits_v2.jpg","/assets/images/products/guntur_chillies_front.jpg","/assets/images/products/guntur_chillies_raw.jpg","/assets/images/products/kabuli-chana.jpg","/assets/images/products/karivepaku_karam_benefits.jpg","/assets/images/products/kobbari_karam_benefits.jpg","/assets/images/products/monthly_grocery_6_members.jpg","/assets/images/products/mustard_oil_back.jpg","/assets/images/products/mustard_oil_benefits.jpg","/assets/images/products/mustard_oil_bowl.jpg","/assets/images/products/mustard_oil_front.jpg","/assets/images/products/mustard_oil_front.png","/assets/images/products/nalla_karam_benefits.jpg","/assets/images/products/natural_honey_back.jpg","/assets/images/products/natural_honey_dipper.jpg","/assets/images/products/natural_honey_front.jpg","/assets/images/products/neem_oil_back.jpg","/assets/images/products/pepper_powder_front.jpg","/assets/images/products/pistachio_bowl.jpg","/assets/images/products/pumpkin_seeds.jpg","/assets/images/products/raisins_bowl.jpg","/assets/images/products/sabja_seeds_benefits.jpg","/assets/images/products/sesame_oil_250ml.jpg","/assets/images/products/sesame_oil_500ml.jpg","/assets/images/products/sesame_oil_back.jpg","/assets/images/products/sesame_oil_bowl.jpg","/assets/images/products/star_anise.jpg","/assets/images/products/star_anise_bowl.jpg","/assets/images/products/star_anise_front.jpg","/assets/images/products/sunflower_oil_back.jpg","/assets/images/products/sunflower_oil_bowl.jpg","/assets/images/products/sunflower_seeds.jpg","/assets/images/products/sunflower_seeds_v2.jpg","/assets/images/products/vellulli_karam_benefits.jpg","/assets/images/products/walnuts_bowl.jpg","/assets/images/products/watermelon_seeds.jpg","/assets/images/products/watermelon_seeds_benefits.jpg","/assets/images/products/white_sesame_seeds.jpg","/frontend/assets/images/products/black_pepper_front.jpg","/frontend/assets/images/products/buffalo_ghee_back.jpg","/frontend/assets/images/products/buffalo_ghee_front.jpg","/frontend/assets/images/products/castor_oil.jpg","/frontend/assets/images/products/castor_oil_250ml.jpg","/frontend/assets/images/products/castor_oil_250ml.png","/frontend/assets/images/products/castor_oil_comparison.jpg","/frontend/assets/images/products/castor_oil_comparison.png","/frontend/assets/images/products/coconut_oil_250ml.jpg","/frontend/assets/images/products/coconut_oil_500ml.jpg","/frontend/assets/images/products/coriander_powder_front.jpg","/frontend/assets/images/products/cow_ghee_back.jpg","/frontend/assets/images/products/cow_ghee_front.jpg","/frontend/assets/images/products/garam_masala_back.jpg","/frontend/assets/images/products/garam_masala_front.jpg","/frontend/assets/images/products/garlic_powder_back.jpg","/frontend/assets/images/products/guntur_chillies_back.jpg","/frontend/assets/images/products/guntur_chillies_front.jpg","/frontend/assets/images/products/natural_honey_back.jpg","/frontend/assets/images/products/natural_honey_front.jpg","/frontend/assets/images/products/pepper_powder_front.jpg","/frontend/assets/images/products/sesame_oil_250ml.jpg","/frontend/assets/images/products/sesame_oil_500ml.jpg","/frontend/assets/images/products/sesame_oil_bowl.jpg","/frontend/assets/images/products/star_anise.jpg","/frontend/assets/images/products/star_anise_front.jpg"];
  const bundled = new Map(bundledPaths.map(p => [p.toLowerCase(), p]));

  // The same few photos are looked up again and again while a page is drawn.
  const resolvedImages = new Map();
  window.resolveProductImageUrl = function (value) {
    if (typeof value !== 'string' || !value.trim()) return value;
    if (value.length > 600) return resolveImage(value);
    const key = (window.storeApiOrigin || remote) + '|' + value;
    if (!resolvedImages.has(key)) resolvedImages.set(key, resolveImage(value));
    return resolvedImages.get(key);
  };
  function resolveImage(value) {
    const raw = value.trim().replace(/^\/+(?=data:image\/)/i, '');
    if (/^(data:|blob:)/i.test(raw)) return raw;
    const apiOrigin = window.storeApiOrigin || remote;
    let url;
    try { url = new URL(raw, apiOrigin + '/'); } catch (_) { return raw; }
    // Never change third-party/CDN URLs.
    if (![apiOrigin, remote, location.origin, 'http://localhost:5000', 'http://127.0.0.1:5000'].includes(url.origin)) return raw;
    let decoded;
    try { decoded = decodeURIComponent(url.pathname); } catch (_) { return raw; }
    const index = decoded.indexOf('assets/images/');
    const asset = index >= 0 ? '/' + decoded.slice(index) : decoded;
    const local = bundled.get(asset.toLowerCase());
    if (local) return new URL(local.split('/').map(encodeURIComponent).join('/'), location.origin).href;
    // Non-bundled uploads and backend-provided images stay on the backend.
    return new URL(url.pathname + url.search + url.hash, apiOrigin).href;
  }

  // Share only simultaneous public catalog reads; each consumer gets its own body.
  // Once complete, discard the response. Subsequent navigation always revalidates.
  const pending = new Map();
  window.fetchStoreApi = function (input, options) {
    const url = new URL(input, location.href);
    const opts = options || {};
    if (![remote, window.storeApiOrigin].includes(url.origin) || !/^\/api\/(products(?:\/[^/]+)?|collections|settings\/delivery)$/.test(url.pathname)
      || (opts.method && opts.method.toUpperCase() !== 'GET') || opts.signal || opts.headers || opts.credentials || opts.body) {
      return fetch(input, options);
    }
    const key = url.pathname + url.search;
    if (!pending.has(key)) {
      const request = fetch(input, { ...opts, cache: 'no-store' }).then(async response => {
        // Wait for the full body so late subscribers during parsing can share it.
        await response.clone().arrayBuffer();
        if (!response.ok) pending.delete(key);
        return response;
      }).catch(error => {
        pending.delete(key);
        throw error;
      });
      pending.set(key, request);
      request.finally(() => {
        setTimeout(() => { if (pending.get(key) === request) pending.delete(key); }, 0);
      }).catch(() => {});
    }
    return pending.get(key).then(response => response.clone());
  };

  function prepareImage(img) {
    const raw = img.getAttribute('src');
    if (raw) {
      const fixed = window.resolveProductImageUrl(raw);
      if (fixed !== raw && new URL(raw, location.href).href !== fixed) img.setAttribute('src', fixed);
    }
    img.decoding = 'async';
  }
  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    const fixed = window.resolveProductImageUrl(img.getAttribute('src'));
    if (fixed && fixed !== img.src) {
      // Repair the same original image before existing placeholder handlers run.
      event.stopImmediatePropagation();
      img.src = fixed;
    }
  }, true);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') prepareImage(record.target);
      else for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'IMG') prepareImage(node);
        node.querySelectorAll('img').forEach(prepareImage);
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  document.querySelectorAll('img').forEach(prepareImage);
})();
