/* Address search and "use my current location" for one address field.
   Nothing here is made up: a city, area or PIN code is filled in only when the map service gives it,
   and a detected location is filled in only after the customer taps it. */
window.setupAddressField = function (config) {
  "use strict";
  const get = id => document.getElementById(id);
  const input = get(config.inputId), list = get(config.dropdownId), wrap = get(config.wrapId), locate = get(config.locateBtnId);
  const city = get(config.cityId), state = get(config.stateId), pin = get(config.pinCodeId), note = get(config.noteId);
  if (!input || !list || !wrap) return null;
  const lists = window.ArshithDropdown, serves = config.serves;
  const icon = path => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const PIN = icon('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>');
  const TARGET = icon('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
  const BUSY = '<span class="dd-spin" aria-hidden="true"></span>';
  const BY_HAND = "You can also type the full address yourself.";
  const MESSAGES = {
    offline: "No internet connection. " + BY_HAND,
    timeout: "This is taking too long. Please try again. " + BY_HAND,
    service: "The address search is not working right now. " + BY_HAND,
    nothing: "No matching place found in Bangalore. Check the spelling, or type the full address yourself.",
    denied: "Location is not allowed for this app. Allow it in your phone settings, or type your address.",
    gps: "Your phone could not find your location. Turn on Location and try again, or type your address.",
    unknown: "We could not find an address for this location. Please type your address."
  };

  let run = 0, request = null, timer = 0, rows = [], marked = -1, filling = false, place = null;

  const control = {
    holds: element => wrap.contains(element),
    place() {
      const { up, height } = lists.room(input, 300);
      list.style.maxHeight = height + "px";
      list.classList.toggle("is-up", up);
    },
    close() {
      stop();
      rows = [];
      mark(-1);
      if (input.getAttribute("aria-expanded") !== "true") return;
      input.setAttribute("aria-expanded", "false");
      lists.conceal(list);
      lists.closed(control);
    }
  };

  // A newer search, a choice or closing the list makes every older answer worthless.
  function stop() {
    run++;
    clearTimeout(timer);
    request?.abort();
    request = null;
    locate?.classList.remove("is-busy");
    locate?.removeAttribute("aria-busy");
  }

  function mark(index) {
    marked = index;
    [...list.querySelectorAll("[role=option]")].forEach((row, i) => {
      row.classList.toggle("is-marked", i === index);
      if (i === index) { input.setAttribute("aria-activedescendant", row.id); row.scrollIntoView({ block: "nearest" }); }
    });
    if (index < 0) input.removeAttribute("aria-activedescendant");
  }

  function makeRow(row, index) {
    const line = document.createElement("div");
    line.className = "dd-row dd-row--two" + (row.action ? " is-action" : "");
    line.id = config.dropdownId + "-" + index;
    line.setAttribute("role", "option");
    line.setAttribute("aria-selected", "false");
    line.innerHTML = `<span class="dd-icon">${row.icon || PIN}</span><span class="dd-words"><b></b><small></small></span>`;
    const title = line.querySelector("b"), at = row.match ? row.title.toLowerCase().indexOf(row.match.toLowerCase()) : -1;
    if (at >= 0) {
      const found = document.createElement("mark");
      found.textContent = row.title.slice(at, at + row.match.length);
      title.append(row.title.slice(0, at), found, row.title.slice(at + row.match.length));
    } else title.textContent = row.title;
    line.querySelector("small").textContent = row.sub || "";
    line.addEventListener("click", row.choose);
    return line;
  }

  const locateRow = () => ({ title: "Use my current location", sub: "Find my address with GPS", icon: TARGET, action: true, choose: detect });

  function show(nextRows, message) {
    rows = nextRows;
    list.replaceChildren(...rows.map(makeRow));
    if (message) {
      const line = document.createElement("div");
      line.className = "dd-note";
      line.setAttribute("role", "status");
      line.innerHTML = message.busy ? BUSY : "";
      const words = document.createElement("span");
      words.textContent = message.text;
      line.append(words);
      if (message.again) {
        const again = document.createElement("button");
        again.type = "button";
        again.textContent = "Try again";
        again.addEventListener("click", message.again);
        line.append(again);
      }
      if (message.first) list.prepend(line); else list.append(line);
    }
    marked = -1;
    input.removeAttribute("aria-activedescendant");
    list.scrollTop = 0;
    if (input.getAttribute("aria-expanded") === "true") return control.place();
    lists.opened(control);
    input.setAttribute("aria-expanded", "true");
    list.hidden = false;
    makeRoom();
    control.place();
    lists.reveal(list);
  }

  // With the keyboard open there is little room left: bring the field up to the header first.
  function makeRoom() {
    const at = input.getBoundingClientRect(), free = lists.freeScreen();
    if (free.bottom - at.bottom >= 260) return;
    const by = Math.min(at.top - free.top - 44, 260 - (free.bottom - at.bottom));
    if (by > 0) window.scrollBy({ top: by, behavior: "instant" });
  }

  async function ask(url, controller, limit = 8000) {
    const clock = setTimeout(() => controller.abort("slow"), limit);
    try {
      const answer = await fetch(url, { signal: controller.signal });
      if (!answer.ok) throw new Error("service");
      return await answer.json();
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason === "slow") throw new Error("timeout");
      if (error instanceof TypeError) throw new Error(navigator.onLine === false ? "offline" : "service");
      throw error;
    } finally { clearTimeout(clock); }
  }

  const digits = value => String(value || "").replace(/\D/g, "").slice(0, 6);
  const together = parts => parts.map(part => String(part || "").trim()).filter((part, i, all) => part && all.findIndex(other => other.toLowerCase() === part.toLowerCase()) === i);
  // A PIN code decides when there is one: maps call many parts of Bangalore by their own name.
  const delivers = found => found.pincode ? serves({ pincode: found.pincode }) : serves({ city: found.city, state: found.state });

  function fromMap(feature) {
    const p = feature.properties || {}, at = feature.geometry?.coordinates || [];
    const name = p.name || [p.housenumber, p.street].filter(Boolean).join(" ") || p.locality || p.district || "";
    return {
      name, area: together([p.name && p.street, p.locality || p.suburb, p.district]).filter(part => part.toLowerCase() !== name.toLowerCase()),
      city: p.city || p.county || p.district || "", state: p.state || "", pincode: digits(p.postcode), lat: at[1], lon: at[0]
    };
  }
  const fromStore = item => ({
    name: item.street || item.area || "", area: together([item.street && item.area]), city: item.city, state: item.state, pincode: digits(item.pincode), lat: item.lat, lon: item.lon
  });

  // "12/3, HSR Layout": the house number stays, only the place is searched.
  function split(text) {
    const match = /^\s*((?:(?:flat|house|door|plot|no|h\.?\s?no)\b\.?\s*)?#?\s*\d+[a-z]?(?:[\/-]\w+)*)\s*[, ]\s*(?!(?:st|nd|rd|th|feet|ft|main|cross|block|stage|phase|sector)\b)(\D.*)$/i.exec(text);
    return match ? { number: match[1].trim(), words: match[2].trim() } : { number: "", words: text.trim() };
  }

  async function look(words, controller) {
    const isPin = /^\d{6}$/.test(words);
    const store = async () => {
      const data = await ask(`${config.api}/api/location/search?q=${encodeURIComponent(words)}`, controller);
      return (data.results || []).filter(item => item.type !== "home").map(fromStore);
    };
    if (isPin) return store();
    let found = [];
    try {
      const data = await ask(`https://photon.komoot.io/api/?q=${encodeURIComponent(words)}&lat=12.9716&lon=77.5946&bbox=77.3,12.7,77.9,13.25&limit=15`, controller);
      found = (data.features || []).map(fromMap).filter(item => item.name && delivers(item));
    } catch (error) {
      if (controller.signal.aborted || error.message === "offline") throw error;
    }
    return found.length ? found : store();
  }

  async function search(text) {
    stop();
    const mine = run, { number, words } = split(text);
    request = new AbortController();
    show([locateRow()], { text: "Searching…", busy: true });
    try {
      if (/^\d{6}$/.test(words) && !serves({ pincode: words })) return show([locateRow()], { text: "We deliver only in Bangalore (PIN codes starting with 560)." });
      const seen = new Set();
      // The same place can come twice, with and without its PIN code: keep the complete one, in the map's order.
      const answers = (await look(words, request)).filter(item => item.name && delivers(item));
      const key = item => [item.name, item.area[0], item.pincode].join("|").toLowerCase();
      const complete = new Set(answers.filter(item => item.pincode).map(item => key({ ...item, pincode: "" })));
      const found = answers.filter(item => (item.pincode || !complete.has(key(item))) && !seen.has(key(item)) && seen.add(key(item))).slice(0, 8);
      if (mine !== run) return;
      show([locateRow(), ...found.map(item => ({
        title: item.name, match: words, sub: together([...item.area, "Bengaluru", "Karnataka", item.pincode]).join(", "),
        choose: () => fill(item, number)
      }))], found.length ? null : { text: MESSAGES.nothing });
    } catch (error) {
      if (mine !== run) return;
      show([locateRow()], { text: MESSAGES[error.message] || MESSAGES.service, again: () => search(text) });
    }
  }

  function fill(item, number) {
    const line = together([number, item.name, ...item.area]).join(", ");
    control.close();
    filling = true;
    input.value = line;
    if (city) city.value = "Bengaluru";
    if (state) state.value = "Karnataka";
    // The PIN code of another area must not stay behind.
    if (pin) pin.value = item.pincode;
    for (const field of [input, city, pin]) field?.dispatchEvent(new Event("change", { bubbles: true }));
    filling = false;
    place = Number.isFinite(item.lat) && Number.isFinite(item.lon) ? { lat: item.lat, lon: item.lon } : null;
    tell(item.pincode ? "" : "The map has no PIN code for this place. Please enter it below.");
    input.blur();
    config.onFill?.(place);
  }

  function tell(message) {
    if (!note) return;
    note.textContent = message;
    note.hidden = !message;
  }

  // Android counts the time its permission question is on screen, so the first time gets longer.
  const ALLOWED = "arshith_location_allowed";
  const position = options => new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
    found => { localStorage.setItem(ALLOWED, "1"); resolve(found); },
    error => { if (error.code === 1) localStorage.removeItem(ALLOWED); reject(error); }, options));

  async function detect() {
    stop();
    const mine = run;
    input.blur();
    locate?.classList.add("is-busy");
    locate?.setAttribute("aria-busy", "true");
    show([], { text: "Finding your location…", busy: true });
    const fail = kind => show([], { text: MESSAGES[kind], again: detect });
    try {
      if (!navigator.geolocation) return fail("gps");
      let at;
      try {
        at = await position({ enableHighAccuracy: true, timeout: localStorage.getItem(ALLOWED) ? 10000 : 40000, maximumAge: 60000 });
      } catch (error) {
        if (mine !== run) return;
        if (error.code === 1) return fail("denied");
        // Indoors the exact position can fail while the rough one works.
        try { at = await position({ enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }); }
        catch (second) { if (mine === run) fail(second.code === 1 ? "denied" : second.code === 3 ? "timeout" : "gps"); return; }
      }
      if (mine !== run) return;
      show([], { text: "Looking up the address…", busy: true });
      request = new AbortController();
      const { latitude: lat, longitude: lon } = at.coords, controller = request;
      let found = null, problem = "unknown";
      try {
        const feature = (await ask(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`, controller)).features?.[0];
        // The house number on the map belongs to the nearest building, not surely to this customer.
        if (feature) found = fromMap({ ...feature, properties: { ...feature.properties, housenumber: "" } });
      } catch (error) { problem = error.message; }
      if (mine !== run) return;
      if (!found?.name || !found.pincode) {
        try {
          if (controller.signal.aborted) request = new AbortController();
          const data = await ask(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, request);
          const a = data.address || {}, area = together([a.neighbourhood, a.suburb]);
          const other = { name: a.road || a.pedestrian || area[0] || "", area, city: a.city || a.town || a.village || a.county || "", state: a.state || "", pincode: digits(a.postcode) };
          if (!found?.name) found = other; else found.pincode = found.pincode || other.pincode;
        } catch (error) { problem = error.message; }
      }
      if (mine !== run) return;
      if (!found?.name) return fail(MESSAGES[problem] ? problem : "service");
      if (!delivers(found)) return show([], { text: `You seem to be in ${found.city || found.state || "a place outside Bangalore"}. We deliver only in Bangalore, so please type a Bangalore address.` });
      Object.assign(found, { lat, lon });
      show([{ title: together([found.name, ...found.area]).join(", "), sub: together(["Bengaluru", "Karnataka", found.pincode]).join(", "), choose: () => fill(found, "") }],
        { text: "We found this address. Tap it to use it, then add your house number.", first: true });
    } finally {
      if (mine === run) { locate?.classList.remove("is-busy"); locate?.removeAttribute("aria-busy"); }
    }
  }

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", config.dropdownId);
  list.setAttribute("role", "listbox");
  list.hidden = true;

  input.addEventListener("input", () => {
    if (filling) return;
    place = null; // The old point on the map no longer belongs to this text.
    tell("");
    stop();
    const text = input.value;
    if (split(text).words.length < 3) return show([locateRow()], text.trim() ? { text: "Type at least 3 letters of your area or street." } : null);
    timer = setTimeout(() => search(text), 300);
  });
  // An empty field offers the location. A filled one opens only when the customer types.
  input.addEventListener("click", () => { if (!input.value.trim() && input.getAttribute("aria-expanded") !== "true") show([locateRow()]); });
  input.addEventListener("keydown", event => {
    if (event.key === "Tab") return control.close();
    if (input.getAttribute("aria-expanded") !== "true" || !rows.length) return;
    if (event.key === "ArrowDown") { event.preventDefault(); mark((marked + 1) % rows.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); mark((marked <= 0 ? rows.length : marked) - 1); }
    else if (event.key === "Enter") { event.preventDefault(); if (marked >= 0) rows[marked].choose(); else { control.close(); input.blur(); } }
  });
  list.addEventListener("mousedown", event => event.preventDefault());
  locate?.addEventListener("click", detect);
  return { place: () => place, close: control.close };
};
