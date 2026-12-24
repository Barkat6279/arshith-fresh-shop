/* One look and one behaviour for every dropdown list in the store.
   - Only one list is open at a time. A tap outside, Escape, or the phone's Back button closes it.
   - Every <select> keeps working underneath: its value, its form and its "change" event are unchanged. */
(function () {
  "use strict";
  if (window.ArshithDropdown) return;
  const CLOSE_MS = 180, GAP = 8;
  const ARROW = '<svg class="dd-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  let current = null; // { holds(element), close(), place?(), inline? }

  function opened(list) {
    if (current && current !== list) current.close();
    current = list;
  }
  function closed(list) { if (current === list) current = null; }
  function closeOpen() {
    if (!current) return false;
    current.close();
    return true;
  }
  function reveal(box) {
    clearTimeout(box.ddTimer);
    box.hidden = false;
    void box.offsetHeight; // The start position must be drawn once, or nothing moves.
    box.classList.add("is-open");
  }
  function conceal(box) {
    box.classList.remove("is-open");
    clearTimeout(box.ddTimer);
    box.ddTimer = setTimeout(() => { box.hidden = true; }, CLOSE_MS);
  }

  // The free screen between the sticky header and the keyboard or the bottom buttons.
  function freeScreen() {
    const view = window.visualViewport;
    let top = view ? view.offsetTop : 0, bottom = top + (view ? view.height : innerHeight);
    const header = document.querySelector(".main-header")?.getBoundingClientRect();
    if (header && header.top <= 1 && header.bottom > top) top = header.bottom;
    const buttons = document.querySelector(".phase2-bottom-nav")?.getBoundingClientRect();
    if (buttons && buttons.height && buttons.top > top) bottom = Math.min(bottom, buttons.top);
    return { top, bottom };
  }
  // Opens downwards when there is room, upwards when there is more room above.
  function room(field, wanted) {
    const at = field.getBoundingClientRect(), free = freeScreen();
    const below = free.bottom - at.bottom - GAP * 2, above = at.top - free.top - GAP * 2;
    const up = below < Math.min(wanted, 200) && above > below;
    return { at, up, height: Math.max(120, Math.min(wanted, up ? above : below)) };
  }

  document.addEventListener("click", event => {
    if (current && !current.holds(event.target)) current.close();
  }, true);
  document.addEventListener("focusin", event => {
    if (current && !current.inline && !current.holds(event.target)) current.close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && closeOpen()) event.stopPropagation();
  }, true);
  const move = () => current?.place?.();
  addEventListener("scroll", move, { capture: true, passive: true });
  addEventListener("resize", move);
  window.visualViewport?.addEventListener("resize", move);
  addEventListener("pagehide", closeOpen);

  let count = 0;
  function enhance(select) {
    if (select.dataset.dd || select.multiple || select.closest(".admin-page, [data-plain-select]")) return;
    if (getComputedStyle(select).display === "none") return;
    select.dataset.dd = "1";
    const id = "dd" + (++count);
    const box = document.createElement("div");
    box.className = "dd";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dd-field";
    button.setAttribute("role", "combobox");
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", id);
    const name = select.getAttribute("aria-label") || select.labels?.[0]?.textContent.trim() || select.title || "";
    if (name) button.setAttribute("aria-label", name);
    const text = document.createElement("span");
    text.className = "dd-text";
    button.append(text);
    button.insertAdjacentHTML("beforeend", ARROW);
    const list = document.createElement("div");
    list.className = "dd-list";
    list.id = id;
    list.hidden = true;
    list.setAttribute("role", "listbox");
    if (name) list.setAttribute("aria-label", name);
    if (select.classList.contains("sort-select-box") || select.classList.contains("drawer-sort-select") || select.closest(".amazon-reviews-section")) box.classList.add("is-small");
    select.before(box);
    box.append(select, button);
    select.classList.add("dd-native");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");

    let marked = -1, typed = "", typedAt = 0;
    const rows = () => [...list.children];
    function mark(index, show = true) {
      marked = index;
      rows().forEach((row, i) => row.classList.toggle("is-marked", i === index));
      const row = list.children[index];
      if (row) { button.setAttribute("aria-activedescendant", row.id); if (show) row.scrollIntoView({ block: "nearest" }); }
      else button.removeAttribute("aria-activedescendant");
    }
    function refresh() {
      const chosen = select.options[select.selectedIndex];
      text.textContent = chosen ? chosen.text.trim() : "";
      button.classList.toggle("is-empty", !select.value);
      button.disabled = select.disabled;
      button.classList.toggle("is-set", select.classList.contains("is-set"));
      button.classList.toggle("is-wrong", select.getAttribute("aria-invalid") === "true" || select.classList.contains("is-invalid") || select.classList.contains("error"));
      const help = select.getAttribute("aria-describedby");
      if (help) button.setAttribute("aria-describedby", help); else button.removeAttribute("aria-describedby");
      rows().forEach((row, i) => row.setAttribute("aria-selected", String(i === select.selectedIndex)));
    }
    function build() {
      list.replaceChildren(...[...select.options].map((option, i) => {
        const row = document.createElement("div");
        row.className = "dd-row";
        row.id = id + "-" + i;
        row.setAttribute("role", "option");
        if (option.disabled) row.setAttribute("aria-disabled", "true");
        row.textContent = option.text.trim();
        return row;
      }));
    }
    const control = {
      holds: element => box.contains(element) || list.contains(element),
      place() {
        const { at, up, height } = room(button, 300);
        // The field scrolled out of sight: a list floating alone would be confusing.
        if (at.bottom < 0 || at.top > innerHeight) return control.close();
        const width = Math.max(at.width, Math.min(220, innerWidth - 24));
        list.style.cssText = `left:${Math.max(12, Math.min(at.left, innerWidth - width - 12))}px;width:${width}px;max-height:${height}px;`
          + (up ? `bottom:${document.documentElement.clientHeight - at.top + GAP}px;` : `top:${at.bottom + GAP}px;`);
        list.classList.toggle("is-up", up);
      },
      close() {
        if (button.getAttribute("aria-expanded") !== "true") return;
        button.setAttribute("aria-expanded", "false");
        conceal(list);
        mark(-1);
        closed(control);
      }
    };
    function open() {
      build();
      refresh();
      document.body.append(list);
      opened(control);
      list.classList.add("is-floating");
      list.hidden = false;
      control.place();
      reveal(list);
      button.setAttribute("aria-expanded", "true");
      mark(Math.max(0, select.selectedIndex));
    }
    function choose(index) {
      const option = select.options[index];
      if (!option || option.disabled) return;
      control.close();
      if (index === select.selectedIndex) return;
      select.selectedIndex = index;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      refresh();
    }
    button.addEventListener("click", () => button.getAttribute("aria-expanded") === "true" ? control.close() : open());
    list.addEventListener("mousedown", event => event.preventDefault());
    list.addEventListener("click", event => {
      const row = event.target.closest(".dd-row");
      if (row) choose(rows().indexOf(row));
    });
    button.addEventListener("keydown", event => {
      const isOpen = button.getAttribute("aria-expanded") === "true", last = select.options.length - 1;
      const to = { ArrowDown: Math.min(last, marked + 1), ArrowUp: Math.max(0, marked - 1), Home: 0, End: last }[event.key];
      if (to !== undefined) { event.preventDefault(); if (isOpen) mark(to); else open(); return; }
      if (isOpen && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); choose(marked); return; }
      if (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.metaKey) return;
      typed = Date.now() - typedAt < 700 ? typed + event.key.toLowerCase() : event.key.toLowerCase();
      typedAt = Date.now();
      const found = [...select.options].findIndex(option => option.text.trim().toLowerCase().startsWith(typed));
      if (found >= 0) { if (!isOpen) open(); mark(found); }
    });
    // Code that sends the cursor to the hidden field must reach the one people see.
    select.addEventListener("focus", () => button.focus());
    select.addEventListener("change", refresh);
    select.form?.addEventListener("reset", () => setTimeout(refresh));
    for (const property of ["value", "selectedIndex"]) {
      const own = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, property);
      Object.defineProperty(select, property, { configurable: true, get() { return own.get.call(this); }, set(next) { own.set.call(this, next); refresh(); } });
    }
    new MutationObserver(refresh).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "class", "aria-invalid", "aria-describedby"] });
    refresh();
  }

  const enhanceAll = () => document.querySelectorAll("select:not([data-dd]):not(.ai-voice-lang-select)").forEach(enhance);
  function start() {
    enhanceAll();
    // Some lists (filters, reviews) are drawn later.
    let waiting = false;
    new MutationObserver(changes => {
      if (waiting || !changes.some(change => change.addedNodes.length)) return;
      waiting = true;
      requestAnimationFrame(() => { waiting = false; enhanceAll(); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  window.ArshithDropdown = { opened, closed, closeOpen, reveal, conceal, room, freeScreen };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
