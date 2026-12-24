/* "New version available" message of the Android app. Loaded by android-runtime.js. */
(async function () {
  'use strict';
  const plugin = window.Capacitor?.Plugins?.AppUpdate;
  // Never in the way of a payment or a login.
  if (!plugin || window.ArshithAppUpdate || /^\/pages\/(checkout\.html|auth\/)|^\/admin\/login\.html/.test(location.pathname)) return;
  window.ArshithAppUpdate = true;
  const LATER = 'arshith_update_later', DAY = 24 * 60 * 60 * 1000;

  let installed, latest;
  try {
    installed = (await plugin.version()).versionCode;
    // The free server can take a while to wake up. Without an answer the app simply carries on.
    const response = await fetch((window.storeApiOrigin || '') + '/api/app/version', { cache: 'no-store', signal: AbortSignal.timeout(75000) });
    if (!response.ok) return;
    latest = await response.json();
  } catch (_) { return; }
  if (!(latest.versionCode > installed) || !latest.url || !latest.sha256) return;
  try {
    const later = JSON.parse(localStorage.getItem(LATER));
    if (later?.version === latest.versionCode && Date.now() - later.at < DAY) return;
  } catch (_) {}
  // Somebody is typing: the next page asks instead.
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;

  const style = document.createElement('style');
  style.textContent = `
    .app-update{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;--shade:rgba(1,30,28,.55);background:var(--shade);font-family:inherit}
    .app-update *{box-sizing:border-box}
    .app-update-card:focus{outline:0}
    .app-update-card{width:100%;max-width:340px;max-height:85vh;overflow:auto;padding:24px 20px 16px;border-radius:18px;background:#fffaf1;color:#013230;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.3)}
    .app-update-card h2{margin:0 0 8px;font-size:20px;line-height:1.3;color:#013230}
    .app-update-card p{margin:0 0 12px;font-size:14px;line-height:1.5;color:#3d5553;white-space:pre-line;overflow-wrap:anywhere}
    .app-update-bar{height:8px;margin:4px 0 14px;border-radius:4px;background:#e6dcc8;overflow:hidden}
    .app-update-bar[hidden]{display:none}
    .app-update-bar i{display:block;width:0;height:100%;background:#013230;transition:width .2s}
    .app-update-card button{display:block;width:100%;min-height:48px;margin:0;border:0;border-radius:12px;font:600 16px/1.2 inherit;font-family:inherit;cursor:pointer}
    .app-update-go{background:#013230;color:#fff}
    .app-update-go:disabled{opacity:.65}
    .app-update-later{margin-top:4px!important;background:transparent;color:#013230}`;
  document.head.append(style);

  const box = document.createElement('div');
  box.className = 'app-update';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'appUpdateTitle');
  box.innerHTML = `<div class="app-update-card"><h2 id="appUpdateTitle">New version available</h2>
    <p class="app-update-notes"></p><p class="app-update-info" aria-live="polite"></p>
    <div class="app-update-bar" hidden><i></i></div>
    <button type="button" class="app-update-go">Update</button>
    <button type="button" class="app-update-later">Later</button></div>`;
  const find = name => box.querySelector('.app-update-' + name);
  const notes = find('notes'), info = find('info'), bar = find('bar'), go = find('go'), later = find('later');
  const size = latest.size > 0 ? ` The download is ${Math.max(1, Math.round(latest.size / 1048576))} MB.` : '';
  notes.textContent = latest.notes || '';
  notes.hidden = !latest.notes;
  info.textContent = 'Update Arshith Fresh to get the latest changes.' + size;

  let busy = false;
  function close() {
    localStorage.setItem(LATER, JSON.stringify({ version: latest.versionCode, at: Date.now() }));
    box.remove();
    window.ArshithAndroidBack = previousBack;
  }
  // The phone's Back button closes the message first, but does not break off a download.
  const previousBack = window.ArshithAndroidBack;
  window.ArshithAndroidBack = () => { if (!busy) close(); return true; };
  later.onclick = close;

  plugin.addListener('progress', ({ percent }) => {
    if (!busy) return;
    bar.firstElementChild.style.width = percent + '%';
    go.textContent = `Downloading ${percent}%`;
  });
  go.onclick = async () => {
    busy = true;
    go.disabled = true;
    later.hidden = true;
    bar.hidden = false;
    go.textContent = 'Downloading...';
    info.textContent = 'Please keep the app open until the download is finished.';
    try {
      await plugin.download({ url: latest.url, sha256: latest.sha256 });
      bar.hidden = true;
      info.textContent = 'Tap Install on the next screen. If Android asks, allow Arshith Fresh to install apps, then come back and tap Install now.';
      go.textContent = 'Install now';
      await plugin.install({ sha256: latest.sha256 });
    } catch (_) {
      bar.hidden = true;
      info.textContent = 'The update could not be downloaded. Check your internet connection and try again.';
      go.textContent = 'Try again';
    }
    busy = false;
    go.disabled = false;
    later.hidden = false;
  };
  document.body.append(box);
  const card = box.firstElementChild;
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
})();
