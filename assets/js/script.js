window.getApiHost = function () {
  return window.storeApiOrigin;
};

// Hide unfinished default product records from the customer storefront.
// A completed record can be published normally through the existing catalogue.
function isIncompleteStorefrontProduct(product) {
  if (!product || typeof product !== "object") return false;
  const name = String(product.name || product.title || "").trim().toLowerCase();
  const handle = String(product.handle || product.slug || "").trim().toLowerCase();
  return name === "new product" && handle === "new-product" &&
    !(Number(product.price) > 0) && !product.image &&
    !(Array.isArray(product.images) && product.images.length);
}

// The ₹450 "Chia" test entry (its photo is an admin screenshot). The real Chia Seeds stay on sale.
// Once it is deleted in the admin portal this line can go.
const REMOVED_PRODUCT_IDS = new Set(["6b2a54cbbaa99bfc6504b677"]);

function visibleCatalog(products) {
  const seen = new Set();
  return products.filter(p => {
    const id = p?._id || p?.id || p?.handle || p?.slug;
    if (!id || REMOVED_PRODUCT_IDS.has(String(p._id)) || seen.has(id) || !(p.name || p.title) || isIncompleteStorefrontProduct(p) ||
        ['draft', 'archived'].includes(String(p.status).toLowerCase())) return false;
    seen.add(id);
    return true;
  });
}

function filterStorefrontProducts(products) {
  return Array.isArray(products)
    ? products.filter(product => !isIncompleteStorefrontProduct(product) && !REMOVED_PRODUCT_IDS.has(String(product?._id)))
    : products;
}

// Previously cached catalogues can contain an unfinished product record.
try {
  const cached = localStorage.getItem("arshith_cached_products");
  if (cached) {
    const products = JSON.parse(cached);
    const visible = filterStorefrontProducts(products);
    if (Array.isArray(products) && visible.length !== products.length) {
      localStorage.setItem("arshith_cached_products", JSON.stringify(visible));
    }
  }
} catch (_) { /* The storefront still works when persistent storage is unavailable. */ }

// Resolve only image fields received from our backend; bundled assets stay local.
window.resolveApiImages = function resolveApiImages(value, imageField = false) {
  if (typeof value === "string") {
    if (
      !imageField ||
      !value ||
      /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(value) ||
      value.startsWith("//")
    )
      return value;
    if (/^\/+data:image\//i.test(value)) return value.replace(/^\/+/, "");
    return window.resolveProductImageUrl
      ? window.resolveProductImageUrl(value)
      : new URL(value, window.getApiHost() + "/").href;
  }
  if (Array.isArray(value))
    return filterStorefrontProducts(value).map((item) => resolveApiImages(item, imageField));
  if (value && typeof value === "object") {
    Object.keys(value).forEach((key) => {
      const isImage =
        /^(?:image|images|imageUrls|hoverImage|thumbnail|photo|photos|avatar)$/i.test(
          key,
        ) ||
        (imageField && key === "url");
      value[key] = resolveApiImages(value[key], isImage);
    });
  }
  return value;
};

/* JavaScript Behaviors for Arshith Fresh Replica */

/* JavaScript Behaviors for Arshith Fresh Replica */

// Global Toast Notification Helper
function showToast(message, type = "info", duration = 3500) {
  if (!message) return;
  let toast = document.getElementById("arshithGlobalToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "arshithGlobalToast";
    toast.className = "arshith-toast";
    document.body.appendChild(toast);
  }

  // Set styling and icon based on type
  let iconHtml = "";
  let bg = "#0f172a";
  let borderColor = "transparent";

  if (
    type === "error" ||
    message.toLowerCase().includes("already exist") ||
    message.toLowerCase().includes("error") ||
    message.toLowerCase().includes("failed") ||
    message.toLowerCase().includes("invalid")
  ) {
    bg = "#7f1d1d";
    borderColor = "#ef4444";
    iconHtml =
      '<i class="fa-solid fa-triangle-exclamation" style="margin-right:8px;color:#fca5a5;"></i>';
  } else if (
    type === "success" ||
    message.toLowerCase().includes("success") ||
    message.toLowerCase().includes("created") ||
    message.toLowerCase().includes("unlocked") ||
    message.toLowerCase().includes("confirmed")
  ) {
    bg = "#064e3b";
    borderColor = "#10b981";
    iconHtml =
      '<i class="fa-solid fa-circle-check" style="margin-right:8px;color:#6ee7b7;"></i>';
  }

  toast.style.background = bg;
  toast.style.border = `1.5px solid ${borderColor}`;
  toast.style.zIndex = "9999999";
  toast.innerHTML = `${iconHtml}<span>${message}</span>`;
  toast.classList.add("show");

  if (window._toastTimeout) {
    clearTimeout(window._toastTimeout);
  }

  window._toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, duration);
}
window.showToast = showToast;

// Automatically load Location & GPS Modal module if not already loaded
(function loadLocationModule() {
  if (
    typeof window.ArshithLocation !== "undefined" ||
    document.getElementById("arshithLocationScript")
  )
    return;
  const script = document.createElement("script");
  script.id = "arshithLocationScript";
  const allScripts = document.getElementsByTagName("script");
  let base = "";
  for (let s of allScripts) {
    if (s.src && s.src.includes("script.js")) {
      base = s.src.replace(/script\.js.*$/, "");
      break;
    }
  }
  script.src = (base || "assets/js/") + "locationModal.js?v=1.0";
  script.defer = true;
  document.head.appendChild(script);
})();

document.addEventListener("DOMContentLoaded", () => {
  // 1. Mobile Menu Drawer Navigation
  const mobileMenuBtn = document.querySelector(".mobile-menu-btn");
  const mobileDrawer = document.getElementById("mobileDrawer");
  const drawerCloseBtn = document.querySelector(".drawer-close-btn");
  const drawerOverlay = document.getElementById("drawerOverlay");

  function toggleDrawer(open) {
    if (!mobileDrawer || !drawerOverlay) return;
    const phase1 = mobileDrawer.classList.contains("header-phase1-drawer");
    if (phase1) {
      mobileDrawer.inert = !open;
      mobileDrawer.setAttribute("aria-hidden", String(!open));
      mobileMenuBtn?.setAttribute("aria-expanded", String(open));
    }
    if (open) {
      mobileDrawer.classList.add("open");
      drawerOverlay.classList.add("open");
      document.body.style.overflow = "hidden"; // Disable scroll behind
    } else {
      mobileDrawer.classList.remove("open");
      drawerOverlay.classList.remove("open");
      document.body.style.overflow = ""; // Restore scroll
    }
    if (phase1) {
      if (open)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (mobileDrawer.classList.contains("open"))
              mobileDrawer.querySelector(".drawer-close-btn")?.focus();
          }),
        );
      else mobileMenuBtn?.focus({ preventScroll: true });
    }
  }
  window.toggleMobileDrawer = toggleDrawer;

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener("click", () => toggleDrawer(true));
  }
  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener("click", () => toggleDrawer(false));
  }
  if (drawerOverlay) {
    drawerOverlay.addEventListener("click", () => toggleDrawer(false));
  }

  // Dedicated Mobile Search Bar (Row 2, Blinkit/Instamart style - never overlaps logo) & Wishlist Guardian
  function ensureHeaderWishlist() {
    const headerActions = document.querySelector(".header-actions");
    if (!headerActions) return;
    let wishlistBtn =
      headerActions.querySelector(".wishlist-btn") ||
      document.querySelector(".header-phase1-drawer .wishlist-btn");
    if (!wishlistBtn) {
      wishlistBtn = document.createElement("a");
      wishlistBtn.href = "javascript:void(0)";
      wishlistBtn.className = "action-btn wishlist-btn";
      wishlistBtn.title = "Wishlist";
      wishlistBtn.setAttribute(
        "onclick",
        "if(typeof openWishlistModal==='function'){openWishlistModal();}else{window.location.href='/#wishlist';}",
      );
      wishlistBtn.innerHTML = `
                <svg class="icon icon-heart" width="20" height="20" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                <span class="wishlist-count" id="headerWishlistCount" style="display: none;">0</span>
            `;
      const cartBtn = headerActions.querySelector(".cart-btn");
      if (cartBtn) {
        headerActions.insertBefore(wishlistBtn, cartBtn);
      } else {
        headerActions.appendChild(wishlistBtn);
      }
    }
    if (typeof updateWishlistBadgeCount === "function") {
      updateWishlistBadgeCount();
    }
  }

  function setupMobileHeaderSearch() {
    // 1. Clean up any obsolete inline search button that overlapped the logo
    const oldWrap = document.getElementById("mobileHeaderSearchWrap");
    if (oldWrap) oldWrap.remove();

    const headerContainer = document.querySelector(".header-container");
    if (!headerContainer) return;

    // 2. Ensure Wishlist button is present in header actions first
    ensureHeaderWishlist();

    // 3. Ensure Search Icon button is present in header actions directly beside Wishlist button
    const headerActions = document.querySelector(".header-actions");
    if (headerActions) {
      let searchToggleBtn = headerActions.querySelector(
        ".mobile-search-toggle-btn",
      );
      if (!searchToggleBtn) {
        searchToggleBtn = document.createElement("a");
        searchToggleBtn.href = "javascript:void(0)";
        searchToggleBtn.className = "action-btn mobile-search-toggle-btn";
        searchToggleBtn.id = "mobileSearchToggleBtn";
        searchToggleBtn.title = "Search Products";
        searchToggleBtn.setAttribute("aria-label", "Search");
        searchToggleBtn.innerHTML = `
                    <svg class="icon icon-search" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                `;
        const wishlistBtn = headerActions.querySelector(".wishlist-btn");
        if (wishlistBtn) {
          headerActions.insertBefore(searchToggleBtn, wishlistBtn);
        } else {
          const cartBtn = headerActions.querySelector(".cart-btn");
          if (cartBtn) {
            headerActions.insertBefore(searchToggleBtn, cartBtn);
          } else {
            headerActions.appendChild(searchToggleBtn);
          }
        }
      }

      searchToggleBtn.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.toggleMobileSearch === "function") {
          window.toggleMobileSearch();
        }
      };
    }

    // 4. Ensure Row 2 Dedicated Full-Width Mobile Search Bar exists (hidden by default)
    let expandBar = document.getElementById("mobileSearchExpandBar");
    const pathname = window.location.pathname.toLowerCase();
    let act = "pages/collections.html";
    if (
      pathname.includes("/pages/categories/") ||
      pathname.includes("/pages/policies/") ||
      pathname.includes("/pages/auth/")
    ) {
      act = "../collections.html";
    } else if (pathname.includes("/pages/")) {
      act = "collections.html";
    }

    if (!expandBar) {
      expandBar = document.createElement("div");
      expandBar.className = "mobile-search-expand-bar mobile-search-row";
      expandBar.id = "mobileSearchExpandBar";
      expandBar.innerHTML = `
                <form class="mobile-search-form" action="${act}" method="get">
                    <svg class="icon icon-search" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" id="mobileSearchInput" name="q" placeholder="Search fresh oils, powders, dry fruits..." autocomplete="off">
                    <button type="submit" class="mobile-search-submit-btn">Search</button>
                    <button type="button" class="mobile-search-close-btn" id="mobileSearchCloseBtn" aria-label="Close search">&times;</button>
                </form>
            `;
      headerContainer.appendChild(expandBar);
    } else {
      expandBar.classList.add("mobile-search-row");
      const form = expandBar.querySelector("form");
      if (form && !form.getAttribute("action")) {
        form.setAttribute("action", act);
      }
      if (!expandBar.querySelector("#mobileSearchCloseBtn") && form) {
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "mobile-search-close-btn";
        closeBtn.id = "mobileSearchCloseBtn";
        closeBtn.setAttribute("aria-label", "Close search");
        closeBtn.innerHTML = "&times;";
        form.appendChild(closeBtn);
      }
    }

    const closeBtn = document.getElementById("mobileSearchCloseBtn");
    if (closeBtn) {
      closeBtn.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.toggleMobileSearch === "function") {
          window.toggleMobileSearch(false);
        }
      };
    }

    // 5. Define global toggle function
    window.toggleMobileSearch = function (forceOpen) {
      const bar = document.getElementById("mobileSearchExpandBar");
      const toggleBtn = document.getElementById("mobileSearchToggleBtn");
      if (!bar) return;
      const willOpen =
        forceOpen !== undefined ? forceOpen : !bar.classList.contains("active");
      if (willOpen) {
        bar.classList.add("active");
        if (toggleBtn) { toggleBtn.classList.add("active"); toggleBtn.setAttribute("aria-expanded", "true"); }
        const input = bar.querySelector(
          "#mobileSearchInput, input[type='text']",
        );
        if (input) {
          setTimeout(() => input.focus(), 60);
          if (typeof window.triggerSearchSuggestions === "function") {
            window.triggerSearchSuggestions(input);
          }
        }
      } else {
        bar.classList.remove("active");
        if (toggleBtn) { toggleBtn.classList.remove("active"); toggleBtn.setAttribute("aria-expanded", "false"); }
        const dropdown = bar.querySelector(".search-suggestions-dropdown");
        if (dropdown) dropdown.classList.remove("active");
      }
    };

    // 6. Outside click to dismiss mobile search
    if (!window._mobileSearchGlobalBound) {
      window._mobileSearchGlobalBound = true;
      document.addEventListener("click", (e) => {
        const bar = document.getElementById("mobileSearchExpandBar");
        const toggleBtn = document.getElementById("mobileSearchToggleBtn");
        if (!bar || !bar.classList.contains("active")) return;
        if (
          !bar.contains(e.target) &&
          (!toggleBtn || !toggleBtn.contains(e.target))
        ) {
          if (typeof window.toggleMobileSearch === "function") {
            window.toggleMobileSearch(false);
          }
        }
      });
    }

    // 7. Ensure autocomplete is initialized on mobile input
    if (typeof initLiveSearchAutocomplete === "function") {
      initLiveSearchAutocomplete();
    }
  }
  setupMobileHeaderSearch();

  // Drawer submenu dropdown toggle
  const submenuToggle = document.querySelector(".submenu-toggle");
  if (submenuToggle) {
    submenuToggle.addEventListener("click", (e) => {
      e.preventDefault();
      const submenu = submenuToggle.nextElementSibling;
      if (submenu) {
        submenu.classList.toggle("show");
        submenuToggle.querySelector(".arrow-down").style.transform =
          submenu.classList.contains("show") ? "rotate(180deg)" : "";
      }
    });
  }

  // Dynamic Main Website Category & Subcategory Synchronization from MongoDB /api/collections
  async function syncMainWebsiteCategories() {
    const apiHost = window.storeApiOrigin;
    try {
      const res = await window.fetchStoreApi(`${apiHost}/api/collections`);
      if (!res.ok) return;
      const collections = window.resolveApiImages(await res.json());
      if (!Array.isArray(collections) || collections.length === 0) return;

      const pathname = window.location.pathname.toLowerCase();
      const inCategoriesDir = pathname.includes("/pages/categories/");
      const inPagesDir = pathname.includes("/pages/");

      let pagePrefix = "pages/";
      if (inCategoriesDir) pagePrefix = "../";
      else if (inPagesDir) pagePrefix = "";

      // 1. Synchronize Dropdown Menus in Navigation Header
      const dropdownMenus = document.querySelectorAll(
        ".dropdown-menu, .drawer-submenu",
      );
      dropdownMenus.forEach((menu) => {
        const allProductsItem = `<li><a href="${pagePrefix}collections.html?category=all" style="font-weight: 700; color: #0f7139;">All Products</a></li>`;
        menu.innerHTML =
          allProductsItem +
          collections
            .map((col) => {
              const slug =
                col.slug || col.title.toLowerCase().replace(/\s+/g, "-");
              let link = `${pagePrefix}collections.html?category=${encodeURIComponent(slug)}`;
              if (slug === "pickles")
                link = `${pagePrefix}categories/pickles.html`;
              else if (slug === "oils-natural-extracts" || slug === "oils")
                link = `${pagePrefix}categories/oils-natural-extracts.html`;
              else if (slug === "dry-fruits-nuts" || slug === "dry-fruits")
                link = `${pagePrefix}categories/dry-fruits-nuts.html`;
              else if (slug === "seeds" || slug === "dry-seeds")
                link = `${pagePrefix}categories/dry-seeds.html`;
              else if (slug === "ghee-honey" || slug === "ghee-and-honey")
                link = `${pagePrefix}categories/ghee-and-honey.html`;
              else if (slug === "cooking-essentials")
                link = `${pagePrefix}categories/cooking-essentials.html`;
              else if (
                slug === "powders-masalas" ||
                slug === "spice-powders-podulu"
              )
                link = `${pagePrefix}categories/spice-powders-podulu.html`;

              const subs = Array.isArray(col.subcategories)
                ? col.subcategories
                : [];
              if (subs.length > 0) {
                const subLinks = subs
                  .map(
                    (s) =>
                      `<li><a href="${pagePrefix}collections.html?category=${encodeURIComponent(slug)}&sub=${encodeURIComponent(s)}">${s}</a></li>`,
                  )
                  .join("");
                return `
                            <li class="has-sub-item" style="position:relative;">
                                <a href="${link}" style="display:flex; justify-content:space-between; align-items:center;">
                                    <span>${col.title}</span>
                                    <span style="font-size:10px; margin-left:6px; opacity:0.7;">▸</span>
                                </a>
                                <ul class="nested-sub-menu">${subLinks}</ul>
                            </li>
                        `;
              }
              return `<li><a href="${link}">${col.title}</a></li>`;
            })
            .join("");
      });

      // 2. Update Circle Nav Row on collections & category pages if present
      const circleRow = document.querySelector(".category-circle-row");
      if (circleRow) {
        const urlParams = new URLSearchParams(window.location.search);
        const activeCat =
          urlParams.get("category") || urlParams.get("cat") || "";

        let circleHtml = `
                    <a href="${pagePrefix}collections.html?category=all" class="category-circle-item ${(!activeCat || activeCat === "all") && !inCategoriesDir ? "active" : ""}">
                        <div class="circle-img-wrap"><img src="https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/groceries_200x200_crop_center.jpg?v=1746965740" alt="All Products"></div>
                        <span class="circle-title">All Products</span>
                    </a>
                `;

        collections.forEach((col) => {
          const slug = col.slug || col.title.toLowerCase().replace(/\s+/g, "-");
          let link = `${pagePrefix}collections.html?category=${encodeURIComponent(slug)}`;
          if (slug === "pickles") link = `${pagePrefix}categories/pickles.html`;
          else if (slug === "oils-natural-extracts" || slug === "oils")
            link = `${pagePrefix}categories/oils-natural-extracts.html`;
          else if (slug === "dry-fruits-nuts" || slug === "dry-fruits")
            link = `${pagePrefix}categories/dry-fruits-nuts.html`;
          else if (slug === "seeds" || slug === "dry-seeds")
            link = `${pagePrefix}categories/dry-seeds.html`;
          else if (slug === "ghee-honey" || slug === "ghee-and-honey")
            link = `${pagePrefix}categories/ghee-and-honey.html`;
          else if (slug === "cooking-essentials")
            link = `${pagePrefix}categories/cooking-essentials.html`;
          else if (
            slug === "powders-masalas" ||
            slug === "spice-powders-podulu"
          )
            link = `${pagePrefix}categories/spice-powders-podulu.html`;

          const isActive =
            (activeCat &&
              (activeCat.toLowerCase() === slug ||
                activeCat.toLowerCase() === col.title.toLowerCase())) ||
            pathname.includes(slug);
          const img =
            col.image ||
            "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/groceries_200x200_crop_center.jpg?v=1746965740";

          circleHtml += `
                        <a href="${link}" class="category-circle-item ${isActive ? "active" : ""}">
                            <div class="circle-img-wrap"><img src="${img}" alt="${col.title}"></div>
                            <span class="circle-title">${col.title}</span>
                        </a>
                    `;
        });

        circleRow.innerHTML = circleHtml;
        circleRow.scrollLeft = 0;
        requestAnimationFrame(() => {
          circleRow.scrollLeft = 0;
        });
        setTimeout(() => {
          circleRow.scrollLeft = 0;
        }, 60);

        const parentNav = circleRow.closest(".collections-top-nav-bar");
        if (parentNav) {
          parentNav.style.position = "relative";
          if (!parentNav.querySelector(".slider-arrow.prev")) {
            const prevBtn = document.createElement("button");
            prevBtn.type = "button";
            prevBtn.className = "slider-arrow category-arrow prev";
            prevBtn.setAttribute("aria-label", "Scroll left");
            prevBtn.innerHTML = "&#8249;";
            parentNav.insertBefore(prevBtn, circleRow);
          }
          if (!parentNav.querySelector(".slider-arrow.next")) {
            const nextBtn = document.createElement("button");
            nextBtn.type = "button";
            nextBtn.className = "slider-arrow category-arrow next";
            nextBtn.setAttribute("aria-label", "Scroll right");
            nextBtn.innerHTML = "&#8250;";
            parentNav.appendChild(nextBtn);
          }
        }
      }

      // Subcategory pills removed per user request
      const existingPills = document.getElementById("subcategoryPillsRow");
      if (existingPills) existingPills.remove();
    } catch (e) {
      console.error("Failed to sync main website categories:", e);
    }
  }

  syncMainWebsiteCategories();

  // 2. Instamart-Style Hero Banner Carousel
  const instamartTrack = document.getElementById("instamartTrack");
  const instamartPrevBtn = document.getElementById("instamartPrevBtn");
  const instamartNextBtn = document.getElementById("instamartNextBtn");
  const instamartPillCounter = document.getElementById("instamartPillCounter");

  if (instamartTrack) {
    let cards = [];
    let totalCards = 0;
    const referenceDots = document.getElementById("referenceCarouselDots");
    function readSlides() {
      cards = instamartTrack.querySelectorAll(".instamart-banner-card");
      totalCards = cards.length;
      if (!referenceDots) return;
      referenceDots.replaceChildren();
      cards.forEach((card, index) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "reference-carousel-dot";
        dot.setAttribute("aria-label", "Show slide " + (index + 1));
        dot.addEventListener("click", () => {
          interactionUntil = Date.now() + 9000;
          instamartTrack.scrollTo({ left: card.offsetLeft - cards[0].offsetLeft, behavior: "smooth" });
        });
        referenceDots.appendChild(dot);
      });
    }
    readSlides();
    let isHovered = false;
    let interactionUntil = 0;
    // Puts the owner's live banner first without moving a customer who is already swiping.
    window.addHeroSlide = (slide) => {
      const position = instamartTrack.scrollLeft;
      instamartTrack.prepend(slide);
      readSlides();
      if (position > 10 && cards[1]) {
        instamartTrack.scrollTo({ left: position + cards[1].offsetLeft - cards[0].offsetLeft, behavior: "instant" });
      }
      updateCounter();
    };
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    ["pointerdown", "pointermove", "touchstart", "wheel", "focusin"].forEach(
      (type) =>
        instamartTrack.addEventListener(
          type,
          () => {
            interactionUntil = Date.now() + 9000;
          },
          { passive: true },
        ),
    );

    function updateCounter() {
      if (!instamartPillCounter || totalCards === 0) return;
      const scrollLeft = instamartTrack.scrollLeft;
      const firstCard = cards[0];
      const cardWidth = firstCard
        ? firstCard.offsetWidth +
          (parseFloat(getComputedStyle(instamartTrack).columnGap) || 0)
        : 340;
      const currentIndex = Math.min(
        totalCards,
        Math.max(1, Math.round(scrollLeft / cardWidth) + 1),
      );
      instamartPillCounter.textContent = `${currentIndex} / ${totalCards}`;
      if (referenceDots) Array.from(referenceDots.children).forEach((dot, index) => {
        dot.classList.toggle("active", index === currentIndex - 1);
        dot.setAttribute("aria-current", index === currentIndex - 1 ? "true" : "false");
      });
    }

    instamartTrack.addEventListener("scroll", updateCounter, { passive: true });
    updateCounter();

    function scrollInstamart(direction) {
      const firstCard = cards[0];
      const cardWidth = firstCard
        ? firstCard.offsetWidth +
          (parseFloat(getComputedStyle(instamartTrack).columnGap) || 0)
        : 340;
      const maxScroll = instamartTrack.scrollWidth - instamartTrack.clientWidth;

      if (direction > 0 && instamartTrack.scrollLeft >= maxScroll - 10) {
        instamartTrack.scrollTo({ left: 0, behavior: "smooth" });
      } else if (direction < 0 && instamartTrack.scrollLeft <= 10) {
        instamartTrack.scrollTo({ left: maxScroll, behavior: "smooth" });
      } else {
        instamartTrack.scrollBy({
          left: direction * cardWidth,
          behavior: "smooth",
        });
      }
    }

    if (instamartPrevBtn) {
      instamartPrevBtn.addEventListener("click", (e) => {
        e.preventDefault();
        scrollInstamart(-1);
      });
    }

    if (instamartNextBtn) {
      instamartNextBtn.addEventListener("click", (e) => {
        e.preventDefault();
        scrollInstamart(1);
      });
    }

    // Auto slide every 4.5 seconds when not hovered
    if (instamartTrack.parentElement) {
      instamartTrack.parentElement.addEventListener(
        "mouseenter",
        () => (isHovered = true),
      );
      instamartTrack.parentElement.addEventListener(
        "mouseleave",
        () => (isHovered = false),
      );
    }

    setInterval(() => {
      if (
        !isHovered &&
        !reducedMotion.matches &&
        Date.now() > interactionUntil &&
        !instamartTrack.contains(document.activeElement) &&
        document.visibilityState === "visible"
      ) {
        scrollInstamart(1);
      }
    }, 4500);

    updateCounter();
  }

  // 3. Product Shelves Slider Buttons
  const sliders = document.querySelectorAll(".product-slider-wrapper");
  sliders.forEach((slider) => {
    const grid = slider.querySelector(".products-grid");
    const prevArrow = slider.querySelector(".slider-arrow.prev");
    const nextArrow = slider.querySelector(".slider-arrow.next");

    if (grid && prevArrow && nextArrow) {
      const getScrollAmount = () => {
        // Scroll roughly by one card width
        const card = grid.querySelector(".product-card");
        return card ? card.offsetWidth + 24 : 300;
      };

      prevArrow.addEventListener("click", () => {
        grid.scrollBy({ left: -getScrollAmount(), behavior: "smooth" });
      });

      nextArrow.addEventListener("click", () => {
        grid.scrollBy({ left: getScrollAmount(), behavior: "smooth" });
      });

      // Toggle arrow visibility depending on scroll position
      const toggleArrows = () => {
        const isScrollable = grid.scrollWidth > grid.clientWidth;
        if (!isScrollable) {
          prevArrow.style.display = "none";
          nextArrow.style.display = "none";
          return;
        }
        prevArrow.style.display = grid.scrollLeft <= 10 ? "none" : "flex";
        nextArrow.style.display =
          grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 10
            ? "none"
            : "flex";
      };

      grid.addEventListener("scroll", toggleArrows);
      window.addEventListener("resize", toggleArrows);
      // Initial check
      setTimeout(toggleArrows, 500);
    }
  });

  // 4. FAQ Accordion Section
  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach((item) => {
    const question = item.querySelector(".faq-question");
    const toggle = question.querySelector("span");

    question.addEventListener("click", () => {
      const isActive = item.classList.contains("active");

      // Close all items
      faqItems.forEach((i) => {
        i.classList.remove("active");
        const span = i.querySelector(".faq-question span");
        if (span) span.textContent = "+";
      });

      // Open current if it was not active
      if (!isActive) {
        item.classList.add("active");
        if (toggle) toggle.textContent = "−";
      }
    });
  });

  // 5. Mobile Footer Menu Accordions
  const footerButtons = document.querySelectorAll(".footer-accordion-btn");
  const footerListsFold = window.matchMedia("(max-width:767px), (max-width:991px) and (max-height:500px) and (orientation:landscape)");
  footerButtons.forEach((btn) => {
    const linksList = btn.nextElementSibling;
    const arrow = btn.querySelector(".footer-arrow");
    if (!arrow || !linksList) return; // "Need help?" is only a heading
    const toggle = () => {
      if (!footerListsFold.matches) return;
      const open = linksList.classList.toggle("show");
      arrow.textContent = open ? "−" : "+";
      btn.setAttribute("aria-expanded", String(open));
    };
    const describe = () => {
      if (footerListsFold.matches) {
        btn.setAttribute("role", "button");
        btn.tabIndex = 0;
        btn.setAttribute("aria-expanded", String(linksList.classList.contains("show")));
      } else ["role", "tabindex", "aria-expanded"].forEach((name) => btn.removeAttribute(name));
    };
    describe();
    footerListsFold.addEventListener("change", describe);
    btn.addEventListener("click", toggle);
    btn.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(); }
    });
  });

  // 6. Interactive add-to-cart feedback for static cards
  const addToCartBtns = document.querySelectorAll(".add-to-cart-btn");
  addToCartBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const onclickAttr = btn.getAttribute("onclick") || "";
      if (onclickAttr.includes("addToStoreCart")) {
        // Handled directly by inline onclick attribute - avoid double invocation
        return;
      }
      const card = btn.closest(
        ".product-card, .af-product-card, .collection-product-card, .product-detail-info",
      );
      if (card) {
        let info = parseAddToCartArgs(btn) || parseAddToCartArgs(card);
        let id = info
          ? info.id
          : card.getAttribute("data-product-id") || String(Date.now());
        let name = info ? info.name : "Arshith Fresh Product";
        let price = info ? info.price : 59;
        let image = info ? info.image : "";

        if (!info) {
          const titleElem = card.querySelector(
            ".product-title, .card__heading, h1, h3, h4",
          );
          if (titleElem) name = titleElem.textContent.trim();

          const salePriceElem = card.querySelector(
            ".sale-price, .price, .product-price",
          );
          if (salePriceElem) {
            const priceText = salePriceElem.textContent;
            price = parseFloat(priceText.replace(/[^0-9.]/g, "")) || price;
          }

          const imgElem = card.querySelector("img");
          if (imgElem) image = imgElem.src;
        }

        if (typeof addToStoreCart === "function") {
          addToStoreCart(id, name, price, image, 1);
        }
      } else if (typeof updateCartCountBadge === "function") {
        updateCartCountBadge();
      }
    });
  });

  // 7. Interactive Filter Accordions (Expand/Collapse on click & Live Filtering)
  const filterMainTitles = document.querySelectorAll(".filter-main-title");
  filterMainTitles.forEach((title) => {
    if (!title.querySelector(".filter-toggle-icon")) {
      const icon = document.createElement("span");
      icon.className = "filter-toggle-icon";
      icon.innerHTML = "▼";
      title.appendChild(icon);
    }
    title.addEventListener("click", () => {
      const pane = title.closest(".sidebar-filter-pane");
      if (pane) {
        pane.classList.toggle("is-expanded");
      }
    });
  });

  const filterHeaders = document.querySelectorAll(".filter-accordion-header");
  filterHeaders.forEach((header) => {
    header.addEventListener("click", () => {
      const item = header.closest(".filter-accordion-item");
      if (item) {
        item.classList.toggle("open");
      }
    });
  });

  // Make default first 2 filter items open by default
  const filterItems = document.querySelectorAll(".filter-accordion-item");
  if (filterItems.length > 0) {
    filterItems[0].classList.add("open");
    if (filterItems[1]) filterItems[1].classList.add("open");
  }

  // 8. Don't Miss Out newsletter popup closable
  const dontMissOutPopup = document.getElementById("dontMissOutPopup");
  const closePopupBtn = document.getElementById("closePopupBtn");
  if (dontMissOutPopup && closePopupBtn) {
    closePopupBtn.addEventListener("click", () => {
      dontMissOutPopup.classList.add("hidden");
    });
  }

  // 8. Collection Banner Sliders (Autoplay, Touch Swipe, Smooth Animation, Indicators)
  function initCollectionSliders() {
    const wrappers = document.querySelectorAll(
      ".collection-banner-slider-wrapper",
    );
    wrappers.forEach((wrapper) => {
      const track = wrapper.querySelector(".collection-slider-track");
      if (!track) return;

      const slides = wrapper.querySelectorAll(".collection-slide");
      if (slides.length === 0) return;

      const prevBtn = wrapper.querySelector(".collection-slider-arrow.prev");
      const nextBtn = wrapper.querySelector(".collection-slider-arrow.next");

      // Create or locate dots container
      let dotsContainer = wrapper.querySelector(".collection-slider-dots");
      if (!dotsContainer && slides.length > 1) {
        dotsContainer = document.createElement("div");
        dotsContainer.className = "collection-slider-dots";
        wrapper.appendChild(dotsContainer);
      }

      if (dotsContainer) {
        dotsContainer.innerHTML = "";
        slides.forEach((_, i) => {
          const dot = document.createElement("span");
          dot.className = `dot ${i === 0 ? "active" : ""}`;
          dot.setAttribute("data-slide", i);
          dotsContainer.appendChild(dot);
        });
      }

      let currentIndex = 0;
      let slideTimer = null;

      function updateSlide(index) {
        currentIndex = (index + slides.length) % slides.length;
        track.style.transform = `translateX(-${currentIndex * 100}%)`;
        if (dotsContainer) {
          const dots = dotsContainer.querySelectorAll(".dot");
          dots.forEach((dot, i) => {
            dot.classList.toggle("active", i === currentIndex);
          });
        }
      }

      function startTimer() {
        if (slides.length <= 1) return;
        stopTimer();
        slideTimer = setInterval(() => {
          updateSlide(currentIndex + 1);
        }, 4500);
      }

      function stopTimer() {
        if (slideTimer) clearInterval(slideTimer);
      }

      if (prevBtn) {
        prevBtn.addEventListener("click", (e) => {
          e.preventDefault();
          updateSlide(currentIndex - 1);
          startTimer();
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener("click", (e) => {
          e.preventDefault();
          updateSlide(currentIndex + 1);
          startTimer();
        });
      }

      if (dotsContainer) {
        dotsContainer.addEventListener("click", (e) => {
          if (e.target.classList.contains("dot")) {
            const targetIdx = parseInt(e.target.getAttribute("data-slide"));
            if (!isNaN(targetIdx)) {
              updateSlide(targetIdx);
              startTimer();
            }
          }
        });
      }

      // Touch Swipe Support
      let startX = 0;
      wrapper.addEventListener(
        "touchstart",
        (e) => {
          startX = e.changedTouches[0].clientX;
          stopTimer();
        },
        { passive: true },
      );

      wrapper.addEventListener(
        "touchend",
        (e) => {
          const dist = e.changedTouches[0].clientX - startX;
          if (Math.abs(dist) > 35) {
            if (dist < 0) {
              updateSlide(currentIndex + 1);
            } else {
              updateSlide(currentIndex - 1);
            }
          }
          startTimer();
        },
        { passive: true },
      );

      wrapper.addEventListener("mouseenter", stopTimer);
      wrapper.addEventListener("mouseleave", startTimer);

      updateSlide(0);
      startTimer();
    });
  }
  initCollectionSliders();

  const FALLBACK_STOREFRONT_PRODUCTS = [
    {
      _id: "groundnut-oil-premium",
      id: "groundnut-oil-premium",
      handle: "groundnut-oil-premium",
      name: "Groundnut Oil (Premium Quality)",
      title: "Groundnut Oil (Premium Quality)",
      category: "Oils",
      price: 399,
      originalPrice: 512,
      unit: "1 L",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533",
      description:
        "100% Pure & authentic Groundnut Oil (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533",
        "/assets/images/products/groundnut_oil_pouring.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.42_PM_1_3752719d-4e83-4d00-a8be-0c4d13076c23.jpg?v=1757334051&width=533",
        "/assets/images/products/groundnut_oil_pouring.jpg",
      ],
    },
    {
      _id: "sunflower-oil-premium",
      id: "sunflower-oil-premium",
      handle: "sunflower-oil-premium",
      name: "Sunflower Oil (Premium Quality)",
      title: "Sunflower Oil (Premium Quality)",
      category: "Oils",
      price: 559,
      originalPrice: 699,
      unit: "1 L",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533",
      description:
        "100% Pure & authentic Sunflower Oil (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533",
        "/assets/images/products/sunflower_oil_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-28_at_4.14.16_PM_1_ee159cd3-c09a-443d-a28c-6c4b116ce904.jpg?v=1757334052&width=533",
        "/assets/images/products/sunflower_oil_bowl.jpg",
      ],
    },
    {
      _id: "sesame-oil-premium",
      id: "sesame-oil-premium",
      handle: "sesame-oil-premium",
      name: "Sesame Oil (Premium Quality)",
      title: "Sesame Oil (Premium Quality)",
      category: "Oils",
      price: 115,
      originalPrice: 147,
      unit: "250 ml",
      image: "/assets/images/products/sesame_oil_250ml.jpg",
      hoverImage: "/assets/images/products/sesame_oil_500ml.jpg",
      description:
        "100% Pure & authentic Sesame Oil (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/sesame_oil_250ml.jpg",
        "/assets/images/products/sesame_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.00.57_PM_64984681-9604-4e2d-9310-2e3b9187bec1.jpg?v=1757334050&width=533",
        "/assets/images/products/sesame_oil_bowl.jpg",
      ],
      imageUrls: [
        "/assets/images/products/sesame_oil_250ml.jpg",
        "/assets/images/products/sesame_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.00.57_PM_64984681-9604-4e2d-9310-2e3b9187bec1.jpg?v=1757334050&width=533",
        "/assets/images/products/sesame_oil_bowl.jpg",
      ],
    },
    {
      _id: "castor-oil-premium",
      id: "castor-oil-premium",
      handle: "castor-oil-premium",
      name: "Castor Oil (Premium Quality)",
      title: "Castor Oil (Premium Quality)",
      category: "Oils",
      price: 112,
      originalPrice: 147,
      unit: "250 ml",
      image: "/assets/images/products/castor_oil_250ml.png",
      hoverImage: "/assets/images/products/castor_oil_comparison.jpg",
      description:
        "100% Pure & authentic Castor Oil (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/castor_oil_250ml.png",
        "/assets/images/products/castor_oil_comparison.jpg",
        "/assets/images/products/castor_oil_benefits.jpg",
      ],
      imageUrls: [
        "/assets/images/products/castor_oil_250ml.png",
        "/assets/images/products/castor_oil_comparison.jpg",
        "/assets/images/products/castor_oil_benefits.jpg",
      ],
    },
    {
      _id: "coconut-oil-premium",
      id: "coconut-oil-premium",
      handle: "coconut-oil-premium",
      name: "Coconut Oil (Premium Quality)",
      title: "Coconut Oil (Premium Quality)",
      category: "Oils",
      price: 174,
      originalPrice: 223,
      unit: "250 ml",
      image: "/assets/images/products/coconut_oil_250ml.jpg",
      hoverImage: "/assets/images/products/coconut_oil_500ml.jpg",
      description:
        "100% Pure & authentic Coconut Oil (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/coconut_oil_250ml.jpg",
        "/assets/images/products/coconut_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.41_PM_887d3105-a7d1-45a3-b1b0-e0054291d902.jpg?v=1757334050&width=533",
        "/assets/images/products/coconut_oil_bowl.jpg",
      ],
      imageUrls: [
        "/assets/images/products/coconut_oil_250ml.jpg",
        "/assets/images/products/coconut_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.41_PM_887d3105-a7d1-45a3-b1b0-e0054291d902.jpg?v=1757334050&width=533",
        "/assets/images/products/coconut_oil_bowl.jpg",
      ],
    },
    {
      _id: "pure-cow-ghee-premium",
      id: "pure-cow-ghee-premium",
      handle: "pure-cow-ghee-premium",
      name: "Pure Cow Ghee (Premium Quality)",
      title: "Pure Cow Ghee (Premium Quality)",
      category: "Ghee and Honey",
      price: 562,
      originalPrice: 721,
      unit: "250 gram",
      image: "/assets/images/products/cow_ghee_front.jpg",
      hoverImage: "/assets/images/products/cow_ghee_back.jpg",
      description:
        "100% Pure & authentic Pure Cow Ghee (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/cow_ghee_front.jpg",
        "/assets/images/products/cow_ghee_back.jpg",
      ],
      imageUrls: [
        "/assets/images/products/cow_ghee_front.jpg",
        "/assets/images/products/cow_ghee_back.jpg",
      ],
    },
    {
      _id: "pure-buffalo-ghee-premium",
      id: "pure-buffalo-ghee-premium",
      handle: "pure-buffalo-ghee-premium",
      name: "Pure Buffalo Ghee (Premium Quality)",
      title: "Pure Buffalo Ghee (Premium Quality)",
      category: "Ghee and Honey",
      price: 612,
      originalPrice: 785,
      unit: "250 gram",
      image: "/assets/images/products/buffalo_ghee_front.jpg",
      hoverImage: "/assets/images/products/buffalo_ghee_back.jpg",
      description:
        "100% Pure & authentic Pure Buffalo Ghee (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/buffalo_ghee_front.jpg",
        "/assets/images/products/buffalo_ghee_back.jpg",
        "/assets/images/products/buffalo_ghee_bowl.jpg",
      ],
      imageUrls: [
        "/assets/images/products/buffalo_ghee_front.jpg",
        "/assets/images/products/buffalo_ghee_back.jpg",
        "/assets/images/products/buffalo_ghee_bowl.jpg",
      ],
    },
    {
      _id: "natural-honey-premium",
      id: "natural-honey-premium",
      handle: "natural-honey-premium",
      name: "Pure Natural Honey (Raw Wild Honey) (Premium Quality)",
      title: "Pure Natural Honey (Raw Wild Honey) (Premium Quality)",
      category: "Ghee and Honey",
      price: 162.5,
      originalPrice: 208.5,
      unit: "250 gram",
      image: "/assets/images/products/natural_honey_front.jpg",
      hoverImage: "/assets/images/products/natural_honey_back.jpg",
      description:
        "100% Pure & authentic Pure Natural Honey (Raw Wild Honey) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/natural_honey_front.jpg",
        "/assets/images/products/natural_honey_back.jpg",
      ],
      imageUrls: [
        "/assets/images/products/natural_honey_front.jpg",
        "/assets/images/products/natural_honey_back.jpg",
      ],
    },
    {
      _id: "cashew-nuts-premium",
      id: "cashew-nuts-premium",
      handle: "cashew-nuts-premium",
      name: "Cashew Nuts (Kaju) (Premium Quality)",
      title: "Cashew Nuts (Kaju) (Premium Quality)",
      category: "Dry Fruits",
      price: 329,
      originalPrice: 422,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533",
      description:
        "100% Pure & authentic Cashew Nuts (Kaju) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533",
        "/assets/images/products/cashews_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b703-43bd-ae6f-6bb812afa6ba.jpg?v=1757334003&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.45.20_AM_2927d0dd-ed7b-43f7-8eb3-0fa0fd2e9a33.jpg?v=1757334004&width=533",
        "/assets/images/products/cashews_bowl.jpg",
      ],
    },
    {
      _id: "almonds-premium",
      id: "almonds-premium",
      handle: "almonds-premium",
      name: "Almonds (Badam) (Premium Quality)",
      title: "Almonds (Badam) (Premium Quality)",
      category: "Dry Fruits",
      price: 285,
      originalPrice: 365,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533",
      description:
        "100% Pure & authentic Almonds (Badam) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533",
        "/assets/images/products/almonds_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.36_AM_e4a9990f-ccf1-4aa3-a944-45faa606db78.jpg?v=1757334003&width=533",
        "/assets/images/products/almonds_bowl.jpg",
      ],
    },
    {
      _id: "figsdry-anjeer-premium",
      id: "figsdry-anjeer-premium",
      handle: "figsdry-anjeer-premium",
      name: "Figs (Dry Anjeer) (Premium Quality)",
      title: "Figs (Dry Anjeer) (Premium Quality)",
      category: "Dry Fruits",
      price: 475,
      originalPrice: 609,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533",
      description:
        "100% Pure & authentic Figs (Dry Anjeer) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533",
        "/assets/images/products/figs_anjeer.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.33_AM_2_-_Copy_7c457949-8471-48e0-a565-df11eec16963.jpg?v=1757334000&width=533",
        "/assets/images/products/figs_anjeer.jpg",
      ],
    },
    {
      _id: "walnuts-premium",
      id: "walnuts-premium",
      handle: "walnuts-premium",
      name: "Walnuts (Akhrot) (Premium Quality)",
      title: "Walnuts (Akhrot) (Premium Quality)",
      category: "Dry Fruits",
      price: 389,
      originalPrice: 499,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
      description:
        "100% Pure & authentic Walnuts (Akhrot) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
        "/assets/images/products/walnuts_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.34_AM_bd399ac2-3177-4f8d-b549-0988071161ae.jpg?v=1757334002&width=533",
        "/assets/images/products/walnuts_bowl.jpg",
      ],
    },
    {
      _id: "pistachio-with-shell-premium-quality",
      id: "pistachio-with-shell-premium-quality",
      handle: "pistachio-with-shell-premium-quality",
      name: "Pistachio (With Shell) (Premium Quality)",
      title: "Pistachio (With Shell) (Premium Quality)",
      category: "Dry Fruits",
      price: 394,
      originalPrice: 505,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533",
      description:
        "100% Pure & authentic Pistachio (With Shell) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533",
        "/assets/images/products/pistachio_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_9.53.35_AM_2_-_Copy_6e558aaf-9cbf-4afa-bb29-1d03db66a34d.jpg?v=1757333991&width=533",
        "/assets/images/products/pistachio_bowl.jpg",
      ],
    },
    {
      _id: "raisins-premium",
      id: "raisins-premium",
      handle: "raisins-premium",
      name: "Raisins (Kishmish) (Premium Quality)",
      title: "Raisins (Kishmish) (Premium Quality)",
      category: "Dry Fruits",
      price: 188,
      originalPrice: 241,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
      description:
        "100% Pure & authentic Raisins (Kishmish) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
        "/assets/images/products/raisins_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-c407-433a-b6a9-1bdaf1c17e70.jpg?v=1757334001&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-03_at_4.21.41_PM_51b21c24-d44d-4a17-9cb4-9e8ce025d2e1.jpg?v=1757334001&width=533",
        "/assets/images/products/raisins_bowl.jpg",
      ],
    },
    {
      _id: "dates-khajoor-premium",
      id: "dates-khajoor-premium",
      handle: "dates-khajoor-premium",
      slug: "dates-khajoor-premium",
      aliases: ["dates-premium", "dates-khajoor"],
      name: "Dates (Khajoor) (Premium Quality)",
      title: "Dates (Khajoor) (Premium Quality)",
      category: "Dry Fruits",
      price: 256,
      originalPrice: 328,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
      description:
        "100% Pure & authentic Dates (Khajoor) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
        "/assets/images/products/dates_bowl.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-01_at_11.44.26_AM_ee10a09d-9a22-4116-ac94-d36c3e989f6e.jpg?v=1757333990&width=533",
        "/assets/images/products/dates_bowl.jpg",
      ],
    },
    {
      _id: "chilli-powder-softgrindingpremium",
      id: "chilli-powder-softgrindingpremium",
      handle: "chilli-powder-softgrindingpremium",
      name: "Chilli Powder (Soft Grinding) (Premium Quality)",
      title: "Chilli Powder (Soft Grinding) (Premium Quality)",
      category: "Powders & Masalas",
      price: 699,
      originalPrice: 896,
      unit: "1 kg",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
      description:
        "Authentic cold ground soft red chilli powder with vibrant color and pungent aroma freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 38,
      isFeatured: true,
      countInStock: 50,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
        "/assets/images/products/chilli_powder_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ChiliPowder1img_fcb89557-d7f7-4978-b739-055e63849348.jpg?v=1759208024",
        "/assets/images/products/chilli_powder_benefits.jpg",
      ],
    },
    {
      _id: "chana-dal-spice-powder-pappula-podi-premium",
      id: "chana-dal-spice-powder-pappula-podi-premium",
      handle: "chana-dal-spice-powder-pappula-podi-premium",
      name: "Chana Dal Spice Powder / Pappula Podi (Premium Quality)",
      title: "Chana Dal Spice Powder / Pappula Podi (Premium Quality)",
      category: "Spice Powders",
      price: 79,
      originalPrice: 101,
      unit: "100 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533",
      description:
        "100% Pure & authentic Chana Dal Spice Powder / Pappula Podi (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_c2bafc14-a54c-4d90-ad91-a96218301ccf.jpg?v=1757334045&width=533",
      ],
    },
    {
      _id: "kobbari-karam-podi-premium",
      id: "kobbari-karam-podi-premium",
      handle: "kobbari-karam-podi-premium",
      name: "Kobbari Karam Podi (Premium Quality)",
      title: "Kobbari Karam Podi (Premium Quality)",
      category: "Spice Powders",
      price: 79,
      originalPrice: 101,
      unit: "100 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533",
      description:
        "100% Pure & authentic Kobbari Karam Podi (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533",
        "/assets/images/products/kobbari_karam_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.38_PM_1_c7c68b45-ca76-4b30-b6dc-d9cc22cbfe3a.jpg?v=1757334044&width=533",
        "/assets/images/products/kobbari_karam_benefits.jpg",
      ],
    },
    {
      _id: "nalla-karam-podi-premium",
      id: "nalla-karam-podi-premium",
      handle: "nalla-karam-podi-premium",
      name: "Nalla Karam Podi (Premium Quality)",
      title: "Nalla Karam Podi (Premium Quality)",
      category: "Spice Powders",
      price: 79,
      originalPrice: 101,
      unit: "100 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
      description:
        "100% Pure & authentic Nalla Karam Podi (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
        "/assets/images/products/nalla_karam_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.11.37_PM_1_0fc408cf-b6bb-4f12-b4ef-41cfefa89e40.jpg?v=1757334045&width=533",
        "/assets/images/products/nalla_karam_benefits.jpg",
      ],
    },
    {
      _id: "garlic-powder-velluli-karam-podi-premium",
      id: "garlic-powder-velluli-karam-podi-premium",
      handle: "garlic-powder-velluli-karam-podi-premium",
      name: "Garlic Powder / Vellulli Karam Podi (Premium Quality)",
      title: "Garlic Powder / Vellulli Karam Podi (Premium Quality)",
      category: "Spice Powders",
      price: 79,
      originalPrice: 101,
      unit: "100 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
      hoverImage: "/assets/images/products/garlic_powder_back.jpg",
      description:
        "100% Pure & authentic Garlic Powder / Vellulli Karam Podi (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
        "/assets/images/products/garlic_powder_back.jpg",
        "/assets/images/products/vellulli_karam_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
        "/assets/images/products/garlic_powder_back.jpg",
        "/assets/images/products/vellulli_karam_benefits.jpg",
      ],
    },
    {
      _id: "karivepaku-karam-podi-premium",
      id: "karivepaku-karam-podi-premium",
      handle: "karivepaku-karam-podi-premium",
      name: "Karivepaku Karam Podi (Curry Leaves Karam) (Premium Quality)",
      title: "Karivepaku Karam Podi (Curry Leaves Karam) (Premium Quality)",
      category: "Spice Powders",
      price: 79,
      originalPrice: 101,
      unit: "100 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533",
      description:
        "100% Pure & authentic Karivepaku Karam Podi (Curry Leaves Karam) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533",
        "/assets/images/products/karivepaku_karam_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_445e71a6-1753-4790-b36c-6606bfbd7414.jpg?v=1757334043&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.44.36_AM_b473978a-44b3-4da2-a619-4863c0fc1e5b.jpg?v=1757334043&width=533",
        "/assets/images/products/karivepaku_karam_benefits.jpg",
      ],
    },
    {
      _id: "garam-masala-powder-premium",
      id: "garam-masala-powder-premium",
      handle: "garam-masala-powder-premium",
      name: "Garam Masala Powder (Premium Quality)",
      title: "Garam Masala Powder (Premium Quality)",
      category: "Powders & Masalas",
      price: 39,
      originalPrice: 50,
      unit: "100 g",
      image: "/assets/images/products/garam_masala_front.jpg",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533",
      description:
        "100% Pure & authentic Garam Masala Powder (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/garam_masala_front.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533",
      ],
      imageUrls: [
        "/assets/images/products/garam_masala_front.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.48.34_AM_09536c73-bd98-4941-8a08-584934747509.jpg?v=1757334043&width=533",
      ],
    },
    {
      _id: "coriander-powder-premium",
      id: "coriander-powder-premium",
      handle: "coriander-powder-premium",
      name: "Coriander Powder (Dhania) (Premium Quality)",
      title: "Coriander Powder (Dhania) (Premium Quality)",
      category: "Powders & Masalas",
      price: 59,
      originalPrice: 76,
      unit: "100 g",
      image: "/assets/images/products/coriander_powder_front.jpg",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
      description:
        "100% Pure & authentic Coriander Powder (Dhania) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "/assets/images/products/coriander_powder_front.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
      ],
      imageUrls: [
        "/assets/images/products/coriander_powder_front.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-05_at_11.03.37_AM_ed07471b-5860-4bfe-b13e-b611c8a1ce87.jpg?v=1757334022&width=533",
      ],
    },
    {
      _id: "flax-seeds-premium",
      id: "flax-seeds-premium",
      handle: "flax-seeds-premium",
      name: "Flax Seeds (Premium Quality)",
      title: "Flax Seeds (Premium Quality)",
      category: "Seeds",
      price: 149,
      originalPrice: 191,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533",
      description:
        "100% Pure & authentic Flax Seeds (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533",
        "/assets/images/products/flax_seeds_bowl_spoon.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.16_PM_2_4f6b641a-6fe0-4060-a49a-3fbd827f8271.jpg?v=1757334053&width=533",
        "/assets/images/products/flax_seeds_bowl_spoon.jpg",
      ],
    },
    {
      _id: "chia-seeds-premium",
      id: "chia-seeds-premium",
      handle: "chia-seeds-premium",
      name: "Chia Seeds (Premium Quality)",
      title: "Chia Seeds (Premium Quality)",
      category: "Seeds",
      price: 189,
      originalPrice: 242,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533",
      description:
        "100% Pure & authentic Chia Seeds (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533",
        "/assets/images/products/chia_seeds.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.01_PM_6b2e5750-03f7-4a0a-b4e3-9ef639891875.jpg?v=1757333987&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533",
        "/assets/images/products/chia_seeds.jpg",
      ],
    },
    {
      _id: "pumpkin-seeds-premium",
      id: "pumpkin-seeds-premium",
      handle: "pumpkin-seeds-premium",
      name: "Pumpkin Seeds (Premium Quality)",
      title: "Pumpkin Seeds (Premium Quality)",
      category: "Seeds",
      price: 224,
      originalPrice: 287,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533",
      description:
        "100% Pure & authentic Pumpkin Seeds (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533",
        "/assets/images/products/pumpkin_seeds.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.35_PM_19a86791-951c-43dc-a1d8-a901b4762faf.jpg?v=1757334053&width=533",
        "/assets/images/products/pumpkin_seeds.jpg",
      ],
    },
    {
      _id: "sunflower-seeds-premium",
      id: "sunflower-seeds-premium",
      handle: "sunflower-seeds-premium",
      name: "Sunflower Seeds (Premium Quality)",
      title: "Sunflower Seeds (Premium Quality)",
      category: "Seeds",
      price: 195,
      originalPrice: 250,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533",
      description:
        "100% Pure & authentic Sunflower Seeds (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533",
        "/assets/images/products/sunflower_seeds_v2.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.43.36_PM_65a6bce3-18ec-4f09-a579-a554b2d9e336.jpg?v=1757333989&width=533",
        "/assets/images/products/sunflower_seeds_v2.jpg",
      ],
    },
    {
      _id: "watermelon-seeds-premium",
      id: "watermelon-seeds-premium",
      handle: "watermelon-seeds-premium",
      name: "Watermelon Seeds (Premium Quality)",
      title: "Watermelon Seeds (Premium Quality)",
      category: "Seeds",
      price: 225,
      originalPrice: 288,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533",
      description:
        "100% Pure & authentic Watermelon Seeds (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533",
        "/assets/images/products/watermelon_seeds_benefits.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.19.19_PM_2cfd8d9f-66d1-4abb-bc5d-edf3a4b587e8.jpg?v=1757333989&width=533",
        "/assets/images/products/watermelon_seeds_benefits.jpg",
      ],
    },
    {
      _id: "sabja-seeds-premium",
      id: "sabja-seeds-premium",
      handle: "sabja-seeds-premium",
      name: "Sabja Seeds (Basil Seeds) (Premium Quality)",
      title: "Sabja Seeds (Basil Seeds) (Premium Quality)",
      category: "Seeds",
      price: 189,
      originalPrice: 242,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533",
      description:
        "100% Pure & authentic Sabja Seeds (Basil Seeds) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-02_at_2.00.11_PM_1_e1ca0568-b1c3-4aac-87b5-07791bc44e34.jpg?v=1757334000&width=533",
      ],
    },
    {
      _id: "sesame-seeds-premium",
      id: "sesame-seeds-premium",
      handle: "sesame-seeds-premium",
      name: "Sesame Seeds (Til) (Premium Quality)",
      title: "Sesame Seeds (Til) (Premium Quality)",
      category: "Seeds",
      price: 179,
      originalPrice: 230,
      unit: "250 g",
      image:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
      hoverImage:
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533",
      description:
        "100% Pure & authentic Sesame Seeds (Til) (Premium Quality) freshly packed by Arshith Fresh.",
      rating: 4.9,
      numReviews: 35,
      isFeatured: true,
      countInStock: 40,
      images: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533",
        "/assets/images/products/white_sesame_seeds.jpg",
      ],
      imageUrls: [
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.00_AM_-_Copy_ac6c63f6-9657-46dd-a729-82f10320c447.jpg?v=1757333988&width=533",
        "/assets/images/products/white_sesame_seeds.jpg",
      ],
    },
  ];
  window.FALLBACK_STOREFRONT_PRODUCTS = FALLBACK_STOREFRONT_PRODUCTS;

  // Helper to render products instantly onto page elements synchronously
  function renderStorefrontProductsUI(apiProducts) {
    if (!Array.isArray(apiProducts)) return;
    const catalogPool = visibleCatalog(apiProducts);

    const path = window.location.pathname.toLowerCase();

    window.ALL_STOREFRONT_PRODUCTS = catalogPool;
    const text = p => String((p.category || '') + ' ' + (p.name || p.title || '')).toLowerCase();
    const shelves = {
      '.sec-favorites': p => p.isFeatured !== false,
      '.sec-wellness': p => /seed|spice|essential|cooking/.test(text(p)),
      '.sec-oils': p => /oil/.test(text(p)) && !/seed/.test(String(p.name||'')),
      '.sec-dryfruits': p => /fruit|nut|almond|cashew|fig|anjeer|walnut|raisin|pista|date/.test(text(p)) && !/seed|oil/.test(text(p)),
      '.sec-powders': p => /powder|podi|podulu|karam|masala/.test(text(p)),
      '.sec-seeds': p => /seed/.test(text(p)) && !/oil/.test(String(p.name||''))
    };
    for (const [selector, accepts] of Object.entries(shelves)) {
      const grid = document.querySelector(selector + ' .products-grid'); if(!grid) continue;
      const selected = catalogPool.filter(accepts);
      const referenceShelf = selector === '.sec-favorites' && document.body.dataset.mobilePage === 'home';
      const display = referenceShelf && !selected.length ? catalogPool : selected;
      grid.innerHTML = display.map(p => createProductCardHTML(p, { referenceShelf })).join('');
    }
    syncProductCardSteppers();

    const colGrid = document.getElementById("collectionsProductGrid");
    if (!colGrid) return;

    function getProductNumericPrice(p) {
      if (!p) return 0;
      if (typeof p.salePrice === "number" && !isNaN(p.salePrice))
        return p.salePrice;
      if (typeof p.price === "number" && !isNaN(p.price)) return p.price;
      if (typeof p.regularPrice === "number" && !isNaN(p.regularPrice))
        return p.regularPrice;
      const str = String(p.salePrice || p.price || p.regularPrice || "");
      const num = parseFloat(str.replace(/[^0-9.]/g, ""));
      return isNaN(num) ? 0 : num;
    }

    function sortCollectionsGridDOM(sortType) {
      const grid = document.getElementById("collectionsProductGrid");
      if (!grid) return;
      const cards = Array.from(grid.querySelectorAll(".product-card"));
      if (cards.length === 0) return;

      const val = (sortType || "").toLowerCase();
      const isLowToHigh =
        val.includes("low") || val === "price-asc";
      const isHighToLow =
        (val.includes("high") && !val.includes("rated")) || val === "price-desc";
      const isRating = val.includes("rating") || val.includes("rated");
      const isTitleAsc = val.includes("a-z") || val === "title-asc";
      const isTitleDesc = val.includes("z-a") || val === "title-desc";

      cards.sort((cardA, cardB) => {
        const getPrice = (card) => {
          const btn = card.querySelector(
            ".add-to-cart-btn, [onclick*='addToStoreCart']",
          );
          if (btn) {
            const onclickAttr = btn.getAttribute("onclick") || "";
            const match = onclickAttr.match(
              /addToStoreCart\s*\([^,]+,[^,]+,\s*([0-9.]+)/,
            );
            if (match) return parseFloat(match[1]);
          }
          const saleEl = card.querySelector(
            ".sale-price, .price-box .sale-price",
          );
          if (saleEl) {
            const v = parseFloat(saleEl.textContent.replace(/[^0-9.]/g, ""));
            if (!isNaN(v) && v > 0) return v;
          }
          const txt = card.textContent;
          const matchTxt =
            txt.match(/Rs\.?\s*([0-9,.]+)/i) || txt.match(/₹\s*([0-9,.]+)/);
          return matchTxt ? parseFloat(matchTxt[1].replace(/,/g, "")) : 0;
        };

        const getRating = (card) => {
          const rateEl = card.querySelector(".rating-text");
          if (rateEl) {
            const match = rateEl.textContent.match(/([0-9.]+)/);
            if (match) return parseFloat(match[1]);
          }
          return 5.0;
        };

        const getTitle = (card) => {
          const h = card.querySelector(".card__heading, .product-title, h3, a");
          return h ? h.textContent.trim().toLowerCase() : "";
        };

        if (isLowToHigh) return getPrice(cardA) - getPrice(cardB);
        if (isHighToLow) return getPrice(cardB) - getPrice(cardA);
        if (isRating) return getRating(cardB) - getRating(cardA);
        if (isTitleAsc) return getTitle(cardA).localeCompare(getTitle(cardB));
        if (isTitleDesc) return getTitle(cardB).localeCompare(getTitle(cardA));
        return 0;
      });

      cards.forEach((card) => grid.appendChild(card));
    }

    function sortProductsList(list, sortVal) {
      if (!Array.isArray(list) || !sortVal) return list;
      const arr = [...list];
      const val = (sortVal || "").toLowerCase();
      const isLowToHigh =
        val.includes("low") || val === "price-asc";
      const isHighToLow =
        (val.includes("high") && !val.includes("rated")) || val === "price-desc";
      const isRating = val.includes("rating") || val.includes("rated");
      const isTitleAsc = val.includes("a-z") || val === "title-asc";
      const isTitleDesc = val.includes("z-a") || val === "title-desc";

      if (isLowToHigh) {
        arr.sort(
          (a, b) => getProductNumericPrice(a) - getProductNumericPrice(b),
        );
      } else if (isHighToLow) {
        arr.sort(
          (a, b) => getProductNumericPrice(b) - getProductNumericPrice(a),
        );
      } else if (isRating) {
        arr.sort(
          (a, b) =>
            parseFloat(b.rating || b.ratingStars || 5.0) -
            parseFloat(a.rating || a.ratingStars || 5.0),
        );
      } else if (isTitleAsc) {
        arr.sort((a, b) =>
          (a.title || a.name || "").localeCompare(b.title || b.name || ""),
        );
      } else if (isTitleDesc) {
        arr.sort((a, b) =>
          (b.title || b.name || "").localeCompare(a.title || a.name || ""),
        );
      }
      return arr;
    }

    // 1. On All Products page (collections.html)
    if (
      path.includes("collections.html") ||
      path.endsWith("/collections") ||
      path.endsWith("/collections/")
    ) {
      const urlParams = new URLSearchParams(window.location.search);
      const searchQ = (urlParams.get("search") || urlParams.get("q") || "")
        .trim()
        .toLowerCase();
      const categoryQ = (
        urlParams.get("category") ||
        urlParams.get("cat") ||
        ""
      )
        .trim()
        .toLowerCase();

      let displayProducts = catalogPool;
      if (searchQ) {
        displayProducts = displayProducts.filter((p) => {
          const title = (p.title || p.name || "").toLowerCase();
          const cat = (p.category || "").toLowerCase();
          const sub = (p.subcategory || "").toLowerCase();
          const desc = (p.description || "").toLowerCase();
          const brand = (p.brand || "").toLowerCase();
          return (
            title.includes(searchQ) ||
            cat.includes(searchQ) ||
            sub.includes(searchQ) ||
            desc.includes(searchQ) ||
            brand.includes(searchQ)
          );
        });
      } else if (
        categoryQ &&
        categoryQ !== "all" &&
        categoryQ !== "all products"
      ) {
        const cQ = categoryQ.toLowerCase().replace(/-/g, " ").trim();
        displayProducts = displayProducts.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          if (cQ.includes("pickle"))
            return cat.includes("pickle") || title.includes("pickle");
          if (
            cQ.includes("powder") ||
            cQ.includes("masala") ||
            cQ.includes("podi")
          )
            return (
              cat.includes("powder") ||
              cat.includes("masala") ||
              title.includes("podi") ||
              title.includes("karam")
            );
          if (cQ.includes("flour") || cQ.includes("rava"))
            return cat.includes("flour") || cat.includes("rava");
          if (cQ.includes("seed")) return cat.includes("seed");
          if (cQ.includes("dry") || cQ.includes("fruit") || cQ.includes("nut"))
            return cat.includes("dry fruit") || cat.includes("nuts");
          if (cQ.includes("ghee") || cQ.includes("honey"))
            return cat.includes("ghee") || cat.includes("honey");
          if (cQ.includes("oil")) return cat.includes("oil");
          if (cQ.includes("spice"))
            return (
              cat === "spices" ||
              (cat.includes("spice") && !cat.includes("powder"))
            );
          if (cQ.includes("beverage")) return cat.includes("beverages");
          if (cQ.includes("papad") || cQ.includes("snack"))
            return cat.includes("papads");
          if (cQ.includes("household") || cQ.includes("care"))
            return cat.includes("household");
          if (cQ.includes("cooking") || cQ.includes("essential"))
            return cat.includes("cooking");
          return cat.includes(cQ) || title.includes(cQ);
        });
      }

      window.activeCollectionsProducts = displayProducts;

      const sortSelectEl = document.getElementById("sortSelect");
      const currentSortVal = sortSelectEl ? sortSelectEl.value : "featured";
      const sortedDisplayProducts = sortProductsList(
        displayProducts,
        currentSortVal,
      );

      if (sortedDisplayProducts.length > 0) {
        colGrid.innerHTML = sortedDisplayProducts
          .map((p) => createProductCardHTML(p))
          .join("");
        const countElem = document.getElementById("collectionProductCount");
        if (countElem) {
          const searchLabel =
            urlParams.get("search") ||
            urlParams.get("q") ||
            urlParams.get("category") ||
            urlParams.get("cat");
          countElem.textContent = searchLabel && searchLabel.toLowerCase() !== "all"
            ? `${sortedDisplayProducts.length} product(s) found for "${searchLabel}"`
            : `${sortedDisplayProducts.length} products`;
        }
      } else {
        colGrid.innerHTML = `
                    <div class="empty-collection-state" style="grid-column: 1 / -1; padding: 60px 20px; text-align: center; background: #ffffff; border: 1.5px dashed #cbd5e1; border-radius: 16px; margin: 20px 0;">
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0f7139" stroke-width="1.5" style="margin-bottom: 12px;"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        <h3 style="font-family:'Playfair Display', serif; font-size:20px; color:#0f7139; margin:0 0 8px 0;">No matching products found</h3>
                        <p style="color:#64748b; font-size:14px; margin:0;">No products match your selection. Try searching another category like Pickles, Powders, Oils, or Dry Fruits.</p>
                    </div>
                `;
        const countElem = document.getElementById("collectionProductCount");
        if (countElem) {
          countElem.textContent = "0 products";
        }
      }

      if (sortSelectEl && !sortSelectEl.dataset.hasSortListener) {
        sortSelectEl.dataset.hasSortListener = "true";
        sortSelectEl.addEventListener("change", (e) => {
          const sortVal = e.target.value;
          if (
            window.activeCollectionsProducts &&
            window.activeCollectionsProducts.length > 0
          ) {
            const sorted = sortProductsList(
              window.activeCollectionsProducts,
              sortVal,
            );
            colGrid.innerHTML = sorted
              .map((p) => createProductCardHTML(p))
              .join("");
          } else {
            sortCollectionsGridDOM(sortVal);
          }
        });
      }
      window.reapplyCollectionFilters?.();
      return;
    }

    // 2. On Subcollection pages (pickles, oils, ghee, dry fruits, seeds, spices, powders, cooking essentials, etc.)
    let categoryProducts = [];
    if (catalogPool && catalogPool.length > 0) {
      if (path.includes("pickles")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("pickle") ||
            cat.includes("pachadi") ||
            title.includes("pickle") ||
            title.includes("pachadi") ||
            title.includes("avakai")
          );
        });
      } else if (
        path.includes("oils-natural-extracts") ||
        path.includes("oils")
      ) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const subcat = (p.subcategory || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          const handle = (p.handle || "").toLowerCase();
          const isOil =
            cat.includes("oil") ||
            cat.includes("extract") ||
            subcat.includes("oil") ||
            title.includes("oil") ||
            handle.includes("oil");
          const isNonOil =
            title.includes("seed") ||
            title.includes("badam") ||
            title.includes("kaju") ||
            cat.includes("seed") ||
            cat.includes("dry fruit");
          return isOil && !isNonOil;
        });
      } else if (path.includes("ghee-and-honey") || path.includes("ghee")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("ghee") ||
            cat.includes("honey") ||
            title.includes("ghee") ||
            title.includes("honey")
          );
        });
      } else if (
        path.includes("dry-fruits-nuts") ||
        path.includes("dry-fruits")
      ) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("dry fruit") ||
            cat.includes("nuts") ||
            title.includes("almond") ||
            title.includes("cashew") ||
            title.includes("fig") ||
            title.includes("walnut") ||
            title.includes("pista") ||
            title.includes("raisin") ||
            title.includes("date") ||
            title.includes("badam") ||
            title.includes("kaju") ||
            title.includes("anjeer")
          );
        });
      } else if (path.includes("dry-seeds") || path.includes("seeds")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("seed") ||
            title.includes("seed") ||
            title.includes("flax") ||
            title.includes("chia") ||
            title.includes("pumpkin") ||
            title.includes("til") ||
            title.includes("sabja")
          );
        });
      } else if (
        path.includes("cooking-essentials") ||
        path.includes("essentials")
      ) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("cooking") ||
            cat.includes("essential") ||
            title.includes("essential") ||
            title.includes("salt")
          );
        });
      } else if (path.includes("spice-powders") || path.includes("powders")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("powder") ||
            cat.includes("masala") ||
            title.includes("podi") ||
            title.includes("karam") ||
            title.includes("powder") ||
            title.includes("masala")
          );
        });
      } else if (path.includes("spices")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat === "spices" ||
            ((cat.includes("spice") ||
              title.includes("cardamom") ||
              title.includes("cinnamon") ||
              title.includes("clove") ||
              title.includes("pepper")) &&
              !cat.includes("powder") &&
              !title.includes("podi") &&
              !title.includes("karam"))
          );
        });
      } else if (path.includes("flours") || path.includes("rava")) {
        categoryProducts = catalogPool.filter((p) => {
          const cat = (p.category || "").toLowerCase();
          const title = (p.title || p.name || "").toLowerCase();
          return (
            cat.includes("flour") ||
            cat.includes("rava") ||
            title.includes("flour") ||
            title.includes("rava") ||
            title.includes("atta")
          );
        });
      } else if (path.includes("beverages")) {
        categoryProducts = catalogPool.filter((p) =>
          (p.category || "").toLowerCase().includes("beverage"),
        );
      } else if (path.includes("papads") || path.includes("snacks")) {
        categoryProducts = catalogPool.filter(
          (p) =>
            (p.category || "").toLowerCase().includes("papad") ||
            (p.category || "").toLowerCase().includes("snack"),
        );
      } else if (path.includes("household") || path.includes("care")) {
        categoryProducts = catalogPool.filter((p) =>
          (p.category || "").toLowerCase().includes("household"),
        );
      }
    }

    const urlParamsSub = new URLSearchParams(window.location.search);
    const subQ = (
      urlParamsSub.get("sub") ||
      urlParamsSub.get("subcategory") ||
      urlParamsSub.get("type") ||
      ""
    )
      .trim()
      .toLowerCase();

    if (subQ && subQ !== "all" && !subQ.startsWith("all ")) {
      categoryProducts = categoryProducts.filter((p) => {
        const title = (p.title || p.name || "").toLowerCase();
        const cat = (p.category || "").toLowerCase();
        const subcat = (p.subcategory || "").toLowerCase();
        const desc = (p.description || "").toLowerCase();

        if (subQ.includes("&") || subQ.includes("and")) {
          const parts = subQ
            .split(/&|and/)
            .map((s) =>
              s
                .trim()
                .replace(/oil|oils/g, "")
                .trim(),
            )
            .filter(Boolean);
          return parts.some(
            (part) =>
              title.includes(part) ||
              cat.includes(part) ||
              subcat.includes(part) ||
              desc.includes(part),
          );
        }

        const cleanSub = subQ.replace(/oil|oils/g, "").trim();
        if (cleanSub && cleanSub.length >= 3) {
          return (
            title.includes(cleanSub) ||
            cat.includes(cleanSub) ||
            subcat.includes(cleanSub) ||
            desc.includes(cleanSub)
          );
        }
        return (
          title.includes(subQ) ||
          cat.includes(subQ) ||
          subcat.includes(subQ) ||
          desc.includes(subQ)
        );
      });
    }

    window.activeCollectionsProducts = categoryProducts;

    const sortSelectSub = document.getElementById("sortSelect");
    const currentSortValSub = sortSelectSub ? sortSelectSub.value : "featured";
    const sortedCategoryProducts = sortProductsList(
      categoryProducts,
      currentSortValSub,
    );

    if (sortedCategoryProducts.length > 0) {
      colGrid.innerHTML = sortedCategoryProducts
        .map((p) => createProductCardHTML(p))
        .join("");
      const countElem = document.getElementById("collectionProductCount");
      if (countElem) {
        countElem.textContent = `${sortedCategoryProducts.length} products`;
      }
    } else {
      colGrid.innerHTML = `
                <div class="empty-collection-state" style="grid-column: 1 / -1; padding: 60px 20px; text-align: center; background: #ffffff; border: 1.5px dashed #cbd5e1; border-radius: 16px; margin: 20px 0;">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#0f7139" stroke-width="1.5" style="margin-bottom: 12px;"><path d="M20 7l-8-4-8 4m16 0l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
                    <h3 style="font-family:'Playfair Display', serif; font-size:20px; color:#0f7139; margin:0 0 8px 0;">No products in this collection yet</h3>
                    <p style="color:#64748b; font-size:14px; margin:0;">Products added by Admin will appear here automatically.</p>
                </div>
            `;
      const countElem = document.getElementById("collectionProductCount");
      if (countElem) {
        countElem.textContent = "0 products";
      }
    }

    if (sortSelectSub && !sortSelectSub.dataset.hasSortListener) {
      sortSelectSub.dataset.hasSortListener = "true";
      sortSelectSub.addEventListener("change", (e) => {
        const sortVal = e.target.value;
        if (
          window.activeCollectionsProducts &&
          window.activeCollectionsProducts.length > 0
        ) {
          const sorted = sortProductsList(
            window.activeCollectionsProducts,
            sortVal,
          );
          colGrid.innerHTML = sorted
            .map((p) => createProductCardHTML(p))
            .join("");
        } else {
          sortCollectionsGridDOM(sortVal);
        }
      });
    }

    window.reapplyCollectionFilters?.();
    try {
      syncProductCardSteppers();
    } catch (e) {}
  }

  // 9. Dynamic Live API & Collection Product Sync with Instant 0ms Local Cache Render
  // Nothing saved to show yet: say "loading" or "could not load", never "no products".
  function showCatalogState(failed) {
    const grid = document.getElementById("collectionsProductGrid");
    if (!grid || grid.querySelector(".product-card")) return;
    grid.innerHTML = failed
      ? '<div class="section-status catalog-load-error" role="alert"><p>Products could not be loaded. Check your internet connection and try again.</p><button type="button">Try again</button></div>'
      : '<div class="section-status" role="status"><p>Loading products...</p></div>';
    grid.querySelector("button")?.addEventListener("click", syncStorefrontProducts);
    const count = document.getElementById("collectionProductCount");
    if (count) count.textContent = "";
  }
  async function syncStorefrontProducts() {
    if (!document.querySelector(".products-carousel-section,#collectionsProductGrid")) return;
    try {
      // Reuse a saved catalog only until the live request completes.
      let cached = null, stored = null;
      try {
        stored = localStorage.getItem("arshith_cached_products");
        if (stored) cached = JSON.parse(stored);
      } catch (e) {}

      renderStorefrontProductsUI(Array.isArray(cached) ? cached : []);
      const nothingSaved = !(Array.isArray(cached) && cached.length);
      if (nothingSaved) showCatalogState(false);

      const res = await window.fetchStoreApi(window.storeApiOrigin + '/api/products?view=listing');
      if (!res.ok) throw new Error("Products answered " + res.status);
      const data = window.resolveApiImages(await res.json());
      if (!Array.isArray(data)) throw new Error("Products unavailable");
      // A successful empty list supersedes previously saved stock.
      const products = visibleCatalog(data);
      const fresh = JSON.stringify(products);
      // Nothing changed since the saved copy was drawn: leave the screen alone.
      if (products.length && fresh === stored) return;
      try { localStorage.setItem('arshith_cached_products', fresh); } catch {}
      renderStorefrontProductsUI(products);
      if (!products.length) {
        const shelf = document.querySelector('.sec-favorites .products-grid');
        if (shelf) shelf.textContent = 'No products are available right now.';
      }
    } catch (e) {
      console.error("Product sync error:", e);
      if (!window.ALL_STOREFRONT_PRODUCTS?.length) showCatalogState(true);
    }
  }

  function normalizeCartProductKey(item) {
    if (!item) return "";
    if (item.product) return String(item.product) + ":" + (item.variantKey || "");
    if (item.variantKey && item.id) return String(item.id) + ":" + item.variantKey;
    const titleStr = String(item.title || item.name || "").trim();
    if (titleStr) {
      return titleStr.toLowerCase().replace(/[^a-z0-9]/g, "");
    }
    const idStr = String(item.id || item._id || item.product || "").trim();
    return idStr.toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function sanitizeCartItemPrice(rawPrice) {
    const price = Number(rawPrice);
    return Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : 0;
  }

  // Helper to consolidate duplicate products in cart array into single entries with total combined quantity
  function consolidateCartItems(items) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const map = new Map();
    items.forEach((item) => {
      if (!item) return;
      const key = normalizeCartProductKey(item);
      if (!key) return;

      const qty = Math.max(1, Number(item.quantity || item.qty || 1));
      const price = sanitizeCartItemPrice(item.price);
      let title = String(item.title || item.name || "Arshith Fresh Product")
        .trim()
        .replace(/([a-zA-Z0-9])\(/g, "$1 (");

      if (map.has(key)) {
        const existing = map.get(key);
        const newQty = Number(existing.quantity || existing.qty || 1) + qty;
        existing.quantity = newQty;
        existing.qty = newQty;
        existing.price = Math.max(Number(existing.price || 0), price);
        if (existing.price > 0 && existing.price < 1) {
          existing.price = sanitizeCartItemPrice(existing.price);
        }
        if (!existing.image && item.image) existing.image = item.image;
        if (!existing.weight && item.weight) existing.weight = item.weight;
        if (!existing.unit && item.unit) existing.unit = item.unit;
        if (!existing.product && item.product) existing.product = item.product;
        if (!existing.variantKey && item.variantKey) existing.variantKey = item.variantKey;
        if (title.includes(" (") && !existing.title.includes(" (")) {
          existing.title = title;
          existing.name = title;
        }
      } else {
        const itemWeight =
          item.weight ||
          (title.includes("500gram") || title.includes("500g")
            ? "500gram"
            : title.includes("250g")
              ? "250g"
              : item.unit || "");
        map.set(key, {
          ...item,
          id: item.id || item._id || item.product || key,
          title: title,
          name: title,
          price: price,
          quantity: qty,
          qty: qty,
          weight: itemWeight,
          unit: item.unit || itemWeight,
        });
      }
    });
    return Array.from(map.values());
  }
  window.consolidateCartItems = consolidateCartItems;

  // Global Cart State
  let CART_ITEMS = [];
  try {
    const saved = localStorage.getItem("arshith_cart");
    if (saved) {
      CART_ITEMS = consolidateCartItems(JSON.parse(saved));
    }
  } catch (e) {}

  function saveCart() {
    try {
      CART_ITEMS = consolidateCartItems(CART_ITEMS);
      localStorage.setItem("arshith_cart", JSON.stringify(CART_ITEMS));
    } catch (e) {}
    updateCartCountBadge();
    try {
      syncProductCardSteppers();
    } catch (e) {}
  }

  function clearStoreCart() {
    CART_ITEMS.length = 0;
    window.CART_ITEMS = [];
    try {
      localStorage.setItem("arshith_cart", "[]");
      localStorage.removeItem("arshith_cart");
    } catch (e) {}
    updateCartCountBadge();
    if (typeof renderCartPage === "function") {
      try {
        renderCartPage();
      } catch (e) {}
    }
    try {
      syncProductCardSteppers();
    } catch (e) {}
  }

  window.saveCart = saveCart;
  window.clearStoreCart = clearStoreCart;

  function parseAddToCartArgs(element) {
    if (!element) return null;
    if (element.dataset && element.dataset.productId) {
      return {
        id: element.dataset.productId,
        name: element.dataset.productName || element.dataset.productId,
        price: parseFloat(element.dataset.productPrice) || 0,
        image: element.dataset.productImage || "",
      };
    }

    const onclickStr = element.getAttribute("onclick") || "";
    if (!onclickStr.includes("addToStoreCart")) {
      const card = element.closest(
        ".product-card, .af-product-card, .collection-product-card, .product-item, .card",
      );
      if (card && card.dataset && card.dataset.productId) {
        return {
          id: card.dataset.productId,
          name: card.dataset.productName || card.dataset.productId,
          price: parseFloat(card.dataset.productPrice) || 0,
          image: card.dataset.productImage || "",
        };
      }
      return null;
    }

    try {
      const startIdx = onclickStr.indexOf("addToStoreCart(");
      if (startIdx === -1) return null;
      const inner = onclickStr
        .substring(startIdx + "addToStoreCart(".length)
        .replace(/\)\s*;?\s*$/, "");

      const args = [];
      let current = "";
      let inQuote = false;
      let quoteChar = "";

      for (let i = 0; i < inner.length; i++) {
        const ch = inner[i];
        if ((ch === "'" || ch === '"') && (i === 0 || inner[i - 1] !== "\\")) {
          if (!inQuote) {
            inQuote = true;
            quoteChar = ch;
          } else if (ch === quoteChar) {
            inQuote = false;
            quoteChar = "";
          } else {
            current += ch;
          }
        } else if (ch === "," && !inQuote) {
          args.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      if (current.trim()) args.push(current.trim());

      if (args.length >= 1) {
        const cleanArg = (str) => str.replace(/^['"]|['"]$/g, "").trim();
        const id = cleanArg(args[0] || "");
        const name = cleanArg(args[1] || id);
        const price = parseFloat(cleanArg(args[2] || "0")) || 0;
        const image = cleanArg(args[3] || "");
        if (id) {
          return { id, name, price, image };
        }
      }
    } catch (err) {
      console.error("Error parsing addToStoreCart args:", err);
    }
    return null;
  }

  function getCardProductKey(id, name) {
    const cleanName = String(name || "")
      .trim()
      .replace(/([a-zA-Z0-9])\(/g, "$1 (");
    return (cleanName || id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  // UI: WISHLIST HEART BUTTON
  function ensureProductCardWishlistButton(card, info) {
    const imageContainer = card.querySelector(
      ".product-image-container, .product-card-img-wrap",
    );
    if (!imageContainer || !info || !info.id) return;

    const productLink = card.querySelector(
      ".product-card-link[href], a[href*='id=']",
    );
    let linkedId = "";
    try {
      linkedId =
        new URL(productLink.href, location.href).searchParams.get("id") || "";
    } catch (_) {}
    const productId = String(card.dataset.baseId || linkedId || info.id).trim();
    if (!productId) return;

    let button = imageContainer.querySelector(".product-card-wishlist-btn");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "product-card-wishlist-btn";
      button.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleWishlistFromCard(
          productId,
          info.name,
          info.price,
          info.image,
          button,
        );
      });
      imageContainer.appendChild(button);
    }

    button.dataset.wishlistProductId = productId;
    button.dataset.productName = info.name || "Arshith Fresh Product";
    button.dataset.productPrice = String(info.price || 0);
    button.dataset.productImage = info.image || "";
    const saved = isItemInWishlist(productId);
    button.classList.toggle("active", saved);
    button.title = saved ? "Remove from Wishlist" : "Add to Wishlist";
    button.setAttribute("aria-label", button.title);
    const icon = button.querySelector("svg");
    if (icon) {
      icon.setAttribute("fill", saved ? "#ef4444" : "none");
      icon.setAttribute("stroke", saved ? "#ef4444" : "currentColor");
    }
  }

  // Home-page confirmation is presentation only; the existing cart operation
  // remains synchronous and is the sole source of quantity and badge updates.
  const homeAddFeedback = new Map();

  function homeAddKey(info) {
    return String(info?.id || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  {
    document.addEventListener("click", (event) => {
      const button = event.target.closest(".product-card .add-to-cart-btn");
      if (!button || button.disabled) return;
      const key = homeAddKey(parseAddToCartArgs(button));
      if (!key) return;
      if (homeAddFeedback.has(key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      const feedback = { button, label: button.innerHTML, confirmed: false };
      homeAddFeedback.set(key, feedback);
      // Let the original inline click handler run once. Its existing cart sync
      // confirms success; a rejected stock check never gets an Added label.
      setTimeout(() => {
        homeAddFeedback.delete(key);
        if (feedback.confirmed) {
          button.classList.remove("home-cart-added");
          button.removeAttribute("aria-disabled");
          button.innerHTML = feedback.label;
          syncProductCardSteppers();
        }
      }, 550);
    }, true);
  }

  // UI: QUANTITY STEPPER
  function syncProductCardSteppers() {
    if (typeof document === "undefined") return;
    const cards = document.querySelectorAll(
      ".product-card, .af-product-card, .collection-product-card, .collection-product-card-box, .product-item, .card",
    );
    cards.forEach((card) => {
      const addBtn = card.querySelector(
        ".add-to-cart-btn, [onclick*='addToStoreCart']",
      );
      let overlay = card.querySelector(".product-qty-overlay");

      if (addBtn) {
        addBtn.style.removeProperty("display");
      }

      let info =
        parseAddToCartArgs(addBtn) ||
        parseAddToCartArgs(overlay) ||
        parseAddToCartArgs(card);
      if (!info && card.dataset && card.dataset.productId) {
        info = {
          id: card.dataset.productId,
          name: card.dataset.productName || card.dataset.productId,
          price: parseFloat(card.dataset.productPrice) || 0,
          image: card.dataset.productImage || "",
        };
      }
      if (!info || !info.id) {
        const linkEl = card.querySelector("a[href*='id=']");
        if (linkEl) {
          const hrefStr = linkEl.getAttribute("href") || "";
          const match = hrefStr.match(/[?&]id=([^&]+)/);
          if (match) {
            const idFromUrl = match[1];
            const titleEl = card.querySelector(
              ".card__heading, .product-title, .af-product-title, h3, h2",
            );
            const titleText = titleEl ? titleEl.textContent.trim() : idFromUrl;
            const priceEl = card.querySelector(".sale-price, .price");
            const priceVal = priceEl
              ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ""))
              : 0;
            const imgEl = card.querySelector("img.primary-img, img");
            const imgUrl = imgEl ? imgEl.src : "";
            info = {
              id: idFromUrl,
              name: titleText,
              price: priceVal,
              image: imgUrl,
            };
          }
        }
      }
      if (!info || !info.id) {
        const titleEl = card.querySelector(
          ".card__heading, .product-title, .af-product-title, h3, h2",
        );
        if (titleEl) {
          const titleText = titleEl.textContent.trim();
          if (titleText) {
            const priceEl = card.querySelector(".sale-price, .price");
            const priceVal = priceEl
              ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ""))
              : 0;
            const imgEl = card.querySelector("img.primary-img, img");
            const imgUrl = imgEl ? imgEl.src : "";
            info = {
              id: titleText.toLowerCase().replace(/[^a-z0-9]/g, ""),
              name: titleText,
              price: priceVal,
              image: imgUrl,
            };
          }
        }
      }

      if (!info || !info.id) return;

      card.dataset.productId = info.id;
      card.dataset.productName = info.name;
      card.dataset.productPrice = info.price;
      if (info.image) card.dataset.productImage = info.image;
      ensureProductCardWishlistButton(card, info);

      if (addBtn && !addBtn.dataset.productId) {
        addBtn.dataset.productId = info.id;
        addBtn.dataset.productName = info.name;
        addBtn.dataset.productPrice = info.price;
        addBtn.dataset.productImage = info.image;
      }

      const searchKey = getCardProductKey(info.id, info.name);
      const idKey = String(info.id || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

      const cartItem = (CART_ITEMS || []).find((item) => {
        const itemKey = normalizeCartProductKey(item);
        const itemIdKey = String(item.id || item._id || item.product || "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
        return (
          (itemKey && (itemKey === searchKey || itemKey === idKey)) ||
          (itemIdKey && itemIdKey === idKey)
        );
      });

      const qty = cartItem && !addBtn?.disabled ? Number(cartItem.quantity || cartItem.qty || 0) : 0;
      let actionArea = card.querySelector(
        ".af-card-action, .product-card-action",
      );
      if (!actionArea) {
        actionArea = document.createElement("div");
        actionArea.className = "af-card-action product-card-action";
        if (addBtn) {
          addBtn.before(actionArea);
        } else {
          card.appendChild(actionArea);
        }
      }
      // Legacy cards place Add inside the image/link. Keep the action after
      // the complete product content, regardless of the original button parent.
      if (actionArea.parentElement !== card) card.appendChild(actionArea);
      if (addBtn && addBtn.parentElement !== actionArea) {
        actionArea.appendChild(addBtn);
      }

      if (!overlay) {
        overlay = document.createElement("div");
        overlay.className = "product-qty-overlay";
        actionArea.appendChild(overlay);
      } else if (overlay.parentElement !== actionArea) {
        actionArea.appendChild(overlay);
      }

      overlay.dataset.productId = info.id;
      overlay.dataset.productName = info.name;
      overlay.dataset.productPrice = info.price;
      overlay.dataset.productImage = info.image || "";

      const feedback = homeAddFeedback.get(homeAddKey(info));
      const showingAdded = qty > 0 && feedback?.button === addBtn;
      if (showingAdded && !feedback.confirmed) {
        feedback.confirmed = true;
        addBtn.classList.add("home-cart-added");
        addBtn.setAttribute("aria-disabled", "true");
        addBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg> <span>Added</span>';
      }

      overlay.style.setProperty(
        "display",
        qty > 0 && !showingAdded ? "inline-flex" : "none",
        "important",
      );
      overlay.style.setProperty("position", "relative", "important");
      overlay.style.setProperty("inset", "auto", "important");
      overlay.style.setProperty("z-index", "1", "important");
      if (addBtn) {
        addBtn.style.setProperty(
          "display",
          qty > 0 && !showingAdded ? "none" : "flex",
          "important",
        );
      }

      const newQtyStr = String(qty);
      if (overlay.dataset.renderedQty !== newQtyStr) {
        overlay.dataset.renderedQty = newQtyStr;
        if (qty > 0) {
          overlay.classList.add("in-cart");
          overlay.innerHTML = `
                        <button type="button" class="stepper-btn stepper-minus" aria-label="Decrease quantity">−</button>
                        <span class="stepper-qty">${qty}</span>
                        <button type="button" class="stepper-btn stepper-plus" aria-label="Increase quantity">+</button>
                    `;
        } else {
          overlay.classList.remove("in-cart");
          overlay.innerHTML = `
                        <button type="button" class="stepper-btn stepper-add-single" aria-label="Add to cart">+</button>
                    `;
        }
      }
    });
  }

  function cartQuantityLimit(id, variantKey = "") {
    let pool =
      window.ALL_STOREFRONT_PRODUCTS || window.activeCollectionsProducts || [];
    try {
      pool = [
        ...pool,
        ...JSON.parse(localStorage.getItem("arshith_cached_products") || "[]"),
      ];
    } catch (_) {}
    if (window.CURRENT_DETAIL_PRODUCT)
      pool = [window.CURRENT_DETAIL_PRODUCT, ...pool];
    const key = String(id || "");
    const product = pool.find((p) =>
      [p._id, p.id, p.handle, p.slug]
        .filter(Boolean)
        .some((v) => key === String(v) || key.startsWith(String(v) + "_")),
    );
    const variant = product?.variants?.find(v => v.key === variantKey ||
      (variantKey === "" && key.endsWith("_" + String(v.key || v.unit).replace(/[^a-zA-Z0-9]/g, ""))));
    const stock = variant ? Math.min(Number(product.countInStock), Number(variant.countInStock)) : product?.countInStock;
    return stock === undefined || stock === null
      ? 99
      : Math.max(0, Math.min(999, Math.floor(Number(stock) || 0)));
  }
  function allowedCartQuantity(id, quantity, variantKey = "") {
    if (!Number.isInteger(quantity) || quantity < 1) return false;
    if (quantity <= cartQuantityLimit(id, variantKey)) return true;
    if (typeof showToast === "function")
      showToast("The requested quantity exceeds available stock.", "error");
    return false;
  }
  function changeCardItemQty(id, name, price, image, delta, originalPrice = 0) {
    if (!id && !name) return;
    CART_ITEMS = consolidateCartItems(CART_ITEMS);
    const cleanName = String(name || id || "")
      .trim()
      .replace(/([a-zA-Z0-9])\(/g, "$1 (");
    const nameKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const idKey = String(id || name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const d = Number(delta) || 1;

    let existing = CART_ITEMS.find((item) => {
      const itemTitleKey = normalizeCartProductKey(item);
      const itemIdKey = String(item.id || item._id || item.product || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      return (
        (nameKey && itemTitleKey === nameKey) ||
        (idKey && (itemTitleKey === idKey || itemIdKey === idKey))
      );
    });

    if (existing) {
      let currentQty = Number(existing.quantity || existing.qty || 1);
      let newQty = currentQty + d;
      if (newQty > 0 && !allowedCartQuantity(id, newQty, existing.variantKey)) return;
      if (newQty <= 0) {
        const index = CART_ITEMS.indexOf(existing);
        if (index > -1) {
          CART_ITEMS.splice(index, 1);
        }
        if (typeof showToast === "function") {
          showToast(
            `Removed ${cleanName || existing.title || "Item"} from cart`,
          );
        }
      } else {
        existing.quantity = newQty;
        existing.qty = newQty;
      }
    } else if (d > 0) {
      if (!allowedCartQuantity(id, d)) return;
      CART_ITEMS.push({
        id: id || String(Date.now()),
        title: cleanName || "Arshith Fresh Product",
        name: cleanName || "Arshith Fresh Product",
        price: sanitizeCartItemPrice(price),
        image: image || "assets/images/placeholder.svg",
        quantity: d,
        qty: d,
      });
    }
    saveCart();
  }

  window.syncProductCardSteppers = syncProductCardSteppers;
  let cardSyncPending = false;
  new MutationObserver((records) => {
    if (
      cardSyncPending ||
      !records.some((record) =>
        [...record.addedNodes].some(
          (node) =>
            node.nodeType === 1 &&
            (node.matches(".product-card,.af-product-card") ||
              node.querySelector(".product-card,.af-product-card")),
        ),
      )
    )
      return;
    cardSyncPending = true;
    requestAnimationFrame(() => {
      cardSyncPending = false;
      syncProductCardSteppers();
    });
  }).observe(document.body, { childList: true, subtree: true });
  window.changeCardItemQty = changeCardItemQty;

  if (typeof document !== "undefined") {
    document.addEventListener(
      "click",
      function (e) {
        const btn = e.target.closest(".stepper-btn");
        if (!btn) return;

        const overlay = btn.closest(".product-qty-overlay");
        if (overlay) {
          e.preventDefault();
          e.stopPropagation();

          const card = overlay.closest(
            ".product-card, .af-product-card, .collection-product-card, .collection-product-card-box, .product-item, .card",
          );
          const addBtn = card
            ? card.querySelector(
                ".add-to-cart-btn, [onclick*='addToStoreCart']",
              )
            : null;

          let info =
            parseAddToCartArgs(overlay) ||
            parseAddToCartArgs(addBtn) ||
            parseAddToCartArgs(card);

          if (!info || !info.id || !info.name) {
            if (card) {
              const linkEl = card.querySelector("a[href*='id=']");
              if (linkEl) {
                const hrefStr = linkEl.getAttribute("href") || "";
                const match = hrefStr.match(/[?&]id=([^&]+)/);
                if (match) {
                  const idFromUrl = match[1];
                  const titleEl = card.querySelector(
                    ".card__heading, .product-title, .af-product-title, h3, h2",
                  );
                  const titleText = titleEl
                    ? titleEl.textContent.trim()
                    : idFromUrl;
                  const priceEl = card.querySelector(".sale-price, .price");
                  const priceVal = priceEl
                    ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ""))
                    : 0;
                  const imgEl = card.querySelector("img.primary-img, img");
                  const imgUrl = imgEl ? imgEl.src : "";
                  info = {
                    id: idFromUrl,
                    name: titleText,
                    price: priceVal,
                    image: imgUrl,
                  };
                }
              }
            }
          }

          if (!info || (!info.id && !info.name)) return;

          const id = info.id || info.name;
          const name = info.name || info.id;
          const price = Number(info.price) || 0;
          const image = info.image || "";

          overlay.dataset.productId = id;
          overlay.dataset.productName = name;
          overlay.dataset.productPrice = price;
          overlay.dataset.productImage = image;

          if (
            !overlay.classList.contains("in-cart") ||
            btn.classList.contains("stepper-add-single")
          ) {
            addToStoreCart(id, name, price, image, 1);
          } else {
            const delta = btn.classList.contains("stepper-minus") ? -1 : 1;
            changeCardItemQty(id, name, price, image, delta);
          }
        }
      },
      true,
    );
  }

  function addToStoreCart(
    id,
    name,
    price,
    image,
    qty = 1,
    weight = "",
    originalPrice = 0,
    productId = "",
    variantKey = "",
  ) {
    if (!id && !name) return;
    CART_ITEMS = consolidateCartItems(CART_ITEMS);
    const cleanName = String(name || id || "")
      .trim()
      .replace(/([a-zA-Z0-9])\(/g, "$1 (");
    const nameKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const idKey = String(id || name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const addQty = Number(qty) || 1;
    if (!Number.isInteger(Number(qty)) || Number(qty) < 1) return;

    const existing = CART_ITEMS.find((item) => {
      if (variantKey && item.variantKey) return item.variantKey === variantKey && (item.product === productId || item.id === id);
      const itemTitleKey = normalizeCartProductKey(item);
      const itemIdKey = String(item.id || item._id || item.product || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      return (
        (nameKey && itemTitleKey === nameKey) ||
        (idKey && (itemTitleKey === idKey || itemIdKey === idKey))
      );
    });

    let finalQty = addQty;
    if (
      !allowedCartQuantity(
        id,
        addQty +
          (existing ? Number(existing.quantity || existing.qty || 0) : 0),
        variantKey
      )
    )
      return;
    let sanitizedPrice = sanitizeCartItemPrice(price);

    let finalWeight = weight;
    if (!finalWeight) {
      if (cleanName.includes("500gram") || cleanName.includes("500g"))
        finalWeight = "500gram";
      else if (cleanName.includes("250g")) finalWeight = "250g";
      else if (existing && (existing.weight || existing.unit))
        finalWeight = existing.weight || existing.unit;
      else finalWeight = "";
    }

    const pricing = calculateProductPricing({
      id,
      name: cleanName,
      price: sanitizedPrice,
      originalPrice: Number(originalPrice || 0),
      unit: finalWeight,
    });
    sanitizedPrice = pricing.price;
    const origPrice = pricing.originalPrice;
    const discountPct = pricing.discount;

    if (existing) {
      existing.quantity =
        Number(existing.quantity || existing.qty || 1) + addQty;
      existing.qty = existing.quantity;
      existing.price = sanitizedPrice;
      existing.originalPrice = origPrice;
      existing.discount = discountPct;
      if (productId) existing.product = productId;
      if (variantKey) existing.variantKey = variantKey;
      if (finalWeight) {
        existing.weight = finalWeight;
        existing.unit = finalWeight;
      }
      finalQty = existing.quantity;
    } else {
      CART_ITEMS.push({
        id: id || String(Date.now()),
        title: cleanName || "Arshith Fresh Product",
        name: cleanName || "Arshith Fresh Product",
        price: sanitizedPrice,
        originalPrice: origPrice,
        discount: discountPct,
        image: image || "assets/images/placeholder.svg",
        quantity: addQty,
        qty: addQty,
        weight: finalWeight,
        unit: finalWeight,
        ...(productId ? { product: productId } : {}),
        ...(variantKey ? { variantKey } : {}),
      });
    }
    saveCart();
    if (typeof showToast === "function") {
      showToast(`Added ${cleanName} to cart! (Quantity: ${finalQty})`);
    } else {
      alert(`Added ${cleanName} to cart! (Quantity: ${finalQty})`);
    }
    return true;
  }
  window.addToStoreCart = addToStoreCart;

  // Revalidate saved lines by database ID or exact legacy handle. Never substitute a different pack.
  window.refreshCartCatalog = async function () {
    if (!CART_ITEMS.length) return;
    const container = document.getElementById('cartPageContainer');
    try {
      const products = await loadSavedItemCatalog();
      window.ALL_STOREFRONT_PRODUCTS = products;
      CART_ITEMS.forEach(item => {
        const product = matchSavedItem(products, item);
        const packs = getProductWeightVariants(product);
        const pack = item.variantKey ? packs[item.variantKey] :
          Object.values(packs).find(v => !v.configured || normalizeProductUnit(v.weight) === normalizeProductUnit(item.unit));
        item.unavailable = !pack || pack.countInStock < item.quantity;
        if (!pack) return;
        const pricing = calculateProductPricing(product, pack);
        Object.assign(item, { product:product._id, title:product.name, name:product.name,
          price:pricing.price, originalPrice:pricing.originalPrice, discount:pricing.discount,
          image:pack.image || product.image || item.image, weight:pack.weight, unit:pack.weight,
          variantKey:pack.configured ? pack.key : '' });
      });
      saveCart();
      renderCartPage();
    } catch {
      container.querySelector('.cart-retry')?.remove();
      const retry = document.createElement('button');
      retry.className = 'cart-retry';
      retry.type = 'button';
      retry.textContent = 'Saved cart shown. Retry current prices and stock';
      retry.onclick = () => { retry.remove(); window.refreshCartCatalog(); };
      container.prepend(retry);
    }
  };

  function updateCartQuantity(index, newQty) {
    const qtyNum = Number(newQty);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      if (index >= 0 && index < CART_ITEMS.length) {
        CART_ITEMS.splice(index, 1);
      }
    } else {
      if (CART_ITEMS[index]) {
        if (!allowedCartQuantity(CART_ITEMS[index].id, qtyNum, CART_ITEMS[index].variantKey)) return;
        CART_ITEMS[index].quantity = qtyNum;
        CART_ITEMS[index].qty = qtyNum;
      }
    }
    saveCart();
    if (typeof renderCartPage === "function") {
      try {
        renderCartPage();
      } catch (e) {}
    }
  }

  function removeFromCart(index) {
    CART_ITEMS.splice(index, 1);
    saveCart();
  }

  function ensureStickyCartBarElement() {
    if (
      document.body.classList.contains("phase2-shopping") &&
      window.matchMedia("(max-width: 991px)").matches
    ) {
      document.getElementById("stickyCartBar")?.remove();
      return null;
    }
    const path = window.location.pathname.toLowerCase();
    if (
      path.endsWith("/cart.html") ||
      path.endsWith("/cart") ||
      path.endsWith("/checkout.html") ||
      path.endsWith("/checkout") ||
      path.includes("/auth/") ||
      path.includes("login.html") ||
      path.includes("register.html") ||
      path.includes("create-account.html") ||
      path.includes("forgot-password.html") ||
      path.includes("reset-password.html") ||
      path.includes("/admin/")
    ) {
      const existing = document.getElementById("stickyCartBar");
      if (existing) {
        existing.style.setProperty("display", "none", "important");
      }
      return null;
    }

    let bar = document.getElementById("stickyCartBar");
    if (!bar) {
      bar = document.createElement("a");
      bar.id = "stickyCartBar";
      bar.className = "sticky-cart-bar";
      bar.setAttribute("aria-label", "Open cart");
      bar.innerHTML = `
                <div class="cart-bar-header" id="cartBarHeader">
                    Free delivery on larger orders
                </div>
                <div class="cart-bar-body">
                    <div class="cart-bar-left-group">
                        <span class="cart-bar-icon-box">🛒</span>
                        <span id="cartBarCount" class="cart-bar-count">0 items</span>
                        <span id="cartBarTotal" class="cart-bar-price">₹0</span>
                    </div>
                    <span class="cart-bar-link">Cart</span>
                </div>
            `;
      document.body.appendChild(bar);
    } else {
      const body = bar.querySelector(".cart-bar-body");
      if (body && !body.querySelector(".cart-bar-left-group")) {
        body.innerHTML = `
                    <div class="cart-bar-left-group">
                        <span class="cart-bar-icon-box">🛒</span>
                        <span id="cartBarCount" class="cart-bar-count">0 items</span>
                        <span id="cartBarTotal" class="cart-bar-price">₹0</span>
                    </div>
                    <span class="cart-bar-link">Cart</span>
                `;
      }
    }
    return bar;
  }

  function updateCartCountBadge() {
    let items = CART_ITEMS || [];
    try {
      const saved = localStorage.getItem("arshith_cart");
      items = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(items)) items = [];
      CART_ITEMS = items;
      window.CART_ITEMS = items;
    } catch (e) {}

    const totalCount = items.reduce(
      (sum, item) => sum + Math.max(1, Number(item.quantity || item.qty || 1)),
      0,
    );
    const subtotal = items.reduce(
      (sum, item) =>
        sum +
        Number(item.price || 0) *
          Math.max(1, Number(item.quantity || item.qty || 1)),
      0,
    );

    // Update all badge elements across pages
    const badges = document.querySelectorAll(
      ".cart-count, .cart-badge-num, #checkoutTopCartCount, .cart-count-badge",
    );
    badges.forEach((b) => {
      b.textContent = totalCount;
    });
    document.dispatchEvent(
      new CustomEvent("arshith:cartChanged", { detail: { count: totalCount } }),
    );

    // Always update any sticky cart bar count and price elements in the document
    const allBarCounts = document.querySelectorAll(
      "#cartBarCount, .cart-bar-count",
    );
    allBarCounts.forEach((el) => {
      el.textContent = `${totalCount} item${totalCount !== 1 ? "s" : ""}`;
    });

    const allBarTotals = document.querySelectorAll(
      "#cartBarTotal, .cart-bar-price",
    );
    allBarTotals.forEach((el) => {
      el.textContent = `₹${subtotal.toFixed(0)}`;
    });

    const barElement = ensureStickyCartBarElement();
    if (barElement) {
      const isModalActive = document.querySelector(
        '#arshithSignupModalOverlay.show, #arshithFestiveModalOverlay.show, .signup-modal-overlay.show, .festive-modal-overlay.show, .modal.show, .modal-overlay.show, [id*="Modal"][class*="show"], [id*="Overlay"][class*="show"]',
      );
      if (isModalActive || document.body.classList.contains("modal-open")) {
        barElement.style.setProperty("display", "none", "important");
        return;
      }

      const barHeader =
        document.getElementById("cartBarHeader") ||
        barElement.querySelector(".cart-bar-header");
      if (barHeader) {
        let freeThreshold = 2000;
        try {
          const raw = localStorage.getItem("arshith_delivery_settings");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.freeShippingThreshold !== undefined) {
              freeThreshold = Number(parsed.freeShippingThreshold) || 2000;
            }
          }
        } catch (e) {}

        if (subtotal >= freeThreshold) {
          barHeader.textContent = "🎉 You unlocked FREE Delivery!";
        } else if (subtotal > 0) {
          barHeader.textContent = `FREE Delivery on orders above ₹${freeThreshold.toLocaleString("en-IN")} (Add ₹${Math.max(0, freeThreshold - subtotal).toFixed(0)} more)`;
        } else {
          barHeader.textContent = `FREE Delivery on all orders above ₹${freeThreshold.toLocaleString("en-IN")}`;
        }
      }

      const cartUrl = getStoreCartUrl();
      barElement.setAttribute("href", cartUrl);
      barElement.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = cartUrl;
      };

      if (totalCount > 0) {
        barElement.style.cssText =
          "display: flex !important; opacity: 1 !important; visibility: visible !important; pointer-events: auto !important;";
      } else {
        barElement.style.setProperty("display", "none", "important");
      }
    }
  }

  function getStoreCartUrl() {
    const path = window.location.pathname;
    if (path.includes("/pages/")) {
      if (
        path.includes("/categories/") ||
        path.includes("/policies/") ||
        path.includes("/auth/")
      ) {
        return "../cart.html";
      }
      return "cart.html";
    }
    return "pages/cart.html";
  }

  function initStickyCartBar() {
    updateCartCountBadge();
  }

  // Auto-update badges & sticky bar on page load, history navigation, and cross-tab storage changes
  document.addEventListener("DOMContentLoaded", () => {
    updateCartCountBadge();
    initStickyCartBar();
    try {
      syncProductCardSteppers();
    } catch (e) {}
  });
  window.addEventListener("pageshow", () => {
    updateCartCountBadge();
    initStickyCartBar();
    try {
      syncProductCardSteppers();
    } catch (e) {}
  });
  window.addEventListener("storage", () => {
    updateCartCountBadge();
    initStickyCartBar();
    try {
      syncProductCardSteppers();
    } catch (e) {}
  });
  try {
    updateCartCountBadge();
    initStickyCartBar();
    syncProductCardSteppers();
  } catch (e) {}

  window.CART_ITEMS = CART_ITEMS;
  window.addToStoreCart = addToStoreCart;
  window.updateCartQuantity = updateCartQuantity;
  window.removeFromCart = removeFromCart;
  window.saveCart = saveCart;
  window.updateCartCountBadge = updateCartCountBadge;
  window.initStickyCartBar = initStickyCartBar;
  window.extractProductImageData = extractProductImageData;

  function getNeutralPlaceholder(depth) {
    if (depth === 2) return "../../assets/images/placeholder.svg";
    if (depth === 1) return "../assets/images/placeholder.svg";
    return "assets/images/placeholder.svg";
  }

  function extractProductImageData(p, fallbackDepth) {
    const depth = typeof fallbackDepth === "number" ? fallbackDepth : 0;
    const neutralPlaceholder = getNeutralPlaceholder(depth);
    if (!p || typeof p !== "object") {
      return {
        primary: neutralPlaceholder,
        hover: "",
        all: [neutralPlaceholder],
        hasValid: false,
      };
    }

    const allText =
      `${p.handle || ""} ${p.slug || ""} ${p.id || ""} ${p._id || ""} ${p.name || ""} ${p.title || ""} ${p.category || ""}`.toLowerCase();
    const isSeedProduct = allText.includes("seed");
    const isCastorProduct = allText.includes("castor");
    const isSesameOilProduct =
      (allText.includes("sesame") || allText.includes("gingelly")) &&
      allText.includes("oil") &&
      !isSeedProduct;
    const isCoconutOilProduct =
      allText.includes("coconut") && allText.includes("oil") && !isSeedProduct;

    const normKey = (u) =>
      String(u || "")
        .trim()
        .replace(/^https?:\/\/[^\/]+/, "")
        .replace(/^\//, "")
        .split("?")[0];

    const candidates = [];
    const addCandidate = (val) => {
      if (!val) return;
      let url = "";
      if (typeof val === "string") {
        url = val.trim();
      } else if (typeof val === "object") {
        url = (val.url || val.src || val.path || val.location || "").trim();
      }
      if (url.includes("arshithfresh.com/cdn/shop/files/")) {
        url = url.replace(
          /https?:\/\/arshithfresh\.com\/cdn\/shop\/files\//g,
          "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/",
        );
      }
      if (!url || url.includes("placeholder.svg")) return;
      if (
        isCastorProduct &&
        (url.includes("11.41.18_AM_3.jpg") ||
          url.includes("500ml") ||
          url.includes("500_ml") ||
          url.includes("7.28.40_PM_1") ||
          url.includes("castor_oil_back.jpg"))
      )
        return;
      if (
        url.includes("WhatsApp_Image_2025-08-06_at_4.24.45_PM") ||
        url.includes("WhatsApp_Image_2025-08-22_at_11.41.18_AM_2")
      )
        return;
      const cleanUrl = url.startsWith("/") || url.startsWith("data:")
        ? url
        : url.startsWith("http")
          ? url
          : "/" + url;
      if (!candidates.some((c) => normKey(c) === normKey(cleanUrl))) {
        candidates.push(cleanUrl);
      }
    };

    if (isSesameOilProduct) {
      candidates.push(
        "/assets/images/products/sesame_oil_250ml.jpg",
        "/assets/images/products/sesame_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_8.00.57_PM_64984681-9604-4e2d-9310-2e3b9187bec1.jpg?v=1757334050&width=533",
        "/assets/images/products/sesame_oil_bowl.jpg",
      );
    } else if (isCoconutOilProduct) {
      candidates.push(
        "/assets/images/products/coconut_oil_250ml.jpg",
        "/assets/images/products/coconut_oil_500ml.jpg",
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-06-30_at_7.28.41_PM_887d3105-a7d1-45a3-b1b0-e0054291d902.jpg?v=1757334050&width=533",
        "/assets/images/products/coconut_oil_bowl.jpg",
      );
    } else if (isCastorProduct) {
      candidates.push(
        "/assets/images/products/castor_oil_250ml.png",
        "/assets/images/products/castor_oil_comparison.jpg",
        "/assets/images/products/castor_oil_benefits.jpg",
      );
    } else {
      if (Array.isArray(p.images)) p.images.forEach(addCandidate);
      if (Array.isArray(p.imageUrls)) p.imageUrls.forEach(addCandidate);
      if (Array.isArray(p.photos)) p.photos.forEach(addCandidate);

      addCandidate(p.image);
      addCandidate(p.imageUrl);
      addCandidate(p.image_url);
      addCandidate(p.img);
      addCandidate(p.thumbnail);
      addCandidate(p.thumb);
      addCandidate(p.photo);
      addCandidate(p.src);
    }

    // If candidates is empty or has no valid non-placeholder images, search catalog or keyword fallbacks
    if (candidates.length === 0) {
      const pId = String(
        p.id || p._id || p.handle || p.slug || "",
      ).toLowerCase();
      const pName = String(
        p.name || p.title || p.productName || "",
      ).toLowerCase();
      const pCategory = String(p.category || "").toLowerCase();

      let catalogMatch = null;
      const searchPool =
        typeof window !== "undefined" &&
        Array.isArray(window.ALL_STOREFRONT_PRODUCTS) &&
        window.ALL_STOREFRONT_PRODUCTS.length > 0
          ? window.ALL_STOREFRONT_PRODUCTS
          : typeof FALLBACK_STOREFRONT_PRODUCTS !== "undefined"
            ? FALLBACK_STOREFRONT_PRODUCTS
            : [];

      if (Array.isArray(searchPool) && searchPool.length > 0) {
        catalogMatch = searchPool.find((item) => {
          const itemId = String(
            item.id || item._id || item.handle || item.slug || "",
          ).toLowerCase();
          const itemAliases = Array.isArray(item.aliases)
            ? item.aliases.map((a) => String(a).toLowerCase())
            : [];
          const itemName = String(item.name || item.title || "").toLowerCase();

          if (pId && (itemId === pId || itemAliases.includes(pId))) return true;
          if (pId && itemId && (itemId.includes(pId) || pId.includes(itemId)))
            return true;
          if (
            pName &&
            itemName &&
            (itemName === pName ||
              itemName.includes(pName) ||
              pName.includes(itemName))
          )
            return true;
          return false;
        });
      }

      if (catalogMatch) {
        addCandidate(catalogMatch.image);
        addCandidate(catalogMatch.imageUrl);
        if (Array.isArray(catalogMatch.images))
          catalogMatch.images.forEach(addCandidate);
        if (catalogMatch.hoverImage && !p.hoverImage)
          p.hoverImage = catalogMatch.hoverImage;
      }

      // Keyword fallback map if still no candidates
      if (candidates.length === 0) {
        const combinedText = `${pId} ${pName} ${pCategory}`.toLowerCase();
        const KEYWORD_IMAGE_MAP = [
          {
            keys: ["coriander seed", "coriander-seed", "coriander-premium"],
            url: "assets/images/products/coriander_seeds.jpg",
          },
          {
            keys: ["cumin seed", "cumin-seed", "cumin-premium"],
            url: "assets/images/products/cumin_seeds.jpg",
          },
          {
            keys: ["black pepper whole", "black-pepper-premium"],
            url: "assets/images/products/black_pepper.jpg",
          },
          {
            keys: ["star anise", "star-anise-premium"],
            url: "assets/images/products/star_anise.jpg",
          },
          {
            keys: ["chilli powder", "chilli-powder"],
            url: "assets/images/products/chilli-powder.jpg",
          },
          {
            keys: ["monthly grocery 6", "monthly-grocery-6-members"],
            url: "assets/images/products/monthly_grocery_6_members.jpg",
          },
          {
            keys: ["garlic powder", "velluli karam"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_3_6262e177-7c59-4137-afc4-5d486daa9175.jpg?v=1757334046&width=533",
          },
          {
            keys: ["chana dal spice", "pappula podi"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_2_717030b8-c8a8-40a4-bdf0-7e516dec3029.jpg?v=1757334045&width=533",
          },
          {
            keys: ["nalla karam"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.02_PM_c823be1b-85bf-4371-8236-9e09b3af2ef5.jpg?v=1757334045&width=533",
          },
          {
            keys: ["kobbari karam"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_33a6719d-7dd6-4772-add2-2a37e2461d57.jpg?v=1757334044&width=533",
          },
          {
            keys: ["karivepaku karam"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.01_PM_1_aefb0a70-8bbf-4ec8-a727-8494ca7dbf25.jpg?v=1757334044&width=533",
          },
          {
            keys: ["garam masala"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.19.00_PM_1_f852ab1e-089c-4aa7-bdf2-5b927a7c735d.jpg?v=1757334044&width=533",
          },
          {
            keys: ["flax seed", "flax-seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_2_ce2dcb8e-81dc-46c5-b343-1a14dff25208.jpg?v=1757334053&width=533",
          },
          {
            keys: ["chia seed", "chia-seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-04_at_9.43.11_AM_88a83afd-35c7-4178-ad6f-170645b5294e.jpg?v=1757333987&width=533",
          },
          {
            keys: ["pumpkin seed", "pumpkin-seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_75dca399-7bd1-4c42-a209-50572b825bbe.jpg?v=1757334052&width=533",
          },
          {
            keys: ["sunflower seed", "sunflower-seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
          },
          {
            keys: ["watermelon seed", "watermelon-seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_97f038b4-8e5f-4d8c-92db-2f4ea8bd24c0.jpg?v=1757333989&width=533",
          },
          {
            keys: ["sabja", "basil seed"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.02_PM_1_50ee6a3f-891c-482c-95cd-e8fb3bace709.jpg?v=1757333999&width=533",
          },
          {
            keys: ["poppy", "khasa"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_2.34.06_PM_a31b633d-23d9-4314-9b5b-8dcdd932dab6.jpg?v=1757334024&width=533",
          },
          {
            keys: ["sesame seed", "sesame-seed", "til seed", "sesame seeds"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.04.03_PM_1_6a153ddd-2028-47c7-8388-3b9f9c660240.jpg?v=1757333989&width=533",
          },
          {
            keys: ["groundnut oil", "groundnut-oil"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
          },
          {
            keys: ["sunflower oil", "sunflower-oil"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM.jpg?v=1757334052&width=533",
          },
          {
            keys: ["sesame oil", "sesame-oil"],
            url: "/assets/images/products/sesame_oil_250ml.jpg",
          },
          {
            keys: ["castor oil", "castor-oil", "castor"],
            url: "/assets/images/products/castor_oil_250ml.png",
          },
          {
            keys: ["coconut oil", "coconut-oil"],
            url: "/assets/images/products/coconut_oil_250ml.jpg",
          },
          {
            keys: ["neem oil", "neem-oil"],
            url: "/assets/images/products/sesame_oil_bowl.jpg",
          },
          {
            keys: ["ghee", "buffalo ghee"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-09-15_at_4.34.52_PM.jpg?v=1757934372&width=533",
          },
          {
            keys: ["cashew", "kaju"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.38_PM_83923da9-b7e9-4467-9bb3-93cfc319c5c2.jpg?v=1757334003&width=533",
          },
          {
            keys: ["almond", "badam"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2112456d-40bc-4ca8-a380-52828943ee32.jpg?v=1757334003&width=533",
          },
          {
            keys: ["fig", "anjeer"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-16_at_6.03.06_PM_34ff0f49-adf5-47c3-979c-8e5ab7a6db71.jpg?v=1757334000&width=533",
          },
          {
            keys: ["walnut", "akhrot"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_4.52.28_PM_2_372210ff-499e-4854-b1ba-7ac50bb3a105.jpg?v=1757334002&width=533",
          },
          {
            keys: ["pistachio", "pista"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-22_at_7.45.30_PM_6c318297-0c92-4757-979e-e2f0cfce82b1.jpg?v=1757333991&width=533",
          },
          {
            keys: ["raisin", "kishmish"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-23_at_11.08.13_AM_4544f222-b6d5-41c1-9080-60b5e28a5cf5.jpg?v=1757334001&width=533",
          },
          {
            keys: ["date", "khajoor"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-08_at_5.03.23_PM_21ec1f88-8a08-488f-a8ce-1967e45fef85.jpg?v=1757333990&width=533",
          },
          {
            keys: ["pickle", "avakai"],
            url: "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-20_at_12.12.10_PM_1_7e869e3d-6430-4313-8bcd-0f07e53ad1ed.jpg?v=1757333951",
          },
        ];

        for (const mapItem of KEYWORD_IMAGE_MAP) {
          if (mapItem.keys.some((k) => combinedText.includes(k))) {
            addCandidate(mapItem.url);
            break;
          }
        }
      }
    }

    const apiHost = window.storeApiOrigin;

    const resolvedUrls = candidates
      .map((url) => {
        if (!url) return "";
        if (
          url.startsWith("http://") ||
          url.startsWith("https://") ||
          url.startsWith("data:image/")
        ) {
          return url;
        }
        if (url.startsWith("//")) {
          return window.location.protocol + url;
        }
        const cleanPath = url.startsWith("/") ? url : "/" + url;
        return window.resolveProductImageUrl(url);
      })
      .filter(Boolean);

    let hoverCandidate = "";
    if (p.hoverImage) {
      const hVal =
        typeof p.hoverImage === "string"
          ? p.hoverImage.trim()
          : (p.hoverImage.url || p.hoverImage.src || "").trim();
      if (hVal && !hVal.includes("placeholder.svg")) {
        if (
          hVal.startsWith("http://") ||
          hVal.startsWith("https://") ||
          hVal.startsWith("data:image/")
        ) {
          hoverCandidate = hVal;
        } else if (hVal.startsWith("//")) {
          hoverCandidate = window.location.protocol + hVal;
        } else {
          const cleanH = hVal.startsWith("/") ? hVal : "/" + hVal;
          hoverCandidate = window.resolveProductImageUrl(hVal);
        }
      }
    }

    const primary =
      resolvedUrls.length > 0 ? resolvedUrls[0] : neutralPlaceholder;
    let hover = "";
    if (resolvedUrls.length > 1 && resolvedUrls[1] !== primary) {
      hover = resolvedUrls[1];
    } else if (hoverCandidate && hoverCandidate !== primary) {
      hover = hoverCandidate;
    }

    const allFinal = [...resolvedUrls];
    if (hover && !allFinal.includes(hover)) {
      allFinal.push(hover);
    }

    return {
      primary,
      hover,
      all: allFinal.length > 0 ? allFinal : [neutralPlaceholder],
      hasValid: allFinal.length > 0,
    };
  }

  function formatPriceNum(val) {
    if (typeof val !== "number" || isNaN(val)) val = Number(val) || 0;
    if (val % 1 !== 0) {
      return val.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return Math.round(val).toLocaleString("en-IN");
  }
  window.formatPriceNum = formatPriceNum;

  function calculateProductPricing(p, variant = null) {
    const source = variant || p || {};
    const money = value => Number.isFinite(Number(value)) && Number(value)>=0 ? Math.round(Number(value)*100) : 0;
    const sale = money(source.price ?? source.salePrice ?? source.discountedPrice);
    const compare = Math.max(sale,money(source.originalPrice ?? source.regularPrice ?? source.price));
    const saved = compare-sale;
    return {price:sale/100,salePrice:sale/100,discountedPrice:sale/100,originalPrice:compare/100,regularPrice:compare/100,savings:saved/100,discount:compare>0?Math.round(saved*100/compare):0};
  }
  window.calculateProductPricing = calculateProductPricing;

  function calculate22PercentDiscount(originalPrice) {
    const orig = Math.max(0, Number(originalPrice) || 0);
    const disc = Math.round(orig * 0.78);
    const save = orig - disc;
    return {
      originalPrice: orig,
      discountedPrice: disc,
      savings: save,
      discountPercent: 22,
    };
  }
  window.calculate22PercentDiscount = calculate22PercentDiscount;

  // UI: PRODUCT CARD
  function createProductCardHTML(p, options = {}) {
    if (!p || isIncompleteStorefrontProduct(p)) return "";
    try {
      const path = window.location.pathname.toLowerCase();
      let depth = 0;
      if (
        path.includes("/pages/categories/") ||
        path.includes("/pages/auth/") ||
        path.includes("/pages/policies/")
      ) {
        depth = 2;
      } else if (path.includes("/pages/")) {
        depth = 1;
      }

      const neutralPlaceholder = getNeutralPlaceholder(depth);
      const imgData = extractProductImageData(p, depth);
      const primaryImgUrl = imgData.primary;
      const secondImgUrl = imgData.hover;
      const hasSecondImage = Boolean(secondImgUrl);

      const rawName =
        p.name || p.title || p.productName || "Arshith Fresh Product";
      const name = rawName.replace(/"/g, "&quot;");
      const referenceShelf = options.referenceShelf === true;
      const cardName = referenceShelf ? escapeHtml(rawName.replace(/\s*\(Premium Quality\)/gi, "").trim()) : name;
      const safeImgForJs = primaryImgUrl.replace(/['"\\]/g, "\\$&");

      const isGheeOrHoney =
        typeof isGheeOrHoneyProduct === "function"
          ? isGheeOrHoneyProduct(p)
          : false;
      const isOilWithVariants =
        typeof isOilWithVariantsProduct === "function"
          ? isOilWithVariantsProduct(p)
          : false;
      const isSpiceWithVariants =
        typeof isSpiceOrPowderWithVariants === "function"
          ? isSpiceOrPowderWithVariants(p)
          : false;
      const weightVariants = getProductWeightVariants(p);
      const currentVariant = weightVariants[options.variantKey] || weightVariants[getPreferredWeightKey(p, weightVariants)] || null;
      const hasVariants = Boolean(currentVariant &&
        (currentVariant.configured || isGheeOrHoney || isOilWithVariants || isSpiceWithVariants));

      const baseId =
        p.handle ||
        p.slug ||
        p.id ||
        p._id ||
        (rawName || "").toLowerCase().replace(/[^a-z0-9]/g, "-");
      const id =
        hasVariants && currentVariant
          ? `${baseId}_${(currentVariant.configured ? currentVariant.key : currentVariant.weight).replace(/[^a-zA-Z0-9]/g, "")}`
          : baseId;

      const cleanBaseName = rawName
        .replace(
          /\s*-\s*(100gram|250gram|100g|250g|100\s*g|250\s*g|250ml|500ml|250\s*ml|500\s*ml|500gram|500g|250\s*g|500\s*g|1litre|1\s*litre|1l|1\s*kg|1kg)/gi,
          "",
        )
        .trim();
      const displayName =
        hasVariants && currentVariant
          ? `${cleanBaseName} - ${currentVariant.weight}`
          : rawName;
      const safeDisplayNameForJs = displayName.replace(/['"\\]/g, "\\$&");

      const cardWeight = currentVariant?.weight || p.weight || p.unit;
      const canonicalProductId = /^[a-f0-9]{24}$/i.test(String(p._id || "")) ? String(p._id) : "";
      const safeVariantKey = escapeHtml(String(currentVariant?.configured ? currentVariant.key : "").replace(/[\\']/g, "\\$&"));
      const pricing = calculateProductPricing(p, currentVariant);
      const price = pricing.price;
      const discPrice = pricing.price;
      const originalPrice = pricing.originalPrice;
      const origPrice = pricing.originalPrice;
      const savings = pricing.savings;
      const discount = pricing.discount;
      const reviewsCount = Number(p.reviewsCount || p.numReviews) || 0;
      const rating = Math.min(
        5,
        Math.max(0, Number(p.rating || p.averageRating) || 0),
      );
      const ratingStars = rating
        ? "★".repeat(Math.round(rating)) + "☆".repeat(5 - Math.round(rating))
        : "";

      let productUrl = "pages/product.html";
      if (depth === 2) productUrl = "../product.html";
      else if (depth === 1) productUrl = "product.html";
      if (baseId) productUrl += `?id=${encodeURIComponent(baseId)}`;
      if (currentVariant?.configured) productUrl += `&variant=${encodeURIComponent(currentVariant.key)}`;

      const inStock = Boolean(currentVariant && currentVariant.countInStock > 0);
      const isWishlisted =
        typeof isItemInWishlist === "function"
          ? isItemInWishlist(baseId)
          : false;

      const searchKey =
        typeof getCardProductKey === "function"
          ? getCardProductKey(id, displayName)
          : id;
      const idKey = String(id || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const cartItem =
        typeof CART_ITEMS !== "undefined" && Array.isArray(CART_ITEMS)
          ? CART_ITEMS.find((item) => {
              const itemKey =
                typeof normalizeCartProductKey === "function"
                  ? normalizeCartProductKey(item)
                  : "";
              const itemIdKey = String(
                item.id || item._id || item.product || "",
              )
                .toLowerCase()
                .replace(/[^a-z0-9]/g, "");
              return (
                (itemKey && (itemKey === searchKey || itemKey === idKey)) ||
                (itemIdKey && itemIdKey === idKey)
              );
            })
          : null;

      const qty = cartItem ? Number(cartItem.quantity || cartItem.qty || 0) : 0;
      const isInCart = qty > 0;

      const stepperHTML = inStock
        ? `
                <div class="product-qty-overlay ${isInCart ? "in-cart" : ""}" 
                     data-product-id="${id}" 
                     data-base-id="${baseId}"
                     data-product-name="${safeDisplayNameForJs}" 
                     data-product-price="${discPrice}" 
                     data-product-image="${safeImgForJs}" 
                     data-rendered-qty="${qty}"
                     onclick="event.stopPropagation();">
                    ${
                      isInCart
                        ? `
                        <button type="button" class="stepper-btn stepper-minus" aria-label="Decrease quantity">−</button>
                        <span class="stepper-qty">${qty}</span>
                        <button type="button" class="stepper-btn stepper-plus" aria-label="Increase quantity">+</button>
                    `
                        : `
                        <button type="button" class="stepper-btn stepper-add-single" aria-label="Add to cart">+</button>
                    `
                    }
                </div>
            `
        : "";

      return `
                <div class="product-card ${discount > 0 ? "" : "no-product-discount"} ${inStock ? "" : "product-card-out-of-stock"}" data-product-id="${id}" data-base-id="${baseId}" data-product-name="${safeDisplayNameForJs}" data-product-price="${discPrice}" data-product-original-price="${originalPrice}">
                    <a href="${productUrl}" class="product-card-link" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; justify-content: space-between; flex: 1 1 100%; height: 100%; cursor: pointer;">
                        <div class="product-image-container ${hasSecondImage ? "has-second-img" : ""}">
                            <span class="card-discount-tag">${discount}% OFF</span>
                            <button type="button" class="product-card-wishlist-btn ${isWishlisted ? "active" : ""}" onclick="event.preventDefault(); event.stopPropagation(); toggleWishlistFromCard('${baseId}', '${safeDisplayNameForJs}', ${discPrice}, '${safeImgForJs}', this)" title="${isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}" aria-label="Wishlist">
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="${isWishlisted ? "#FF6A1F" : "none"}" stroke="${isWishlisted ? "#FF6A1F" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                                </svg>
                            </button>
                            ${!inStock ? `<span class="card-out-of-stock-tag" style="position: absolute; top: 10px; right: 10px; background: #dc2626; color: #fff; font-size: 11px; font-weight: 700; padding: 4px 8px; border-radius: 4px; z-index: 2; letter-spacing: 0.5px;">OUT OF STOCK</span>` : ""}
                            <img loading="lazy" decoding="async" src="${primaryImgUrl}" alt="${name}" class="primary-img" style="${inStock ? "" : "opacity: 0.7;"}" onerror="this.onerror=null; this.src='${neutralPlaceholder}';">
                            ${hasSecondImage ? `<img loading="lazy" decoding="async" src="${secondImgUrl}" alt="${name} hover image" class="hover-img" onerror="this.onerror=null; this.style.display='none';">` : ""}
                        </div>
                        <div class="product-info">
                            <h3 class="card__heading" title="${name}">${cardName}</h3>
                            ${cardWeight ? `<span class="product-card-weight">${escapeHtml(String(cardWeight))}</span>` : ""}
                            <div class="rating-box" style="display:${rating || reviewsCount ? "flex" : "none"};">
                                <span class="rating-stars">${ratingStars}</span>
                                <span class="rating-text">${rating ? `${rating.toFixed(1)} / 5.0` : ""}${reviewsCount ? `${rating ? " " : ""}(${reviewsCount})` : ""}</span>
                            </div>
                            <div class="price-box">
                                <div class="price-row" style="display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%;">
                                    <span class="sale-price" style="font-weight: 800; color: #003805; font-size: 18.5px; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(discPrice)}</span>
                                    <span class="regular-price" style="text-decoration: line-through; color: #94a3b8; font-size: 14px; font-weight: 500; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(originalPrice)}</span>
                                    <span class="badge-22-off" style="background: #e6f7ed; color: #0f7139; font-weight: 800; font-size: 11px; padding: 2.5px 6px; border-radius: 4px; border: 1px solid #bbf7d0; font-family: 'Plus Jakarta Sans', sans-serif;">${discount}% OFF</span>
                                </div>
                                <div class="savings-row" style="color: #16a34a; font-size: 13px; font-weight: 700; text-align: center; width: 100%; margin-top: 3px; font-family: 'Plus Jakarta Sans', sans-serif;">
                                    Save ₹${formatPriceNum(savings)}
                                </div>
                            </div>
                        </div>
                    </a>
                    <div class="af-card-action product-card-action">
                    ${isInCart ? stepperHTML : ""}
                    ${
                      inStock
                        ? `
                        <button class="add-to-cart-btn" style="display: ${isInCart ? "none" : "flex"} !important;" onclick="addToStoreCart('${id}', '${safeDisplayNameForJs}', ${discPrice}, '${safeImgForJs}', 1, '${escapeHtml(String(currentVariant?.weight || p.unit || "").replace(/[\\']/g, "\\$&"))}', ${originalPrice}, '${canonicalProductId}', '${safeVariantKey}')">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/></svg><span>Add to Cart</span>'}</button>
                    `
                        : `
                        <button class="add-to-cart-btn disabled" disabled style="background: #f1f5f9; color: #94a3b8; border: 1px solid #cbd5e1; cursor: not-allowed; opacity: 0.85;">OUT OF STOCK</button>
                    `
                    }
                    </div>
                </div>
            `;
    } catch (err) {
      console.error("Error creating product card HTML:", err);
      return "";
    }
  }
  window.createProductCardHTML = createProductCardHTML;

  // 3. Sync Storefront Homepage Collections from Database
  async function syncStorefrontCollections() {
    const slider =
      document.querySelector(".categories-grid, .categories-slider") ||
      document.getElementById("categoriesSlider");
    if (!slider) return;

    function getCanonicalColImage(col) {
      if (
        col &&
        col.image &&
        typeof col.image === "string" &&
        col.image.startsWith("http")
      )
        return col.image;
      const t = (col ? col.title || col.name || "" : "").toLowerCase();
      if (t.includes("pickle"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-20_at_12.12.10_PM_1_7e869e3d-6430-4313-8bcd-0f07e53ad1ed.jpg?v=1757333951";
      if (t.includes("oil"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=400";
      if (
        t.includes("dry fruit") ||
        t.includes("nut") ||
        t.includes("badam") ||
        t.includes("kaju")
      )
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/seeds_dry_fruits_nuts_webp_200x200_crop_center.jpg?v=1746963459";
      if (t.includes("seed"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/dry_seeds_200x200_crop_center.jpg?v=1746963515";
      if (t.includes("ghee") || t.includes("honey"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/ghee_1_200x200_crop_center.jpg?v=1746964905";
      if (t.includes("cooking") || t.includes("essential"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/groceries_200x200_crop_center.jpg?v=1746965740";
      if (t.includes("flour") || t.includes("rava"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-29_at_6.10.09_PM.jpg?v=1757333959";
      if (t.includes("beverage") || t.includes("tea") || t.includes("coffee"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-28_at_11.42.12_AM_f7566d9e-a9e4-4ac2-b2ae-a3a41b1033db.jpg?v=1757333974";
      if (t.includes("papad") || t.includes("snack"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-05-28_at_11.47.09_AM_55bb1b27-9dda-427f-90cc-db75f714c870.jpg?v=1757333973";
      if (t.includes("powder") || t.includes("podi") || t.includes("masala"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-07-31_at_7.42.30_PM_1_92dd0928-e3ea-4b36-84ec-ea82c7efd33f.jpg?v=1758619712";
      if (t.includes("spice"))
        return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/spice_200x200_crop_center.png?v=1746963495";
      return "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/groceries_200x200_crop_center.jpg?v=1746965740";
    }

    const drawCollections = (collections) => {
      if (!Array.isArray(collections) || collections.length === 0) return;

      collections.sort((a, b) => {
        const orderA =
          typeof a.sortOrder === "number"
            ? a.sortOrder
            : String(a.title || "")
                  .toLowerCase()
                  .includes("household")
              ? 99
              : 50;
        const orderB =
          typeof b.sortOrder === "number"
            ? b.sortOrder
            : String(b.title || "")
                  .toLowerCase()
                  .includes("household")
              ? 99
              : 50;
        return orderA - orderB;
      });

      const pathname = window.location.pathname.toLowerCase();
      const inCategoriesDir = pathname.includes("/pages/categories/");
      const inPagesDir = pathname.includes("/pages/");

      let pagePrefix = "pages/";
      if (inCategoriesDir) pagePrefix = "../";
      else if (inPagesDir) pagePrefix = "";

      const priority = ['dry-fruits-nuts','dry-fruits','dry-seeds','seeds','ghee-and-honey','ghee-honey','oils-natural-extracts','oils','spice-powders-podulu','powders-masalas'];
      const rank = collection => {
        const index = priority.indexOf(collection.slug);
        return index < 0 ? priority.length : index;
      };
      collections.sort((a,b) => rank(a) - rank(b));
      const assetPrefix = inCategoriesDir ? "../../" : inPagesDir ? "../" : "";
      // The store's own category photos; a drawn icon stands in if one cannot load.
      // A category the store adds later shows its own picture instead.
      const photoBase = "https://cdn.shopify.com/s/files/1/0858/0772/6869/collections/";
      const categoryPhoto = (text) => {
        const rules = [
          [/dry.?fruit|badam|kaju|\bnuts?\b/, "seeds_dry_fruits_nuts_webp_200x200_crop_center.jpg?v=1746963459", "dry-fruits"],
          [/seed/, "dry_seeds_200x200_crop_center.jpg?v=1746963515", "seeds"],
          [/ghee|honey/, "ghee_1_200x200_crop_center.jpg?v=1746964905", "ghee-honey"],
          [/oil/, "oil_n_natural_extract_200x200_crop_center.jpg?v=1746964936", "oils"],
          [/powder|podi|podulu|masala/, "powders_200x200_crop_center.jpg?v=1743477019", "powders"],
        ];
        const match = rules.find(([pattern]) => pattern.test(text.toLowerCase()));
        return match ? categoryImage(photoBase + match[1], match[2]) : "";
      };
      const categoryImage = (src, icon) =>
        `<img src="${escapeHtml(src)}" alt="" class="category-icon category-photo" width="200" height="200" onerror="this.onerror=null;this.src='${assetPrefix}assets/images/icons/cat-${icon}.svg';">`;
      const allProductsCard = `
                <a href="${pagePrefix}collections.html?category=all" class="category-card">
                    <div class="category-img-container">${categoryImage(photoBase + "groceries_200x200_crop_center.jpg?v=1746965740", "all")}</div>
                    <h3 class="category-name">All Products</h3>
                </a>
            `;

      const html = allProductsCard +
        collections
          .map((col) => {
            const label = { 'dry-fruits-nuts':'Dry Fruits', 'dry-fruits':'Dry Fruits', 'dry-seeds':'Seeds', 'seeds':'Seeds', 'ghee-honey':'Ghee & Honey', 'ghee-and-honey':'Ghee & Honey',
              'oils-natural-extracts':'Oils', 'oils':'Oils', 'spice-powders-podulu':'Powders', 'powders-masalas':'Powders' };
            const title = label[col.slug] || escapeHtml(col.title || "Category");
            const photo = categoryPhoto(`${col.slug || ""} ${col.title || ""}`);
            const slug = col.slug || title.toLowerCase().replace(/\s+/g, "-");

            let link = `${pagePrefix}collections.html?category=${encodeURIComponent(slug)}`;
            if (slug === "pickles")
              link = `${pagePrefix}categories/pickles.html`;
            else if (slug === "oils-natural-extracts" || slug === "oils")
              link = `${pagePrefix}categories/oils-natural-extracts.html`;
            else if (slug === "dry-fruits-nuts" || slug === "dry-fruits")
              link = `${pagePrefix}categories/dry-fruits-nuts.html`;
            else if (slug === "seeds" || slug === "dry-seeds")
              link = `${pagePrefix}categories/dry-seeds.html`;
            else if (slug === "ghee-honey" || slug === "ghee-and-honey")
              link = `${pagePrefix}categories/ghee-and-honey.html`;
            else if (slug === "cooking-essentials")
              link = `${pagePrefix}categories/cooking-essentials.html`;
            else if (slug === "spices")
              link = `${pagePrefix}categories/spices.html`;
            else if (
              slug === "powders-masalas" ||
              slug === "spice-powders-podulu"
            )
              link = `${pagePrefix}categories/spice-powders-podulu.html`;

            return `
                    <a href="${link}" class="category-card">
                        <div class="category-img-container">
                            ${photo
                              ? photo
                              : `<img src="${escapeHtml(getCanonicalColImage(col))}" alt="" class="category-img" onerror="this.onerror=null;this.src='${assetPrefix}assets/images/icons/cat-all.svg';">`}
                        </div>
                        <h3 class="category-name">${title}</h3>
                    </a>
                `;
          })
          .join("");
      if (slider.drawnCategories === html) return;
      slider.drawnCategories = html;
      slider.innerHTML = html;
      slider.scrollLeft = 0;
      requestAnimationFrame(() => {
        slider.scrollLeft = 0;
      });
      setTimeout(() => {
        slider.scrollLeft = 0;
      }, 60);
    };

    try {
      const saved = localStorage.getItem("arshith_cached_collections");
      if (saved) drawCollections(JSON.parse(saved));
    } catch (_) { /* The live list below still fills the row. */ }
    try {
      const res = await window.fetchStoreApi(`${window.storeApiOrigin}/api/collections`);
      if (!res.ok) return;
      const collections = window.resolveApiImages(await res.json());
      drawCollections(collections);
      try { localStorage.setItem("arshith_cached_collections", JSON.stringify(collections)); } catch (_) {}
    } catch (e) {
      console.error("Failed to sync storefront collections slider:", e);
    }
  }

  // 4. Sync Single Product Detail View (if on product view page or ?id= is present)
  async function syncSingleProductView(overrideId = null) {
    const viewContainer =
      document.getElementById("productDetailView") ||
      document.getElementById("singleProductContainer");
    if (!viewContainer) return;

    const urlParams = new URLSearchParams(window.location.search);
    const productId =
      overrideId ||
      urlParams.get("id") ||
      urlParams.get("handle") ||
      urlParams.get("slug") ||
      urlParams.get("product") ||
      urlParams.get("productId");
    const apiHost = window.storeApiOrigin;

    const request = Symbol();
    viewContainer.catalogRequest = request;
    // Reset current detail product state to avoid stale navigation state
    window.CURRENT_DETAIL_PRODUCT = null;

    function findInList(list, idOrSlug) {
      if (!Array.isArray(list) || list.length === 0 || !idOrSlug) return null;
      const target = String(idOrSlug).trim().toLowerCase();
      const targetKey = target.replace(/[^a-z0-9]/g, "");

      function getPId(p) {
        if (!p) return "";
        if (typeof p._id === "string") return p._id.toLowerCase();
        if (p._id && p._id.$oid) return String(p._id.$oid).toLowerCase();
        if (p._id && typeof p._id.toString === "function")
          return p._id.toString().toLowerCase();
        return String(p.id || p.handle || p.slug || "").toLowerCase();
      }

      // 1. Exact ID, _id, handle, slug, or alias match
      let found = list.find((p) => {
        if (!p) return false;
        const pId = getPId(p);
        const pHandle = String(p.handle || "").toLowerCase();
        const pSlug = String(p.slug || "").toLowerCase();
        const pCustomId = String(p.id || "").toLowerCase();
        const aliases = Array.isArray(p.aliases)
          ? p.aliases.map((a) => String(a).toLowerCase())
          : [];
        return (
          pId === target ||
          pHandle === target ||
          pSlug === target ||
          pCustomId === target ||
          aliases.includes(target)
        );
      });
      if (found) return found;

      // 2. Exact normalized alphanumeric key match
      found = list.find((p) => {
        if (!p) return false;
        const pId = getPId(p);
        const nameKey = String(p.name || p.title || "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
        const handleKey = String(p.handle || p.slug || p.id || pId)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
        const aliasesKeys = (Array.isArray(p.aliases) ? p.aliases : []).map(
          (a) =>
            String(a)
              .toLowerCase()
              .replace(/[^a-z0-9]/g, ""),
        );
        return (
          (nameKey && nameKey === targetKey) ||
          (handleKey && handleKey === targetKey) ||
          aliasesKeys.includes(targetKey)
        );
      });
      if (found) return found;

      return null;
    }

    if (productId) {
      // Open the copy saved on this phone at once, then confirm price and stock with the store.
      let saved = [], shown = null;
      try { saved = visibleCatalog(JSON.parse(localStorage.getItem("arshith_cached_products") || "[]")); } catch (_) { saved = []; }
      shown = findInList(saved, productId);
      if (shown) renderSingleProductDetail(shown, viewContainer);
      else if (window.showProductSkeleton) window.showProductSkeleton(viewContainer);
      else viewContainer.textContent = 'Loading product...';
      const shownData = shown && JSON.stringify(shown);
      // Accept only the requested identity. Resolve legacy handles against the live list.
      try {
        const response = await window.fetchStoreApi(apiHost + '/api/products/' + encodeURIComponent(productId) + '?view=detail');
        if (viewContainer.catalogRequest !== request) return;
        let product;
        if (response.ok) {
          const data = window.resolveApiImages(await response.json());
          if (!data || !(data._id || data.id || data.handle)) throw Error();
          product = findInList(visibleCatalog([data]), productId);
        } else if (response.status !== 404) throw Error();
        if (!product) {
          const list = await window.fetchStoreApi(apiHost + '/api/products?view=listing');
          if (!list.ok) throw Error();
          const products = visibleCatalog(window.resolveApiImages(await list.json()));
          product = findInList(products, productId);
        }
        if (viewContainer.catalogRequest !== request) return;
        if (product) {
          if (!shown) renderSingleProductDetail(product, viewContainer);
          else if (JSON.stringify(product) !== shownData) {
            updateShownProduct(product, viewContainer);
            const index = saved.indexOf(shown);
            saved[index] = product;
            try { localStorage.setItem("arshith_cached_products", JSON.stringify(saved)); } catch (_) {}
          }
          return;
        }
      } catch {
        if (viewContainer.catalogRequest !== request) return;
        // The saved copy stays on screen with a note that prices could not be confirmed.
        if (shown) return;
        viewContainer.innerHTML = '<div class="product-load-error" role="alert"><h2>Could not load this product</h2><p>Check your internet connection and try again.</p><button type="button">Try again</button></div>';
        viewContainer.querySelector('button').onclick = () => syncSingleProductView(productId);
        return;
      }
    }

    viewContainer.innerHTML = `<div style="text-align: center; padding: 60px 20px;"><h2>Product Not Found</h2><p style="color:#64748b; margin-top:8px;">The product you requested could not be found.</p><a href="../index.html" class="continue-shopping-btn" style="display:inline-block; margin-top:16px;">Back to Home</a></div>`;
  }

  // The store's answer differs from the saved copy: redraw, keeping the shopper's pack, quantity and "added" state.
  function updateShownProduct(product, viewContainer) {
    const key = document.querySelector(".detail-weight-option.selected")?.dataset.weightKey;
    const quantity = Number(document.getElementById("detailQtyInput")?.value) || 1;
    const added = document.querySelector(".detail-btn-cart.added");
    renderSingleProductDetail(product, viewContainer);
    if (key) window.switchDetailWeightVariant(key);
    const input = document.getElementById("detailQtyInput");
    const stock = Number(window.CURRENT_DETAIL_SELECTED_VARIANT?.countInStock) || 1;
    if (input) input.value = Math.min(quantity, Math.max(1, stock));
    const button = document.querySelector(".detail-btn-cart");
    if (added && button) { button.classList.add("added"); button.textContent = added.textContent; }
  }

  // Helper to check if a product belongs to Dry Fruits or Dry Seeds
  function isDryFruitOrSeedProduct(p) {
    if (!p) return false;
    const cat = String(p.category || "").toLowerCase();
    const subcat = String(p.subcategory || "").toLowerCase();
    const name = String(p.name || p.title || "").toLowerCase();

    if (
      cat.includes("fruit") ||
      cat.includes("dry seed") ||
      (cat === "seeds" && !cat.includes("spice")) ||
      subcat.includes("fruit") ||
      subcat.includes("dry seed")
    ) {
      return true;
    }
    const keywords = [
      "cashew",
      "kaju",
      "almond",
      "badam",
      "fig",
      "anjeer",
      "walnut",
      "akhrot",
      "pistachio",
      "pista",
      "raisin",
      "kishmish",
      "khajoor",
      "flax seed",
      "chia seed",
      "pumpkin seed",
      "sunflower seed",
      "watermelon seed",
      "sabja seed",
      "basil seed",
      "sesame seed",
    ];
    return keywords.some((k) => name.includes(k));
  }
  window.isDryFruitOrSeedProduct = isDryFruitOrSeedProduct;

  // Helper to check if a product belongs to Ghee or Honey
  function isGheeOrHoneyProduct(p) {
    if (!p) return false;
    const cat = String(p.category || "").toLowerCase();
    const subcat = String(p.subcategory || "").toLowerCase();
    const name = String(p.name || p.title || "").toLowerCase();
    const id = String(p._id || p.id || p.handle || p.slug || "").toLowerCase();

    if (
      cat.includes("ghee") ||
      cat.includes("honey") ||
      subcat.includes("ghee") ||
      subcat.includes("honey")
    ) {
      return true;
    }
    return (
      name.includes("ghee") ||
      name.includes("honey") ||
      id.includes("ghee") ||
      id.includes("honey")
    );
  }
  window.isGheeOrHoneyProduct = isGheeOrHoneyProduct;

  function getGheeOrHoneyType(p) {
    if (!p) return null;
    const name = String(p.name || p.title || "").toLowerCase();
    const id = String(p._id || p.id || p.handle || p.slug || "").toLowerCase();

    if (name.includes("buffalo") || id.includes("buffalo")) {
      return "buffalo-ghee";
    }
    if (name.includes("cow") || id.includes("cow")) {
      return "cow-ghee";
    }
    if (name.includes("honey") || id.includes("honey")) {
      return "honey";
    }
    if (name.includes("ghee") || id.includes("ghee")) {
      return "buffalo-ghee";
    }
    return null;
  }
  window.getGheeOrHoneyType = getGheeOrHoneyType;

  const GHEE_HONEY_VARIANTS = {
    "buffalo-ghee": {
      unitType: "ghee",
      variants: {
        "250g": {
          key: "250g",
          weight: "250 gram",
          label: "250 gram",
          price: 612,
          originalPrice: 785,
          discount: 22,
          saveAmount: 173,
        },
        "500g": {
          key: "500g",
          weight: "500gram",
          label: "500gram",
          price: 1224,
          originalPrice: 1570,
          discount: 22,
          saveAmount: 346,
        },
      },
    },
    "cow-ghee": {
      unitType: "ghee",
      variants: {
        "250g": {
          key: "250g",
          weight: "250 gram",
          label: "250 gram",
          price: 562,
          originalPrice: 721,
          discount: 22,
          saveAmount: 159,
        },
        "500g": {
          key: "500g",
          weight: "500gram",
          label: "500gram",
          price: 1124,
          originalPrice: 1441,
          discount: 22,
          saveAmount: 317,
        },
      },
    },
    honey: {
      unitType: "honey",
      variants: {
        "250g": {
          key: "250g",
          weight: "250 gram",
          label: "250 gram",
          price: 162.5,
          originalPrice: 208.5,
          discount: 22,
          saveAmount: 46,
        },
        "500g": {
          key: "500g",
          weight: "500gram",
          label: "500gram",
          price: 325,
          originalPrice: 417,
          discount: 22,
          saveAmount: 92,
        },
      },
    },
  };
  window.GHEE_HONEY_VARIANTS = GHEE_HONEY_VARIANTS;

  const OIL_VARIANTS = {
    "sesame-oil": {
      unitType: "oil",
      variants: {
        "250ml": {
          key: "250ml",
          weight: "250 ml",
          label: "250 ml",
          price: 115,
          originalPrice: 147,
          discount: 22,
          saveAmount: 32,
          image: "/assets/images/products/sesame_oil_250ml.jpg",
        },
        "500ml": {
          key: "500ml",
          weight: "500 ml",
          label: "500 ml",
          price: 229,
          originalPrice: 294,
          discount: 22,
          saveAmount: 65,
          image: "/assets/images/products/sesame_oil_500ml.jpg",
        },
      },
    },
    "coconut-oil": {
      unitType: "oil",
      variants: {
        "250ml": {
          key: "250ml",
          weight: "250 ml",
          label: "250 ml",
          price: 174,
          originalPrice: 223,
          discount: 22,
          saveAmount: 49,
          image: "/assets/images/products/coconut_oil_250ml.jpg",
        },
        "500ml": {
          key: "500ml",
          weight: "500 ml",
          label: "500 ml",
          price: 349,
          originalPrice: 448,
          discount: 22,
          saveAmount: 99,
          image: "/assets/images/products/coconut_oil_500ml.jpg",
        },
      },
    },
  };
  window.OIL_VARIANTS = OIL_VARIANTS;

  const SPICE_POWDER_VARIANTS = {
    "garam-masala": {
      unitType: "powder",
      variants: {
        "100g": {
          key: "100g",
          weight: "100gram",
          label: "100 gram",
          price: 39,
          originalPrice: 50,
          discount: 22,
          saveAmount: 11,
        },
        "250g": {
          key: "250g",
          weight: "250gram",
          label: "250 gram",
          price: 99,
          originalPrice: 127,
          discount: 22,
          saveAmount: 28,
        },
      },
    },
    coriander: {
      unitType: "powder",
      variants: {
        "100g": {
          key: "100g",
          weight: "100gram",
          label: "100 gram",
          price: 59,
          originalPrice: 76,
          discount: 22,
          saveAmount: 17,
        },
        "250g": {
          key: "250g",
          weight: "250gram",
          label: "250 gram",
          price: 149,
          originalPrice: 191,
          discount: 22,
          saveAmount: 42,
        },
      },
    },
    "default-spices": {
      unitType: "powder",
      variants: {
        "100g": {
          key: "100g",
          weight: "100gram",
          label: "100 gram",
          price: 79,
          originalPrice: 101,
          discount: 22,
          saveAmount: 22,
        },
        "250g": {
          key: "250g",
          weight: "250gram",
          label: "250 gram",
          price: 199,
          originalPrice: 255,
          discount: 22,
          saveAmount: 56,
        },
      },
    },
  };
  window.SPICE_POWDER_VARIANTS = SPICE_POWDER_VARIANTS;

  function isChilliPowderProduct(p) {
    if (!p) return false;
    const name = String(p.name || p.title || "").toLowerCase();
    const id = String(p._id || p.id || p.handle || p.slug || "").toLowerCase();
    return (
      name.includes("chilli") ||
      name.includes("chili") ||
      name.includes("mirchi") ||
      id.includes("chilli") ||
      id.includes("chili") ||
      id.includes("mirchi")
    );
  }
  window.isChilliPowderProduct = isChilliPowderProduct;

  function isSpiceOrPowderWithVariants(p) {
    if (!p) return false;
    if (isChilliPowderProduct(p)) return false;

    const name = String(p.name || p.title || "").toLowerCase();
    const id = String(p._id || p.id || p.handle || p.slug || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();

    if (
      cat.includes("powder") ||
      cat.includes("masala") ||
      cat.includes("podulu") ||
      cat.includes("spice")
    ) {
      return true;
    }
    if (
      name.includes("karam") ||
      name.includes("podi") ||
      name.includes("masala") ||
      name.includes("coriander") ||
      name.includes("dhania")
    ) {
      return true;
    }
    if (
      id.includes("karam") ||
      id.includes("podi") ||
      id.includes("masala") ||
      id.includes("coriander") ||
      id.includes("dhania")
    ) {
      return true;
    }
    return false;
  }
  window.isSpiceOrPowderWithVariants = isSpiceOrPowderWithVariants;

  function getSpicePowderVariantType(p) {
    if (!p) return null;
    const name = String(p.name || p.title || "").toLowerCase();
    const id = String(p._id || p.id || p.handle || p.slug || "").toLowerCase();

    if (
      name.includes("garam masala") ||
      id.includes("garam-masala") ||
      (name.includes("garam") && name.includes("masala"))
    ) {
      return "garam-masala";
    }
    if (
      name.includes("coriander") ||
      id.includes("coriander") ||
      name.includes("dhania") ||
      id.includes("dhania")
    ) {
      return "coriander";
    }
    return "default-spices";
  }
  window.getSpicePowderVariantType = getSpicePowderVariantType;

  function isOilWithVariantsProduct(p) {
    if (!p) return false;
    const allText =
      `${p.handle || ""} ${p.slug || ""} ${p.id || ""} ${p._id || ""} ${p.name || ""} ${p.title || ""} ${p.category || ""}`.toLowerCase();
    if (allText.includes("seed")) return false;
    if (
      (allText.includes("sesame") || allText.includes("gingelly")) &&
      allText.includes("oil")
    ) {
      return true;
    }
    if (allText.includes("coconut") && allText.includes("oil")) {
      return true;
    }
    return false;
  }
  window.isOilWithVariantsProduct = isOilWithVariantsProduct;

  function getOilVariantType(p) {
    if (!p) return null;
    const allText =
      `${p.handle || ""} ${p.slug || ""} ${p.id || ""} ${p._id || ""} ${p.name || ""} ${p.title || ""} ${p.category || ""}`.toLowerCase();
    if (allText.includes("seed")) return null;
    if (
      (allText.includes("sesame") || allText.includes("gingelly")) &&
      allText.includes("oil")
    ) {
      return "sesame-oil";
    }
    if (allText.includes("coconut") && allText.includes("oil")) {
      return "coconut-oil";
    }
    return null;
  }
  window.getOilVariantType = getOilVariantType;

  // User-specified 250g and 500gram prices for Dry Fruits & Seeds
  const DRY_FRUITS_500G_CUSTOM_CONFIG = [
    // Dry Fruits (250g selling: Cashew 329, Almonds 285, Figs 475, Pistachio 394, Dates 256, Walnuts 389, Raisins 188; 500g doubled; strike prices at genuine ~22% discount)
    { match: /cashew|kaju/i, orig250: 422, p250: 329, orig500: 844, p500: 658 },
    {
      match: /almond|badam/i,
      orig250: 365,
      p250: 285,
      orig500: 730,
      p500: 570,
    },
    { match: /fig|anjeer/i, orig250: 609, p250: 475, orig500: 1218, p500: 950 },
    {
      match: /pistachio|pista/i,
      orig250: 505,
      p250: 394,
      orig500: 1010,
      p500: 788,
    },
    {
      match: /date|khajoor|kharjur/i,
      orig250: 328,
      p250: 256,
      orig500: 656,
      p500: 512,
    },
    {
      match: /walnut|akhrot/i,
      orig250: 499,
      p250: 389,
      orig500: 998,
      p500: 778,
    },
    {
      match: /raisin|kishmish/i,
      orig250: 241,
      p250: 188,
      orig500: 482,
      p500: 376,
    },
    // Dry Seeds (250g selling: Flax 149, Chia 189, Pumpkin 224, Sunflower 195, Watermelon 225, Sabja 189, Sesame 179; 500g doubled; strike prices at genuine ~22% discount)
    { match: /flax/i, orig250: 191, p250: 149, orig500: 382, p500: 298 },
    { match: /chia/i, orig250: 242, p250: 189, orig500: 485, p500: 378 },
    { match: /pumpkin/i, orig250: 287, p250: 224, orig500: 574, p500: 448 },
    {
      match: /sunflower\s*seed/i,
      orig250: 250,
      p250: 195,
      orig500: 500,
      p500: 390,
    },
    { match: /watermelon/i, orig250: 288, p250: 225, orig500: 577, p500: 450 },
    {
      match: /sabja|basil\s*seed/i,
      orig250: 242,
      p250: 189,
      orig500: 485,
      p500: 378,
    },
    {
      match: /sesame\s*seed|til\b/i,
      orig250: 230,
      p250: 179,
      orig500: 459,
      p500: 358,
    },
  ];

  function apply22PercentDiscountToVariants(rawVariants) {
    if (!rawVariants) return null;
    const result = {};
    for (const k in rawVariants) {
      if (!Object.prototype.hasOwnProperty.call(rawVariants, k)) continue;
      const v = { ...rawVariants[k] };
      const orig = Number(v.originalPrice || v.price || 0);
      const disc = Math.round(orig * 0.78 * 100) / 100;
      const save = Math.round((orig - disc) * 100) / 100;
      v.originalPrice = orig;
      v.price = disc;
      v.discountedPrice = disc;
      v.discount = 22;
      v.saveAmount = save;
      result[k] = v;
    }
    return result;
  }
  window.apply22PercentDiscountToVariants = apply22PercentDiscountToVariants;

  // Helper to calculate 250g and 500gram pricing for dry fruits & seeds or ghee & honey or oils or spices & powders
  function normalizeProductUnit(value) {
    return String(value || "").toLowerCase().replace(/\s+/g, "")
      .replace(/kilograms?/g, "kg").replace(/litres?|liters?/g, "l")
      .replace(/grams?/g, "g");
  }

  function getProductWeightVariants(p) {
    if (!p) return {};
    const configured = Array.isArray(p.variants) && p.variants.length > 0;
    const supplied = configured ? p.variants : [{
      key: p.unit || "base", unit: p.unit || "1 unit", price: p.price,
      originalPrice: p.originalPrice ?? p.regularPrice, countInStock: p.countInStock,
      image: p.image
    }];
    const baseStock = Math.max(0, Number(p.countInStock ?? p.stock ?? 0) || 0);
    return Object.fromEntries(supplied.filter(v =>
      v && String(v.key || v.unit || "").trim() && String(v.unit || "").trim() &&
      v.price !== null && v.price !== undefined && Number.isFinite(Number(v.price)) &&
      Number(v.price) >= 0 && (!configured || (Number.isSafeInteger(Number(v.countInStock)) && Number(v.countInStock) >= 0))
    ).map(v => {
      const key = String(v.key || v.unit);
      const sameUnit = normalizeProductUnit(v.unit) === normalizeProductUnit(p.unit);
      return [key, {
        key, weight: String(v.unit), label: String(v.unit), price: Number(v.price),
        originalPrice: Number(v.originalPrice ?? (sameUnit ? p.originalPrice : undefined) ?? v.price),
        countInStock: Math.max(0, Math.min(baseStock, Number(v.countInStock ?? baseStock))),
        image: v.image || p.image, configured
      }];
    }));
  }

  function getPreferredWeightKey(product, variants, requestedKey) {
    if (requestedKey && Object.prototype.hasOwnProperty.call(variants, requestedKey) && variants[requestedKey].countInStock > 0) return requestedKey;
    const entries = Object.entries(variants);
    const matching = entries.find(([, v]) => v.countInStock > 0 && normalizeProductUnit(v.weight) === normalizeProductUnit(product.unit));
    return (matching || entries.find(([, v]) => v.countInStock > 0) || entries[0])?.[0] || "";
  }
  window.getProductWeightVariants = getProductWeightVariants;
  window.normalizeProductUnit = normalizeProductUnit;
  window.getPreferredWeightKey = getPreferredWeightKey;

  function renderSingleProductDetail(p, viewContainer) {
    const weightVariants = getProductWeightVariants(p);
    const requestedKey = new URLSearchParams(window.location.search).get("variant");
    const initialKey = getPreferredWeightKey(p, weightVariants, requestedKey);
    const initialVariant = weightVariants[initialKey] || null;
    window.CURRENT_DETAIL_SELECTED_VARIANT = initialVariant;

    const name = p.name || p.title || "Arshith Fresh Product";
    let origPrice,
      price,
      originalPrice,
      discPrice,
      savings,
      discount,
      discountAmount;
    const pricing = calculateProductPricing(p, initialVariant);
    price = pricing.price;
    discPrice = pricing.price;
    originalPrice = pricing.originalPrice;
    origPrice = pricing.originalPrice;
    savings = pricing.savings;
    discount = pricing.discount;
    discountAmount = formatPriceNum(savings);
    if (initialVariant) {
      initialVariant.price = discPrice;
      initialVariant.originalPrice = origPrice;
      initialVariant.discount = discount;
      initialVariant.saveAmount = savings;
    }

    const path = window.location.pathname.toLowerCase();
    let depth = 0;
    if (
      path.includes("/pages/categories/") ||
      path.includes("/pages/auth/") ||
      path.includes("/pages/policies/")
    ) {
      depth = 2;
    } else if (path.includes("/pages/")) {
      depth = 1;
    }

    const neutralPlaceholder = getNeutralPlaceholder(depth);
    const imgData = extractProductImageData(p, depth);
    let allImgs = [...imgData.all, ...Object.values(weightVariants).map(v => v.image).filter(Boolean)];
    let mainImage = imgData.primary;

    const normKey = (u) =>
      String(u || "")
        .trim()
        .replace(/^https?:\/\/[^\/]+/, "")
        .replace(/^\//, "")
        .split("?")[0];

    // Thoroughly deduplicate allImgs by normalized file path so no duplicate thumbnails ever exist
    const seenNorms = new Set();
    const uniqueImgs = [];
    for (const u of allImgs) {
      const k = normKey(u);
      if (!k || seenNorms.has(k)) continue;
      seenNorms.add(k);
      uniqueImgs.push(u);
    }
    allImgs = uniqueImgs;

    if (initialVariant && initialVariant.image) {
      const vKey = normKey(initialVariant.image);
      const matchedImg = allImgs.find(
        (u) => normKey(u) === vKey || normKey(u).endsWith(vKey),
      );
      if (matchedImg) {
        mainImage = matchedImg;
      } else {
        mainImage = initialVariant.image;
        allImgs.unshift(mainImage);
      }
    } else if (!mainImage && allImgs.length > 0) {
      mainImage = allImgs[0];
    }

    const isInstock = Boolean(initialVariant && initialVariant.countInStock > 0);
    const category = p.category || "Natural Food";
    const subcategory = p.subcategory || "";
    const unit = p.unit || "1 unit";
    const brand = p.brand || "Arshith Fresh";
    const description =
      p.description ||
      "100% pure, natural, and preservative-free authentic grocery freshly packed and delivered from Arshith Fresh.";
    const id = p._id || p.id || "";

    window.CURRENT_DETAIL_PRODUCT = p;
    const prodImage = mainImage;

    // Update page title
    document.title = `${name} | Arshith Fresh`;

    viewContainer.innerHTML = `
            <!-- Breadcrumbs -->
            <nav class="detail-breadcrumb" aria-label="Breadcrumb" style="margin-bottom: 24px; font-size: 13.5px; color: #64748b; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <a href="../index.html" style="color: #0f7139; text-decoration: none;">Home</a>
                <span>/</span>
                <a href="collections.html?category=all" style="color: #0f7139; text-decoration: none;">Collections</a>
                <span>/</span>
                <span style="color: #0f7139; font-weight: 500;">${category}</span>
                <span>/</span>
                <span style="color: #1e293b; font-weight: 600;">${name}</span>
            </nav>

            <div class="product-detail-layout" style="display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: start; background: #ffffff; padding: 32px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); border: 1px solid #e2e8f0;">
                
                <!-- LEFT GALLERY -->
                <div class="product-gallery-side">
                    <div class="detail-image-frame" style="position: relative; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; background: #fafbfc; text-align: center; padding: 24px;">
                        <span class="card-discount-tag" ${discount > 0 ? "" : "hidden"} style="position: absolute; top: 14px; left: 14px; background: #005d4a; color: #ffffff; padding: 5px 11px; border-radius: 6px; font-weight: 800; font-size: 12px; letter-spacing: 0.3px; z-index: 5; box-shadow: 0 2px 8px rgba(0,93,74,0.25);">${discount}% OFF</span>
                        <button type="button" class="product-card-wishlist-btn detail-wishlist-btn ${isItemInWishlist(p.handle || p.slug || p.id || p._id) ? "active" : ""}" data-wishlist-product-id="${escapeHtml(String(p.handle || p.slug || p.id || p._id || ""))}" aria-label="${isItemInWishlist(p.handle || p.slug || p.id || p._id) ? "Remove from Wishlist" : "Add to Wishlist"}" onclick="toggleDetailWishlist(this)">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="${isItemInWishlist(p.handle || p.slug || p.id || p._id) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l7.78-7.78a5.5 5.5 0 0 0 0-7.78z"/></svg>
                        </button>
                        <img src="${mainImage}" alt="${name}" id="mainDetailProductImg" style="width: 100%; max-height: 440px; object-fit: contain; transition: transform 0.3s ease;" onerror="this.onerror=null; this.src='${neutralPlaceholder}';">
                    </div>

                    ${
                      allImgs.length > 1
                        ? `
                    <div class="product-thumbnails-carousel" style="display: flex; gap: 12px; margin-top: 16px; overflow-x: auto; padding-bottom: 6px; align-items: center;">
                        ${allImgs
                          .map((imgUrl, i) => {
                            const isThumbActive =
                              normKey(imgUrl) === normKey(mainImage) ||
                              (!mainImage && i === 0);
                            return `
                            <button type="button" class="detail-thumb-item ${isThumbActive ? "active" : ""}" aria-label="Show product image ${i + 1}"
                                 onclick="switchDetailImage('${imgUrl.replace(/'/g, "\\'")}', this)" 
                                 style="width: 78px; height: 78px; border-radius: 10px; border: 2.5px solid ${isThumbActive ? "#0f7139" : "#e2e8f0"}; background: #ffffff; padding: 5px; cursor: pointer; flex-shrink: 0; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                                <img src="${imgUrl}" alt="${name} thumbnail ${i + 1}" style="max-height: 100%; max-width: 100%; object-fit: contain;" onerror="this.onerror=null; this.src='${neutralPlaceholder}';">
                            </button>
                            `;
                          })
                          .join("")}
                    </div>
                    `
                        : ""
                    }
                </div>

                <!-- RIGHT PRODUCT DETAILS -->
                <div class="product-info-side">
                    <!-- Category & Subcategory Badges -->
                    <div class="product-detail-category-row">
                        <span class="detail-category-pill">${category}</span>
                        ${subcategory ? `<span class="detail-subcategory-pill">${subcategory}</span>` : ""}
                    </div>

                    <!-- Product Heading -->
                    <h1 class="product-detail-heading">${name}</h1>

                    <!-- 5-Star Rating & Verified Badge Row -->
                    <div class="product-detail-rating-row">
                        <a href="#amazonReviewsSection" id="topRatingScoreLink" class="detail-rating-link" title="Jump to Customer Reviews">
                            <span id="topRatingStarsVisual" class="detail-stars-visual">★★★★★</span>
                            <span id="topRatingScoreNum" class="detail-score-num">${(p.rating || 5.0).toFixed(1)}</span>
                            <span id="topRatingCountText" class="detail-reviews-count">(${p.numReviews || 0} customer ratings)</span>
                        </a>
                        <span class="detail-rating-dot">•</span>
                        <span class="detail-verified-badge">✓ Verified Product</span>
                    </div>

                    <!-- Price Box -->
                    <div class="product-detail-price-box">
                        <div class="price-main-row">
                            <span class="product-detail-sale-price">₹${formatPriceNum(discPrice)}</span>
                            <span class="product-detail-regular-price" ${savings > 0 ? "" : "hidden"}>₹${formatPriceNum(originalPrice)}</span>
                            <span class="product-detail-save-badge" ${savings > 0 ? "" : "hidden"}>Save ₹${formatPriceNum(savings)}</span>
                            <span class="badge-22-off" ${discount > 0 ? "" : "hidden"}>${discount}% OFF</span>
                        </div>
                        <div class="price-tax-subnote">Inclusive of all taxes</div>
                    </div>

                    <!-- Specs List (Unit / Weight & Availability) -->
                    <div class="product-detail-specs-grid">
                        <div class="spec-card spec-card-weight">
                            <span class="spec-card-label" id="detailWeightLabel">Pack size</span>
                            <div class="detail-weight-options" role="group" aria-labelledby="detailWeightLabel">
                                ${Object.entries(weightVariants).filter(([, v]) => v.countInStock > 0).map(([key, v]) => `
                                    <button type="button" class="detail-weight-option ${key === initialKey ? "selected" : ""}"
                                        data-weight-key="${escapeHtml(key)}" aria-pressed="${key === initialKey}"
                                        ${v.countInStock > 0 ? "" : "disabled"} onclick="switchDetailWeightVariant(this.dataset.weightKey)">
                                        ${escapeHtml(v.label)}${v.countInStock > 0 ? "" : " (Sold out)"}
                                    </button>`).join("")}
                            </div>
                            ${Object.values(weightVariants).filter(v => v.countInStock > 0).length === 1 ? '<small class="detail-weight-note">Available pack size</small>' : !isInstock ? '<small class="detail-weight-note">No pack sizes currently available</small>' : ""}
                        </div>
                        <div class="spec-card spec-card-stock">
                            <span class="spec-card-label">Availability</span>
                            <div class="spec-stock-value ${isInstock ? "in-stock" : "out-of-stock"}">
                                <span class="stock-dot"></span>
                                <span class="stock-text">${isInstock ? `In Stock (${initialVariant.countInStock} left)` : "Out of Stock"}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Quantity + Action Buttons (Visible ONLY if In Stock) -->
                    <div class="product-detail-actions-wrap" ${isInstock ? "" : "hidden"}>
                        <div class="actions-primary-row">
                            <div class="detail-qty-stepper">
                                <button type="button" class="detail-qty-btn qty-btn-minus" onclick="event.preventDefault(); event.stopPropagation(); changeDetailQty(-1, event);" aria-label="Decrease quantity">−</button>
                                <input type="number" id="detailQtyInput" value="1" min="1" readonly class="detail-qty-input" aria-label="Selected quantity">
                                <button type="button" class="detail-qty-btn qty-btn-plus" onclick="event.preventDefault(); event.stopPropagation(); changeDetailQty(1, event);" aria-label="Increase quantity">+</button>
                            </div>

                            <button type="button" class="detail-btn-cart" onclick="handleDetailAddToCart(false)">
                                Add to Cart
                            </button>
                        </div>

                        <button type="button" class="detail-btn-buy" onclick="handleDetailAddToCart(true)">
                            Buy Now
                        </button>
                    </div>
                    <div class="product-detail-outofstock-card" ${isInstock ? "hidden" : ""}>
                        <div class="outofstock-left">
                            
                            <div>
                                <div class="outofstock-title">Currently Out of Stock</div>
                                <div class="outofstock-subtitle">This product is temporarily sold out and not available for purchase.</div>
                            </div>
                        </div>
                        <a href="collections.html?category=all" class="outofstock-btn">
                            Browse Other Products →
                        </a>
                    </div>

                    <!-- Description Card -->
                    <div class="product-detail-desc-card">
                        <h3 class="desc-card-title">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:#0f7139;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                            About this product
                        </h3>
                        <div class="desc-card-body">${description}</div>
                    </div>

                    <!-- Trust Badges Row -->
                    <div class="product-detail-trust-grid">
                        <div class="trust-badge-pill">
                            <span class="trust-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21c0-9 5-15 16-17-1 11-6 16-13 15M5 21c2-5 5-8 9-10"/></svg></span>
                            <span class="trust-text">100% Pure & Fresh</span>
                        </div>
                        <div class="trust-badge-pill">
                            <span class="trust-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5h12v11H2zM14 9h4l4 4v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/></svg></span>
                            <span class="trust-text" data-free-delivery>${freeDeliveryText()}</span>
                        </div>
                        <div class="trust-badge-pill">
                            <span class="trust-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
                            <span class="trust-text">Secure Checkout</span>
                        </div>
                    </div>
                </div>

            </div>
        `;

    // Initialize Amazon-Style Customer Reviews Section
    if (typeof initAmazonProductReviews === "function") {
      initAmazonProductReviews(p);
    } else if (typeof window.initAmazonProductReviews === "function") {
      window.initAmazonProductReviews(p);
    }

    // Load Related Products
    if (typeof loadRelatedProducts === "function") {
      loadRelatedProducts(p);
    } else if (typeof window.loadRelatedProducts === "function") {
      window.loadRelatedProducts(p);
    }
  }
  window.renderSingleProductDetail = renderSingleProductDetail;

  // Remember the tapped card's name and photo so the product page can show them at once.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.('a[href*="product.html?id="]');
    if (!link) return;
    try {
      const card = link.closest(".product-card") || link;
      sessionStorage.setItem("arshith_opening", JSON.stringify({
        id: new URL(link.href).searchParams.get("id"),
        name: (card.querySelector(".card__heading")?.title || card.querySelector("h3,h4")?.textContent || "").trim(),
        image: card.querySelector("img")?.currentSrc || "",
      }));
    } catch (_) { /* The page still opens without the preview. */ }
  }, true);

  window.toggleDetailWishlist = function (button) {
    const product = window.CURRENT_DETAIL_PRODUCT;
    const variant = window.CURRENT_DETAIL_SELECTED_VARIANT;
    if (!product || !button.dataset.wishlistProductId) return;
    toggleWishlistFromCard(button.dataset.wishlistProductId, product.name || product.title,
      calculateProductPricing(product, variant).price, variant?.image || product.image, button);
  };

  window.switchDetailWeightVariant = function (weightKey) {
    const p = window.CURRENT_DETAIL_PRODUCT;
    if (!p) return;
    const variants = getProductWeightVariants(p);
    if (!Object.prototype.hasOwnProperty.call(variants, weightKey)) return;
    const variant = variants[weightKey];
    if (variant.countInStock <= 0) return;
    const pricing = calculateProductPricing(p, variant);
    window.CURRENT_DETAIL_SELECTED_VARIANT = variant;
    document.querySelectorAll(".detail-weight-option").forEach(button => {
      const selected = button.dataset.weightKey === weightKey;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    const update = (selector, value, hidden = false) => {
      const element = document.querySelector(selector);
      if (element) { element.textContent = value; element.hidden = hidden; }
    };
    update(".product-detail-sale-price", `₹${formatPriceNum(pricing.price)}`);
    update(".product-detail-regular-price", `₹${formatPriceNum(pricing.originalPrice)}`, !pricing.savings);
    update(".product-detail-save-badge", `Save ₹${formatPriceNum(pricing.savings)}`, !pricing.savings);
    update(".product-detail-price-box .badge-22-off", `${pricing.discount}% OFF`, !pricing.discount);
    update(".product-gallery-side .card-discount-tag", `${pricing.discount}% OFF`, !pricing.discount);
    const available = variant.countInStock > 0;
    update(".spec-stock-value .stock-text", available ? `In Stock (${variant.countInStock} left)` : "Out of Stock");
    const stock = document.querySelector(".spec-stock-value");
    stock?.classList.toggle("in-stock", available);
    stock?.classList.toggle("out-of-stock", !available);
    const actions = document.querySelector(".product-detail-actions-wrap");
    const unavailable = document.querySelector(".product-detail-outofstock-card");
    if (actions) actions.hidden = !available;
    if (unavailable) unavailable.hidden = available;
    const quantity = document.getElementById("detailQtyInput");
    if (quantity) {
      quantity.max = Math.max(1, variant.countInStock);
      quantity.value = Math.min(Math.max(1, Number(quantity.value) || 1), Number(quantity.max));
    }
    if (variant.image && typeof window.switchDetailImage === "function") {
      const url = window.resolveProductImageUrl ? window.resolveProductImageUrl(variant.image) : variant.image;
      const matching = [...document.querySelectorAll(".detail-thumb-item")].find(thumb => thumb.querySelector("img")?.src === new URL(url, location.href).href);
      window.switchDetailImage(url, matching);
    }
    if (variant.configured) {
      const url = new URL(location.href);
      url.searchParams.set("variant", variant.key);
      history.replaceState(history.state, "", url);
    }
  };

  window.changeDetailQty = function (delta, ev) {
    if (ev) {
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
    }
    const qInput = document.getElementById("detailQtyInput");
    if (!qInput) return;
    let current = parseInt(qInput.value, 10);
    if (isNaN(current) || current < 1) current = 1;
    current += Number(delta);
    if (current < 1) current = 1;
    const stock = Number(
      window.CURRENT_DETAIL_SELECTED_VARIANT?.countInStock ??
        window.CURRENT_DETAIL_PRODUCT?.countInStock ??
        99,
    );
    qInput.value = Math.min(current, Math.max(1, stock));
  };

  window.handleDetailAddToCart = function (isBuyNow = false) {
    const prod = window.CURRENT_DETAIL_PRODUCT;
    const variant = window.CURRENT_DETAIL_SELECTED_VARIANT;
    if (!prod || !variant) return;
    if (variant.countInStock <= 0) {
      showToast("Sorry, this pack size is currently out of stock.", "error");
      return;
    }
    const qty = Number(document.getElementById("detailQtyInput")?.value || 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > variant.countInStock) return;
    const pricing = calculateProductPricing(prod, variant);
    const baseId = prod.handle || prod.slug || prod.id || prod._id || "";
    const identitySuffix = variant.configured || isGheeOrHoneyProduct(prod) ||
      isOilWithVariantsProduct(prod) || isSpiceOrPowderWithVariants(prod);
    const itemId = identitySuffix ? `${baseId}_${(variant.configured ? variant.key : variant.weight).replace(/[^a-zA-Z0-9]/g, "")}` : baseId;
    const baseName = prod.name || prod.title || "Arshith Fresh Product";
    const title = identitySuffix ? `${baseName} - ${variant.weight}` : baseName;
    const image = variant.image || prod.image || prod.images?.[0]?.url || prod.images?.[0] || "";
    const productId = /^[a-f0-9]{24}$/i.test(String(prod._id || "")) ? String(prod._id) : "";
    const button = document.querySelector(".detail-btn-cart");
    // This choice was just added: open the cart instead of adding it a second time.
    if (button?.classList.contains("added")) {
      let cart = [];
      try { cart = JSON.parse(localStorage.getItem("arshith_cart") || "[]"); } catch (_) { /* Treated as empty. */ }
      if (Array.isArray(cart) && cart.some(item => String(item.id) === String(itemId))) {
        window.location.href = isBuyNow ? "checkout.html" : "cart.html";
        return;
      }
    }
    const added = addToStoreCart(itemId, title, pricing.price, image, qty, variant.weight, pricing.originalPrice,
      productId, variant.configured ? variant.key : "");
    if (isBuyNow && added) window.location.href = "checkout.html";
    else if (added && button) {
      button.classList.add("added");
      button.textContent = "Added. View cart";
    }
  };

  // A different quantity or pack size is a new choice, so offer "Add to Cart" again.
  document.addEventListener("click", (event) => {
    if (!event.target.closest?.(".detail-qty-btn,.detail-weight-option")) return;
    const button = document.querySelector(".detail-btn-cart.added");
    if (!button) return;
    button.classList.remove("added");
    button.textContent = "Add to Cart";
  }, true);

  window.handleCardWeightVariantChange = function (selectEl, baseId) {
    if (!selectEl) return;
    const card = selectEl.closest(
      ".product-card, .af-product-card, .collection-product-card, .collection-product-card-box",
    );
    if (!card) return;

    let p = null;
    if (
      window.activeCollectionsProducts &&
      Array.isArray(window.activeCollectionsProducts)
    ) {
      p = window.activeCollectionsProducts.find(
        (item) =>
          item.id === baseId ||
          item._id === baseId ||
          item.handle === baseId ||
          item.slug === baseId,
      );
    }
    if (!p) {
      try {
        const cached = JSON.parse(
          localStorage.getItem("arshith_cached_products") || "[]",
        );
        p = cached.find(
          (item) =>
            item.id === baseId ||
            item._id === baseId ||
            item.handle === baseId ||
            item.slug === baseId,
        );
      } catch (e) {}
    }
    if (!p) {
      p = { id: baseId, name: card.dataset.productName || baseId };
    }

    const variants =
      typeof getProductWeightVariants === "function"
        ? getProductWeightVariants(p)
        : null;
    if (!variants) return;
    const selectedKey = selectEl.value;
    const variant = variants[selectedKey];
    if (!variant) return;

    const rawName = p.name || p.title || card.dataset.productName || "Product";
    const cleanBaseTitle = rawName
      .replace(
        /\s*-\s*(250g|500gram|500g|250 g|500 g|1litre|1 litre|1l|1 kg|1kg)/gi,
        "",
      )
      .trim();
    const variantTitle = `${cleanBaseTitle} - ${variant.weight}`;
    const variantId = `${baseId}_${variant.weight.replace(/[^a-zA-Z0-9]/g, "")}`;

    const origPrice = Number(variant.originalPrice || variant.price || 0);
    const discPrice = Number(variant.price);
    const savings = Math.round((origPrice - discPrice) * 100) / 100;

    // 1. Update price in DOM
    const priceBox = card.querySelector(".price-box");
    if (priceBox) {
      priceBox.innerHTML = `
                <div class="price-row" style="display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%;">
                    <span class="sale-price" style="font-weight: 800; color: #1e293b; font-size: 16px; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(discPrice)}</span>
                    <span class="regular-price" style="text-decoration: line-through; color: #94a3b8; font-size: 13px; font-weight: 500; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(origPrice)}</span>
                    <span class="badge-22-off" style="background: #e6f7ed; color: #0f7139; font-weight: 800; font-size: 11px; padding: 2.5px 6px; border-radius: 4px; border: 1px solid #bbf7d0; font-family: 'Plus Jakarta Sans', sans-serif;">22% OFF</span>
                </div>
                <div class="savings-row" style="color: #16a34a; font-size: 12px; font-weight: 700; text-align: center; width: 100%; margin-top: 3px; font-family: 'Plus Jakarta Sans', sans-serif;">
                    Save ₹${formatPriceNum(savings)}
                </div>
            `;
    }

    // 2. Update discount tag on image
    const discountTag = card.querySelector(".card-discount-tag");
    if (discountTag) {
      discountTag.textContent = "22% OFF";
      discountTag.style.display = "block";
    }

    // 3. Update card dataset
    card.dataset.productPrice = discPrice;
    card.dataset.productName = variantTitle;
    card.dataset.productId = variantId;

    // 4. Update overlay dataset
    const overlay = card.querySelector(".product-qty-overlay");
    if (overlay) {
      overlay.dataset.productId = variantId;
      overlay.dataset.productName = variantTitle;
      overlay.dataset.productPrice = variant.price;
      delete overlay.dataset.renderedQty;
    }

    // 5. Update add-to-cart button
    const addBtn = card.querySelector(".add-to-cart-btn");
    if (addBtn) {
      addBtn.dataset.productId = variantId;
      addBtn.dataset.productName = variantTitle;
      addBtn.dataset.productPrice = variant.price;
    }

    // 6. Update card link href
    const linkEl = card.querySelector("a.product-card-link");
    if (linkEl) {
      let currentHref = linkEl.getAttribute("href") || "";
      currentHref = currentHref
        .replace(/([?&])variant=[^&]*/g, "")
        .replace(/([?&])weight=[^&]*/g, "");
      const sep = currentHref.includes("?") ? "&" : "?";
      linkEl.setAttribute(
        "href",
        `${currentHref}${sep}variant=${encodeURIComponent(selectedKey)}`,
      );
    }

    // 7. Re-sync steppers so if this variant is in cart, stepper shows count
    if (typeof syncProductCardSteppers === "function") {
      syncProductCardSteppers();
    }
  };

  async function loadRelatedProducts(currentProduct) {
    const relatedGrid = document.getElementById("relatedProductsGrid");
    if (!relatedGrid) return;

    const hasCards = () => !!relatedGrid.querySelector(".product-card");
    const request = (relatedGrid.relatedRequest = (relatedGrid.relatedRequest || 0) + 1);
    if (!hasCards()) relatedGrid.innerHTML = '<div class="section-status" role="status"><p>Loading products...</p></div>';
    let pool = [];
    try {
      const res = await window.fetchStoreApi(window.storeApiOrigin + '/api/products?view=listing');
      if (!res.ok) throw new Error("Products answered " + res.status);
      pool = visibleCatalog(window.resolveApiImages(await res.json()));
    } catch {
      if (request !== relatedGrid.relatedRequest || hasCards()) return;
      relatedGrid.innerHTML = '<div class="section-status" role="alert"><p>These products could not be loaded.</p><button type="button">Try again</button></div>';
      relatedGrid.querySelector("button").addEventListener("click", () => loadRelatedProducts(currentProduct));
      return;
    }
    if (request !== relatedGrid.relatedRequest) return;

    function isSameProduct(p1, p2) {
      if (!p1 || !p2) return false;
      const id1 = String(p1._id || p1.id || "")
        .trim()
        .toLowerCase();
      const id2 = String(p2._id || p2.id || "")
        .trim()
        .toLowerCase();
      if (id1 && id2 && id1 === id2) return true;

      const handle1 = String(p1.handle || p1.slug || "")
        .trim()
        .toLowerCase();
      const handle2 = String(p2.handle || p2.slug || "")
        .trim()
        .toLowerCase();
      if (handle1 && handle2 && handle1 === handle2) return true;

      const name1 = String(p1.name || p1.title || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const name2 = String(p2.name || p2.title || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (name1 && name2 && name1 === name2) return true;

      return false;
    }

    const currCat = String(
      currentProduct ? currentProduct.category || "" : "",
    ).toLowerCase();
    const currTitle = String(
      currentProduct ? currentProduct.title || currentProduct.name || "" : "",
    ).toLowerCase();

    // 0 = same category, 1 = similar kind of product, 2 = anything else in the store.
    function relatedRank(item) {
      const itemCat = String(item.category || "").toLowerCase();
      const itemTitle = String(item.title || item.name || "").toLowerCase();
      if (
        currCat &&
        itemCat &&
        (currCat === itemCat ||
          itemCat.includes(currCat) ||
          currCat.includes(itemCat))
      )
        return 0;

      const catKeywords = [
        "pickle",
        "oil",
        "ghee",
        "honey",
        "seed",
        "dry fruit",
        "nut",
        "kaju",
        "badam",
        "powder",
        "masala",
        "podi",
        "flour",
        "rava",
        "spice",
      ];
      // Whole words only, so "nut" does not match "groundnut".
      return catKeywords.some((kw) => {
        const word = new RegExp("\\b" + kw + "s?\\b");
        return word.test(currCat + " " + currTitle) && word.test(itemCat + " " + itemTitle);
      })
        ? 1
        : 2;
    }

    const otherProducts = pool.filter(
      (item) => !isSameProduct(item, currentProduct),
    );

    const uniqueOthers = [];
    const seenKeys = new Set();
    otherProducts.forEach((item) => {
      const key = String(
        item.handle || item.slug || item.name || item.title || item._id || "",
      )
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (key && !seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueOthers.push(item);
      }
    });

    // Closest products first; within each group the ones in stock come first.
    const related = uniqueOthers
      .map((item) => ({ item, order: relatedRank(item) * 2 + (Number(item.countInStock) > 0 ? 0 : 1) }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 4)
      .map(({ item }) => item);

    if (!related.length) relatedGrid.innerHTML = "";
    if (related.length > 0) {
      relatedGrid.innerHTML = related
        .map((item) => createProductCardHTML(item))
        .join("");
      try {
        if (typeof syncProductCardSteppers === "function")
          syncProductCardSteppers();
      } catch (e) {}
    }
  }

  function syncAuthHeader() {
    window.StoreSession?.ready.then(user => {
      const account = document.querySelector('.action-btn.login-btn');
      if (!account) return;
      account.href = user?.role === 'admin' ? '/admin/dashboard.html' : '/pages/profile.html';
      account.title = user ? 'Account: ' + user.name : 'Account';
      account.classList.toggle('user-logged-in', !!user);
    });
  }

  // Keeps an open page in step with the admin: new, changed, sold out and removed products.
  let catalogVersion = null, catalogChecking = false;
  async function checkCatalog() {
    if (catalogChecking || document.visibilityState !== 'visible') return;
    catalogChecking = true;
    try {
      const response = await fetch(window.storeApiOrigin + '/api/products/version', { cache: 'no-store' });
      if (!response.ok) return;
      const { version } = await response.json();
      if (!version || version === catalogVersion) return;
      if (catalogVersion !== null) await applyCatalog();
      catalogVersion = version;
    } catch (_) {
      // Offline: the next check tries again.
    } finally {
      catalogChecking = false;
    }
  }
  async function applyCatalog() {
    const response = await window.fetchStoreApi(window.storeApiOrigin + '/api/products?view=listing');
    if (!response.ok) throw Error('Catalog unavailable');
    const products = visibleCatalog(window.resolveApiImages(await response.json()));
    try { localStorage.setItem('arshith_cached_products', JSON.stringify(products)); } catch (_) {}
    window.ALL_STOREFRONT_PRODUCTS = products;
    document.dispatchEvent(new CustomEvent('arshith:catalog', { detail: products }));
    if (document.querySelector('.products-carousel-section,#collectionsProductGrid')) {
      const top = window.scrollY;
      const shelves = [...document.querySelectorAll('.products-grid')].map(grid => [grid, grid.scrollLeft]);
      renderStorefrontProductsUI(products);
      for (const [grid, left] of shelves) grid.scrollLeft = left;
      window.scrollTo({ top, behavior: 'instant' });
    }
    if (document.getElementById('cartPageContainer')) await window.refreshCartCatalog();
    const view = document.getElementById('productDetailView') || document.getElementById('singleProductContainer');
    const open = window.CURRENT_DETAIL_PRODUCT;
    if (!view || !open) return;
    const latest = products.find(p => p._id && String(p._id) === String(open._id));
    if (!latest) return syncSingleProductView();
    if (latest.updatedAt === open.updatedAt) return;
    const request = view.catalogRequest;
    const detail = await window.fetchStoreApi(window.storeApiOrigin + '/api/products/' + encodeURIComponent(latest._id) + '?view=detail');
    if (!detail.ok) throw Error('Product unavailable');
    const product = window.resolveApiImages(await detail.json());
    if (view.catalogRequest === request) updateShownProduct(product, view);
  }
  if (!/\/auth\//.test(location.pathname)) {
    checkCatalog();
    setInterval(checkCatalog, 20000);
    document.addEventListener('visibilitychange', checkCatalog);
  }

  window.syncSingleProductView = syncSingleProductView;
  if (!/\/auth\//.test(location.pathname)) syncStorefrontCollections();
  syncStorefrontProducts();
  syncSingleProductView();
  syncAuthHeader();
  initLiveSearchAutocomplete();
});

window.addEventListener("popstate", () => {
  if (typeof window.syncSingleProductView === "function")
    window.syncSingleProductView();
});
window.addEventListener("hashchange", () => {
  if (typeof window.syncSingleProductView === "function")
    window.syncSingleProductView();
});
document.addEventListener("click", (e) => {
  if (
    e.target.closest(
      ".product-card-wishlist-btn, .stepper-btn, .add-to-cart-btn, .product-qty-overlay, .stepper-qty, .detail-qty-btn",
    )
  ) {
    return;
  }

  const link = e.target.closest('a[href*="product.html"]');
  const card = e.target.closest(
    ".product-card, .af-product-card, .collection-product-card, .collection-product-card-box, .product-item",
  );

  let targetHref = "";
  if (link) {
    targetHref = link.getAttribute("href");
  } else if (card) {
    const cardLink = card.querySelector('a[href*="product.html"]');
    if (cardLink) {
      targetHref = cardLink.getAttribute("href");
    } else if (card.dataset && (card.dataset.productId || card.dataset.id)) {
      const pId = card.dataset.productId || card.dataset.id;
      const isSub = window.location.pathname.includes("/pages/");
      targetHref = `${isSub ? "" : "pages/"}product.html?id=${encodeURIComponent(pId)}`;
    }
  }

  if (!targetHref || targetHref.startsWith("javascript:")) return;

  e.preventDefault();
  window.location.href = targetHref;
});

// Global Image Thumbnail Switcher for Product Detail
window.switchDetailImage = function (url, thumbElem) {
  const mainImg = document.getElementById("mainDetailProductImg");
  if (mainImg) {
    mainImg.style.opacity = "0.6";
    mainImg.src = url;
    setTimeout(() => {
      mainImg.style.opacity = "1";
    }, 150);
  }
  document.querySelectorAll(".detail-thumb-item").forEach((el) => {
    el.style.borderColor = "#e2e8f0";
    el.classList.remove("active");
  });
  if (thumbElem) {
    thumbElem.style.borderColor = "#0f7139";
    thumbElem.classList.add("active");
  }


};

// Auto Signup Lead Capture Popup Modal disabled/removed
function initAutoSignupPopup() {
  const existing = document.getElementById("arshithSignupModalOverlay");
  if (existing) existing.remove();
  return;
}

function clearSignupModalError() {
  const errBox = document.getElementById("modalSignupError");
  const emailInput = document.getElementById("modalSignupEmail");
  if (errBox) errBox.style.display = "none";
  if (emailInput) {
    emailInput.style.borderColor = "";
    emailInput.style.boxShadow = "";
  }
}

function closeSignupModal() {
  const overlay = document.getElementById("arshithSignupModalOverlay");
  if (overlay) {
    overlay.classList.remove("show");
    setTimeout(() => overlay.remove(), 350);
  }
  try {
    sessionStorage.setItem("arshith_signup_popup_dismissed", "true");
  } catch (e) {}
}

// The banner the owner switched on in the admin portal (Home Page Banners).
// Without an active banner the home page stays exactly as it is.
function storeBannerUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim().replace(/^\/+(?=\w)/, ""), document.baseURI);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch (_) {
    return "";
  }
}

function storeBannerImage(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const resolved = window.resolveProductImageUrl ? window.resolveProductImageUrl(value) : value;
  return /^(https?:|data:image\/|\/|assets\/)/i.test(resolved) ? resolved : "";
}

function storeBannerPart(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function addStoreBannerSlide(banner) {
  if (!window.addHeroSlide || document.querySelector(".store-banner-slide")) return;
  const slide = storeBannerPart("div", "instamart-banner-card store-banner-slide");
  const source = storeBannerImage(banner.image);
  const label = banner.discountText || banner.badgeText;
  if (label) {
    const badge = storeBannerPart("div", "instamart-card-badge");
    const leaf = document.querySelector(".instamart-card-badge .reference-leaf, .instamart-card-badge > svg");
    if (leaf) badge.append(leaf.cloneNode(true));
    badge.append(storeBannerPart("span", "badge-dot"));
    const words = document.createElement("span");
    words.append(storeBannerPart("strong", "", label));
    badge.append(words);
    slide.append(badge);
  }
  const content = storeBannerPart("div", "instamart-card-content");
  content.append(storeBannerPart("h2", "instamart-card-title", banner.title));
  if (banner.subtitle) content.append(storeBannerPart("p", "instamart-card-subtitle", banner.subtitle));
  if (banner.couponCode) content.append(storeBannerPart("p", "instamart-card-subtitle store-banner-code", `Use code ${banner.couponCode}`));
  // Below a picture there is room for one line only.
  const line = [label, banner.couponCode && `Use code ${banner.couponCode}`].filter(Boolean).join(" · ") || banner.subtitle;
  if (source && line) content.append(storeBannerPart("p", "instamart-card-subtitle store-banner-line", line));
  const link = storeBannerPart("a", "instamart-cta-btn", "Shop Now");
  link.href = storeBannerUrl(banner.buttonLink) || "pages/collections.html?category=all";
  content.append(link);
  slide.append(content);
  if (source) {
    // The owner's picture usually has its own words, so all of it stays visible.
    slide.classList.add("has-offer-photo");
    const frame = storeBannerPart("div", "store-banner-photo");
    const photo = document.createElement("img");
    photo.alt = "";
    photo.onerror = () => {
      frame.remove();
      slide.classList.remove("has-offer-photo");
    };
    photo.src = source;
    frame.append(photo);
    slide.prepend(frame);
  }
  window.addHeroSlide(slide);
}

let festiveReturnFocus = null;

function showFestiveOfferModal(banner) {
  if (!banner?.title || document.getElementById("arshithFestiveModalOverlay")) return;
  const overlay = storeBannerPart("div", "store-offer-overlay");
  overlay.id = "arshithFestiveModalOverlay";
  const card = storeBannerPart("div", "store-offer-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "storeOfferTitle");
  const close = storeBannerPart("button", "store-offer-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close offer");
  close.onclick = closeFestiveOfferModal;
  card.append(close);
  const source = storeBannerImage(banner.image);
  if (source) {
    const photo = storeBannerPart("img", "store-offer-photo");
    photo.alt = "";
    photo.onerror = () => {
      photo.remove();
      card.classList.remove("has-offer-photo");
    };
    photo.src = source;
    card.classList.add("has-offer-photo");
    card.append(photo);
  }
  const body = storeBannerPart("div", "store-offer-body");
  if (banner.badgeText) body.append(storeBannerPart("p", "store-offer-badge", banner.badgeText));
  const title = storeBannerPart("h2", "store-offer-title", banner.title);
  title.id = "storeOfferTitle";
  body.append(title);
  if (banner.subtitle) body.append(storeBannerPart("p", "store-offer-text", banner.subtitle));
  if (banner.discountText) body.append(storeBannerPart("p", "store-offer-discount", banner.discountText));
  if (banner.couponCode) {
    const row = storeBannerPart("div", "store-offer-code");
    row.append(storeBannerPart("strong", "", banner.couponCode));
    const copy = storeBannerPart("button", "", "Copy code");
    copy.type = "button";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(banner.couponCode);
        copy.textContent = "Copied";
      } catch (_) {
        copy.textContent = "Type it at checkout";
      }
    };
    row.append(copy);
    body.append(row);
  }
  const deals = [1, 2, 3].filter((n) => banner[`deal${n}Title`]?.trim());
  if (deals.length) {
    const list = storeBannerPart("ul", "store-offer-deals");
    for (const n of deals) {
      const item = document.createElement("li");
      const address = storeBannerUrl(banner[`deal${n}Link`]);
      const row = storeBannerPart(address ? "a" : "div", "store-offer-deal");
      if (address) row.href = address;
      const words = document.createElement("span");
      words.append(storeBannerPart("strong", "", banner[`deal${n}Title`]));
      if (banner[`deal${n}Sub`]) words.append(storeBannerPart("small", "", banner[`deal${n}Sub`]));
      row.append(words);
      if (banner[`deal${n}Badge`]) row.append(storeBannerPart("em", "", banner[`deal${n}Badge`]));
      item.append(row);
      list.append(item);
    }
    body.append(list);
  }
  const shop = storeBannerPart("a", "store-offer-shop", "Shop Now");
  shop.href = storeBannerUrl(banner.buttonLink) || "pages/collections.html?category=all";
  body.append(shop);
  card.append(body);
  overlay.append(card);
  overlay.onclick = (event) => {
    if (event.target === overlay) closeFestiveOfferModal();
  };
  overlay.onkeydown = (event) => {
    if (event.key === "Escape") return closeFestiveOfferModal();
    if (event.key !== "Tab") return;
    const stops = [...card.querySelectorAll("button, a[href]")];
    const next = event.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== next) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0]).focus();
  };
  festiveReturnFocus = document.activeElement;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => {
    overlay.classList.add("show");
    close.focus({ preventScroll: true });
    if (typeof updateCartCountBadge === "function") updateCartCountBadge();
  });
}

function closeFestiveOfferModal() {
  const overlay = document.getElementById("arshithFestiveModalOverlay");
  if (!overlay) return;
  overlay.remove();
  document.body.style.overflow = "";
  festiveReturnFocus?.focus?.({ preventScroll: true });
  if (typeof updateCartCountBadge === "function") updateCartCountBadge();
}

async function initStoreBanner() {
  if (!document.getElementById("instamartTrack")) return;
  let banner;
  try {
    const response = await fetch(`${window.getApiHost()}/api/banners/active`);
    banner = response.ok ? (await response.json()).banner : null;
  } catch (_) {
    return; // The home page works without it.
  }
  if (!banner?.title) return;
  addStoreBannerSlide(banner);
  if (!banner.showPopupModal) return;
  // Once per visit, and again only when the owner changes the banner.
  const seen = `${banner._id}:${banner.updatedAt}`;
  try {
    if (sessionStorage.getItem("arshith_banner_seen") === seen) return;
  } catch (_) { /* Shown again next time. */ }
  await window.ArshithOpening; // in the app: after the opening video
  setTimeout(() => {
    // Never on top of something the customer has already opened or is typing in.
    const busy = document.body.style.overflow === "hidden" ||
      document.querySelector('.show[id*="Overlay"], .active[id*="Backdrop"], .active[id*="Modal"], #mobileDrawer.open, #mobileDrawer.active') ||
      document.activeElement?.matches?.("input, textarea, select");
    if (busy) return;
    try {
      sessionStorage.setItem("arshith_banner_seen", seen);
    } catch (_) { /* Shown again next time. */ }
    showFestiveOfferModal(banner);
  }, 1200);
}

window.showFestiveOfferModal = showFestiveOfferModal;
window.closeFestiveOfferModal = closeFestiveOfferModal;

document.addEventListener("DOMContentLoaded", initStoreBanner);

async function handleModalSignup(e) {
  e.preventDefault();
  const btn = document.getElementById("modalSignupBtn");
  if (btn.disabled) return;
  const name = document.getElementById("modalSignupName").value.trim();
  const email = document.getElementById("modalSignupEmail").value.trim();
  const password = document.getElementById("modalSignupPassword").value;
  const errorBox = document.getElementById("modalSignupError");
  const errorText = document.getElementById("modalSignupErrorText");
  const emailInput = document.getElementById("modalSignupEmail");

  if (errorBox) errorBox.style.display = "none";
  if (emailInput) {
    emailInput.style.borderColor = "";
    emailInput.style.boxShadow = "";
  }

  if (!name || !email || !password) return;

  btn.disabled = true;
  btn.innerHTML =
    '<i class="fa-solid fa-spinner fa-spin"></i> Creating Account...';

  try {
    const data = await StoreSession.request('register-verified', {
      name, email, password, verificationCode: document.getElementById('modalVerification')?.value.trim()
    });
    if (data.verificationRequired) {
      const code = document.createElement('input');
      code.id = 'modalVerification';
      code.placeholder = 'Verification code from email';
      code.required = true;
      btn.before(code);
      code.focus();
      btn.disabled = false;
      btn.textContent = 'Verify and create account';
      return;
    }
    await StoreSession.accept(data);
    try {
      sessionStorage.setItem("arshith_signup_popup_dismissed", "true");
    } catch (e) {}

    showToast(
      "🎉 Account created! Discount code ARSHITH10 unlocked.",
      "success",
    );
    location.replace("/pages/profile.html");
  } catch (err) {
    const rawMsg = err.message || "Registration error";
    const isExisting = rawMsg.toLowerCase().includes("already exist");

    const path = window.location.pathname;
    const isSubpage = path.includes("/pages/");
    const isDeep = path.includes("/categories/") || path.includes("/policies/");
    const loginUrl = isDeep
      ? "../auth/login.html"
      : isSubpage
        ? "auth/login.html"
        : "pages/auth/login.html";

    if (errorBox && errorText) {
      if (isExisting) {
        errorText.innerHTML = `An account with <strong>${escapeHtml(email)}</strong> already exists.<br><a href="${loginUrl}" style="display:inline-block;margin-top:4px;color:#0f7139;font-weight:700;text-decoration:underline;">Click here to Log In &rarr;</a>`;
      } else {
        errorText.innerHTML = escapeHtml(rawMsg);
      }
      errorBox.style.display = "flex";
    }

    if (emailInput) {
      emailInput.style.borderColor = "#ef4444";
      emailInput.style.boxShadow = "0 0 0 3px rgba(239, 68, 68, 0.15)";
      emailInput.focus();
    }

    showToast(
      isExisting ? "Account already exists! Please log in instead." : rawMsg,
      "error",
    );
  } finally {
    btn.disabled = false;
    btn.textContent = "Create Account";
  }
}

window.clearSignupModalError = clearSignupModalError;
window.closeSignupModal = closeSignupModal;
window.handleModalSignup = handleModalSignup;
window.initAutoSignupPopup = initAutoSignupPopup;

document.addEventListener("DOMContentLoaded", () => {
  initAutoSignupPopup();
  initLiveSearchAutocomplete();
});

/* ==========================================================================
   LIVE SEARCH BAR WITH AUTO-COMPLETE WORDS & PRODUCTS DROPDOWN
   ========================================================================== */
function initLiveSearchAutocomplete() {
  const searchInputs = document.querySelectorAll(
    '.search-form input[name="q"], .search-form input[type="text"], .search-bar-container input, .mobile-search-form input, #mobileSearchInput, #searchQueryInput',
  );
  if (searchInputs.length === 0) return;

  function getPathPrefix() {
    const loc = window.location.pathname;
    if (
      loc.includes("/pages/auth/") ||
      loc.includes("/pages/categories/") ||
      loc.includes("/pages/policies/")
    ) {
      return "../../";
    } else if (loc.includes("/pages/")) {
      return "../";
    }
    return "";
  }

  function getRecentSearches() {
    try {
      const data = localStorage.getItem("arshith_recent_searches");
      return data
        ? JSON.parse(data)
        : ["oils", "ghee", "dry fruits", "seeds", "honey"];
    } catch (e) {
      return ["oils", "ghee", "dry fruits", "seeds", "honey"];
    }
  }

  function saveRecentSearch(q) {
    if (!q || q.trim().length === 0) return;
    const query = q.trim();
    let list = getRecentSearches();
    list = list.filter((item) => item.toLowerCase() !== query.toLowerCase());
    list.unshift(query);
    if (list.length > 6) list = list.slice(0, 6);
    try {
      localStorage.setItem("arshith_recent_searches", JSON.stringify(list));
    } catch (e) {}
  }

  window.removeRecentSearchItem = function (event, itemText) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    let list = getRecentSearches();
    list = list.filter((item) => item.toLowerCase() !== itemText.toLowerCase());
    try {
      localStorage.setItem("arshith_recent_searches", JSON.stringify(list));
    } catch (e) {}

    document
      .querySelectorAll(
        ".search-bar-container, .search-form, .mobile-search-expand-bar, .mobile-search-form",
      )
      .forEach((container) => {
        const input = container.querySelector("input");
        const dropdown = container.querySelector(
          ".search-suggestions-dropdown",
        );
        if (input && dropdown && dropdown.classList.contains("active")) {
          renderSuggestions(input.value.trim(), dropdown);
        }
      });
  };

  window.clearAllRecentSearches = function (event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    try {
      localStorage.setItem("arshith_recent_searches", JSON.stringify([]));
    } catch (e) {}

    document
      .querySelectorAll(
        ".search-bar-container, .search-form, .mobile-search-expand-bar, .mobile-search-form",
      )
      .forEach((container) => {
        const input = container.querySelector("input");
        const dropdown = container.querySelector(
          ".search-suggestions-dropdown",
        );
        if (input && dropdown && dropdown.classList.contains("active")) {
          renderSuggestions(input.value.trim(), dropdown);
        }
      });
  };

  let allSearchProducts = [];
  let isFetchingProducts = false;

  async function loadSearchProducts() {
    if (allSearchProducts.length || isFetchingProducts) return allSearchProducts;
    isFetchingProducts = true;
    try {
      const res = await window.fetchStoreApi(window.storeApiOrigin + '/api/products?view=listing');
      if (!res.ok) throw Error();
      allSearchProducts = visibleCatalog(window.resolveApiImages(await res.json()));
      window.PRODUCTS_CACHE = allSearchProducts;
    } catch {
      try {
        allSearchProducts = visibleCatalog(JSON.parse(localStorage.getItem('arshith_cached_products') || '[]'));
      } catch { allSearchProducts = []; }
    } finally {
      isFetchingProducts = false;
    }
    return allSearchProducts;
  }

  document.addEventListener('arshith:catalog', event => { allSearchProducts = window.PRODUCTS_CACHE = event.detail; });
  // Pre-load product data immediately so suggestions render without any lag
  loadSearchProducts();

  searchInputs.forEach((input) => {
    if (input.dataset.autocompleteAttached === "true") return;
    input.dataset.autocompleteAttached = "true";

    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("spellcheck", "false");

    const form = input.closest("form");
    const container =
      input.closest(".mobile-search-expand-bar") ||
      input.closest(".search-bar-container") ||
      (form ? form.parentElement : input.parentElement);
    if (!container) return;

    container.style.position = "relative";

    if (
      form &&
      !form.querySelector(".search-clear-btn") &&
      !form.classList.contains("mobile-search-form")
    ) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "search-clear-btn";
      clearBtn.innerHTML = "&times;";
      clearBtn.style.display = "none";
      clearBtn.title = "Clear search text";
      clearBtn.addEventListener("click", (e) => {
        e.preventDefault();
        input.value = "";
        clearBtn.style.display = "none";
        input.focus();
        renderSuggestions("", dropdown);
      });
      form.appendChild(clearBtn);
    }

    let dropdown = container.querySelector(".search-suggestions-dropdown");
    if (!dropdown) {
      dropdown = document.createElement("div");
      dropdown.className = "search-suggestions-dropdown";
      container.appendChild(dropdown);
    }

    const updateClearBtnState = () => {
      const clearBtn = form ? form.querySelector(".search-clear-btn") : null;
      if (clearBtn) {
        clearBtn.style.display =
          input.value.trim().length > 0 ? "flex" : "none";
      }
    };

    input.addEventListener("focus", () => {
      loadSearchProducts().then(() => {
        updateClearBtnState();
        renderSuggestions(input.value.trim(), dropdown);
      });
    });

    input.addEventListener("input", (e) => {
      const query = e.target.value.trim();
      updateClearBtnState();
      loadSearchProducts().then(() => {
        renderSuggestions(query, dropdown);
      });
    });

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        saveRecentSearch(q);
        const prefix = getPathPrefix();
        window.location.href = `${prefix}pages/collections.html?search=${encodeURIComponent(q)}`;
      });
    }
  });

  function renderSuggestions(query, dropdown) {
    const qLower = query.toLowerCase();
    const prefix = getPathPrefix();
    const recents = getRecentSearches();

    let html = "";

    // 1. Saved Info (Recent Searches) Section with Cross Mark
    if (recents.length > 0) {
      const filteredRecents =
        query.length > 0
          ? recents.filter((r) => r.toLowerCase().includes(qLower))
          : recents;
      if (filteredRecents.length > 0) {
        html += `
                    <div class="search-suggestion-header" style="display: flex; align-items: center; justify-content: space-between;">
                        <span>Saved info</span>
                        <button type="button" class="clear-all-searches-btn" onclick="clearAllRecentSearches(event)">Clear all</button>
                    </div>
                `;
        filteredRecents.forEach((item) => {
          html += `
                        <div class="search-saved-info-row" onclick="goToAllProducts('${escapeHtml(item)}')">
                            <div class="saved-info-label">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                                <span>${highlightMatch(item, query)}</span>
                            </div>
                            <button type="button" class="delete-saved-item-btn" title="Delete saved item" onclick="removeRecentSearchItem(event, '${escapeHtml(item).replace(/'/g, "\\'")}')">&times;</button>
                        </div>
                    `;
        });
      }
    }

    // 2. Typing Search Suggestions (Categories & Products)
    if (query.length > 0) {
      const matchingProducts = allSearchProducts
        .filter((p) => {
          const title = (p.title || p.name || "").toLowerCase();
          const cat = (p.category || "").toLowerCase();
          const sub = (p.subcategory || p.subCategory || "").toLowerCase();
          const desc = (p.description || "").toLowerCase();
          const brand = (p.brand || "").toLowerCase();
          const tags = Array.isArray(p.tags)
            ? p.tags.join(" ").toLowerCase()
            : (p.tags || "").toLowerCase();
          return (
            title.includes(qLower) ||
            cat.includes(qLower) ||
            sub.includes(qLower) ||
            desc.includes(qLower) ||
            brand.includes(qLower) ||
            tags.includes(qLower)
          );
        })
        .slice(0, 8);

      const categories = [
        ...new Set(allSearchProducts.map((p) => p.category).filter(Boolean)),
      ];
      const matchingCats = categories
        .filter((c) => c.toLowerCase().includes(qLower))
        .slice(0, 3);

      if (matchingCats.length > 0) {
        html += `<div class="search-suggestion-header">Suggested Categories</div>`;
        matchingCats.forEach((cat) => {
          html += `
                        <div class="search-suggestion-word" onclick="goToCategory('${escapeHtml(cat)}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0f7139" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                            <span>${highlightMatch(cat, query)}</span>
                        </div>
                    `;
        });
      }

      if (matchingProducts.length > 0) {
        html += `<div class="search-suggestion-header">Matching Products (${matchingProducts.length})</div>`;
        matchingProducts.forEach((p) => {
          const prodTitle = p.title || p.name || "Product";
          const imgData =
            typeof extractProductImageData === "function"
              ? extractProductImageData(p, 0)
              : null;
          let img = imgData
            ? imgData.primary
            : p.image ||
              (Array.isArray(p.images) && p.images[0]
                ? p.images[0].url || p.images[0]
                : "assets/images/placeholder.svg");
          if (
            img &&
            !img.startsWith("http") &&
            !img.startsWith("data:") &&
            !img.startsWith("/")
          ) {
            img = `${prefix}${img}`;
          }
          const price = p.price ? `₹${p.price}` : "";
          const catName = p.category || "General";
          const pId = p._id || p.id || "";
          const detailUrl = `${prefix}pages/product.html?id=${encodeURIComponent(pId)}`;

          html += `
                        <a href="${detailUrl}" class="search-suggestion-item" onclick="if(typeof saveRecentSearch==='function'){saveRecentSearch('${escapeHtml(prodTitle).replace(/'/g, "\\'")}');}">
                            <img src="${img}" class="search-suggestion-thumb" alt="${escapeHtml(prodTitle)}" onerror="this.onerror=null; this.src='${prefix}assets/images/placeholder.svg';">
                            <div class="search-suggestion-info">
                                <div class="search-suggestion-title">${highlightMatch(prodTitle, query)}</div>
                                <div class="search-suggestion-meta">
                                    <span>${escapeHtml(catName)}</span>
                                    ${price ? `<span class="search-suggestion-price">${price}</span>` : ""}
                                </div>
                            </div>
                        </a>
                    `;
        });
      }

      if (
        matchingProducts.length === 0 &&
        matchingCats.length === 0 &&
        recents.length === 0
      ) {
        html += `
                    <div class="search-suggestion-header">Suggestions</div>
                    <div style="padding: 14px; text-align: center; color: #64748b; font-size: 13px;">
                        No products found for "<strong>${escapeHtml(query)}</strong>"
                    </div>
                `;
      }

      html += `
                <div class="search-suggestion-footer" onclick="goToAllProducts('${escapeHtml(query)}')">
                    See all results for "${escapeHtml(query)}" →
                </div>
            `;
    }

    if (html.trim().length === 0) {
      dropdown.classList.remove("active");
      return;
    }

    dropdown.innerHTML = html;
    dropdown.classList.add("active");
  }

  function highlightMatch(text, query) {
    if (!text || !query) return escapeHtml(text);
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return escapeHtml(text);
    const match = text.substring(idx, idx + query.length);
    const before = text.substring(0, idx);
    const after = text.substring(idx + query.length);
    return `${escapeHtml(before)}<strong style="color:#0f7139; background: #eef7f2; border-radius: 2px;">${escapeHtml(match)}</strong>${escapeHtml(after)}`;
  }

  function escapeHtml(str) {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  window.goToCategory = function (catName) {
    saveRecentSearch(catName);
    const prefix = getPathPrefix();
    window.location.href = `${prefix}pages/collections.html?search=${encodeURIComponent(catName)}`;
  };

  window.goToAllProducts = function (q) {
    if (q) saveRecentSearch(q);
    const prefix = getPathPrefix();
    window.location.href = `${prefix}pages/collections.html?search=${encodeURIComponent(q || "")}`;
  };

  window.triggerSearchSuggestions = function (input) {
    if (!input) return;
    const form = input.closest("form");
    const container =
      input.closest(".mobile-search-expand-bar") ||
      input.closest(".search-bar-container") ||
      (form ? form.parentElement : input.parentElement);
    if (!container) return;
    let dropdown = container.querySelector(".search-suggestions-dropdown");
    if (!dropdown) {
      dropdown = document.createElement("div");
      dropdown.className = "search-suggestions-dropdown";
      container.appendChild(dropdown);
    }
    loadSearchProducts().then(() => {
      renderSuggestions(input.value.trim(), dropdown);
    });
  };
  window.loadSearchProducts = loadSearchProducts;

  document.addEventListener("click", (e) => {
    if (
      !e.target.closest(".search-bar-container") &&
      !e.target.closest(".search-form") &&
      !e.target.closest(".mobile-search-form") &&
      !e.target.closest(".mobile-search-expand-bar") &&
      !e.target.closest(".mobile-search-toggle-btn")
    ) {
      document
        .querySelectorAll(".search-suggestions-dropdown")
        .forEach((d) => d.classList.remove("active"));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document
        .querySelectorAll(".search-suggestions-dropdown")
        .forEach((d) => d.classList.remove("active"));
    }
  });
}
window.initLiveSearchAutocomplete = initLiveSearchAutocomplete;

/* ==========================================================================
   GLOBAL UTILITIES (available to all modules outside DOMContentLoaded)
   ========================================================================== */
function escapeHtml(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
window.escapeHtml = escapeHtml;

/* ==========================================================================
   AMAZON-STYLE PRODUCT REVIEW & RATING CLIENT MODULE
   ========================================================================== */
let amazonReviewState = {
  productId: "",
  productName: "",
  reviews: [],
  stats: null,
  currentFilterRating: "",
  currentSort: "recent",
  currentVerifiedOnly: false,
  selectedFormRating: 5,
  uploadedImages: [],
  editingReviewId: null,
  isLoading: false,
  isCollapsed: false,
  isFeedExpanded: false,
};

const ratingLabelsMap = {
  5: "⭐⭐⭐⭐⭐ 5 Stars — Excellent / Highly Recommended!",
  4: "⭐⭐⭐⭐ 4 Stars — Very Good / High Quality",
  3: "⭐⭐⭐ 3 Stars — Good / Average Quality",
  2: "⭐⭐ 2 Stars — Below Average / Disappointed",
  1: "⭐ 1 Star — Poor / Not Recommended",
};

window.initAmazonProductReviews = function (product) {
  if (!product) return;
  const container = document.getElementById("amazonReviewsSection");
  if (!container) return;

  const reviewProductId = product._id || product.id;
  // The page draws the product more than once; the reviews are only requested once.
  if (amazonReviewState.productId === reviewProductId && amazonReviewState.status !== "error" && amazonReviewState.status) {
    if (amazonReviewState.status === "ready" && amazonReviewState.stats)
      updateTopProductRatingDisplay(amazonReviewState.stats.averageRating, amazonReviewState.stats.totalReviews);
    return;
  }
  amazonReviewState.productId = reviewProductId;
  amazonReviewState.reviews = [];
  amazonReviewState.stats = null;
  amazonReviewState.status = "";
  amazonReviewState.productName = product.name || "Product";
  amazonReviewState.currentFilterRating = "";
  amazonReviewState.currentSort = "recent";
  amazonReviewState.currentVerifiedOnly = false;
  amazonReviewState.selectedFormRating = 5;
  amazonReviewState.uploadedImages = [];
  amazonReviewState.editingReviewId = null;
  amazonReviewState.isCollapsed = false;
  amazonReviewState.isFeedExpanded = false;

  fetchAndRenderAmazonReviews();
};

async function fetchAndRenderAmazonReviews() {
  const container = document.getElementById("amazonReviewsSection");
  if (!container) return;

  amazonReviewState.isLoading = true;
  // Only the newest request may change the page.
  const request = (amazonReviewState.request = (amazonReviewState.request || 0) + 1);
  if (amazonReviewState.status !== "ready")
    container.innerHTML = '<div class="section-status" role="status"><p>Loading reviews...</p></div>';
  amazonReviewState.status = amazonReviewState.status === "ready" ? "ready" : "loading";
  let failed = false;

  try {
    let url = `${window.storeApiOrigin}/api/reviews/product/${encodeURIComponent(amazonReviewState.productId)}?sort=${amazonReviewState.currentSort}`;
    if (amazonReviewState.currentFilterRating) {
      url += `&rating=${amazonReviewState.currentFilterRating}`;
    }
    if (amazonReviewState.currentVerifiedOnly) {
      url += `&verifiedOnly=true`;
    }

    // Always fetch fresh — no browser caching so updated reviews always load
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error("Reviews answered " + res.status);
    const data = window.resolveApiImages(await res.json());
    if (!data || !data.success) throw new Error("Reviews unavailable");
    if (request !== amazonReviewState.request) return;

    let fetchedReviews =
      data && data.success && Array.isArray(data.reviews) ? data.reviews : [];

    // Supplement with local review from Order History ONLY if backend doesn't already have it
    // (Backend is source of truth — only add local if backend returned no review for this user)
    try {
      const localRatings = JSON.parse(
        localStorage.getItem("arshith_product_ratings") || "{}",
      );
      const currentUser = JSON.parse(
        localStorage.getItem("arshith_user") || "null",
      );
      const userEmail =
        currentUser && currentUser.email
          ? currentUser.email.toLowerCase()
          : null;

      // Check if backend already returned a review for the current user
      const backendAlreadyHasUserReview =
        userEmail &&
        fetchedReviews.some(
          (r) => r.customerEmail && r.customerEmail.toLowerCase() === userEmail,
        );

      if (!backendAlreadyHasUserReview) {
        // Backend doesn't have it yet — check localStorage for a recently submitted review
        const pidKey = `pid_${amazonReviewState.productId}`;
        const userRatingForThis =
          localRatings[pidKey] ||
          Object.values(localRatings).find(
            (v) =>
              v && v.productId && v.productId === amazonReviewState.productId,
          ) ||
          (amazonReviewState.productName &&
            Object.values(localRatings).find(
              (v) =>
                v &&
                v.productName &&
                v.productName.toLowerCase() ===
                  amazonReviewState.productName.toLowerCase(),
            ));

        if (userRatingForThis && userRatingForThis.comment) {
          fetchedReviews.unshift({
            _id: "local_" + (userRatingForThis.date || Date.now()),
            productId: amazonReviewState.productId,
            productName: amazonReviewState.productName,
            rating: userRatingForThis.rating || 5,
            title: userRatingForThis.title || "Customer Review",
            comment: userRatingForThis.comment,
            customerName:
              userRatingForThis.name ||
              (currentUser ? currentUser.name : "Verified Customer"),
            customerEmail: userRatingForThis.email || userEmail || "",
            verifiedPurchase: true,
            helpfulCount: 0,
            createdAt: userRatingForThis.date || new Date().toISOString(),
          });
        }
      }
    } catch (e) {}

    // Apply in-memory filter & sort if needed
    if (amazonReviewState.currentFilterRating) {
      fetchedReviews = fetchedReviews.filter(
        (r) =>
          String(r.rating) === String(amazonReviewState.currentFilterRating),
      );
    }
    if (amazonReviewState.currentVerifiedOnly) {
      fetchedReviews = fetchedReviews.filter(
        (r) => r.verifiedPurchase === true,
      );
    }

    if (amazonReviewState.currentSort === "rating_desc") {
      fetchedReviews.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (amazonReviewState.currentSort === "rating_asc") {
      fetchedReviews.sort((a, b) => (a.rating || 0) - (b.rating || 0));
    } else if (amazonReviewState.currentSort === "helpful") {
      fetchedReviews.sort(
        (a, b) => (b.helpfulCount || 0) - (a.helpfulCount || 0),
      );
    } else {
      fetchedReviews.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      );
    }

    amazonReviewState.reviews = fetchedReviews;

    // Compute aggregate stats from REAL backend data
    let totalRev = 0,
      avgScore = 0,
      dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      distCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    const hasBackendStats = data && data.totalReviews !== undefined;

    if (hasBackendStats && data.totalReviews > 0) {
      // Real stats from backend
      totalRev = data.totalReviews;
      avgScore = data.averageRating || 0;
      dist = data.ratingDistribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      distCounts = data.distributionCounts || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    } else if (fetchedReviews.length > 0) {
      totalRev = fetchedReviews.length;
      const totalScore = fetchedReviews.reduce(
        (s, r) => s + (r.rating || 5),
        0,
      );
      avgScore = Math.round((totalScore / totalRev) * 10) / 10;
      fetchedReviews.forEach((r) => {
        const star = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
        distCounts[star] = (distCounts[star] || 0) + 1;
      });
      dist = {
        5: Math.round((distCounts[5] / totalRev) * 100),
        4: Math.round((distCounts[4] / totalRev) * 100),
        3: Math.round((distCounts[3] / totalRev) * 100),
        2: Math.round((distCounts[2] / totalRev) * 100),
        1: Math.round((distCounts[1] / totalRev) * 100),
      };
    }

    amazonReviewState.stats = {
      averageRating: avgScore,
      totalReviews: totalRev,
      distributionCounts: distCounts,
      ratingDistribution: dist,
    };

    // Update top product rating numbers beside photo
    updateTopProductRatingDisplay(avgScore, totalRev);
  } catch (err) {
    failed = true;
    console.warn("Could not load reviews:", err);
  } finally {
    if (request === amazonReviewState.request) {
      amazonReviewState.isLoading = false;
      amazonReviewState.status = failed ? "error" : "ready";
      if (failed) {
        container.innerHTML = '<div class="section-status" role="alert"><p>Reviews could not be loaded. Check your internet connection and try again.</p><button type="button">Try again</button></div>';
        container.querySelector("button").addEventListener("click", fetchAndRenderAmazonReviews);
      } else renderAmazonReviewsUI(container);
    }
  }
}

function updateTopProductRatingDisplay(avg, totalCount) {
  const starsEl = document.getElementById("topRatingStarsVisual");
  const numEl = document.getElementById("topRatingScoreNum");
  const countEl = document.getElementById("topRatingCountText");

  if (starsEl) {
    const rounded = Math.round(avg);
    starsEl.innerHTML = "★".repeat(rounded) + "☆".repeat(5 - rounded);
  }
  if (numEl) numEl.textContent = avg.toFixed(1);
  if (countEl)
    countEl.textContent = `(${totalCount.toLocaleString()} customer ratings)`;
}

function renderAmazonReviewsUI(container) {
  const stats = amazonReviewState.stats || {
    averageRating: 0,
    totalReviews: 0,
    distributionCounts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  };

  const avg = stats.averageRating || 0;
  const total = stats.totalReviews || 0;
  const dist = stats.ratingDistribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const distCounts = stats.distributionCounts || {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };

  const roundedStars = Math.round(avg);
  const starString = "★".repeat(roundedStars) + "☆".repeat(5 - roundedStars);

  // Collect all customer images across reviews for the top gallery strip
  const allCustomerImages = [];
  amazonReviewState.reviews.forEach((r) => {
    if (Array.isArray(r.images)) {
      r.images.forEach((img) => {
        if (img && !allCustomerImages.includes(img))
          allCustomerImages.push(img);
      });
    }
  });

  // Fallback product image if no photo gallery in reviews
  if (allCustomerImages.length === 0) {
    const prod = window.currentProductData || {};
    const pImg =
      prod.image ||
      (prod.images && prod.images[0]
        ? typeof prod.images[0] === "string"
          ? prod.images[0]
          : prod.images[0].url
        : "");
    if (pImg) allCustomerImages.push(pImg);
  }

  // Get Logged In User
  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("arshith_user"));
  } catch (e) {}

  const isCollapsed = amazonReviewState.isCollapsed === true;
  const allReviewsList = amazonReviewState.reviews || [];
  const isFeedExpanded = amazonReviewState.isFeedExpanded === true;
  const displayedReviews = isFeedExpanded
    ? allReviewsList
    : allReviewsList.slice(0, 3);

  container.innerHTML = `
        <!-- Collapsible Dropdown Accordion Header for Reviews Section Only -->
        <div id="reviewsDropdownHeaderBtn" class="reviews-dropdown-header" onclick="toggleAmazonReviewsDropdown()" style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1.5px solid ${isCollapsed ? "#cbd5e1" : "#0f7139"}; padding: 16px 24px; border-radius: 14px; margin-bottom: 24px; cursor: pointer; user-select: none; box-shadow: 0 4px 16px rgba(15,113,57,0.06); transition: all 0.2s ease;">
            <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                <span style="font-size: 22px;">⭐</span>
                <h3 style="font-size: 19px; font-weight: 800; color: #0f7139; margin: 0;">Customer Reviews & Ratings</h3>
                <span style="background: #e8f5e9; color: #0f7139; font-size: 13px; font-weight: 800; padding: 4px 14px; border-radius: 20px; border: 1px solid #a7f3d0;">
                    ${avg.toFixed(1)} ★ (${total.toLocaleString()} ratings)
                </span>
                ${amazonReviewState.currentFilterRating ? `<span style="background: #0f7139; color: #ffffff; font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 12px;">Filtered: ${amazonReviewState.currentFilterRating} Stars</span>` : ""}
            </div>
            <div style="display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: #0f7139;">
                <span id="reviewsDropdownToggleText">${isCollapsed ? "Expand Reviews" : "Collapse Reviews"}</span>
                <span id="reviewsDropdownChevron" style="display: inline-block; transition: transform 0.25s ease; font-size: 14px; transform: rotate(${isCollapsed ? "180deg" : "0deg"});">▲</span>
            </div>
        </div>

        <!-- Collapsible Container Body -->
        <div id="reviewsDropdownBody" style="display: ${isCollapsed ? "none" : "block"}; transition: all 0.3s ease;">
            
            <div class="amazon-reviews-grid" style="display: grid; grid-template-columns: 340px 1fr; gap: 48px; align-items: start;">
                
                <!-- LEFT COLUMN: RATING BREAKDOWN & SUMMARY -->
                <div class="reviews-summary-panel" style="background: #ffffff; padding: 0;">
                    <h3 style="font-size: 20px; font-weight: 700; color: #0f172a; margin: 0 0 12px 0;">Customer reviews</h3>
                    
                    <div class="overall-score-box" style="display: flex; align-items: center; gap: 10px; margin-bottom: 4px;">
                        <div class="overall-stars-row" style="color: #de7921; font-size: 20px; letter-spacing: 1px;">${starString}</div>
                        <span class="overall-score-num" style="font-size: 18px; font-weight: 700; color: #0f172a;">${avg.toFixed(1)} out of 5</span>
                    </div>
                    <span class="total-ratings-label" style="font-size: 13.5px; color: #565959; margin-bottom: 18px; display: block;">${total.toLocaleString()} global ratings</span>

                    <!-- 5 to 1 Star Progress Breakdown Bars -->
                    <div class="distribution-list" style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px;">
                        ${[5, 4, 3, 2, 1]
                          .map((starNum) => {
                            const pct = dist[starNum] || 0;
                            const count = distCounts[starNum] || 0;
                            const isSelected =
                              amazonReviewState.currentFilterRating ===
                              String(starNum);
                            return `
                                <div class="distribution-row ${isSelected ? "active-filter-row" : ""}" 
                                     onclick="setAmazonReviewFilter('${isSelected ? "" : starNum}')" 
                                     title="Filter by ${starNum} star reviews (${count} review${count === 1 ? "" : "s"})"
                                     style="display: flex; align-items: center; gap: 12px; font-size: 13.5px; cursor: pointer; padding: 3px 0; border-radius: 4px;">
                                    <span class="dist-star-label" style="width: 48px; color: #007185; font-weight: 500; white-space: nowrap; text-decoration: underline;">${starNum} star</span>
                                    <div class="dist-bar-track" style="flex: 1; height: 20px; background: #f0f2f2; border: 1px solid #d5d9d9; border-radius: 4px; overflow: hidden; position: relative; box-shadow: inset 0 1px 2px rgba(0,0,0,0.1);">
                                        <div class="dist-bar-fill" style="height: 100%; background: #de7921; border-radius: 3px; width: ${pct}%;"></div>
                                    </div>
                                    <span class="dist-pct-label" style="width: 36px; text-align: right; font-weight: 500; color: #007185; font-size: 13px;">${pct}%</span>
                                </div>
                            `;
                          })
                          .join("")}
                    </div>

                    <!-- Verified Purchase Policy Notice -->
                    <div class="write-review-prompt-box" style="border-top: 1px solid #e7e7e7; padding-top: 18px; text-align: left;">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                            <span style="font-size: 16px;">🛡️</span>
                            <strong style="font-size: 14px; color: #0f172a;">Verified Reviews Only</strong>
                        </div>
                        <p style="margin: 0; font-size: 12.5px; line-height: 1.5; color: #565959;">
                            To guarantee 100% authentic ratings, only customers who purchased this product can leave reviews from their <a href="/pages/profile.html" style="color: #007185; font-weight: 600; text-decoration: none;">Order History</a>.
                        </p>
                    </div>
                </div>

                <!-- RIGHT COLUMN: REVIEWS FEED -->
                <div class="reviews-feed-panel" style="display: flex; flex-direction: column; gap: 24px;">

                    <!-- Feed Header: Title + Star Rating Dropdown + Sort Dropdown -->
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e7e7e7; padding-bottom: 12px; flex-wrap: wrap; gap: 12px;">
                        <h3 style="font-size: 19px; font-weight: 700; color: #0f172a; margin: 0;">Top Customer Reviews</h3>
                        
                        <!-- Dropdown Select Controls (Rating Filter Dropdown + Sort Dropdown) -->
                        <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <label style="font-size: 13px; color: #565959; font-weight: 600;">Filter Rating:</label>
                                <select onchange="setAmazonReviewFilter(this.value)" style="padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; color: #0f172a; background: #ffffff; cursor: pointer; outline: none; font-weight: 600;">
                                    <option value="" ${amazonReviewState.currentFilterRating === "" ? "selected" : ""}>All Star Ratings</option>
                                    <option value="5" ${amazonReviewState.currentFilterRating === "5" ? "selected" : ""}>⭐⭐⭐⭐⭐ 5 Stars</option>
                                    <option value="4" ${amazonReviewState.currentFilterRating === "4" ? "selected" : ""}>⭐⭐⭐⭐ 4 Stars</option>
                                    <option value="3" ${amazonReviewState.currentFilterRating === "3" ? "selected" : ""}>⭐⭐⭐ 3 Stars</option>
                                    <option value="2" ${amazonReviewState.currentFilterRating === "2" ? "selected" : ""}>⭐⭐ 2 Stars</option>
                                    <option value="1" ${amazonReviewState.currentFilterRating === "1" ? "selected" : ""}>⭐ 1 Star</option>
                                </select>
                            </div>

                            <div style="display: flex; align-items: center; gap: 6px;">
                                <label style="font-size: 13px; color: #565959; font-weight: 600;">Sort by:</label>
                                <select onchange="handleAmazonReviewSort(this.value)" style="padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; color: #0f172a; background: #ffffff; cursor: pointer; outline: none; font-weight: 600;">
                                    <option value="recent" ${amazonReviewState.currentSort === "recent" ? "selected" : ""}>Most recent</option>
                                    <option value="rating_desc" ${amazonReviewState.currentSort === "rating_desc" ? "selected" : ""}>Highest rating</option>
                                    <option value="rating_asc" ${amazonReviewState.currentSort === "rating_asc" ? "selected" : ""}>Lowest rating</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <!-- Reviews Feed List (Matching User's Amazon Screenshot) -->
                    <div class="reviews-list-container" style="display: flex; flex-direction: column; gap: 26px;">
                        ${
                          displayedReviews.length === 0
                            ? `
                            <div style="text-align: center; padding: 40px 20px; background: #fafafa; border: 1px dashed #d5d9d9; border-radius: 8px; color: #565959;">
                                <p style="font-size: 15px; font-weight: 600; color: #0f1111; margin: 0 0 6px 0;">${amazonReviewState.currentFilterRating ? "No customer reviews match this filter" : "No customer reviews yet"}</p>
                                <p style="font-size: 13.5px; margin: 0; color: #565959;">${amazonReviewState.currentFilterRating ? 'Try selecting "All Star Ratings" to view all customer reviews for this product.' : "Reviews from customers who bought this product will appear here."}</p>
                            </div>
                        `
                            : displayedReviews
                                .map((r) => {
                                  const stars =
                                    "★".repeat(r.rating || 5) +
                                    "☆".repeat(5 - (r.rating || 5));
                                  const dateFormatted = new Date(
                                    r.createdAt,
                                  ).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                  });

                                  return `
                                <div class="review-item-card" id="review_card_${r._id}" style="border-bottom: 1px solid #e7e7e7; padding-bottom: 22px;">
                                    
                                    <!-- Author Row (Grey avatar icon + Customer Name) -->
                                    <div class="review-author-row" style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
                                        <div style="width: 32px; height: 32px; border-radius: 50%; background: #d5d9d9; display: flex; align-items: center; justify-content: center; color: #ffffff;">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
                                        </div>
                                        <span class="author-name-text" style="font-weight: 500; font-size: 13.5px; color: #0f1111;">${escapeHtml(r.customerName || "Amazon Customer")}</span>
                                    </div>

                                    <!-- Star Rating & Title Headline (Exact Amazon Format) -->
                                    <div class="review-rating-headline-row" style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap;">
                                        <span class="review-card-stars" style="color: #de7921; font-size: 15px; letter-spacing: 1px;">${stars}</span>
                                        <strong class="review-card-title" style="font-weight: 700; font-size: 14px; color: #0f1111;">${escapeHtml(r.title || "VALUE FOR MONEY")}</strong>
                                    </div>

                                    <!-- Date & Verified Purchase Badge -->
                                    <div class="review-date-verified-row" style="font-size: 13px; color: #565959; margin-bottom: 10px;">
                                        <span>Reviewed in India on ${dateFormatted}</span>
                                        ${
                                          r.verifiedPurchase
                                            ? `
                                            <div style="margin-top: 3px;">
                                                <span style="color: #c45500; font-weight: 700; font-size: 12px;">Verified Purchase</span>
                                            </div>
                                        `
                                            : ""
                                        }
                                    </div>

                                    <!-- Review Comment Body Text -->
                                    <p class="review-card-comment" style="font-size: 14px; line-height: 1.55; color: #0f1111; margin: 0 0 12px 0;">${escapeHtml(r.comment)}</p>

                                    <!-- Product Tag Badge (Matching User's Screenshot) -->
                                    ${
                                      r.productName
                                        ? `
                                        <div style="margin-bottom: 12px; display: inline-flex; align-items: center; gap: 8px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 5px 12px; border-radius: 8px; font-size: 12.5px; color: #007185; font-weight: 600;">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>
                                            <span>${escapeHtml(r.productName)}</span>
                                        </div>
                                    `
                                        : ""
                                    }

                                    <!-- Optional Photo Gallery Thumbnails -->
                                    ${
                                      r.images && r.images.length > 0
                                        ? `
                                        <div class="review-images-gallery" style="display: flex; gap: 10px; margin-bottom: 14px; flex-wrap: wrap;">
                                            ${r.images
                                              .map(
                                                (img) => `
                                                <img src="${img}" class="review-img-thumb" onclick="openAmazonReviewLightbox('${img.replace(/'/g, "\\'")}')" alt="Customer review photo" style="width: 88px; height: 88px; border-radius: 6px; object-fit: cover; border: 1px solid #d5d9d9; cursor: pointer;">
                                            `,
                                              )
                                              .join("")}
                                        </div>
                                    `
                                        : ""
                                    }

                                    <div class="review-actions-footer" style="display: flex; align-items: center; gap: 16px;">
                                        <a href="javascript:void(0)" onclick="if(typeof showToast==='function') showToast('Thank you for reporting. Our moderation team will review it.'); else alert('Thank you for reporting.');" style="font-size: 13px; color: #565959; text-decoration: none;">Report</a>
                                    </div>
                                </div>
                            `;
                                })
                                .join("")
                        }
                    </div>

                    <!-- Expand/Collapse Dropdown Button for Reviews List -->
                    ${
                      allReviewsList.length > 3
                        ? `
                        <div style="margin-top: 18px; text-align: center;">
                            <button type="button" onclick="toggleAmazonReviewsFeedExpand()" style="width: 100%; max-width: 440px; padding: 12px 24px; background: #f0fdf4; border: 1.5px solid #a7f3d0; border-radius: 12px; color: #0f7139; font-weight: 700; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 2px 8px rgba(15,113,57,0.08); transition: all 0.2s ease;">
                                <span>${isFeedExpanded ? "▲ Collapse Reviews List" : `▼ View All ${allReviewsList.length} Customer Reviews (Dropdown)`}</span>
                            </button>
                        </div>
                    `
                        : ""
                    }

                </div>

            </div>
        </div>

        <!-- Review Photo Lightbox Modal -->
        <div id="amazonReviewLightbox" style="display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); backdrop-filter: blur(4px); z-index: 99999; align-items: center; justify-content: center; padding: 20px;" onclick="closeAmazonReviewLightbox()">
            <div style="position: relative; max-width: 90vw; max-height: 90vh;">
                <img id="amazonLightboxImg" src="" style="max-width: 100%; max-height: 85vh; border-radius: 8px; object-fit: contain;">
                <button type="button" style="position: absolute; top: -14px; right: -14px; width: 36px; height: 36px; border-radius: 50%; background: #ffffff; border: none; font-size: 20px; font-weight: bold; cursor: pointer; color: #0f172a;">&times;</button>
            </div>
        </div>
    `;
}

// Interaction Handlers
window.toggleAmazonReviewForm = function (forceOpen) {
  const card = document.getElementById("amazonWriteReviewCard");
  if (!card) return;

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("arshith_user"));
  } catch (e) {}

  if (forceOpen === true && !currentUser) {
    if (typeof showToast === "function") {
      showToast("Please log in to write a product review.");
    } else {
      alert("Please log in to write a product review.");
    }
    setTimeout(() => {
      window.location.href = "auth/login.html";
    }, 600);
    return;
  }

  if (forceOpen === true) {
    card.style.display = "block";
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  } else if (forceOpen === false) {
    card.style.display = "none";
    amazonReviewState.editingReviewId = null;
    amazonReviewState.uploadedImages = [];
    const form = document.getElementById("amazonReviewForm");
    if (form) form.reset();
  } else {
    const isOpen = card.style.display === "block";
    card.style.display = isOpen ? "none" : "block";
    if (!isOpen) card.scrollIntoView({ behavior: "smooth", block: "center" });
  }
};

window.setInteractiveFormRating = function (star) {
  amazonReviewState.selectedFormRating = Number(star);
  updateInteractiveStarsVisual(amazonReviewState.selectedFormRating);
};

window.previewInteractiveStars = function (star) {
  updateInteractiveStarsVisual(Number(star));
};

window.restoreInteractiveStars = function () {
  updateInteractiveStarsVisual(amazonReviewState.selectedFormRating);
};

function updateInteractiveStarsVisual(starCount) {
  const btns = document.querySelectorAll(".star-pick-btn");
  btns.forEach((btn) => {
    const s = Number(btn.getAttribute("data-star"));
    if (s <= starCount) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });

  const labelEl = document.getElementById("starFeedbackText");
  if (labelEl) {
    labelEl.textContent = ratingLabelsMap[starCount] || `${starCount} Stars`;
  }
}

window.handleReviewImageUpload = async function (event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  function compressReviewImg(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width,
            h = img.height;
          const max = 800;
          if (w > max || h > max) {
            if (w > h) {
              h = Math.round((h * max) / w);
              w = max;
            } else {
              w = Math.round((w * max) / h);
              h = max;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = () => resolve(null);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  for (const file of Array.from(files)) {
    if (!file.type.startsWith("image/")) continue;
    if (amazonReviewState.uploadedImages.length >= 4) {
      showToast("You can add up to 4 photos.");
      break;
    }
    const compressed = await compressReviewImg(file);
    if (compressed) {
      amazonReviewState.uploadedImages.push(compressed);
    }
  }
  renderReviewImagePreviews();
};

function renderReviewImagePreviews() {
  const previewBox = document.getElementById("reviewImagesPreviewBox");
  if (!previewBox) return;

  previewBox.innerHTML = amazonReviewState.uploadedImages
    .map(
      (img, idx) => `
        <div style="position: relative; display: inline-block;">
            <img src="${img}" style="width: 60px; height: 60px; border-radius: 6px; object-fit: cover; border: 1px solid #cbd5e1;">
            <button type="button" onclick="removeReviewImage(${idx})" style="position: absolute; top: -6px; right: -6px; width: 20px; height: 20px; border-radius: 50%; background: #dc2626; color: #fff; border: none; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center;">&times;</button>
        </div>
    `,
    )
    .join("");
}

window.removeReviewImage = function (index) {
  amazonReviewState.uploadedImages.splice(index, 1);
  renderReviewImagePreviews();
};

window.handleAmazonReviewFormSubmit = async function (event) {
  event.preventDefault();
  const btn = document.getElementById("submitAmazonReviewBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Submitting...";
  }

  const rating = amazonReviewState.selectedFormRating || 5;
  const name = document.getElementById("reviewAuthorInput").value.trim();
  const email = document.getElementById("reviewEmailInput").value.trim();
  const title = document.getElementById("reviewTitleInput").value.trim();
  const comment = document.getElementById("reviewCommentInput").value.trim();

  if (!rating || !name || !email || !title || !comment) {
    alert("Please fill out all required fields.");
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Submit Review ✨";
    }
    return;
  }

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("arshith_user"));
  } catch (e) {}

  const payload = {
    productId: amazonReviewState.productId,
    productName: amazonReviewState.productName,
    rating,
    title,
    comment,
    customerName: name,
    customerEmail: email,
    userId: currentUser ? currentUser._id : null,
    images: amazonReviewState.uploadedImages,
  };

  try {
    let res, data;
    if (amazonReviewState.editingReviewId) {
      // Update existing review
      res = await fetch(
        `${window.storeApiOrigin}/api/reviews/${amazonReviewState.editingReviewId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      data = window.resolveApiImages(await res.json());
    } else {
      // Create new review
      res = await fetch(`${window.storeApiOrigin}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      data = window.resolveApiImages(await res.json());
    }

    if (data && data.success) {
      if (typeof showToast === "function") {
        showToast(data.message || "🎉 Review submitted successfully!");
      } else {
        alert(data.message || "🎉 Review submitted successfully!");
      }

      toggleAmazonReviewForm(false);
      fetchAndRenderAmazonReviews();
    } else {
      alert(data.message || "Failed to submit review");
    }
  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Submit Review ✨";
    }
  }
};

window.toggleAmazonReviewsDropdown = function () {
  amazonReviewState.isCollapsed = !amazonReviewState.isCollapsed;
  const container = document.getElementById("amazonReviewsSection");
  if (container) {
    renderAmazonReviewsUI(container);
  }
};

window.toggleAmazonReviewsFeedExpand = function () {
  amazonReviewState.isFeedExpanded = !amazonReviewState.isFeedExpanded;
  const container = document.getElementById("amazonReviewsSection");
  if (container) {
    renderAmazonReviewsUI(container);
  }
};

window.setAmazonReviewFilter = function (starVal) {
  amazonReviewState.currentFilterRating = starVal;
  fetchAndRenderAmazonReviews();
};

window.toggleAmazonVerifiedFilter = function () {
  amazonReviewState.currentVerifiedOnly =
    !amazonReviewState.currentVerifiedOnly;
  fetchAndRenderAmazonReviews();
};

window.handleAmazonReviewSort = function (sortVal) {
  amazonReviewState.currentSort = sortVal;
  fetchAndRenderAmazonReviews();
};

window.editAmazonOwnReview = function (reviewId) {
  const rev = amazonReviewState.reviews.find(
    (r) => String(r._id) === String(reviewId),
  );
  if (!rev) return;

  amazonReviewState.editingReviewId = reviewId;
  amazonReviewState.selectedFormRating = rev.rating || 5;
  amazonReviewState.uploadedImages = rev.images || [];

  toggleAmazonReviewForm(true);

  const titleInput = document.getElementById("reviewTitleInput");
  const commentInput = document.getElementById("reviewCommentInput");
  const nameInput = document.getElementById("reviewAuthorInput");
  const emailInput = document.getElementById("reviewEmailInput");

  if (titleInput) titleInput.value = rev.title || "";
  if (commentInput) commentInput.value = rev.comment || "";
  if (nameInput) nameInput.value = rev.customerName || "";
  if (emailInput) emailInput.value = rev.customerEmail || "";

  updateInteractiveStarsVisual(rev.rating || 5);
  renderReviewImagePreviews();
};

window.deleteAmazonOwnReview = async function (reviewId) {
  if (!(await appConfirm("Are you sure you want to delete your review?"))) return;

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("arshith_user"));
  } catch (e) {}

  try {
    const res = await fetch(
      `${window.storeApiOrigin}/api/reviews/${reviewId}`,
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerEmail: currentUser ? currentUser.email : "",
        }),
      },
    );
    const data = window.resolveApiImages(await res.json());
    if (data && data.success) {
      if (typeof showToast === "function")
        showToast("Review deleted successfully");
      fetchAndRenderAmazonReviews();
    } else {
      alert(data.message || "Failed to delete review");
    }
  } catch (err) {
    alert("Error: " + err.message);
  }
};

window.openAmazonReviewLightbox = function (imgUrl) {
  const lightbox = document.getElementById("amazonReviewLightbox");
  const img = document.getElementById("amazonLightboxImg");
  if (lightbox && img) {
    img.src = imgUrl;
    lightbox.style.display = "flex";
  }
};

window.closeAmazonReviewLightbox = function () {
  const lightbox = document.getElementById("amazonReviewLightbox");
  if (lightbox) lightbox.style.display = "none";
};

// ============================================================
// 🌟 DYNAMIC HOMEPAGE PRODUCT LISTINGS (ADMIN PORTAL IS SINGLE SOURCE OF TRUTH)
// Synchronizes every section grid on index.html with live /api/products from Admin Portal
// ============================================================
async function syncHomepageProductsWithAdminDatabase() {
  const favoriteGrid = document.querySelector(".sec-favorites .products-grid");
  const oilsGrid = document.querySelector(".sec-oils .products-grid");
  const dryfruitsGrid = document.querySelector(".sec-dryfruits .products-grid");
  const powdersGrid = document.querySelector(".sec-powders .products-grid");
  const wellnessGrid = document.querySelector(".sec-wellness .products-grid");
  const seedsGrid = document.querySelector(".sec-seeds .products-grid");

  if (
    !favoriteGrid &&
    !oilsGrid &&
    !dryfruitsGrid &&
    !powdersGrid &&
    !wellnessGrid &&
    !seedsGrid
  ) {
    return;
  }

  try {
    const prodRes = await window.fetchStoreApi(
      window.storeApiOrigin + "/api/products?view=listing",
    );
    if (!prodRes.ok) return;
    const products = window.resolveApiImages(await prodRes.json());
    if (!Array.isArray(products) || products.length === 0) return;

    // Active products from Admin Portal
    const activeProducts = products.filter(
      (p) =>
        (p.countInStock === undefined || Number(p.countInStock) >= 0) &&
        p.status !== "archived",
    );

    const buildCardHtml = (p) => {
      if (typeof createProductCardHTML === "function") {
        return createProductCardHTML(p);
      }
      const imgData = extractProductImageData(p, 0);
      const pId = p._id || p.id || "";
      const name = escapeHtml(p.name || p.title || "Product");
      const origPrice = Number(
        p.originalPrice || p.regularPrice || p.price || 0,
      );
      const pricing = calculateProductPricing(p);
      const discPrice = pricing.discountedPrice;
      const savings = pricing.savings;
      const imgPrimary = imgData.primary;
      const imgHover = imgData.hover || imgPrimary;

      const ratingNum = Number(p.rating || 4.9).toFixed(1);
      const numReviews = Number(p.numReviews || 0);
      const starsFilled = Math.round(p.rating || 5);
      const starsStr = "★".repeat(starsFilled) + "☆".repeat(5 - starsFilled);

      const ratingText =
        numReviews > 0
          ? `${ratingNum} / 5.0 (${numReviews})`
          : "4.9 / 5.0 (25+)";

      return `
                <div class="product-card" data-db-id="${pId}">
                    <a href="pages/product.html?id=${encodeURIComponent(pId)}" class="product-card-link" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; justify-content: space-between; height: 100%;">
                        <div class="product-image-container ${imgHover !== imgPrimary ? "has-second-img" : ""}">
                            <img loading="lazy" decoding="async" src="${imgPrimary}" alt="${name}" class="primary-img" onerror="this.onerror=null; this.src='assets/images/placeholder.svg';">
                            ${imgHover !== imgPrimary ? `<img loading="lazy" decoding="async" src="${imgHover}" alt="${name} Hover" class="hover-img" onerror="this.onerror=null; this.style.display='none';">` : ""}
                            <span class="card-discount-tag">22% OFF</span>
                        </div>
                        <div class="product-info">
                            <h3 class="card__heading">${name}</h3>
                            <div class="rating-box" style="display:${rating || reviewsCount ? "flex" : "none"};">
                                <span class="rating-stars">${starsStr}</span>
                                <span class="rating-text">${ratingText}</span>
                            </div>
                            <div class="price-box">
                                <div class="price-row" style="display: flex; align-items: center; justify-content: center; gap: 7px; width: 100%;">
                                    <span class="sale-price" style="font-weight: 800; color: #003805; font-size: 18.5px; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(discPrice)}</span>
                                    <span class="regular-price" style="text-decoration: line-through; color: #94a3b8; font-size: 14px; font-weight: 500; font-family: 'Plus Jakarta Sans', sans-serif;">₹${formatPriceNum(origPrice)}</span>
                                    <span class="badge-22-off" style="background: #e6f7ed; color: #0f7139; font-weight: 800; font-size: 11px; padding: 2.5px 6px; border-radius: 4px; border: 1px solid #bbf7d0; font-family: 'Plus Jakarta Sans', sans-serif;">22% OFF</span>
                                </div>
                                <div class="savings-row" style="color: #16a34a; font-size: 13px; font-weight: 700; text-align: center; width: 100%; margin-top: 3px; font-family: 'Plus Jakarta Sans', sans-serif;">
                                    Save ₹${formatPriceNum(savings)}
                                </div>
                            </div>
                        </div>
                    </a>
                    <button class="add-to-cart-btn" onclick="addToStoreCart('${pId}', '${name.replace(/'/g, "\\'")}', ${discPrice}, '${imgPrimary}')">ADD TO CART</button>
                </div>
            `;
    };

    // 1. Favorites Section
    if (favoriteGrid) {
      const favProducts = activeProducts
        .filter((p) => p.isFeatured)
        .concat(activeProducts.filter((p) => !p.isFeatured));
      favoriteGrid.innerHTML = favProducts
        .slice(0, 10)
        .map(buildCardHtml)
        .join("");
      favoriteGrid.scrollLeft = 0;
    }

    // 2. Oils Section
    if (oilsGrid) {
      const oilProducts = activeProducts.filter((p) => {
        const cat = (p.category || "").toLowerCase();
        const nm = (p.name || "").toLowerCase();
        return (
          cat.includes("oil") ||
          nm.includes("oil") ||
          cat.includes("ghee") ||
          nm.includes("ghee")
        );
      });
      const items =
        oilProducts.length > 0 ? oilProducts : activeProducts.slice(0, 8);
      oilsGrid.innerHTML = items.map(buildCardHtml).join("");
      oilsGrid.scrollLeft = 0;
    }

    // 3. Dry Fruits Section
    if (dryfruitsGrid) {
      const dfProducts = activeProducts.filter((p) => {
        const cat = (p.category || "").toLowerCase();
        const nm = (p.name || "").toLowerCase();
        return (
          cat.includes("dry") ||
          cat.includes("fruit") ||
          nm.includes("almond") ||
          nm.includes("cashew") ||
          nm.includes("kaju") ||
          nm.includes("badam") ||
          nm.includes("fig") ||
          nm.includes("anjeer") ||
          nm.includes("walnut") ||
          nm.includes("akhrot") ||
          nm.includes("raisin") ||
          nm.includes("kismis") ||
          nm.includes("pista")
        );
      });
      const items =
        dfProducts.length > 0 ? dfProducts : activeProducts.slice(0, 8);
      dryfruitsGrid.innerHTML = items.map(buildCardHtml).join("");
      dryfruitsGrid.scrollLeft = 0;
    }

    // 4. Spice Powders Section
    if (powdersGrid) {
      const pwProducts = activeProducts.filter((p) => {
        const cat = (p.category || "").toLowerCase();
        const nm = (p.name || "").toLowerCase();
        return (
          cat.includes("powder") ||
          cat.includes("spice") ||
          nm.includes("podi") ||
          nm.includes("karam") ||
          nm.includes("powder")
        );
      });
      const items =
        pwProducts.length > 0 ? pwProducts : activeProducts.slice(0, 8);
      powdersGrid.innerHTML = items.map(buildCardHtml).join("");
      powdersGrid.scrollLeft = 0;
    }

    // 5. Wellness Section
    if (wellnessGrid) {
      const wlProducts = activeProducts.filter((p) => {
        const cat = (p.category || "").toLowerCase();
        const nm = (p.name || "").toLowerCase();
        return (
          cat.includes("seed") ||
          nm.includes("seed") ||
          cat.includes("spice") ||
          nm.includes("spice") ||
          cat.includes("essential") ||
          cat.includes("cooking")
        );
      });
      const items =
        wlProducts.length > 0 ? wlProducts : activeProducts.slice(0, 8);
      wellnessGrid.innerHTML = items.map(buildCardHtml).join("");
      wellnessGrid.scrollLeft = 0;
    }

    // 6. Seeds Section
    if (seedsGrid) {
      const seedProducts = activeProducts.filter((p) => {
        const cat = (p.category || "").toLowerCase();
        const nm = (p.name || "").toLowerCase();
        return cat.includes("seed") || nm.includes("seed");
      });
      const items =
        seedProducts.length > 0 ? seedProducts : activeProducts.slice(0, 8);
      seedsGrid.innerHTML = items.map(buildCardHtml).join("");
      seedsGrid.scrollLeft = 0;
    }
  } catch (err) {
    console.error("[Homepage Sync Error]", err);
  }
}

// ============================================================
// 🌟 REAL REVIEWS & RATINGS SYNC (HOMEPAGE & STOREFRONT)
// Replaces hardcoded/fake review numbers with 100% real MongoDB data
// ============================================================
async function syncHomepageRealRatingsAndReviews() {
  // Product metadata and prices are rendered once by the shared catalog.
  // 2. Fetch Real Reviews for Homepage Showcase
  const reviewsGrid = document.getElementById("homepageRealReviewsGrid");
  if (!reviewsGrid) return;

  try {
    const revRes = await fetch(
      window.storeApiOrigin + "/api/reviews/latest?limit=15",
    );
    if (!revRes.ok) throw new Error("API " + revRes.status);
    const revData = window.resolveApiImages(await revRes.json());
    const reviews = revData.reviews || [];

    if (reviews.length === 0) {
      reviewsGrid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; background: #ffffff; border: 1px dashed #cbd5e1; border-radius: 12px; color: #64748b;">
                    <div style="font-size: 32px; margin-bottom: 8px;">🌿</div>
                    <h4 style="margin: 0 0 6px 0; color: #1e293b; font-size: 16px;">Be the First to Leave a Review!</h4>
                    <p style="margin: 0 0 16px 0; font-size: 13.5px;">Order our farm-fresh products and share your authentic feedback with our community.</p>
                    <a href="pages/collections.html?category=all" style="display: inline-block; background: #0f7139; color: #fff; padding: 8px 20px; border-radius: 20px; text-decoration: none; font-weight: 600; font-size: 13px;">Shop Our Products &rarr;</a>
                </div>
            `;
      const dropdownWrap = document.getElementById(
        "homepageReviewsDropdownWrap",
      );
      if (dropdownWrap) dropdownWrap.style.display = "none";
      return;
    }

    reviewsGrid.innerHTML = reviews
      .map((r, index) => {
        const stars =
          "★".repeat(r.rating || 5) + "☆".repeat(5 - (r.rating || 5));
        const dateStr = r.createdAt
          ? new Date(r.createdAt).toLocaleDateString("en-IN", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "Recent";

        const prodName =
          r.productName ||
          (r.productId && r.productId.name) ||
          "Arshith Fresh Product";
        const prodImg =
          (r.productId && r.productId.image) ||
          "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=120";
        const customerInitial = (r.customerName || "C").charAt(0).toUpperCase();
        const isExtra = index >= 3;

        return `
                <div class="homepage-real-review-card ${isExtra ? "homepage-review-extra" : ""}" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 22px; display: ${isExtra ? "none" : "flex"}; flex-direction: column; box-shadow: 0 2px 6px rgba(0,0,0,0.03); transition: transform 0.2s ease, box-shadow 0.2s ease;">
                    <!-- Top Author Row -->
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px;">
                        <div style="width: 38px; height: 38px; border-radius: 50%; background: #e8f5e9; color: #0f7139; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                            ${customerInitial}
                        </div>
                        <div style="flex: 1; min-width: 0;">
                            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                <strong style="font-size: 13.5px; color: #1e293b;">${escapeHtml(r.customerName || "Customer")}</strong>
                                ${r.verifiedPurchase ? '<span style="background: #dcfce7; color: #15803d; font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 10px;">✓ Verified</span>' : ""}
                            </div>
                            <span style="font-size: 11.5px; color: #94a3b8;">${dateStr}</span>
                        </div>
                    </div>

                    <!-- Star Rating & Title -->
                    <div style="margin-bottom: 10px;">
                        <div style="color: #de7921; font-size: 14px; letter-spacing: 1px; margin-bottom: 2px;">${stars}</div>
                        <strong style="font-size: 14px; color: #0f172a;">${escapeHtml(r.title || "Customer Review")}</strong>
                    </div>

                    <!-- Review Comment Body -->
                    <p style="font-size: 13px; line-height: 1.5; color: #334155; margin: 0 0 16px 0; flex: 1; word-break: break-word;">
                        "${escapeHtml(r.comment)}"
                    </p>

                    <!-- Product Tag Footer -->
                    <div style="margin-top: auto; padding-top: 12px; border-top: 1px solid #f1f5f9; display: flex; align-items: center; gap: 8px;">
                        <img src="${prodImg}" alt="${escapeHtml(prodName)}" style="width: 28px; height: 28px; border-radius: 4px; object-fit: cover; border: 1px solid #e2e8f0;">
                        <span style="font-size: 11.5px; font-weight: 600; color: #0284c7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${escapeHtml(prodName)}
                        </span>
                    </div>
                </div>
            `;
      })
      .join("");

    const dropdownWrap = document.getElementById("homepageReviewsDropdownWrap");
    const dropdownBtnText = document.getElementById(
      "homepageReviewsDropdownBtnText",
    );
    if (dropdownWrap) {
      if (reviews.length > 3) {
        dropdownWrap.style.display = "block";
        if (dropdownBtnText) {
          dropdownBtnText.textContent = `▼ View All ${reviews.length} Customer Reviews (Dropdown)`;
        }
      } else {
        dropdownWrap.style.display = "none";
      }
    }
  } catch (err) {
    console.debug("[Reviews Sync] Latest reviews fetch error:", err);
  }
}

// Global Toggle Function for Homepage Reviews Dropdown
window.toggleHomepageReviewsDropdown = function () {
  const extraCards = document.querySelectorAll(".homepage-review-extra");
  const btnText = document.getElementById("homepageReviewsDropdownBtnText");
  const btn = document.getElementById("homepageReviewsDropdownBtn");
  if (!extraCards || extraCards.length === 0) return;

  // Check if the first extra card is currently displayed
  const isExpanded = extraCards[0].style.display !== "none";
  const totalCount = 3 + extraCards.length;

  if (isExpanded) {
    // Collapse: hide extra cards
    extraCards.forEach((card) => {
      card.style.display = "none";
    });
    if (btnText)
      btnText.textContent = `▼ View All ${totalCount} Customer Reviews (Dropdown)`;
    if (btn) {
      btn.style.background = "#f0fdf4";
      btn.style.borderColor = "#a7f3d0";
      btn.style.color = "#0f7139";
    }
    const section = document.querySelector(".real-customer-reviews-section");
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    // Expand: display extra cards
    extraCards.forEach((card) => {
      card.style.display = "flex";
    });
    if (btnText) btnText.textContent = `▲ Collapse Reviews List`;
    if (btn) {
      btn.style.background = "#0f7139";
      btn.style.borderColor = "#0f7139";
      btn.style.color = "#ffffff";
    }
  }
};

// Automatically trigger on page load
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    syncHomepageRealRatingsAndReviews();
    updateWishlistBadgeCount();
  });
} else {
  syncHomepageRealRatingsAndReviews();
  updateWishlistBadgeCount();
}

/* ====================================================
   INTERACTIVE STOREFRONT WISHLIST MODULE
   ==================================================== */

function getStoredWishlist() {
  try {
    return JSON.parse(localStorage.getItem("arshith_wishlist")) || [];
  } catch (e) {
    return [];
  }
}

function saveStoredWishlist(items) {
  const seen = new Set();
  const uniqueItems = (Array.isArray(items) ? items : []).filter((item) => {
    const id = String(item.id || item._id || item.name || "")
      .trim()
      .toLowerCase();
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  try {
    localStorage.setItem("arshith_wishlist", JSON.stringify(uniqueItems));
  } catch (e) {}
  updateWishlistBadgeCount();
}

function updateWishlistBadgeCount() {
  const items = getStoredWishlist();
  const count = items.length;
  let countBadges = document.querySelectorAll(
    ".wishlist-count, #headerWishlistCount",
  );
  if (countBadges.length === 0 && document.querySelector(".header-actions")) {
    if (typeof ensureHeaderWishlist === "function") {
      ensureHeaderWishlist();
    }
    countBadges = document.querySelectorAll(
      ".wishlist-count, #headerWishlistCount",
    );
  }
  countBadges.forEach((badge) => {
    if (count > 0) {
      badge.textContent = count;
      badge.style.display = "flex";
    } else {
      badge.style.display = "none";
    }
  });
}

function isItemInWishlist(id) {
  if (!id) return false;
  const wishlist = getStoredWishlist();
  return wishlist.some((item) => String(item.id || item._id) === String(id));
}

// UI: WISHLIST HEART BUTTON STATE SYNC
function syncWishlistCardButtons(id) {
  const targetId = String(id || "");
  document.querySelectorAll(".product-card-wishlist-btn").forEach((btn) => {
    const handler = btn.getAttribute("onclick") || "";
    if (
      btn.dataset.wishlistProductId !== targetId &&
      !handler.includes(`'${targetId}'`)
    )
      return;
    const saved = isItemInWishlist(targetId);
    btn.classList.toggle("active", saved);
    btn.title = saved ? "Remove from Wishlist" : "Add to Wishlist";
    btn.setAttribute("aria-label", btn.title);
    const svg = btn.querySelector("svg");
    if (svg) {
      svg.setAttribute("fill", saved ? "#ef4444" : "none");
      svg.setAttribute("stroke", saved ? "#ef4444" : "currentColor");
    }
  });
}

function toggleWishlistFromCard(id, name, price, image, btnElement) {
  const isSaved = isItemInWishlist(id);
  let wishlist = getStoredWishlist();

  if (isSaved) {
    wishlist = wishlist.filter(
      (item) => String(item.id || item._id) !== String(id),
    );
    saveStoredWishlist(wishlist);
    if (btnElement) {
      btnElement.classList.remove("active");
      const svg = btnElement.querySelector("svg");
      if (svg) {
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
      }
    }
    if (typeof showToast === "function") {
      showToast(`Removed "${name}" from your Wishlist.`);
    }
  } else {
    wishlist.push({
      id: String(id),
      _id: String(id),
      name: name || "Arshith Fresh Product",
      price: Number(price) || 0,
      image:
        image ||
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/4_6d56df69-1c9f-4f05-b1a7-ca631fc7b9aa.png",
      weight: "Standard",
    });
    saveStoredWishlist(wishlist);
    if (btnElement) {
      btnElement.classList.add("active");
      const svg = btnElement.querySelector("svg");
      if (svg) {
        svg.setAttribute("fill", "#ef4444");
        svg.setAttribute("stroke", "#ef4444");
      }
    }
    if (typeof showToast === "function") {
      showToast(`❤️ Added "${name}" to your Wishlist!`, "success");
    }
  }

  syncWishlistCardButtons(id);
  renderWishlistDrawerContent();
}

function toggleWishlist(product) {
  if (!product || (!product.id && !product._id && !product.name)) return;
  const prodId = String(product.id || product._id || product.name).trim();
  let wishlist = getStoredWishlist();
  const existingIndex = wishlist.findIndex(
    (item) => String(item.id || item._id || item.name).trim() === prodId,
  );

  if (existingIndex > -1) {
    wishlist.splice(existingIndex, 1);
    saveStoredWishlist(wishlist);
    if (typeof showToast === "function") {
      showToast(
        `Removed "${product.name || product.title || "Product"}" from your Wishlist.`,
      );
    }
  } else {
    wishlist.push({
      id: prodId,
      _id: prodId,
      name: product.name || product.title || "Arshith Fresh Product",
      price: Number(product.price) || 0,
      image:
        product.image ||
        "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/4_6d56df69-1c9f-4f05-b1a7-ca631fc7b9aa.png",
      weight: product.weight || product.unit || "Standard",
    });
    saveStoredWishlist(wishlist);
    if (typeof showToast === "function") {
      showToast(
        `❤️ Added "${product.name || product.title || "Product"}" to your Wishlist!`,
        "success",
      );
    }
  }
  syncWishlistCardButtons(prodId);
  renderWishlistDrawerContent();
}

function openWishlistModal() {
  let modal = document.getElementById("wishlistModalDrawer");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "wishlistModalDrawer";
    modal.className = "wishlist-drawer";
    modal.innerHTML = `
            <div class="wishlist-panel" role="dialog" aria-modal="true" aria-labelledby="wishlistTitle">
                <div class="wishlist-head">
                    <h3 id="wishlistTitle">My Wishlist</h3>
                    <button type="button" class="wishlist-close" aria-label="Close wishlist" onclick="closeWishlistModal()">&times;</button>
                </div>
                <div id="wishlistDrawerBody" class="wishlist-body"></div>
            </div>
        `;
    document.body.appendChild(modal);

    modal.onclick = (e) => {
      if (e.target === modal) closeWishlistModal();
    };
  }

  modal.style.display = "flex";
  renderWishlistDrawerContent();
  document.dispatchEvent(
    new CustomEvent("arshith:wishlistVisibility", { detail: { open: true } }),
  );
}

function closeWishlistModal() {
  const modal = document.getElementById("wishlistModalDrawer");
  if (modal) modal.style.display = "none";
  document.dispatchEvent(
    new CustomEvent("arshith:wishlistVisibility", { detail: { open: false } }),
  );
}

async function loadSavedItemCatalog() {
  const response = await window.fetchStoreApi(window.storeApiOrigin + '/api/products?view=listing');
  if (!response.ok) throw Error('Catalog unavailable');
  const products = visibleCatalog(window.resolveApiImages(await response.json()));
  try { localStorage.setItem('arshith_cached_products', JSON.stringify(products)); } catch {}
  return products;
}

function matchSavedItem(products, item) {
  const target = String(item.product || item.id || item._id);
  return products.find(p => [p._id, p.id, p.handle, p.slug].includes(target));
}

function renderWishlistDrawerContent() {
  const container = document.getElementById("wishlistDrawerBody");
  if (!container) return;

  const items = getStoredWishlist();
  if (items.length === 0) {
    container.innerHTML = `
            <div class="wishlist-empty">
                <span class="wishlist-empty-icon"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></span>
                <h4>Your wishlist is empty</h4>
                <p>Tap the heart on any product to save it here.</p>
                <a href="/pages/collections.html?category=all" class="wishlist-shop-btn">Start Shopping</a>
            </div>
        `;
    return;
  }

  const render = products => {
    container.replaceChildren();
    for (const item of getStoredWishlist()) {
      const id = item.id || item._id;
      const product = products && matchSavedItem(products, item);
      const packs = Object.values(getProductWeightVariants(product));
      const pack = packs.find(v => v.countInStock > 0) || packs[0];
      const url = '/pages/product.html?id=' + encodeURIComponent(product?._id || id);
      const name = product?.name || item.name;
      const row = document.createElement('div');
      row.className = 'wishlist-row';
      row.innerHTML = `
        <a class="wishlist-photo" href="${url}"><img src="${escapeHtml(product?.image || item.image || '/assets/images/placeholder.svg')}" alt=""></a>
        <div class="wishlist-info">
          <a class="wishlist-name" href="${url}">${escapeHtml(name)}</a>
          <div class="wishlist-price">${!products ? 'Checking availability...' : !pack ? 'Unavailable' : '₹' + pack.price.toFixed(2)}</div>
          <button class="move-item" type="button">Move to Cart</button>
        </div>
        <button class="remove-item" type="button" title="Remove from Wishlist" aria-label="Remove ${escapeHtml(name)} from wishlist">&times;</button>`;
      const move = row.querySelector('.move-item');
      move.disabled = !pack?.countInStock;
      if (pack && !pack.countInStock) move.textContent = 'Out of stock';
      if (pack?.configured && pack.countInStock) move.textContent = 'Choose pack';
      move.onclick = () => {
        if (pack.configured) { location.href = url; return; }
        if (addToStoreCart(id, name, pack.price, product.image, 1, pack.weight, pack.originalPrice, product._id)) removeWishlistItem(id);
      };
      row.querySelector('.remove-item').onclick = () => removeWishlistItem(id);
      container.append(row);
    }
  };
  render(null);
  loadSavedItemCatalog().then(products => {
    if (getStoredWishlist().length) render(products);
  }).catch(() => {
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Could not check availability. Retry';
    retry.onclick = renderWishlistDrawerContent;
    container.prepend(retry);
  });
}

function removeWishlistItem(id) {
  let items = getStoredWishlist();
  items = items.filter((item) => String(item.id || item._id) !== String(id));
  saveStoredWishlist(items);
  renderWishlistDrawerContent();
  if (typeof showToast === "function") showToast("Removed from Wishlist.");
}

function moveWishlistItemToCart(id, name, price, image) {
  if (typeof addToStoreCart === "function") {
    addToStoreCart(id, name, price, image);
  } else {
    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem("arshith_cart")) || [];
    } catch (e) {}
    cart.push({ id, title: name, price, image, quantity: 1 });
    try {
      localStorage.setItem("arshith_cart", JSON.stringify(cart));
    } catch (e) {}
    if (typeof updateCartCount === "function") updateCartCount();
    if (typeof showToast === "function")
      showToast(`Added "${name}" to your cart!`, "success");
  }
  removeWishlistItem(id);
}

// ----------------------------------------------------
// HERITAGE FARMLAND & ANIMATED NATURE AMBIANCE
// ----------------------------------------------------
function initFarm3DParallax() {
  // Keep image completely stable and grounded
}

// Global Sort Select Listener Registration
document.addEventListener("DOMContentLoaded", () => {
  const sortSelect =
    document.getElementById("sortSelect") ||
    document.querySelector(".sort-select-box");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      const sortVal = (e.target.value || "").toLowerCase();
      const isLowToHigh =
        sortVal.includes("low") ||
        sortVal.includes("asc") ||
        sortVal === "price-low";
      const isHighToLow =
        sortVal.includes("high") ||
        sortVal.includes("desc") ||
        sortVal === "price-high";
      const isRating = sortVal.includes("rating") || sortVal.includes("rated");
      const isTitleAsc = sortVal.includes("a-z") || sortVal === "title-asc";
      const isTitleDesc = sortVal.includes("z-a") || sortVal === "title-desc";

      const colGrid = document.getElementById("collectionsProductGrid");
      if (
        colGrid &&
        Array.isArray(window.activeCollectionsProducts) &&
        window.activeCollectionsProducts.length > 0
      ) {
        const arr = [...window.activeCollectionsProducts];
        const getP = (p) => {
          if (!p) return 0;
          if (typeof p.salePrice === "number" && !isNaN(p.salePrice))
            return p.salePrice;
          if (typeof p.price === "number" && !isNaN(p.price)) return p.price;
          if (typeof p.regularPrice === "number" && !isNaN(p.regularPrice))
            return p.regularPrice;
          const str = String(p.salePrice || p.price || p.regularPrice || "");
          const num = parseFloat(str.replace(/[^0-9.]/g, ""));
          return isNaN(num) ? 0 : num;
        };

        if (isLowToHigh) arr.sort((a, b) => getP(a) - getP(b));
        else if (isHighToLow) arr.sort((a, b) => getP(b) - getP(a));
        else if (isRating)
          arr.sort(
            (a, b) =>
              parseFloat(b.rating || b.ratingStars || 5.0) -
              parseFloat(a.rating || a.ratingStars || 5.0),
          );
        else if (isTitleAsc)
          arr.sort((a, b) =>
            (a.title || a.name || "").localeCompare(b.title || b.name || ""),
          );
        else if (isTitleDesc)
          arr.sort((a, b) =>
            (b.title || b.name || "").localeCompare(a.title || a.name || ""),
          );

        if (typeof createProductCardHTML === "function") {
          colGrid.innerHTML = arr.map((p) => createProductCardHTML(p)).join("");
          return;
        }
      }

      // Fallback DOM-based card sorting
      if (colGrid) {
        const cards = Array.from(colGrid.querySelectorAll(".product-card"));
        if (cards.length > 0) {
          cards.sort((cardA, cardB) => {
            const getPrice = (card) => {
              const btn = card.querySelector(
                ".add-to-cart-btn, [onclick*='addToStoreCart']",
              );
              if (btn) {
                const onclickAttr = btn.getAttribute("onclick") || "";
                const match = onclickAttr.match(
                  /addToStoreCart\s*\([^,]+,[^,]+,\s*([0-9.]+)/,
                );
                if (match) return parseFloat(match[1]);
              }
              const saleEl = card.querySelector(
                ".sale-price, .price-box .sale-price",
              );
              if (saleEl) {
                const val = parseFloat(
                  saleEl.textContent.replace(/[^0-9.]/g, ""),
                );
                if (!isNaN(val) && val > 0) return val;
              }
              const txt = card.textContent;
              const matchTxt =
                txt.match(/Rs\.?\s*([0-9,.]+)/i) || txt.match(/₹\s*([0-9,.]+)/);
              return matchTxt ? parseFloat(matchTxt[1].replace(/,/g, "")) : 0;
            };
            const getRating = (card) => {
              const rateEl = card.querySelector(".rating-text");
              if (rateEl) {
                const match = rateEl.textContent.match(/([0-9.]+)/);
                if (match) return parseFloat(match[1]);
              }
              return 5.0;
            };
            const getTitle = (card) => {
              const h = card.querySelector(
                ".card__heading, .product-title, h3, a",
              );
              return h ? h.textContent.trim().toLowerCase() : "";
            };

            if (isLowToHigh) return getPrice(cardA) - getPrice(cardB);
            if (isHighToLow) return getPrice(cardB) - getPrice(cardA);
            if (isRating) return getRating(cardB) - getRating(cardA);
            if (isTitleAsc)
              return getTitle(cardA).localeCompare(getTitle(cardB));
            if (isTitleDesc)
              return getTitle(cardB).localeCompare(getTitle(cardA));
            return 0;
          });
          cards.forEach((card) => colGrid.appendChild(card));
        }
      }
    });
  }
});

/* ==========================================================================
   UNIVERSAL TOP-RIGHT HAMBURGER BUTTON (☰) + FILTER & SORT DRAWER MANAGER
   Consistently injects top-right hamburger & side drawer across all category pages
   ========================================================================== */
(function initFilterAndSortDrawer() {
  function setupDrawer() {
    const colGrid = document.getElementById("collectionsProductGrid");
    if (
      !colGrid &&
      !document.querySelector(
        ".collections-page-wrapper, .collection-products-pane",
      )
    )
      return;

    // 1. Inject Top-Right Hamburger Button if not present
    let topHamburgerBtn = document.getElementById(
      "topHeaderFilterHamburgerBtn",
    );
    if (!topHamburgerBtn) {
      topHamburgerBtn = document.createElement("button");
      topHamburgerBtn.id = "topHeaderFilterHamburgerBtn";
      topHamburgerBtn.className = "header-filter-hamburger-btn";
      topHamburgerBtn.setAttribute("aria-label", "Open Filter & Sort Menu");
      topHamburgerBtn.setAttribute("title", "Filter & Sort Products");
      topHamburgerBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <line x1="3" y1="12" x2="21" y2="12"></line>
                    <line x1="3" y1="18" x2="15" y2="18"></line>
                </svg>
                <span class="hamburger-label">Filter & Sort</span>
                <span class="filter-active-dot" id="filterActiveDot" style="display:none;"></span>
            `;

      // Place directly inside category hero container right beside heading (e.g. Dry Seeds)
      const heroContainer = document.querySelector(
        ".collection-hero-container",
      );
      const headerActions = document.querySelector(".header-actions");
      const topMetaRow = document.querySelector(".collection-top-meta");

      if (heroContainer) {
        heroContainer.appendChild(topHamburgerBtn);
        const cartLink = document.createElement("a");
        cartLink.className = "collection-cart-shortcut";
        cartLink.href = "/pages/cart.html";
        cartLink.setAttribute("aria-label", "Cart");
        cartLink.innerHTML = '<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/></svg><span class="cart-count" hidden>0</span>';
        heroContainer.appendChild(cartLink);
        const updateShortcut = (event) => {
          let stored = [];
          try { stored = JSON.parse(localStorage.getItem("arshith_cart") || "[]"); } catch (_) {}
          const count = event?.detail?.count ?? stored.reduce((total, item) => total + Number(item.quantity || item.qty || 1), 0);
          const badge = cartLink.querySelector(".cart-count");
          badge.textContent = count;
          badge.hidden = count === 0;
          cartLink.setAttribute("aria-label", `Cart, ${count} items`);
        };
        updateShortcut();
        document.addEventListener("arshith:cartChanged", updateShortcut);

      } else if (headerActions) {
        headerActions.appendChild(topHamburgerBtn);
      } else if (topMetaRow) {
        topMetaRow.appendChild(topHamburgerBtn);
      } else {
        document.body.appendChild(topHamburgerBtn);
      }
    }

    // 2. Inject Drawer Overlay & Panel if not present
    let overlay = document.getElementById("filterDrawerOverlay");
    let panel = document.getElementById("filterDrawerPanel");

    if (!overlay || !panel) {
      const drawerContainer = document.createElement("div");
      drawerContainer.innerHTML = `
                <div class="filter-drawer-overlay" id="filterDrawerOverlay"></div>
                <div class="filter-drawer-panel" id="filterDrawerPanel">
                    <div class="filter-drawer-header">
                        <h3 class="filter-drawer-title">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0f7139" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h7"/></svg>
                            Filter & Sort Products
                        </h3>
                        <button class="filter-drawer-close-btn" id="filterDrawerCloseBtn" aria-label="Close Filter Menu">&times;</button>
                    </div>
                    
                    <div class="filter-drawer-body">
                        <!-- SORT SECTION -->
                        <div class="filter-drawer-section">
                            <h4 class="drawer-section-heading">Sort Products By</h4>
                            <select id="drawerSortSelect" class="drawer-sort-select">
                                <option value="featured">Featured</option>
                                <option value="price-low">Price: Low to High</option>
                                <option value="price-high">Price: High to Low</option>
                                <option value="rating">Highest Rated</option>
                                <option value="title-asc">Name: A to Z</option>
                                <option value="title-desc">Name: Z to A</option>
                            </select>
                        </div>

                        <!-- AVAILABILITY -->
                        <div class="filter-drawer-section">
                            <h4 class="drawer-section-heading">Availability</h4>
                            <label class="drawer-checkbox-lbl"><input type="checkbox" id="drawerInStock" checked> <span>In Stock</span></label>
                            <label class="drawer-checkbox-lbl"><input type="checkbox" id="drawerOutOfStock" checked> <span>Out of Stock</span></label>
                        </div>

                        <!-- PRICE RANGE -->
                        <div class="filter-drawer-section">
                            <h4 class="drawer-section-heading">Price Range (₹)</h4>
                            <div class="drawer-price-row">
                                <input type="number" id="drawerPriceFrom" placeholder="Min ₹" min="0">
                                <span>to</span>
                                <input type="number" id="drawerPriceTo" placeholder="Max ₹" min="0">
                            </div>
                        </div>

                        <!-- QUANTITY / SIZE -->
                        <div class="filter-drawer-section">
                            <h4 class="drawer-section-heading">Quantity / Size</h4>
                            <div class="drawer-tags-group" id="drawerWeightOptions"></div>
                        </div>

                        <!-- SPECIAL FEATURES -->
                        <div class="filter-drawer-section">
                            <h4 class="drawer-section-heading">Special Attributes</h4>
                            <label class="drawer-checkbox-lbl"><input type="checkbox" id="drawerOrganic"> <span>Organic</span></label>
                            <label class="drawer-checkbox-lbl"><input type="checkbox" id="drawerColdPressed"> <span>Cold Pressed</span></label>
                        </div>
                    </div>

                    <div class="filter-drawer-footer">
                        <button class="drawer-reset-btn" id="drawerResetBtn">Reset All</button>
                        <button class="drawer-apply-btn" id="drawerApplyBtn">Apply Filters</button>
                    </div>
                </div>
            `;
      document.body.appendChild(drawerContainer);

      overlay = document.getElementById("filterDrawerOverlay");
      panel = document.getElementById("filterDrawerPanel");
    }

    // 3. Event Listeners for Open / Close Drawer
    const closeBtn = document.getElementById("filterDrawerCloseBtn");
    const applyBtn = document.getElementById("drawerApplyBtn");
    const resetBtn = document.getElementById("drawerResetBtn");
    let drawerScrollY = 0;
    let savedBodyLock = null;
    const bodyLockProperties = [
      "position",
      "top",
      "left",
      "right",
      "width",
      "overflow",
    ];

    function openDrawer() {
      if (panel?.classList.contains("active")) return;
      const weightOptions = document.getElementById("drawerWeightOptions");
      const previous = new Set([...weightOptions.querySelectorAll("input:checked")].map(input => input.value));
      const units = new Map();
      (window.activeCollectionsProducts || []).forEach(product => {
        Object.values(getProductWeightVariants(product)).forEach(variant => {
          units.set(normalizeProductUnit(variant.weight), variant.weight);
        });
      });
      weightOptions.innerHTML = [...units].map(([key, label]) =>
        `<label class="drawer-tag-lbl"><input type="checkbox" value="${escapeHtml(key)}" class="drawer-qty-check" ${previous.has(key) ? "checked" : ""}> <span>${escapeHtml(label)}</span></label>`).join("");
      drawerScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      savedBodyLock = new Map(
        bodyLockProperties.map((property) => [
          property,
          [
            document.body.style.getPropertyValue(property),
            document.body.style.getPropertyPriority(property),
          ],
        ]),
      );
      document.body.style.setProperty("position", "fixed");
      document.body.style.setProperty("top", `-${drawerScrollY}px`);
      document.body.style.setProperty("left", "0");
      document.body.style.setProperty("right", "0");
      document.body.style.setProperty("width", "100%");
      document.body.style.setProperty("overflow", "hidden");
      if (overlay) overlay.classList.add("active");
      if (panel) panel.classList.add("active");
      panel?.setAttribute("aria-hidden", "false");
      topHamburgerBtn?.setAttribute("aria-expanded", "true");
      closeBtn?.focus({ preventScroll: true });
    }

    function closeDrawer() {
      if (!panel?.classList.contains("active")) return;
      if (overlay) overlay.classList.remove("active");
      if (panel) panel.classList.remove("active");
      panel?.setAttribute("aria-hidden", "true");
      topHamburgerBtn?.setAttribute("aria-expanded", "false");
      if (savedBodyLock) {
        savedBodyLock.forEach(([value, priority], property) => {
          if (value) document.body.style.setProperty(property, value, priority);
          else document.body.style.removeProperty(property);
        });
        savedBodyLock = null;
      }
      window.scrollTo({ top: drawerScrollY, behavior: "instant" });
    }

    if (topHamburgerBtn) topHamburgerBtn.addEventListener("click", openDrawer);
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (overlay) overlay.addEventListener("click", closeDrawer);
    panel?.setAttribute("role", "dialog");
    panel?.setAttribute("aria-modal", "true");
    panel?.setAttribute("aria-hidden", "true");
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && panel?.classList.contains("active")) {
        event.preventDefault();
        closeDrawer();
      }
    });

    // 4. Core Filter & Sort Execution Logic
    let appliedFilters = false;
    window.reapplyCollectionFilters = () => {
      if (appliedFilters) applyDrawerFiltersAndSort();
    };
    function applyDrawerFiltersAndSort() {
      if (!colGrid) return;
      appliedFilters = true;
      let baseProducts = window.activeCollectionsProducts || [];

      const sortVal = (
        document.getElementById("drawerSortSelect")?.value || "featured"
      ).toLowerCase();
      let inStockChecked =
        document.getElementById("drawerInStock")?.checked ?? true;
      let outOfStockChecked =
        document.getElementById("drawerOutOfStock")?.checked ?? true;
      // Neither box ticked means availability does not matter.
      if (!inStockChecked && !outOfStockChecked) inStockChecked = outOfStockChecked = true;
      let priceFrom =
        parseFloat(document.getElementById("drawerPriceFrom")?.value) || 0;
      const maxInput = document.getElementById("drawerPriceTo")?.value;
      let priceTo = maxInput === "" || maxInput == null ? Infinity : Number(maxInput);
      if (priceFrom > priceTo) {
        // Typed the wrong way round: use them the right way round and show it.
        [priceFrom, priceTo] = [priceTo, priceFrom];
        document.getElementById("drawerPriceFrom").value = priceFrom;
        document.getElementById("drawerPriceTo").value = priceTo;
      }
      const organicChecked =
        document.getElementById("drawerOrganic")?.checked ?? false;
      const coldPressedChecked =
        document.getElementById("drawerColdPressed")?.checked ?? false;

      const selectedQtys = Array.from(
        document.querySelectorAll(".drawer-qty-check:checked"),
      ).map((cb) => cb.value.toLowerCase());

      const activeCount =
        (!inStockChecked || !outOfStockChecked ? 1 : 0) +
        (priceFrom > 0 || priceTo < Infinity ? 1 : 0) +
        (organicChecked ? 1 : 0) +
        (coldPressedChecked ? 1 : 0) +
        selectedQtys.length +
        (sortVal !== "featured" ? 1 : 0);
      const buttonLabel = topHamburgerBtn.querySelector(".hamburger-label");
      if (buttonLabel)
        buttonLabel.textContent = activeCount ? `Filter & Sort (${activeCount} on)` : "Filter & Sort";
      document.getElementById("drawerSortSelect")?.classList.toggle("is-set", sortVal !== "featured");

      // If we have dynamic JS products array
      if (Array.isArray(window.activeCollectionsProducts)) {
        const matchingPacks = new Map();
        let filtered = baseProducts.filter((p) => {
          const variants = getProductWeightVariants(p);
          const matches = Object.values(variants).filter(variant => {
            const available = variant.countInStock > 0;
            const price = calculateProductPricing(p, variant).price;
            return (available ? inStockChecked : outOfStockChecked) &&
              price >= priceFrom && price <= priceTo &&
              (!selectedQtys.length || selectedQtys.includes(normalizeProductUnit(variant.weight)));
          });
          if (!matches.length) return false;
          const preferred = getPreferredWeightKey(p, variants);
          matchingPacks.set(p, matches.find(variant => variant.key === preferred) || matches[0]);

          // Organic / Cold Pressed
          const productText = [p.title, p.name, p.description, p.weight, p.size]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (organicChecked) {
            if (!productText.includes("organic")) return false;
          }
          if (coldPressedChecked) {
            if (
              !productText.includes("cold pressed") &&
              !productText.includes("cold-pressed")
            )
              return false;
          }

          return true;
        });

        // Sort filtered products
        const getPrice = (product) => {
          return calculateProductPricing(product, matchingPacks.get(product)).price;
        };
        const getRating = (product) =>
          Number(product.rating || product.averageRating || 0) || 0;
        const getTitle = (product) =>
          String(product.title || product.name || "");
        const comparators = {
          "price-low": (a, b) => getPrice(a) - getPrice(b),
          "price-high": (a, b) => getPrice(b) - getPrice(a),
          rating: (a, b) => getRating(b) - getRating(a),
          "title-asc": (a, b) => getTitle(a).localeCompare(getTitle(b)),
          "title-desc": (a, b) => getTitle(b).localeCompare(getTitle(a)),
        };
        if (comparators[sortVal]) filtered.sort(comparators[sortVal]);

        if (typeof window.createProductCardHTML === "function") {
          colGrid.innerHTML =
            filtered.length > 0
              ? filtered.map((p) => window.createProductCardHTML(p, { variantKey: matchingPacks.get(p)?.key })).join("")
              : `
                        <div class="empty-collection-state" style="grid-column: 1 / -1; padding: 60px 20px; text-align: center; background: #ffffff; border: 1.5px dashed #cbd5e1; border-radius: 16px; margin: 20px 0;">
                            <h3 style="font-family:'Playfair Display', serif; font-size:20px; color:#0f7139; margin:0 0 8px 0;">No matching products</h3>
                            <p style="color:#64748b; font-size:14px; margin:0;">Try adjusting your selected filters or price range.</p>
                            <button type="button" class="no-match-clear" onclick="document.getElementById('drawerResetBtn').click()">Clear filters</button>
                        </div>
                    `;
        }

        const countElem = document.getElementById("collectionProductCount");
        if (countElem) {
          countElem.textContent = `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`;
        }
      } else {
        // Fallback for static DOM cards
        const cards = Array.from(colGrid.querySelectorAll(".product-card"));
        cards.forEach((card) => {
          const cardText = card.textContent.toLowerCase();
          const priceText =
            card.querySelector(".sale-price, .price")?.textContent || "0";
          const price = parseFloat(priceText.replace(/[^0-9.]/g, "")) || 0;
          const outOfStock =
            card.classList.contains("product-card-out-of-stock") ||
            !!card.querySelector(
              ".card-out-of-stock-tag, .add-to-cart-btn.disabled",
            );
          const available = !outOfStock;
          let show = true;
          if (!inStockChecked && !outOfStockChecked) show = false;
          if (inStockChecked && !outOfStockChecked && !available) show = false;
          if (!inStockChecked && outOfStockChecked && available) show = false;
          if (price < priceFrom || price > priceTo) show = false;
          if (
            selectedQtys.length &&
            !selectedQtys.some((value) => cardText.includes(value))
          )
            show = false;
          if (organicChecked && !cardText.includes("organic")) show = false;
          if (
            coldPressedChecked &&
            !cardText.includes("cold pressed") &&
            !cardText.includes("cold-pressed")
          )
            show = false;
          card.style.display = show ? "" : "none";
        });
        if (sortVal !== "featured") {
          const value = (card, selector) =>
            card.querySelector(selector)?.textContent || "";
          const numeric = (card, selector) =>
            parseFloat(value(card, selector).replace(/[^0-9.]/g, "")) || 0;
          const compare = {
            "price-low": (a, b) =>
              numeric(a, ".sale-price, .price") -
              numeric(b, ".sale-price, .price"),
            "price-high": (a, b) =>
              numeric(b, ".sale-price, .price") -
              numeric(a, ".sale-price, .price"),
            rating: (a, b) =>
              numeric(b, ".rating-text") - numeric(a, ".rating-text"),
            "title-asc": (a, b) =>
              value(a, ".card__heading, .product-title, h3").localeCompare(
                value(b, ".card__heading, .product-title, h3"),
              ),
            "title-desc": (a, b) =>
              value(b, ".card__heading, .product-title, h3").localeCompare(
                value(a, ".card__heading, .product-title, h3"),
              ),
          }[sortVal];
          if (compare)
            cards.sort(compare).forEach((card) => colGrid.appendChild(card));
        }
      }

      // Sync legacy sort select if present
      const legacySortSelect = document.getElementById("sortSelect");
      if (legacySortSelect && legacySortSelect.value !== sortVal) {
        legacySortSelect.value = sortVal;
      }
    }

    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        applyDrawerFiltersAndSort();
        closeDrawer();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const sortSel = document.getElementById("drawerSortSelect");
        if (sortSel) sortSel.value = "featured";
        const inStock = document.getElementById("drawerInStock");
        if (inStock) inStock.checked = true;
        const outStock = document.getElementById("drawerOutOfStock");
        if (outStock) outStock.checked = true;
        const pFrom = document.getElementById("drawerPriceFrom");
        if (pFrom) pFrom.value = "";
        const pTo = document.getElementById("drawerPriceTo");
        if (pTo) pTo.value = "";
        const org = document.getElementById("drawerOrganic");
        if (org) org.checked = false;
        const cold = document.getElementById("drawerColdPressed");
        if (cold) cold.checked = false;

        document
          .querySelectorAll(".drawer-qty-check")
          .forEach((cb) => (cb.checked = false));

        applyDrawerFiltersAndSort();
        if (typeof showToast === "function")
          showToast("Filters reset to default");
      });
    }

    // Live sort change inside drawer
    const drawerSortSelect = document.getElementById("drawerSortSelect");
    if (drawerSortSelect) {
      drawerSortSelect.addEventListener("change", applyDrawerFiltersAndSort);
    }
    // The sort box above the list keeps the chosen filters.
    document.addEventListener("change", (event) => {
      if (event.target.id !== "sortSelect" || !drawerSortSelect) return;
      event.stopPropagation();
      drawerSortSelect.value = event.target.value;
      applyDrawerFiltersAndSort();
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupDrawer);
  } else {
    setupDrawer();
  }
})();

// Universal Slider Arrows & Drag-to-Scroll Support
(function initSliderControls() {
  document.addEventListener("click", function (e) {
    const btn = e.target.closest(".slider-arrow, .category-arrow");
    if (!btn) return;

    const wrapper = btn.closest(
      ".category-slider-wrapper, .product-slider-wrapper, .products-carousel-container, .categories-section, .collections-top-nav-bar",
    );
    if (!wrapper) return;

    const grid = wrapper.querySelector(
      ".categories-grid, .products-grid, .categories-slider, .category-circle-row",
    );
    if (!grid) return;

    const scrollAmount = grid.clientWidth * 0.75;
    if (btn.classList.contains("prev")) {
      grid.scrollBy({ left: -scrollAmount, behavior: "smooth" });
    } else {
      grid.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  });

  function enableDragScroll() {
    const sliders = document.querySelectorAll(
      ".categories-grid, .products-grid, .category-circle-row",
    );
    sliders.forEach((slider) => {
      if (slider.dataset.dragEnabled) return;
      slider.dataset.dragEnabled = "true";

      let isDown = false;
      let startX;
      let scrollLeft;

      slider.addEventListener("mousedown", (e) => {
        if (e.target.closest("a, button, input")) return;
        isDown = true;
        slider.classList.add("active-dragging");
        startX = e.pageX - slider.offsetLeft;
        scrollLeft = slider.scrollLeft;
      });

      slider.addEventListener("mouseleave", () => {
        isDown = false;
        slider.classList.remove("active-dragging");
      });

      slider.addEventListener("mouseup", () => {
        isDown = false;
        slider.classList.remove("active-dragging");
      });

      slider.addEventListener("mousemove", (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - slider.offsetLeft;
        const walk = (x - startX) * 1.5;
        slider.scrollLeft = scrollLeft - walk;
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enableDragScroll);
  } else {
    enableDragScroll();
  }

  // Periodically re-check sliders for dynamically injected content
  new MutationObserver((records) => {
    if (records.some((record) => record.addedNodes.length)) enableDragScroll();
  }).observe(document.body, { childList: true, subtree: true });
})();

/* ==========================================================================
   ARSHITH FRESH AI SHOPPING ASSISTANT CONTROLLER
   ========================================================================== */
(function () {
  const CHAT_STORAGE_KEY = "arshith_ai_chat_history";

  function ensureAiWidgetInDOM() {
    if (document.getElementById("arshithAiWidgetContainer")) return;

    const container = document.createElement("div");
    container.className = "arshith-ai-widget-container";
    container.id = "arshithAiWidgetContainer";
    container.innerHTML = `
            <button type="button" class="arshith-ai-launcher" id="arshithAiLauncherBtn" aria-label="Open Arshith Fresh AI Shopping Assistant" title="Chat with AI Shopping Assistant">
                <div class="arshith-ai-icon-wrap">
                    <svg class="ai-open-icon" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 2v2"></path>
                        <rect x="4" y="6" width="16" height="12" rx="4" fill="rgba(255,255,255,0.15)"></rect>
                        <circle cx="9" cy="11" r="1.5" fill="currentColor"></circle>
                        <circle cx="15" cy="11" r="1.5" fill="currentColor"></circle>
                        <path d="M9.5 15a3.5 3.5 0 0 0 5 0"></path>
                        <path d="M2 12h2"></path>
                        <path d="M20 12h2"></path>
                    </svg>
                    <svg class="ai-close-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </div>
                <span class="arshith-ai-pill-badge">AI</span>
                <span class="arshith-ai-tooltip">Ask Shopping Assistant 🌿</span>
            </button>
            <div class="arshith-ai-backdrop" id="arshithAiBackdrop"></div>
            <div class="arshith-ai-panel" id="arshithAiPanel" role="dialog" aria-modal="true" aria-label="Arshith Fresh AI Shopping Assistant">
                <div class="arshith-ai-header">
                    <div class="ai-header-left">
                        <div class="ai-avatar-wrap">
                            <span class="ai-avatar-icon">🌿</span>
                            <span class="ai-status-dot" title="Online"></span>
                        </div>
                        <div class="ai-header-info">
                            <div class="ai-header-title">Arshith Fresh AI</div>
                            <div class="ai-header-status">
                                <span class="ai-status-pulse"></span>
                                Shopping Assistant • Online
                            </div>
                        </div>
                    </div>
                    <div class="ai-header-actions">
                        <button type="button" class="ai-action-btn" id="arshithAiClearBtn" title="Clear chat history" aria-label="Clear chat">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="1 4 1 10 7 10"></polyline>
                                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
                            </svg>
                        </button>
                        <button type="button" class="ai-action-btn ai-close-btn" id="arshithAiCloseBtn" title="Close chat" aria-label="Close chat">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="arshith-ai-body" id="arshithAiMessages"></div>
                <form class="arshith-ai-footer" id="arshithAiForm">
                    <!-- Voice Recording Panel with Live Sound Waves, Controls & Multilingual Language Selector -->
                    <div class="ai-voice-panel" id="arshithAiVoicePanel">
                        <div class="ai-voice-header">
                            <div class="ai-voice-indicator-wrap">
                                <div class="ai-sound-waves" aria-hidden="true">
                                    <span class="ai-wave-bar"></span>
                                    <span class="ai-wave-bar"></span>
                                    <span class="ai-wave-bar"></span>
                                    <span class="ai-wave-bar"></span>
                                </div>
                                <span class="ai-voice-status" id="arshithAiVoiceStatus">🎙️ Listening...</span>
                            </div>
                            <select class="ai-voice-lang-select" id="arshithAiVoiceLangSelect" title="Select Voice Language" aria-label="Speech Language">
                                <option value="en-IN" selected>🌐 English (India)</option>
                                <option value="kn-IN">🌐 ಕನ್ನಡ (Kannada)</option>
                                <option value="hi-IN">🌐 हिन्दी (Hindi)</option>
                                <option value="te-IN">🌐 తెలుగు (Telugu)</option>
                                <option value="ta-IN">🌐 தமிழ் (Tamil)</option>
                                <option value="mr-IN">🌐 मराठी (Marathi)</option>
                                <option value="ml-IN">🌐 മലയാളം (Malayalam)</option>
                                <option value="bn-IN">🌐 বাংলা (Bengali)</option>
                                <option value="gu-IN">🌐 ગુજરાતી (Gujarati)</option>
                            </select>
                        </div>
                        <div class="ai-voice-transcript-preview" id="arshithAiVoicePreview">Speak now, your words will appear here...</div>
                        <div class="ai-voice-controls">
                            <button type="button" class="ai-voice-btn stop" id="arshithAiVoiceStopBtn" title="Stop listening and keep text in box">⏹ Stop</button>
                            <button type="button" class="ai-voice-btn cancel" id="arshithAiVoiceCancelBtn" title="Cancel voice recording">✕ Cancel</button>
                            <button type="button" class="ai-voice-btn send" id="arshithAiVoiceSendBtn" title="Send message to AI">🚀 Send</button>
                        </div>
                    </div>

                    <div class="ai-input-wrapper">
                        <input type="text" class="ai-chat-input" id="arshithAiInput" placeholder="Ask about oils, ghee, spices, shipping..." autocomplete="off" aria-label="Type your message" />
                        <button type="button" class="ai-mic-btn" id="arshithAiMicBtn" title="Voice search / Speak question" aria-label="Voice input">
                            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                                <line x1="12" y1="19" x2="12" y2="23"></line>
                                <line x1="8" y1="23" x2="16" y2="23"></line>
                            </svg>
                        </button>
                        <button type="submit" class="ai-send-btn" id="arshithAiSendBtn" aria-label="Send message">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <line x1="22" y1="2" x2="11" y2="13"></line>
                                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                            </svg>
                        </button>
                    </div>
                    <div class="ai-footer-note">
                        <span>🌱 100% Pure Organic & Cold-Pressed Store Assistance</span>
                    </div>
                </form>
            </div>
        `;
    document.body.appendChild(container);
  }

  function initAiChatbot() {
    ensureAiWidgetInDOM();

    const launcherBtn = document.getElementById("arshithAiLauncherBtn");
    const panel = document.getElementById("arshithAiPanel");
    const backdrop = document.getElementById("arshithAiBackdrop");
    const closeBtn = document.getElementById("arshithAiCloseBtn");
    const clearBtn = document.getElementById("arshithAiClearBtn");
    const form = document.getElementById("arshithAiForm");
    const input = document.getElementById("arshithAiInput");
    const messagesContainer = document.getElementById("arshithAiMessages");

    if (!launcherBtn || !panel || !messagesContainer) return;

    function togglePanel(openState) {
      const isOpen =
        openState !== undefined ? openState : !panel.classList.contains("open");
      if (isOpen) {
        panel.classList.add("open");
        launcherBtn.classList.add("active");
        if (backdrop) backdrop.classList.add("open");
        if (messagesContainer.children.length === 0) {
          loadChatHistoryOrWelcome();
        }
        setTimeout(() => {
          if (input) input.focus();
        }, 300);
      } else {
        panel.classList.remove("open");
        launcherBtn.classList.remove("active");
        if (backdrop) backdrop.classList.remove("open");
      }
    }

    launcherBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePanel(false);
      });
    }

    if (backdrop) {
      backdrop.addEventListener("click", () => togglePanel(false));
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panel.classList.contains("open")) {
        togglePanel(false);
      }
    });

    let currentConversationId = "";
    try {
      currentConversationId =
        sessionStorage.getItem("arshith_ai_conv_id") ||
        "conv_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
      sessionStorage.setItem("arshith_ai_conv_id", currentConversationId);
    } catch (e) {
      currentConversationId =
        "conv_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
    }

    let currentContext = {};
    try {
      const savedCtx = sessionStorage.getItem("arshith_ai_conv_ctx");
      if (savedCtx) currentContext = JSON.parse(savedCtx);
    } catch (e) {}

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        try {
          sessionStorage.removeItem(CHAT_STORAGE_KEY);
          sessionStorage.removeItem("arshith_ai_conv_id");
          sessionStorage.removeItem("arshith_ai_conv_ctx");
        } catch (e) {}
        currentConversationId =
          "conv_" +
          Date.now() +
          "_" +
          Math.random().toString(36).substring(2, 7);
        try {
          sessionStorage.setItem("arshith_ai_conv_id", currentConversationId);
        } catch (e) {}
        currentContext = {};
        messagesContainer.innerHTML = "";
        renderWelcomeMessage();
      });
    }

    function formatTime() {
      const d = new Date();
      let hours = d.getHours();
      const mins = d.getMinutes();
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${hours}:${mins < 10 ? "0" + mins : mins} ${ampm}`;
    }

    function scrollToBottom() {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    function parseSimpleMarkdown(str) {
      if (!str) return "";
      const rawLines = String(str).split("\n");
      const out = [];

      for (let i = 0; i < rawLines.length; i++) {
        let line = rawLines[i].trim();
        if (!line) {
          if (out.length > 0 && !out[out.length - 1].includes("ai-spacer")) {
            out.push('<div class="ai-spacer"></div>');
          }
          continue;
        }

        // Escape HTML
        line = line
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");

        // Strikethrough: ~text~
        line = line.replace(/~(.*?)~/g, '<del class="ai-del">$1</del>');

        // Bold: **text**
        line = line.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

        // Links: [label](url)
        line = line.replace(
          /\[([^\]]+)\]\(([^)]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#0f7139;font-weight:700;text-decoration:underline;">$1</a>',
        );

        // Check if line is a cart item: • [Name] × [Qty] — [Price with ₹]
        const isPriceLine =
          line.includes("₹") || line.includes("Rs") || line.includes("~₹");
        const cartMatch = isPriceLine
          ? line.match(/^•\s*(.*?)\s*[×x]\s*(\d+)\s*[—–]\s*(.*)$/)
          : null;
        if (cartMatch) {
          const name = cartMatch[1].trim();
          const qty = cartMatch[2].trim();
          const price = cartMatch[3].trim();
          out.push(`
                        <div class="ai-receipt-row">
                            <div class="ai-receipt-title-wrap">
                                <span class="ai-receipt-dot">●</span>
                                <span class="ai-receipt-name">${name}</span>
                            </div>
                            <div class="ai-receipt-right">
                                <span class="ai-receipt-qty">×${qty}</span>
                                <span class="ai-receipt-price">${price}</span>
                            </div>
                        </div>
                    `);
          continue;
        }

        // Check if line is an explicit product recommendation: • [Name] — [₹Price/Details]
        // MUST contain em-dash/en-dash (— or –) AND a price currency indicator (never regular hyphen -)
        const prodMatch = isPriceLine
          ? line.match(/^•\s*(.*?)\s*[—–]\s*([₹~R].*)$/)
          : null;
        if (prodMatch) {
          const name = prodMatch[1].trim();
          const details = prodMatch[2].trim();
          out.push(`
                        <div class="ai-receipt-row">
                            <div class="ai-receipt-title-wrap">
                                <span class="ai-receipt-dot">●</span>
                                <span class="ai-receipt-name">${name}</span>
                            </div>
                            <div class="ai-receipt-right">
                                <span class="ai-receipt-price">${details}</span>
                            </div>
                        </div>
                    `);
          continue;
        }

        // Numbered list item: 1. text
        const numMatch = line.match(/^(\d+)\.\s*(.*)$/);
        if (numMatch) {
          out.push(`
                        <div class="ai-bullet-item">
                            <span class="ai-bullet-dot" style="font-size:12px;font-weight:700;color:#0f7139;">${numMatch[1]}.</span>
                            <span class="ai-bullet-content">${numMatch[2]}</span>
                        </div>
                    `);
          continue;
        }

        // Generic bullet point: • text (Cold-Pressed Oils, Stone-Ground Spices, Bilona Ghee, etc.)
        if (line.startsWith("•")) {
          const bulletText = line.replace(/^•\s*/, "");
          out.push(`
                        <div class="ai-bullet-item">
                            <span class="ai-bullet-dot">•</span>
                            <span class="ai-bullet-content">${bulletText}</span>
                        </div>
                    `);
          continue;
        }

        // Subtotal row: 💰 Cart Subtotal: ₹...
        if (line.includes("Cart Subtotal:")) {
          const cleanSubtotal = line.replace(/💰\s*/, "");
          out.push(`
                        <div class="ai-receipt-subtotal">
                            <span>💰 Subtotal</span>
                            <span>${cleanSubtotal.replace(/<strong>Cart Subtotal:\s*<\/strong>|Cart Subtotal:\s*/i, "")}</span>
                        </div>
                    `);
          continue;
        }

        // Delivery notification: FREE Delivery or Add ₹...
        if (
          line.includes("FREE Delivery") ||
          line.includes("Add ₹") ||
          line.includes("FREE Shipping")
        ) {
          out.push(`
                        <div class="ai-receipt-delivery-tip">
                            ${line}
                        </div>
                    `);
          continue;
        }

        // Regular heading or text
        out.push(`<div class="ai-text-line">${line}</div>`);
      }

      return out.join("");
    }

    function appendMessage(
      sender,
      text,
      products = [],
      chips = [],
      quickActions = [],
    ) {
      const timeStr = formatTime();
      const msgEl = document.createElement("div");
      msgEl.className = `ai-message ${sender}`;

      let avatarHtml = "";
      if (sender === "bot") {
        avatarHtml = `<div class="ai-msg-avatar" aria-hidden="true">🌿</div>`;
      }

      let productsHtml = "";
      if (products && products.length > 0) {
        productsHtml = products
          .map((p) => {
            const cleanImg = p.image || "assets/images/placeholder.svg";
            const cleanName = (p.name || "Arshith Fresh Product").replace(
              /"/g,
              "&quot;",
            );
            const safeName = cleanName.replace(/'/g, "\\'");
            const safeImg = cleanImg.replace(/'/g, "\\'");
            const rawPrice = Number(p.price || 0);
            const rawOrig = Number(p.originalPrice || 0);

            // Ensure discounted sale price and strike price
            let price = rawPrice;
            let origPrice = rawOrig;
            if (origPrice > 0 && price === origPrice) {
              price = Math.round(origPrice * 0.78);
            } else if (origPrice === 0 && price > 0) {
              origPrice = Math.round(price / 0.78);
            } else if (origPrice > 0 && price > origPrice) {
              const temp = price;
              price = origPrice;
              origPrice = temp;
            }

            const hasDiscount = origPrice > price;
            const discountPct =
              p.discountPercent ||
              (hasDiscount
                ? Math.round(((origPrice - price) / origPrice) * 100)
                : 0);
            const prodId = p.id || p.handle || "";
            const linkUrl = prodId
              ? window.location.pathname.includes("/pages/")
                ? `product.html?id=${encodeURIComponent(prodId)}`
                : `pages/product.html?id=${encodeURIComponent(prodId)}`
              : "#";
            return `
                        <div class="ai-product-card">
                            <a href="${linkUrl}">
                                <img src="${cleanImg}" alt="${cleanName}" class="ai-product-img" onerror="this.src='https://cdn.shopify.com/s/files/1/0858/0772/6869/files/ccccccccccccccccc.jpg?crop=center&height=80&v=1771505716&width=80'">
                            </a>
                            <div class="ai-product-details">
                                <a href="${linkUrl}" style="text-decoration:none;">
                                    <div class="ai-product-title" title="${cleanName}">${cleanName}</div>
                                </a>
                                <div class="ai-product-price">
                                    <span class="ai-sale-price" style="font-weight: 800; color: #1e293b; font-size: 15px;">₹${price}</span>
                                    ${hasDiscount ? `<del class="ai-product-strike-price" style="color: #94a3b8; font-size: 12px; margin-left: 5px; font-weight: 500; text-decoration: line-through;">₹${origPrice}</del>` : ""}
                                    ${hasDiscount ? `<span class="ai-product-discount-badge" style="display: inline-block; margin-left: 5px; background: #e6f7ed; color: #0f7139; font-weight: 800; font-size: 9.5px; padding: 1px 5px; border-radius: 4px; border: 1px solid #bbf7d0;">${discountPct}% OFF</span>` : ""}
                                    ${p.unit ? `<span class="ai-product-unit-text" style="font-size: 11px; color: #64748b; font-weight: 500; margin-left: 4px;">(${p.unit})</span>` : ""}
                                    <span class="ai-product-stock-tag" style="display: inline-block; margin-left: 6px; background: #dcfce7; color: #15803d; padding: 1px 6px; border-radius: 10px; font-size: 9.5px; font-weight: 700;">${p.category === "Cart Items" ? "In Your Cart" : "In Stock"}</span>
                                </div>
                                ${
                                  p.category === "Cart Items"
                                    ? `<a href="${window.location.pathname.includes("/pages/") ? "cart.html" : "pages/cart.html"}" class="ai-product-btn" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;background:#0f7139;color:#ffffff;box-sizing:border-box;">🛍️ View in Cart</a>`
                                    : `<button type="button" class="ai-product-btn" onclick="if(typeof addToStoreCart==='function'){addToStoreCart('${prodId}','${safeName}',${price},'${safeImg}',1);}else{alert('Item added to cart!');}">🛒 Add to Cart</button>`
                                }
                            </div>
                        </div>
                    `;
          })
          .join("");
      }

      let actionsHtml = "";
      if (quickActions && quickActions.length > 0) {
        actionsHtml = `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                        ${quickActions
                          .map((act) => {
                            const isExternal =
                              typeof act.value === "string" &&
                              act.value.startsWith("http") &&
                              !act.value.includes(window.location.host);
                            return `
                                <a href="${act.value}" ${isExternal ? 'target="_blank" rel="noopener"' : ""} style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#0f7139;color:#ffffff;border-radius:8px;font-size:11.5px;font-weight:700;text-decoration:none;">
                                    ${act.label} ↗
                                </a>
                            `;
                          })
                          .join("")}
                    </div>
                `;
      }

      let chipsHtml = "";
      if (chips && chips.length > 0) {
        chipsHtml = `
                    <div class="ai-chips-wrap">
                        ${chips.map((chip) => `<button type="button" class="ai-chip" data-query="${chip}">${chip}</button>`).join("")}
                    </div>
                `;
      }

      const formattedContent = parseSimpleMarkdown(text);

      msgEl.innerHTML = `
                ${avatarHtml}
                <div class="ai-msg-content">
                    <div>${formattedContent}</div>
                    ${productsHtml}
                    ${actionsHtml}
                    ${chipsHtml}
                    <div class="ai-msg-time">${timeStr}</div>
                </div>
            `;

      messagesContainer.appendChild(msgEl);
      scrollToBottom();

      // Bind click to suggestion chips
      if (chips && chips.length > 0) {
        const chipBtns = msgEl.querySelectorAll(".ai-chip");
        chipBtns.forEach((btn) => {
          btn.addEventListener("click", () => {
            const query = btn.getAttribute("data-query");
            handleUserQuery(query);
          });
        });
      }

      saveChatHistory();
    }

    function showTypingIndicator() {
      const ind = document.createElement("div");
      ind.id = "aiTypingIndicator";
      ind.className = "ai-message bot";
      ind.innerHTML = `
                <div class="ai-msg-avatar" aria-hidden="true">🌿</div>
                <div class="ai-typing-indicator">
                    <span class="ai-typing-dot"></span>
                    <span class="ai-typing-dot"></span>
                    <span class="ai-typing-dot"></span>
                </div>
            `;
      messagesContainer.appendChild(ind);
      scrollToBottom();
    }

    function removeTypingIndicator() {
      const ind = document.getElementById("aiTypingIndicator");
      if (ind) ind.remove();
    }

    function renderWelcomeMessage() {
      appendMessage(
        "bot",
        "Hii! 👋 Welcome to Arshith Fresh! I'm your AI shopping assistant. How can I help you today?",
        [],
        [
          "Shop Products",
          "Product Information",
          "Orders & Delivery",
          "Payment Help",
          "Returns & Cancellations",
          "Offers & Discounts",
          "Talk to Support",
        ],
      );
    }

    function saveChatHistory() {
      try {
        const history = [];
        const msgs = messagesContainer.querySelectorAll(".ai-message");
        msgs.forEach((m) => {
          const isBot = m.classList.contains("bot");
          const content = m.querySelector(".ai-msg-content");
          if (content) {
            history.push({
              sender: isBot ? "bot" : "user",
              html: content.innerHTML,
            });
          }
        });
        sessionStorage.setItem(
          CHAT_STORAGE_KEY,
          JSON.stringify(history.slice(-25)),
        );
      } catch (e) {}
    }

    function loadChatHistoryOrWelcome() {
      try {
        const saved = sessionStorage.getItem(CHAT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            parsed.forEach((item) => {
              const msgEl = document.createElement("div");
              msgEl.className = `ai-message ${item.sender}`;
              const avatarHtml =
                item.sender === "bot"
                  ? `<div class="ai-msg-avatar" aria-hidden="true">🌿</div>`
                  : "";
              msgEl.innerHTML = `${avatarHtml}<div class="ai-msg-content">${item.html}</div>`;
              messagesContainer.appendChild(msgEl);
            });
            // Re-bind chip clicks
            const chipBtns = messagesContainer.querySelectorAll(".ai-chip");
            chipBtns.forEach((btn) => {
              btn.addEventListener("click", () => {
                handleUserQuery(btn.getAttribute("data-query"));
              });
            });
            scrollToBottom();
            return;
          }
        }
      } catch (e) {}
      renderWelcomeMessage();
    }

    async function handleUserQuery(queryText) {
      const cleanText = (queryText || "").trim();
      if (!cleanText) return;

      appendMessage("user", cleanText);
      showTypingIndicator();

      try {
        let liveCart = [];
        try {
          liveCart = JSON.parse(localStorage.getItem("arshith_cart")) || [];
          if (
            (!liveCart || liveCart.length === 0) &&
            Array.isArray(window.CART_ITEMS)
          ) {
            liveCart = window.CART_ITEMS;
          }
        } catch (e) {}

        const host = window.storeApiOrigin;
        const res = await fetch(`${host}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: cleanText,
            conversationId: currentConversationId,
            context: currentContext,
            cart: liveCart,
          }),
        });

        if (res.ok) {
          const data = window.resolveApiImages(await res.json());
          removeTypingIndicator();

          if (data.conversationId) {
            currentConversationId = data.conversationId;
            try {
              sessionStorage.setItem(
                "arshith_ai_conv_id",
                currentConversationId,
              );
            } catch (e) {}
          }
          if (data.context) {
            currentContext = data.context;
            try {
              sessionStorage.setItem(
                "arshith_ai_conv_ctx",
                JSON.stringify(currentContext),
              );
            } catch (e) {}
          }

          const chipsToShow =
            data.chips && data.chips.length > 0
              ? data.chips
              : data.followUps || [];
          appendMessage(
            "bot",
            data.reply || "Here's what I found for you:",
            data.products || [],
            chipsToShow,
            data.quickActions || [],
          );
          return;
        }
      } catch (err) {
        console.warn(
          "AI Chat API offline, using verified client intelligence:",
          err,
        );
      }

      // Fallback client intelligence engine
      setTimeout(() => {
        removeTypingIndicator();
        respondWithClientIntelligence(cleanText);
      }, 350);
    }

    function respondWithClientIntelligence(text) {
      const lower = text.toLowerCase();
      let reply = "";
      let matched = [];
      let chips = [];
      let actions = [];

      // Cart query branch
      if (
        (/\b(cart\s*list|show.*cart|view.*cart|open.*cart|check.*cart|see.*cart|display.*cart|my\s*cart|in\s*(my\s*)?cart|added\s*to\s*(my\s*)?cart|cart\s*items|items\s*in\s*(my\s*)?cart|cart\s*total|cart\s*summary|my\s*bag|shopping\s*cart|what.*in.*cart)\b/i.test(
          lower,
        ) ||
          /^(cart|my cart|show cart|view cart|cart list|show my cart|show my cart list|open cart|see cart|check cart)$/i.test(
            lower.trim(),
          )) &&
        !/(how to\s*(add|remove|delete)|how do i\s*(add|remove)|can i return|why|policy|damaged|track)/i.test(
          lower,
        )
      ) {
        let liveCart = [];
        try {
          liveCart = JSON.parse(localStorage.getItem("arshith_cart")) || [];
          if (
            (!liveCart || liveCart.length === 0) &&
            Array.isArray(window.CART_ITEMS)
          ) {
            liveCart = window.CART_ITEMS;
          }
        } catch (e) {}

        if (liveCart && liveCart.length > 0) {
          let subtotal = 0;
          let totalQty = 0;
          const itemsText = [];
          const cartCards = [];

          liveCart.forEach((it) => {
            const q = Number(it.quantity || it.qty || 1);
            const p = Number(it.price || 0);
            const lineTot = p * q;
            subtotal += lineTot;
            totalQty += q;
            const name = it.title || it.name || "Arshith Fresh Product";
            itemsText.push(`• **${name}** × ${q} — **₹${lineTot}**`);

            let img = it.image || "assets/images/placeholder.svg";
            if (img && !img.startsWith("http") && !img.startsWith("/")) {
              img = "/" + img;
            }

            cartCards.push({
              id: it.id || "",
              name: `${name} (Qty: ${q})`,
              price: lineTot,
              unit: `${q} × ₹${p}`,
              image: img,
              category: "Cart Items",
            });
          });

          const diff = 2000 - subtotal;
          const shippingNote =
            subtotal >= 2000
              ? "✨ **FREE Delivery Unlocked!** (Cart total exceeds ₹2,000)"
              : `🚚 Add **₹${diff}** more to unlock **FREE Delivery** in Bangalore!`;

          reply = `🛒 **Your Current Shopping Cart (${totalQty} item${totalQty > 1 ? "s" : ""}):**\n\n${itemsText.join("\n")}\n\n💰 **Cart Subtotal: ₹${subtotal}**\n${shippingNote}\n\nYou can click below to checkout or review on the Cart page.`;
          matched = cartCards;
          chips = [
            "How long does delivery take?",
            "Which payment methods are supported?",
            "Are there any current offers?",
          ];
          actions = [
            {
              label: `Proceed to Checkout (₹${subtotal})`,
              value: window.location.pathname.includes("/pages/")
                ? "checkout.html"
                : "pages/checkout.html",
            },
            {
              label: "Open Cart Page",
              value: window.location.pathname.includes("/pages/")
                ? "cart.html"
                : "pages/cart.html",
            },
          ];
        } else {
          reply =
            '🛒 **Your shopping cart is currently empty!**\n\nYou haven\'t added any items to your cart yet.\n\nBrowse our 100% natural cold-pressed oils, pure A2 bilona ghee, authentic spices, and healthy dry fruits below. Tap **"🛒 Add to Cart"** on any product to start shopping!';
          matched = [
            {
              id: "groundnut-oil-premium",
              name: "Groundnut Oil (Premium Quality)",
              price: 311,
              unit: "1 L",
              image:
                "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
            },
            {
              id: "pure-cow-ghee-premium",
              name: "Pure Cow Ghee (Premium Quality)",
              price: 240,
              unit: "250 ml",
              image: "assets/images/products/cow_ghee_front.jpg",
            },
          ];
          chips = [
            "Shop Products",
            "What oils do you have?",
            "Are there any current offers?",
            "Talk to Support",
          ];
          actions = [
            {
              label: "Explore Collections",
              value: window.location.pathname.includes("/pages/")
                ? "collections.html"
                : "pages/collections.html",
            },
            {
              label: "Open Cart Page",
              value: window.location.pathname.includes("/pages/")
                ? "cart.html"
                : "pages/cart.html",
            },
          ];
        }
      } else if (
        /shipping|delivery|dispatch|track|where is my order/i.test(lower)
      ) {
        reply =
          "🚚 **Arshith Fresh Delivery & Shipping (Bangalore Only):**\n• We currently deliver orders exclusively in **Bangalore (Bengaluru)** (PIN 560xxx).\n• **FREE Shipping** on orders above ₹2,000 (₹50 local express fee below ₹2,000).\n• Deliveries arrive in **1–2 business days**.\n• Live SMS & WhatsApp tracking links are dispatched with every order.";
        chips = [
          "How do I check my order status?",
          "Do you deliver to my location?",
          "Which payment methods are supported?",
        ];
      } else if (/return|refund|cancel|damage|broken|leak/i.test(lower)) {
        reply =
          "🔄 **Returns & Refunds:**\n• We generally do not accept returns once food products are delivered.\n• If your order arrives **damaged, leaked, expired or incorrect**, we offer a replacement or refund after checking it.\n• Report it **within 24 hours of delivery** with photos or an unboxing video and your Order ID, to **support@arshithfresh.com** or WhatsApp **+91 8618471424**.\n• Orders can be cancelled free of cost before dispatch.";
        chips = [
          "How long does a refund take?",
          "Can I cancel an order?",
          "Talk to Support",
        ];
        actions = [
          {
            label: "WhatsApp Return Desk",
            value: "https://wa.me/918618471424",
          },
        ];
      } else if (/coupon|discount|offer|promo|code|deal|save/i.test(lower)) {
        reply =
          "🎉 **Current Offer:**\n• Get automatic **FREE Delivery** in Bangalore on orders of ₹2,000 and above.";
        chips = [
          "Shop Products",
          "How do I apply a coupon?",
          "Are discounts available for bulk purchases?",
        ];
      } else if (
        /payment|pay|upi|card|cod|cash on delivery|money deducted/i.test(lower)
      ) {
        reply =
          "💳 **Supported Payment Methods:**\n• We accept 100% secure online payments only: UPI (Google Pay, PhonePe, Paytm), Credit & Debit Cards, Net Banking, and Wallets.\n• 🚫 **Cash on Delivery (COD) is NOT available.**\n• If payment was deducted without order confirmation, banks auto-refund within 24-48 hours.";
        chips = [
          "Which payment methods are supported?",
          "Are there any current offers?",
          "Talk to Support",
        ];
      } else if (
        /\b(under|below|less than|within|cheaper than|up to|cost\s*under|cost\s*of)\s*(?:rs\.?|inr|₹)?\s*(\d+)/i.test(
          lower,
        ) ||
        /\b(\d+)\s*(?:cost|rupees|rs)?\s*(?:under|below|or less)\b/i.test(
          lower,
        ) ||
        /\b(cheapest|lowest price|most affordable|budget|low price)\b/i.test(
          lower,
        )
      ) {
        const maxMatch =
          lower.match(
            /\b(?:under|below|less than|within|cheaper than|up to|cost\s*under|cost\s*of)\s*(?:rs\.?|inr|₹)?\s*(\d+)/i,
          ) ||
          lower.match(
            /\b(\d+)\s*(?:cost|rupees|rs)?\s*(?:under|below|or less)\b/i,
          );
        const maxP = maxMatch ? parseInt(maxMatch[1], 10) : 500;
        reply = `Here are our verified 100% natural products under **₹${maxP}** directly from our inventory (starting from just **₹49**):\n\n• **Chilli Powder** — ₹49 (100g)\n• **Flax Seeds** — ₹90 (200g)\n• **Castor Oil** — ₹112 (250ml)\n• **Sesame Oil** — ₹115 (250ml)\n• **Coconut Oil** — ₹174 (250ml)\n• **Groundnut Oil** — ₹399 (1L)\n\n💡 *Tip: Add items totaling ₹2,000 or more to get **FREE Delivery** in Bangalore!*`;
        matched = [
          {
            id: "chilli-powder-premium",
            name: "Chilli Powder (Premium Quality)",
            price: 49,
            unit: "100 g",
            image: "/assets/images/products/chilli-powder.jpg",
          },
          {
            id: "castor-oil-premium",
            name: "Castor Oil (Premium Quality)",
            price: 112,
            unit: "250 ml",
            image: "/assets/images/products/castor_oil_250ml.png",
          },
          {
            id: "sesame-oil-premium",
            name: "Sesame Oil (Premium Quality)",
            price: 115,
            unit: "250 ml",
            image: "/assets/images/products/sesame_oil_250ml.jpg",
          },
          {
            id: "groundnut-oil-premium",
            name: "Groundnut Oil (Premium Quality)",
            price: 399,
            unit: "1 L",
            image:
              "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
          },
        ];
        chips = [
          "What oils do you have?",
          "Pure Cow Ghee",
          "Are there any current offers?",
          "Talk to Support",
        ];
        actions = [
          { label: "View All Collections", value: "/pages/collections.html" },
          { label: "Open Cart", value: "/pages/cart.html" },
        ];
      } else if (/heart|cholesterol|bp|cardiac/i.test(lower)) {
        reply =
          "❤️ **Heart-Healthy Selections:**\n• **Cold-Pressed Groundnut & Sesame Oils**: Rich in heart-protective MUFA, PUFA, and plant sterols that help reduce bad LDL cholesterol.\n• **Cold-Pressed Sesame Oil**: Packed with sesamol & sesaminol antioxidants to maintain healthy blood pressure.\n• **A2 Desi Cow Ghee**: Contains conjugated linoleic acid (CLA) to aid cardiovascular wellness in moderation.";
        chips = [
          "Show me groundnut oil",
          "Show me sesame oil",
          "Tell me about A2 cow ghee",
        ];
      } else if (/fry|frying|deep fry|high smoke|high heat/i.test(lower)) {
        reply =
          "🍳 **Best for High Heat & Deep Frying:**\n• **Cold-Pressed Groundnut Oil**: High smoke point (~225°C-232°C), extremely stable for frying puris, pakoras, and curries.\n• **Pure Desi Cow Ghee**: Smoke point of 250°C, zero oxidation and unmatched traditional flavor.\n• **Cold-Pressed Sunflower Oil**: High smoke point (~227°C) with a light, neutral flavor.";
        chips = [
          "Show me groundnut oil",
          "Show me pure cow ghee",
          "Show me sunflower oil",
        ];
      } else if (
        /cold.?pressed|wood.?pressed|chekku|ghani|kachi ghani|process/i.test(
          lower,
        )
      ) {
        reply =
          "🪵 **Authentic Wood-Pressed (Marachekku) Extraction:**\n• Seeds are slowly crushed in traditional wooden pestles (Vaagai wood) at low speeds under 45°C.\n• **Zero Chemicals, Zero Solvents, Zero Bleaching**: Retains 100% natural vitamins A, D, E, K and natural nutty aroma.";
      } else if (/bilona|a2 ghee|desi cow ghee|how is ghee made/i.test(lower)) {
        reply =
          "🍯 **Traditional Vedic Bilona Ghee:**\n• Crafted from pure A2 milk of indigenous Gir/Sahiwal cows.\n• Cultured into whole curd overnight, churned bi-directionally with a wooden bilona to yield pure makkhan, and slowly simmered on a low flame.\n• 100% pure golden granular ghee, rich in A2 beta-casein, butyric acid, and easy to digest.";
        chips = [
          "Show me pure cow ghee",
          "Cow Ghee vs Buffalo Ghee",
          "How to store ghee?",
        ];
      } else if (
        /contact|whatsapp|support|phone|human|agent|representative/i.test(lower)
      ) {
        reply =
          "📞 **Arshith Fresh Customer Support:**\n• **WhatsApp Direct:** [+91 8618471424](https://wa.me/918618471424)\n• **Email:** support@arshithfresh.com\n• **Hours:** Monday to Saturday, 9:00 AM - 7:00 PM IST.";
        chips = [
          "Shop Products",
          "Orders & Delivery",
          "Returns & Cancellations",
        ];
        actions = [
          { label: "Chat on WhatsApp", value: "https://wa.me/918618471424" },
          { label: "Email Support", value: "mailto:support@arshithfresh.com" },
        ];
      } else {
        reply =
          "Here are our signature 100% cold-pressed oils & pure organic selections:";
        matched = [
          {
            id: "groundnut-oil-premium",
            name: "Groundnut Oil (Premium Quality)",
            price: 311,
            unit: "1 L",
            image:
              "https://cdn.shopify.com/s/files/1/0858/0772/6869/files/WhatsApp_Image_2025-08-22_at_11.41.18_AM_1.jpg?v=1757334051&width=533",
          },
          {
            id: "pure-cow-ghee-premium",
            name: "Pure Cow Ghee (Premium Quality)",
            price: 240,
            unit: "250 ml",
            image: "assets/images/products/cow_ghee_front.jpg",
          },
        ];
        chips = [
          "Shop Products",
          "Product Information",
          "Orders & Delivery",
          "Talk to Support",
        ];
      }

      appendMessage("bot", reply, matched, chips, actions);
    }

    // ----------------------------------------------------
    // VOICE INPUT / SPEECH-TO-TEXT SYSTEM (MULTILINGUAL)
    // ----------------------------------------------------
    const micBtn = document.getElementById("arshithAiMicBtn");
    const voicePanel = document.getElementById("arshithAiVoicePanel");
    const voiceStatus = document.getElementById("arshithAiVoiceStatus");
    const voiceLangSelect = document.getElementById("arshithAiVoiceLangSelect");
    const voicePreview = document.getElementById("arshithAiVoicePreview");
    const voiceStopBtn = document.getElementById("arshithAiVoiceStopBtn");
    const voiceCancelBtn = document.getElementById("arshithAiVoiceCancelBtn");
    const voiceSendBtn = document.getElementById("arshithAiVoiceSendBtn");

    let recognition = null;
    let isListening = false;
    let baseInputValue = "";
    let recognizedSpeechText = "";
    let activeAudioStream = null;
    let audioContext = null;
    let analyser = null;
    let animFrameId = null;
    let speechRestartTimeout = null;
    let hasSpokenInSession = false;

    const VOICE_LANG_STORAGE_KEY = "arshith_ai_voice_lang";
    let currentVoiceLang = "en-IN";
    try {
      const savedLang = localStorage.getItem(VOICE_LANG_STORAGE_KEY);
      if (savedLang) {
        currentVoiceLang = savedLang;
        if (voiceLangSelect) voiceLangSelect.value = savedLang;
      }
    } catch (e) {}

    if (voiceLangSelect) {
      voiceLangSelect.addEventListener("change", (e) => {
        currentVoiceLang = e.target.value || "en-IN";
        try {
          localStorage.setItem(VOICE_LANG_STORAGE_KEY, currentVoiceLang);
        } catch (e) {}
        if (isListening) {
          stopListening(true);
          setTimeout(() => startListening(), 200);
        }
      });
    }

    function isSpeechRecognitionSupported() {
      return Boolean(
        window.SpeechRecognition || window.webkitSpeechRecognition,
      );
    }

    function getLanguageName(code) {
      const names = {
        "en-IN": "English",
        "kn-IN": "ಕನ್ನಡ",
        "hi-IN": "हिन्दी",
        "te-IN": "తెలుగు",
        "ta-IN": "தமிழ்",
        "mr-IN": "मराठी",
        "ml-IN": "മലയാളം",
        "bn-IN": "বাংলা",
        "gu-IN": "ગુજરાતી",
      };
      return names[code] || code;
    }

    function updateVoiceUI(listening, statusText, previewText) {
      if (micBtn) {
        if (listening) {
          micBtn.classList.add("listening");
          micBtn.setAttribute("title", "Listening... Tap to stop");
        } else {
          micBtn.classList.remove("listening");
          micBtn.setAttribute("title", "Voice search / Speak question");
        }
      }

      if (voicePanel) {
        if (listening) {
          voicePanel.classList.add("active", "listening");
        } else {
          voicePanel.classList.remove("listening");
        }
      }

      if (voiceStatus && statusText) {
        voiceStatus.textContent = statusText;
      }

      if (voicePreview && previewText !== undefined) {
        voicePreview.textContent =
          previewText || "Speak now, your words will appear here...";
      }
    }

    function showVoiceNotice(message, isError = false) {
      if (voicePanel) {
        voicePanel.classList.add("active");
        if (voiceStatus) {
          voiceStatus.textContent = isError ? "⚠️ Notice" : "ℹ️ Voice Info";
        }
        if (voicePreview) {
          voicePreview.textContent = message;
        }
        setTimeout(() => {
          if (!isListening && voicePanel) {
            voicePanel.classList.remove("active");
          }
        }, 4000);
      } else if (typeof showToast === "function") {
        showToast(message, isError ? "error" : "info");
      } else {
        alert(message);
      }
    }

    function cleanupAudioVisualizer() {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      if (activeAudioStream) {
        try {
          activeAudioStream.getTracks().forEach((t) => t.stop());
        } catch (e) {}
        activeAudioStream = null;
      }
      if (audioContext && audioContext.state !== "closed") {
        try {
          audioContext.close();
        } catch (e) {}
        audioContext = null;
      }
      const waveBars = document.querySelectorAll(".ai-wave-bar");
      waveBars.forEach((b) => {
        b.style.removeProperty("height");
      });
    }

    function startAudioVisualizer(stream) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx || !stream) return;

        audioContext = new AudioCtx();
        const source = audioContext.createMediaStreamSource(stream);
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const waveBars = document.querySelectorAll(".ai-wave-bar");

        let soundDetectedOnce = false;

        function updateMeter() {
          if (!isListening) return;
          analyser.getByteFrequencyData(dataArray);

          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;

          if (avg > 8) {
            if (!soundDetectedOnce) {
              soundDetectedOnce = true;
              if (voiceStatus && isListening && !hasSpokenInSession) {
                voiceStatus.textContent = `🗣️ Hearing sound (${getLanguageName(currentVoiceLang)})...`;
              }
            }
          }

          if (waveBars.length > 0) {
            waveBars.forEach((b, idx) => {
              const factor = 1 + (idx % 2 === 0 ? 0.8 : 1.2);
              const h = Math.min(
                22,
                Math.max(4, Math.round(avg * 0.25 * factor)),
              );
              b.style.height = `${h}px`;
            });
          }

          animFrameId = requestAnimationFrame(updateMeter);
        }
        updateMeter();
      } catch (e) {
        console.warn("Audio visualizer init error:", e);
      }
    }

    function initRecognitionInstance() {
      const SpeechRecConstructor =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecConstructor) return null;

      try {
        const rec = new SpeechRecConstructor();
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.lang = currentVoiceLang || "en-IN";

        rec.onstart = () => {
          isListening = true;
          updateVoiceUI(
            true,
            `🎙️ Listening (${getLanguageName(currentVoiceLang)})...`,
            "Listening... Speak now!",
          );
        };

        rec.onaudiostart = () => {
          if (isListening && !hasSpokenInSession) {
            updateVoiceUI(
              true,
              `🎙️ Mic Connected (${getLanguageName(currentVoiceLang)})`,
              "Listening... Speak now!",
            );
          }
        };

        rec.onspeechstart = () => {
          hasSpokenInSession = true;
          if (isListening) {
            updateVoiceUI(
              true,
              `🗣️ Voice Detected (${getLanguageName(currentVoiceLang)})`,
              "Converting speech to text...",
            );
          }
        };

        rec.onresult = (event) => {
          hasSpokenInSession = true;
          let interim = "";
          let finalStr = "";

          for (let i = 0; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalStr += transcript + " ";
            } else {
              interim += transcript;
            }
          }

          const combined = (finalStr || interim).trim();
          if (combined) {
            recognizedSpeechText = combined;

            if (voicePreview) {
              voicePreview.textContent = combined;
              voicePreview.style.fontStyle = "normal";
              voicePreview.style.color = "#0f7139";
              voicePreview.style.fontWeight = "600";
            }

            if (input) {
              const prefix = baseInputValue ? baseInputValue + " " : "";
              input.value = prefix + combined;
            }
          }
        };

        rec.onerror = (event) => {
          console.warn("Speech recognition error event:", event.error);
          const err = event.error;

          if (err === "no-speech") {
            if (isListening && !hasSpokenInSession) {
              updateVoiceUI(
                true,
                `🎙️ Still Listening (${getLanguageName(currentVoiceLang)})...`,
                "Speak clearly into your microphone...",
              );
              return;
            }
          }

          if (err === "not-allowed" || err === "permission-denied") {
            isListening = false;
            cleanupAudioVisualizer();
            updateVoiceUI(false, "❌ Mic Denied", "");
            showVoiceNotice(
              "Microphone access was denied. Please allow microphone permission in your browser site settings (click the lock icon in address bar) to use voice input, or type below.",
              true,
            );
            return;
          }

          if (err === "audio-capture") {
            isListening = false;
            cleanupAudioVisualizer();
            updateVoiceUI(false, "❌ No Mic Found", "");
            showVoiceNotice(
              "No microphone found on your device. Please connect a microphone or use keyboard typing.",
              true,
            );
            return;
          }

          if (err === "network") {
            isListening = false;
            cleanupAudioVisualizer();
            updateVoiceUI(false, "❌ Network Error", "");
            showVoiceNotice(
              "Speech recognition network error. Please check your internet connection or type below.",
              true,
            );
            return;
          }

          if (err !== "aborted") {
            updateVoiceUI(false, "⚠️ Voice Notice", "");
            showVoiceNotice(
              `Voice recognition (${err}). You can edit the text in the box or type directly.`,
              false,
            );
          }
        };

        rec.onend = () => {
          if (isListening) {
            const captured = (input ? input.value : "") || recognizedSpeechText;
            if (captured && captured.trim()) {
              isListening = false;
              cleanupAudioVisualizer();
              updateVoiceUI(
                false,
                "✅ Voice Captured!",
                `Captured: "${captured.trim()}"`,
              );
              if (input) {
                input.focus();
                const len = input.value.length;
                input.setSelectionRange(len, len);
              }
            } else {
              if (speechRestartTimeout) clearTimeout(speechRestartTimeout);
              speechRestartTimeout = setTimeout(() => {
                if (isListening) {
                  try {
                    rec.start();
                  } catch (e) {
                    console.warn("Restart speech error:", e);
                  }
                }
              }, 150);
            }
          } else {
            cleanupAudioVisualizer();
          }
        };

        return rec;
      } catch (e) {
        console.error("SpeechRecognition instantiation error:", e);
        return null;
      }
    }

    async function startListening() {
      if (!isSpeechRecognitionSupported()) {
        showVoiceNotice(
          "Voice speech recognition is not supported in this browser. Please use Chrome, Edge, or Android Chrome, or type your message below.",
          true,
        );
        if (input) input.focus();
        return;
      }

      if (isListening) {
        stopListening(true);
        return;
      }

      baseInputValue = input ? input.value.trim() : "";
      recognizedSpeechText = "";
      hasSpokenInSession = false;

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          activeAudioStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          startAudioVisualizer(activeAudioStream);
        } catch (permErr) {
          console.warn("getUserMedia permission error:", permErr);
          if (
            permErr.name === "NotAllowedError" ||
            permErr.name === "PermissionDeniedError"
          ) {
            showVoiceNotice(
              "Microphone access was denied. Please allow microphone permission in your browser address bar (click lock icon) to use voice search.",
              true,
            );
            return;
          }
        }
      }

      try {
        if (recognition) {
          try {
            recognition.abort();
          } catch (e) {}
        }
        recognition = initRecognitionInstance();
        if (!recognition) {
          showVoiceNotice(
            "Could not initialize speech recognition. Please type your message.",
            true,
          );
          return;
        }
        if (voicePanel) voicePanel.classList.add("active");
        updateVoiceUI(
          true,
          `🎙️ Listening (${getLanguageName(currentVoiceLang)})...`,
          "Listening... Speak now!",
        );
        recognition.start();
      } catch (e) {
        console.warn("Recognition start exception:", e);
        isListening = false;
        cleanupAudioVisualizer();
        updateVoiceUI(false);
        showVoiceNotice(
          "Could not start microphone. Please check browser microphone permissions.",
          true,
        );
      }
    }

    function stopListening(keepOpen = true) {
      isListening = false;
      cleanupAudioVisualizer();
      if (speechRestartTimeout) clearTimeout(speechRestartTimeout);

      if (recognition) {
        try {
          recognition.stop();
        } catch (e) {}
      }

      setTimeout(() => {
        const finalVal = (input ? input.value : "") || recognizedSpeechText;
        updateVoiceUI(
          false,
          "⏹ Finished",
          finalVal ? `Captured: "${finalVal}"` : "Done listening.",
        );
        if (!keepOpen && voicePanel) {
          voicePanel.classList.remove("active");
        }
        if (input) {
          input.focus();
          const len = input.value.length;
          input.setSelectionRange(len, len);
        }
      }, 250);
    }

    function cancelListening() {
      isListening = false;
      cleanupAudioVisualizer();
      if (speechRestartTimeout) clearTimeout(speechRestartTimeout);

      if (recognition) {
        try {
          recognition.abort();
        } catch (e) {}
      }
      if (input) {
        input.value = baseInputValue;
      }
      recognizedSpeechText = "";
      updateVoiceUI(false);
      if (voicePanel) {
        voicePanel.classList.remove("active");
      }
    }

    function sendRecognizedVoice() {
      stopListening(false);
      if (voicePanel) voicePanel.classList.remove("active");
      setTimeout(() => {
        const textToSend =
          (input ? input.value.trim() : "") || recognizedSpeechText.trim();
        if (textToSend) {
          if (input) input.value = "";
          handleUserQuery(textToSend);
        } else {
          showVoiceNotice(
            "Please speak your question first or type below before sending.",
            false,
          );
        }
      }, 200);
    }

    if (micBtn) {
      micBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isListening) {
          stopListening(true);
        } else {
          startListening();
        }
      });
    }

    if (voiceStopBtn) {
      voiceStopBtn.addEventListener("click", (e) => {
        e.preventDefault();
        stopListening(true);
      });
    }

    if (voiceCancelBtn) {
      voiceCancelBtn.addEventListener("click", (e) => {
        e.preventDefault();
        cancelListening();
      });
    }

    if (voiceSendBtn) {
      voiceSendBtn.addEventListener("click", (e) => {
        e.preventDefault();
        sendRecognizedVoice();
      });
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (isListening) {
        stopListening(false);
      }
      if (voicePanel) voicePanel.classList.remove("active");
      const text = input.value.trim();
      if (text) {
        input.value = "";
        handleUserQuery(text);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAiChatbot);
  } else {
    initAiChatbot();
  }
})();

// The free-delivery wording always follows the amount saved in the admin panel.
function freeDeliveryText() {
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem("arshith_delivery_settings")) || {}; } catch (e) {}
  if (settings.isFreeShippingForAll) return "Free Delivery on Every Order";
  const minimum = Number(settings.freeShippingThreshold ?? 2000);
  return minimum > 0 ? "Free Delivery Above ₹" + minimum.toLocaleString("en-IN") : "Free Delivery on Every Order";
}
function updateFreeDeliveryText() {
  document.querySelectorAll("[data-free-delivery]").forEach((node) => { node.textContent = freeDeliveryText(); });
}

// Background sync delivery settings from API
async function syncDeliverySettingsStorefront() {
  try {
    const apiHost = window.storeApiOrigin;
    const res = await window.fetchStoreApi(`${apiHost}/api/settings/delivery`);
    if (res && res.ok) {
      const data = window.resolveApiImages(await res.json());
      if (data && data.success && data.settings) {
        try {
          localStorage.setItem(
            "arshith_delivery_settings",
            JSON.stringify(data.settings),
          );
        } catch (e) {}
        updateFreeDeliveryText();
        if (typeof updateCartCountBadge === "function") {
          updateCartCountBadge();
        }
      }
    }
  } catch (e) {}
}
updateFreeDeliveryText();
syncDeliverySettingsStorefront();
