/* Shared mobile presentation and native Back bridge. No commerce/API handlers. */
(function () {
  "use strict";
  if (window.ArshithMobilePolish) return;
  window.ArshithMobilePolish = true;
  const path = location.pathname;
  document.body.classList.add("mobile-polish");
  document.body.dataset.mobilePage = /\/auth\//.test(path)
    ? "auth"
    : /checkout\.html$/.test(path)
      ? "checkout"
      : /profile\.html$/.test(path)
        ? "profile"
        : /cart\.html$/.test(path)
          ? "cart"
          : /product\.html$/.test(path)
            ? "product"
            : /collections\.html$|\/categories\//.test(path)
              ? "listing"
              : /\/$|\/index\.html$/.test(path)
                ? "home"
                : "content";
  const chilliTrack = document.querySelector(".chilli-banner .process-images");
  if (
    chilliTrack &&
    chilliTrack.children.length > 1 &&
    matchMedia("(max-width: 991px)").matches
  ) {
    const slides = Array.from(chilliTrack.children);
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    chilliTrack.setAttribute("role", "region");
    chilliTrack.setAttribute(
      "aria-label",
      "Whole chillies to pure chilli powder process images",
    );
    chilliTrack.tabIndex = 0;
    slides.forEach((slide, index) => {
      slide.setAttribute("role", "group");
      slide.setAttribute(
        "aria-label",
        `Image ${index + 1} of ${slides.length}`,
      );
    });
    let timer;
    let resumeTimer;
    let pausedUntil = 0;
    const currentSlide = () => {
      const first = slides[0];
      const gap = parseFloat(getComputedStyle(chilliTrack).columnGap) || 0;
      return Math.max(
        0,
        Math.min(
          slides.length - 1,
          Math.round(chilliTrack.scrollLeft / (first.offsetWidth + gap)),
        ),
      );
    };
    const stopTimer = () => {
      clearTimeout(timer);
      timer = null;
    };
    const schedule = (delay = 5200) => {
      stopTimer();
      if (reducedMotion.matches || document.hidden) return;
      timer = setTimeout(() => {
        if (Date.now() < pausedUntil || chilliTrack.matches(":focus-within")) {
          schedule(1200);
          return;
        }
        const next = (currentSlide() + 1) % slides.length;
        chilliTrack.scrollTo({
          left: slides[next].offsetLeft - slides[0].offsetLeft,
          behavior: "smooth",
        });
        schedule(5200);
      }, delay);
    };
    const pauseForInteraction = () => {
      pausedUntil = Date.now() + 4000;
      stopTimer();
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => schedule(0), 4000);
    };
    ["pointerdown", "touchstart", "wheel", "keydown"].forEach((type) =>
      chilliTrack.addEventListener(type, pauseForInteraction, {
        passive: true,
      }),
    );
    chilliTrack.addEventListener("pointerup", pauseForInteraction, {
      passive: true,
    });
    chilliTrack.addEventListener("touchend", pauseForInteraction, {
      passive: true,
    });
    chilliTrack.addEventListener(
      "scroll",
      () => {
        pausedUntil = Math.max(pausedUntil, Date.now() + 4000);
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => schedule(0), 4000);
      },
      { passive: true },
    );
    document.addEventListener("visibilitychange", () =>
      document.hidden ? stopTimer() : schedule(),
    );
    reducedMotion.addEventListener?.("change", () =>
      reducedMotion.matches ? stopTimer() : schedule(),
    );
    window.ArshithChilliCarousel = {
      track: chilliTrack,
      slides,
      pause: pauseForInteraction,
      resume: () => schedule(0),
    };
    schedule();
  }
  document.querySelectorAll('input[type="password"]').forEach((input) => {
    const parent = input.parentElement;
    if (
      parent.querySelector(
        'button, .password-toggle-btn, [onclick*="togglePassword"]',
      )
    )
      return;
    parent.classList.add("mobile-password-field");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-password-toggle";
    button.textContent = "Show";
    button.setAttribute("aria-label", "Show password");
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Hide" : "Show";
      button.setAttribute(
        "aria-label",
        show ? "Hide password" : "Show password",
      );
      button.setAttribute("aria-pressed", String(show));
    });
    parent.appendChild(button);
  });
  // Existing saved catalog may render before a fresh response. Label that state
  // explicitly; keep the existing render, stock, pricing and cart handlers intact.
  if (
    ["home", "listing", "product"].includes(document.body.dataset.mobilePage)
  ) {
    let state = "checking";
    let note;
    const showFreshness = () => {
      if (!note) {
        const target = document.querySelector(
          "#productDetailView, #collectionsProductGrid, .products-carousel-section",
        );
        if (!target) return;
        note = document.createElement("p");
        note.className = "catalog-freshness-note";
        note.setAttribute("role", "status");
        target.before(note);
      }
      note.hidden = state === "loaded";
      note.textContent =
        state === "failed"
          ? "Could not confirm current prices and availability."
          : "Checking current prices and availability...";
      if (state === "failed") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Retry";
        retry.onclick = () => { retry.disabled = true; location.reload(); };
        note.append(" ", retry);
      }
    };
    const originalFetch = window.fetchStoreApi;
    if (originalFetch)
      window.fetchStoreApi = function (input, options) {
        const promise = originalFetch(input, options);
        const url = new URL(input, location.href);
        if (
          url.origin === window.storeApiOrigin &&
          /^\/api\/products(?:\/[^/]+)?$/.test(url.pathname)
        ) {
          promise.then(
            (response) => {
              if (!response.ok) {
                if (state !== "loaded") state = "failed";
                showFreshness();
                return;
              }
              response
                .clone()
                .json()
                .then((data) => {
                  if (
                    Array.isArray(data)
                      ? true
                      : !!(data && (data._id || data.id || data.name))
                  )
                    state = "loaded";
                  else if (state !== "loaded") state = "failed";
                  if (note || state === "failed") showFreshness();
                })
                .catch(() => {
                  if (state !== "loaded") state = "failed";
                  showFreshness();
                });
            },
            () => {
              if (state !== "loaded") state = "failed";
              showFreshness();
            },
          );
        }
        return promise;
      };
    // Saved products are on screen already: mention the check only if it is slow (or fails, above).
    setTimeout(() => { if (state === "checking") showFreshness(); }, 5000);
  }
  const visible = (element) =>
    element &&
    getComputedStyle(element).display !== "none" &&
    getComputedStyle(element).visibility !== "hidden" &&
    element.getClientRects().length;
  window.ArshithAndroidBack = function () {
    // Invoke existing close handlers, keeping their focus, scroll and state cleanup.
    if (document.querySelector("#arshithAiPanel.open")) {
      document.getElementById("arshithAiCloseBtn")?.click();
      return true;
    }
    if (visible(document.getElementById("wishlistModalDrawer"))) {
      window.closeWishlistModal?.();
      return true;
    }
    if (document.querySelector("#arshithLocationBackdrop.active")) {
      window.ArshithLocation?.close();
      return true;
    }
    if (document.querySelector("#filterDrawerPanel.active")) {
      document.getElementById("filterDrawerCloseBtn")?.click();
      return true;
    }
    if (
      document.querySelector(
        "#paymentMaintenanceModal.show, #paymentMaintenanceModal.active",
      )
    ) {
      window.closePaymentMaintenanceModal?.();
      return true;
    }
    if (document.querySelector("#arshithSignupModalOverlay.show")) {
      window.closeSignupModal?.();
      return true;
    }
    if (document.querySelector("#arshithFestiveModalOverlay.show")) {
      window.closeFestiveOfferModal?.();
      return true;
    }
    if (document.querySelector("#blogArticleModal.active")) {
      window.closeBlogModal?.();
      return true;
    }
    const drawer = document.getElementById("mobileDrawer");
    if (
      drawer &&
      (drawer.classList.contains("open") ||
        drawer.classList.contains("active") ||
        drawer.getAttribute("aria-hidden") === "false")
    ) {
      window.toggleMobileDrawer?.(false);
      return true;
    }
    // Let Razorpay own its active transaction UI rather than navigating away.
    if (visible(document.querySelector(".razorpay-container"))) {
      window.ArshithClosePayment?.();
      return true;
    }
    return false;
  };
})();
