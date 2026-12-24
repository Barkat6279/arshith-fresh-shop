/* In-app replacements for the browser's alert, confirm and prompt boxes. */
(function () {
  'use strict';
  const css = `
  dialog.app-dialog{border:1px solid #EEDCC1;border-radius:18px;padding:22px 20px 18px;width:min(380px,calc(100vw - 40px));max-width:none;max-height:80vh;margin:auto;
    background:#FFF8EC;color:#013230;box-shadow:0 18px 50px rgba(1,50,48,.28);font-family:inherit;overflow:auto;box-sizing:border-box}
  dialog.app-dialog::backdrop{background:rgba(1,50,48,.5)}
  dialog.app-dialog p{margin:0;font-size:15px;line-height:1.5;color:#013230;white-space:pre-line;overflow-wrap:anywhere}
  dialog.app-dialog input{width:100%;box-sizing:border-box;margin-top:14px;min-height:46px;padding:0 14px;border:1px solid #D9C09A;border-radius:12px;background:#fff;color:#013230;font:inherit;font-size:16px}
  dialog.app-dialog .app-dialog-actions{display:flex;gap:10px;margin-top:20px}
  dialog.app-dialog .app-dialog-actions button{flex:1;min-height:46px;padding:0 14px;border-radius:12px;border:1.5px solid #013230;background:transparent;color:#013230;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}
  dialog.app-dialog .app-dialog-actions .is-main{background:#013230;color:#fff}
  dialog.app-dialog .app-dialog-actions .is-danger{background:#B3261E;border-color:#B3261E;color:#fff}`;
  function open({ message, input, ok = 'OK', cancel, danger }) {
    if (!document.getElementById('appDialogStyle')) {
      const style = document.createElement('style');
      style.id = 'appDialogStyle';
      style.textContent = css;
      document.head.append(style);
    }
    return new Promise(resolve => {
      const box = document.createElement('dialog');
      box.className = 'app-dialog';
      const text = document.createElement('p');
      text.textContent = String(message ?? '').replace(/^[^\p{L}\p{N}₹"“]+/u, '');
      box.append(text);
      let field;
      if (input !== undefined) {
        field = document.createElement('input');
        field.value = input;
        field.setAttribute('aria-label', text.textContent);
        if (/^\d+$/.test(input)) field.inputMode = 'numeric';
        box.append(field);
      }
      const actions = document.createElement('div');
      actions.className = 'app-dialog-actions';
      const finish = value => { box.close(); box.remove(); resolve(value); };
      const dismissed = field ? null : false;
      if (cancel) {
        const no = document.createElement('button');
        no.type = 'button';
        no.textContent = cancel;
        no.onclick = () => finish(dismissed);
        actions.append(no);
      }
      const yes = document.createElement('button');
      yes.type = 'button';
      yes.textContent = ok;
      yes.className = danger ? 'is-danger' : 'is-main';
      yes.onclick = () => finish(field ? field.value : true);
      actions.append(yes);
      box.append(actions);
      box.addEventListener('cancel', event => { event.preventDefault(); finish(dismissed); });
      field?.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); yes.click(); } });
      document.body.append(box);
      box.showModal();
      (field || yes).focus();
      field?.select();
    });
  }
  const removes = /\b(delete|cancel|discard|out of stock)\b/i;
  window.appConfirm = (message, options = {}) => {
    const danger = options.danger ?? removes.test(message);
    const verb = /cancel/i.test(message) ? 'Yes, cancel it' : /delete/i.test(message) ? 'Delete' : /discard/i.test(message) ? 'Discard' : 'Continue';
    return open({ message, ok: options.ok || verb, cancel: options.cancel || (/cancel/i.test(message) ? 'Keep it' : 'Go back'), danger });
  };
  window.appPrompt = (message, value = '') => open({ message, input: String(value), ok: 'Save', cancel: 'Go back' });
  window.appAlert = message => open({ message });
  // Alerts that lead to another page would vanish with it, so keep them for the next one.
  window.alert = message => {
    const key = 'app_dialog_pending';
    try { sessionStorage.setItem(key, String(message)); } catch {}
    const show = () => window.appAlert(message).then(() => { try { sessionStorage.removeItem(key); } catch {} });
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, { once: true });
  };
  document.addEventListener('DOMContentLoaded', () => {
    try {
      const waiting = sessionStorage.getItem('app_dialog_pending');
      if (waiting && !document.querySelector('dialog.app-dialog')) window.alert(waiting);
    } catch {}
  }, { once: true });
})();
