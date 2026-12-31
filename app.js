/* ============================================================
   Amsyar Bakery — Interactive Ordering, Payment & Tracking App
   Pure vanilla JS, works seamlessly via file:// or http://
   ============================================================ */

(function () {
  "use strict";

  const DATA = window.AMSYAR_DATA;
  const STORAGE_KEYS = {
    cart: "amsyar_bakery_cart_v1",
    orders: "amsyar_bakery_orders_v1",
    fulfillment: "amsyar_bakery_fulfillment_v1",
    promo: "amsyar_bakery_promo_v1",
    customer: "amsyar_bakery_customer_v1"
  };

  // App State
  const state = {
    view: "menu",
    category: "all",
    search: "",
    sort: "featured",
    orderStatusFilter: "all",
    orderSearch: "",
    fulfillment: loadJSON(STORAGE_KEYS.fulfillment, "pickup"),
    paymentMethod: "card",
    promoCode: loadJSON(STORAGE_KEYS.promo, null),
    cart: loadJSON(STORAGE_KEYS.cart, []),
    orders: loadOrders(),
    modalProduct: null,
    modalVariantId: null,
    modalQty: 1,
    activeOrderId: null,
    lastCreatedOrderId: null,
    isSubmitting: false
  };

  // Cached DOM references
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // ---------- Storage & Utility Helpers ----------
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadOrders() {
    const stored = loadJSON(STORAGE_KEYS.orders, null);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    const seeded = DATA.seedOrders.map((o) => ({ ...o }));
    saveJSON(STORAGE_KEYS.orders, seeded);
    return seeded;
  }

  function formatMoney(amount) {
    return `${DATA.currency} ${Number(amount || 0).toFixed(2)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDateTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch {
      return iso;
    }
  }

  function getStatusMeta(status) {
    const map = {
      confirmed: { label: "Order Placed", cls: "status-confirmed", step: 0 },
      baking: { label: "Baking Fresh", cls: "status-baking", step: 1 },
      ready: { label: "Ready / Packed", cls: "status-ready", step: 2 },
      completed: { label: "Completed", cls: "status-completed", step: 3 },
      cancelled: { label: "Cancelled", cls: "status-cancelled", step: -1 }
    };
    return map[status] || map.confirmed;
  }

  function getProductById(id) {
    return DATA.products.find((p) => p.id === id) || null;
  }

  function generateOrderId() {
    const existingMax = state.orders.reduce((max, o) => {
      const n = parseInt(String(o.id).replace(/\D/g, ""), 10);
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 2048);
    return `AMB-${existingMax + 1}`;
  }

  function showToast(message, type = "default") {
    const stack = $("#toastStack");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.22s ease";
      setTimeout(() => toast.remove(), 240);
    }, 2600);
  }

  function bumpCartBadge() {
    const badge = $("#cartCountBadge");
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
    setTimeout(() => badge.classList.remove("bump"), 240);
  }

  // ---------- Pricing Calculations ----------
  function calculateTotals() {
    const itemCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    let discount = 0;
    let appliedPromo = null;
    if (state.promoCode && DATA.promoCodes[state.promoCode]) {
      const promo = DATA.promoCodes[state.promoCode];
      if (subtotal >= promo.minSpend && subtotal > 0) {
        appliedPromo = promo;
        if (promo.type === "percent") {
          discount = (subtotal * promo.value) / 100;
        } else {
          discount = Math.min(promo.value, subtotal);
        }
      }
    }

    const afterDiscount = Math.max(0, subtotal - discount);
    const isDelivery = state.fulfillment === "delivery";
    const qualifiesFreeDelivery = subtotal >= DATA.freeDeliveryThreshold;
    const deliveryFee =
      subtotal > 0 && isDelivery && !qualifiesFreeDelivery ? DATA.deliveryFee : 0;
    const tax = afterDiscount * DATA.taxRate;
    const total = afterDiscount + deliveryFee + tax;

    return {
      itemCount,
      subtotal,
      discount,
      appliedPromo,
      deliveryFee,
      qualifiesFreeDelivery,
      remainingForFreeDelivery: Math.max(0, DATA.freeDeliveryThreshold - subtotal),
      tax,
      total
    };
  }

  function buildTotalsRowsHtml(t) {
    const rows = [
      `<div class="total-row"><span>Subtotal (${t.itemCount} item${t.itemCount === 1 ? "" : "s"})</span><span>${formatMoney(t.subtotal)}</span></div>`
    ];
    if (t.appliedPromo && t.discount > 0) {
      rows.push(
        `<div class="total-row discount"><span>Promo (${escapeHtml(t.appliedPromo.code)})</span><span>−${formatMoney(t.discount)}</span></div>`
      );
    }
    if (state.fulfillment === "delivery") {
      rows.push(
        `<div class="total-row"><span>Delivery Fee</span><span>${t.deliveryFee === 0 ? "Free" : formatMoney(t.deliveryFee)}</span></div>`
      );
    } else {
      rows.push(
        `<div class="total-row"><span>Store Pickup</span><span>Free</span></div>`
      );
    }
    rows.push(
      `<div class="total-row"><span>SST (6%)</span><span>${formatMoney(t.tax)}</span></div>`
    );
    rows.push(
      `<div class="total-row grand"><span>Total Payable</span><span>${formatMoney(t.total)}</span></div>`
    );
    return rows.join("");
  }

  // ---------- View Routing ----------
  function switchView(viewName, options = {}) {
    if (!["menu", "checkout", "orders"].includes(viewName)) return;
    state.view = viewName;

    $$(".view").forEach((el) => el.classList.remove("active"));
    const targetId =
      viewName === "menu" ? "#viewMenu" : viewName === "checkout" ? "#viewCheckout" : "#viewOrders";
    $(targetId).classList.add("active");

    $$(".nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });

    if (viewName === "checkout") {
      renderCheckoutView();
    } else if (viewName === "orders") {
      renderOrdersView();
    }

    if (!options.preserveScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // ---------- Menu Rendering ----------
  function getFilteredProducts() {
    const query = state.search.trim().toLowerCase();
    const list = DATA.products.filter((p) => {
      const matchCat = state.category === "all" || p.category === state.category;
      const matchSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.tags.some((t) => t.toLowerCase().includes(query));
      return matchCat && matchSearch;
    });

    switch (state.sort) {
      case "price-asc":
        list.sort((a, b) => a.variants[0].price - b.variants[0].price);
        break;
      case "price-desc":
        list.sort((a, b) => b.variants[0].price - a.variants[0].price);
        break;
      case "name":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        list.sort((a, b) => a.featuredRank - b.featuredRank);
    }
    return list;
  }

  function renderMenu() {
    const grid = $("#productGrid");
    const empty = $("#menuEmptyState");
    const products = getFilteredProducts();

    if (products.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = products
      .map((p) => {
        const minPrice = p.variants[0].price;
        const badgeCls =
          p.badgeType === "accent"
            ? "badge badge-accent"
            : p.badgeType === "fresh"
            ? "badge badge-fresh"
            : "badge";
        return `
          <article class="product-card" data-product-id="${escapeHtml(p.id)}">
            <div class="product-media" data-open-product="${escapeHtml(p.id)}">
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" />
              ${p.badge ? `<span class="${badgeCls}">${escapeHtml(p.badge)}</span>` : ""}
            </div>
            <div class="product-body">
              <div class="product-cat-row">
                <span class="product-cat">${escapeHtml(DATA.categories[p.category] || p.category)}</span>
                <span class="product-rating"><span>★</span> ${escapeHtml(p.rating)} (${p.reviews})</span>
              </div>
              <h3 class="product-title" data-open-product="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
              <p class="product-desc">${escapeHtml(p.description)}</p>
              <div class="product-foot">
                <div class="product-price">
                  <small>${p.variants.length > 1 ? "From" : "Price"}</small>
                  <strong>${formatMoney(minPrice)}</strong>
                </div>
                <div class="product-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-open-product="${escapeHtml(p.id)}">Options</button>
                  <button type="button" class="btn-quick-add" data-quick-add="${escapeHtml(p.id)}" aria-label="Quick add ${escapeHtml(p.name)}">+ Add</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Product Detail Modal ----------
  function openProductModal(productId) {
    const product = getProductById(productId);
    if (!product) return;

    state.modalProduct = product;
    state.modalVariantId = product.variants[0].id;
    state.modalQty = 1;

    $("#pmImage").src = product.image;
    $("#pmImage").alt = product.name;
    const badgeEl = $("#pmBadge");
    if (product.badge) {
      badgeEl.hidden = false;
      badgeEl.textContent = product.badge;
      badgeEl.className =
        "badge pm-badge " +
        (product.badgeType === "accent"
          ? "badge-accent"
          : product.badgeType === "fresh"
          ? "badge-fresh"
          : "");
    } else {
      badgeEl.hidden = true;
    }

    $("#pmCategory").textContent = DATA.categories[product.category] || product.category;
    $("#pmTitle").textContent = product.name;
    $("#pmDescription").textContent = product.description;
    $("#pmTags").innerHTML = product.tags
      .map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`)
      .join("");
    $("#pmNoteInput").value = "";
    $("#pmQtyValue").textContent = "1";

    renderModalVariants();
    updateModalAddPrice();

    $("#productModalBackdrop").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeProductModal() {
    $("#productModalBackdrop").hidden = true;
    state.modalProduct = null;
    document.body.style.overflow = "";
  }

  function renderModalVariants() {
    const product = state.modalProduct;
    if (!product) return;
    $("#pmVariantsGrid").innerHTML = product.variants
      .map(
        (v) => `
          <button type="button" class="variant-btn ${v.id === state.modalVariantId ? "active" : ""}" data-variant-id="${escapeHtml(v.id)}">
            <strong>${escapeHtml(v.label)}</strong>
            <span>${escapeHtml(v.subtitle)} &middot; ${formatMoney(v.price)}</span>
          </button>
        `
      )
      .join("");
  }

  function updateModalAddPrice() {
    const product = state.modalProduct;
    if (!product) return;
    const variant = product.variants.find((v) => v.id === state.modalVariantId) || product.variants[0];
    $("#pmTotalBtnPrice").textContent = formatMoney(variant.price * state.modalQty);
  }

  // ---------- Cart Actions ----------
  function addToCart(productId, variantId, qty = 1, note = "") {
    const product = getProductById(productId);
    if (!product) return;
    const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
    const cleanNote = note.trim();
    const key = `${product.id}__${variant.id}__${cleanNote.toLowerCase()}`;

    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({
        key,
        productId: product.id,
        variantId: variant.id,
        name: product.name,
        variantLabel: variant.label,
        image: product.image,
        price: variant.price,
        qty,
        note: cleanNote
      });
    }

    persistCartAndRender();
    bumpCartBadge();
    showToast(`Added ${qty}× ${product.name} (${variant.label})`, "success");
  }

  function updateCartQty(key, delta) {
    const item = state.cart.find((c) => c.key === key);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      state.cart = state.cart.filter((c) => c.key !== key);
    }
    persistCartAndRender();
  }

  function removeCartItem(key) {
    state.cart = state.cart.filter((c) => c.key !== key);
    persistCartAndRender();
  }

  function clearCart() {
    state.cart = [];
    state.promoCode = null;
    saveJSON(STORAGE_KEYS.promo, null);
    persistCartAndRender();
    showToast("Basket cleared");
  }

  function persistCartAndRender() {
    saveJSON(STORAGE_KEYS.cart, state.cart);
    updateHeaderBadges();
    renderCartDrawer();
    if (state.view === "checkout") {
      renderCheckoutView();
    }
  }

  function updateHeaderBadges() {
    const totals = calculateTotals();
    $("#cartCountBadge").textContent = totals.itemCount;
    $("#ordersCountBadge").textContent = state.orders.length;
    $("#checkoutReadyDot").hidden = totals.itemCount === 0;

    // Mobile floating cart bar
    const mobileBar = $("#mobileCartBar");
    if (totals.itemCount > 0 && state.view === "menu") {
      mobileBar.hidden = false;
      $("#mcbCount").textContent = `${totals.itemCount} item${totals.itemCount === 1 ? "" : "s"}`;
      $("#mcbTotal").textContent = formatMoney(totals.total);
    } else {
      mobileBar.hidden = true;
    }
  }

  function setFulfillment(mode) {
    if (mode !== "pickup" && mode !== "delivery") return;
    state.fulfillment = mode;
    saveJSON(STORAGE_KEYS.fulfillment, mode);

    $$("[data-cart-fulfillment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cartFulfillment === mode);
    });
    $$("[data-fulfillment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.fulfillment === mode);
    });

    renderCartDrawer();
    if (state.view === "checkout") {
      syncFulfillmentUI();
      renderCheckoutSummary();
    }
  }

  // ---------- Promo Code ----------
  function applyPromoCode(rawCode, feedbackElId) {
    const code = String(rawCode || "").trim().toUpperCase();
    const feedbackEl = $(feedbackElId);
    const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (!code) {
      feedbackEl.hidden = false;
      feedbackEl.className = "promo-feedback error";
      feedbackEl.textContent = "Please enter a promo code (try AMSYAR10).";
      return;
    }

    const promo = DATA.promoCodes[code];
    if (!promo) {
      feedbackEl.hidden = false;
      feedbackEl.className = "promo-feedback error";
      feedbackEl.textContent = `Code "${code}" not recognized. Try AMSYAR10, FRESH15, or SAVE8.`;
      return;
    }

    if (subtotal < promo.minSpend) {
      feedbackEl.hidden = false;
      feedbackEl.className = "promo-feedback error";
      feedbackEl.textContent = `${promo.code} requires a minimum spend of ${formatMoney(promo.minSpend)}.`;
      return;
    }

    state.promoCode = promo.code;
    saveJSON(STORAGE_KEYS.promo, promo.code);
    showToast(`Promo ${promo.code} applied!`, "success");
    renderCartDrawer();
    if (state.view === "checkout") renderCheckoutSummary();
  }

  function removePromoCode() {
    state.promoCode = null;
    saveJSON(STORAGE_KEYS.promo, null);
    renderCartDrawer();
    if (state.view === "checkout") renderCheckoutSummary();
    showToast("Promo code removed");
  }

  function renderPromoFeedback(inputId, feedbackId) {
    const feedbackEl = $(feedbackId);
    const inputEl = $(inputId);
    const totals = calculateTotals();
    if (totals.appliedPromo) {
      inputEl.value = totals.appliedPromo.code;
      feedbackEl.hidden = false;
      feedbackEl.className = "promo-feedback success";
      feedbackEl.innerHTML = `
        <span>✓ ${escapeHtml(totals.appliedPromo.code)} applied (${escapeHtml(totals.appliedPromo.label)})</span>
        <button type="button" class="text-btn" data-remove-promo>Remove</button>
      `;
    } else if (state.promoCode && DATA.promoCodes[state.promoCode]) {
      const p = DATA.promoCodes[state.promoCode];
      feedbackEl.hidden = false;
      feedbackEl.className = "promo-feedback error";
      feedbackEl.innerHTML = `
        <span>Add ${formatMoney(p.minSpend - totals.subtotal)} more to use ${escapeHtml(p.code)}.</span>
        <button type="button" class="text-btn" data-remove-promo>Remove</button>
      `;
    } else {
      feedbackEl.hidden = true;
    }
  }

  // ---------- Cart Drawer ----------
  function openCartDrawer() {
    renderCartDrawer();
    $("#cartBackdrop").hidden = false;
    $("#cartDrawer").classList.add("open");
    $("#cartDrawer").setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeCartDrawer() {
    $("#cartBackdrop").hidden = true;
    $("#cartDrawer").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function renderCartDrawer() {
    const totals = calculateTotals();
    $("#drawerItemCountText").textContent = `${totals.itemCount} item${totals.itemCount === 1 ? "" : "s"} selected`;

    $$("[data-cart-fulfillment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cartFulfillment === state.fulfillment);
    });

    const container = $("#cartItemsContainer");
    const emptyState = $("#cartEmptyState");
    const footer = $("#cartFooter");

    if (state.cart.length === 0) {
      container.innerHTML = "";
      container.hidden = true;
      emptyState.hidden = false;
      footer.hidden = true;
      return;
    }

    container.hidden = false;
    emptyState.hidden = true;
    footer.hidden = false;

    container.innerHTML = state.cart
      .map(
        (item) => `
          <div class="cart-item">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
            <div class="ci-main">
              <div class="ci-top">
                <span class="ci-title">${escapeHtml(item.name)}</span>
                <button type="button" class="ci-remove" data-remove-key="${escapeHtml(item.key)}" aria-label="Remove ${escapeHtml(item.name)}">&times;</button>
              </div>
              <span class="ci-meta">${escapeHtml(item.variantLabel)} &middot; ${formatMoney(item.price)}</span>
              ${item.note ? `<span class="ci-note">"${escapeHtml(item.note)}"</span>` : ""}
              <div class="ci-bottom">
                <div class="qty-stepper">
                  <button type="button" data-qty-minus="${escapeHtml(item.key)}" aria-label="Decrease quantity">&minus;</button>
                  <span>${item.qty}</span>
                  <button type="button" data-qty-plus="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
                </div>
                <span class="ci-price">${formatMoney(item.price * item.qty)}</span>
              </div>
            </div>
          </div>
        `
      )
      .join("");

    // Free delivery banner
    const banner = $("#freeDeliveryBanner");
    if (state.fulfillment === "delivery") {
      banner.hidden = false;
      if (totals.qualifiesFreeDelivery) {
        banner.className = "free-delivery-banner";
        banner.textContent = "🎉 You unlocked Free Delivery on this order!";
      } else {
        banner.className = "free-delivery-banner pending";
        banner.textContent = `Add ${formatMoney(totals.remainingForFreeDelivery)} more for Free Delivery`;
      }
    } else {
      banner.hidden = true;
    }

    renderPromoFeedback("#cartPromoInput", "#cartPromoFeedback");
    $("#cartTotalsList").innerHTML = buildTotalsRowsHtml(totals);
  }

  // ---------- Checkout & Payment View ----------
  function renderCheckoutView() {
    const empty = $("#checkoutEmptyState");
    const form = $("#checkoutForm");

    if (state.cart.length === 0) {
      empty.hidden = false;
      form.hidden = true;
      return;
    }

    empty.hidden = true;
    form.hidden = false;

    // Pre-fill saved customer info
    const saved = loadJSON(STORAGE_KEYS.customer, null);
    if (saved) {
      if (!$("#custName").value && saved.name) $("#custName").value = saved.name;
      if (!$("#custPhone").value && saved.phone) $("#custPhone").value = saved.phone;
      if (!$("#custEmail").value && saved.email) $("#custEmail").value = saved.email;
      if (!$("#custAddress").value && saved.address) $("#custAddress").value = saved.address;
    }

    syncFulfillmentUI();
    syncPaymentMethodUI();
    renderCheckoutSummary();
    renderDuitNowQR();
  }

  function syncFulfillmentUI() {
    const isDelivery = state.fulfillment === "delivery";
    $$("[data-fulfillment]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.fulfillment === state.fulfillment);
    });

    $("#pickupBranchBox").hidden = isDelivery;
    $("#deliveryAddressFields").hidden = !isDelivery;
    $("#fulfillSlotLabel").textContent = isDelivery ? "Delivery Time Slot" : "Pickup Time Slot";

    $("#cashOptionTitle").textContent = isDelivery ? "Cash on Delivery" : "Pay at Counter";
    $("#cashOptionSub").textContent = isDelivery ? "Pay rider on arrival" : "Cash or card on pickup";
    $("#cashPanelTitle").textContent = isDelivery
      ? "Cash on Delivery"
      : "Pay Upon Pickup at Counter";
    $("#cashPanelDesc").textContent = isDelivery
      ? "Pay our delivery rider directly in cash when your fresh bakes arrive at your door."
      : "Your order will be baked fresh right away. Pay with cash or tap card when collecting at Bangsar Flagship.";
    $("#cashChangeField").hidden = !isDelivery;
  }

  function syncPaymentMethodUI() {
    const method = state.paymentMethod;
    $$(".pay-option").forEach((lbl) => {
      const active = lbl.dataset.method === method;
      lbl.classList.toggle("active", active);
      const radio = lbl.querySelector("input[type='radio']");
      if (radio) radio.checked = active;
    });

    $("#payDetailCard").hidden = method !== "card";
    $("#payDetailDuitnow").hidden = method !== "duitnow";
    $("#payDetailFpx").hidden = method !== "fpx";
    $("#payDetailCash").hidden = method !== "cash";

    const totals = calculateTotals();
    const btnLabel = $("#payNowBtn .btn-label");
    if (method === "duitnow") {
      btnLabel.textContent = `I Have Paid ${formatMoney(totals.total)} & Confirm`;
    } else if (method === "cash") {
      btnLabel.textContent = `Place Order (${formatMoney(totals.total)})`;
    } else {
      btnLabel.textContent = `Pay ${formatMoney(totals.total)} & Place Order`;
    }
  }

  function renderCheckoutSummary() {
    const totals = calculateTotals();
    $("#checkoutSummaryItems").innerHTML = state.cart
      .map(
        (item) => `
          <div class="summary-item">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
            <div class="summary-item-info">
              <strong>${item.qty}× ${escapeHtml(item.name)}</strong>
              <span>${escapeHtml(item.variantLabel)}${item.note ? ` · "${escapeHtml(item.note)}"` : ""}</span>
            </div>
            <span class="summary-item-price">${formatMoney(item.price * item.qty)}</span>
          </div>
        `
      )
      .join("");

    renderPromoFeedback("#checkoutPromoInput", "#checkoutPromoFeedback");
    $("#checkoutTotalsList").innerHTML = buildTotalsRowsHtml(totals);
    $("#qrAmountDisplay").textContent = formatMoney(totals.total);
    syncPaymentMethodUI();
  }

  function renderDuitNowQR() {
    // Deterministic decorative QR matrix SVG for demo visualization
    const size = 21;
    const cell = 6;
    const rects = [];

    function drawFinder(ox, oy) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          if (border || inner) {
            rects.push(
              `<rect x="${(ox + x) * cell}" y="${(oy + y) * cell}" width="${cell}" height="${cell}" fill="#2B1E18"/>`
            );
          }
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    let seed = 1337;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inTopLeft = x < 8 && y < 8;
        const inTopRight = x >= size - 8 && y < 8;
        const inBottomLeft = x < 8 && y >= size - 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        seed = (seed * 16807) % 2147483647;
        if (seed % 2 === 0 || (x === 6 && y % 2 === 0) || (y === 6 && x % 2 === 0)) {
          rects.push(
            `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="#2B1E18"/>`
          );
        }
      }
    }

    const totalPx = size * cell;
    $("#duitnowQrBox").innerHTML = `
      <svg viewBox="0 0 ${totalPx} ${totalPx}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DuitNow QR Code">
        <rect width="${totalPx}" height="${totalPx}" fill="#FFFFFF"/>
        ${rects.join("")}
        <rect x="${totalPx / 2 - 14}" y="${totalPx / 2 - 14}" width="28" height="28" rx="6" fill="#ED2E67"/>
        <text x="${totalPx / 2}" y="${totalPx / 2 + 4}" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="700" font-family="sans-serif">AB</text>
      </svg>
    `;
  }

  // ---------- Card Input Formatting ----------
  function formatCardNumber(val) {
    return val.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  function detectCardBrand(digits) {
    if (/^4/.test(digits)) return "VISA";
    if (/^(5[1-5]|2[2-7])/.test(digits)) return "MASTERCARD";
    if (/^3[47]/.test(digits)) return "AMEX";
    return "CARD";
  }

  function updateVirtualCardPreview() {
    const raw = $("#cardNumber").value;
    const digits = raw.replace(/\D/g, "");
    $("#vcNumber").textContent = raw || "•••• •••• •••• ••••";
    $("#vcBrand").textContent = detectCardBrand(digits);
    $("#vcName").textContent = ($("#cardHolder").value.trim() || "YOUR NAME").toUpperCase();
    $("#vcExpiry").textContent = $("#cardExpiry").value.trim() || "MM/YY";
  }

  // ---------- Checkout Validation & Submission ----------
  function clearFormErrors() {
    $$(".field-error").forEach((el) => (el.textContent = ""));
    $$(".invalid").forEach((el) => el.classList.remove("invalid"));
  }

  function setFieldError(inputSel, errSel, msg) {
    $(inputSel).classList.add("invalid");
    $(errSel).textContent = msg;
  }

  function validateCheckoutForm() {
    clearFormErrors();
    let valid = true;

    const name = $("#custName").value.trim();
    const phone = $("#custPhone").value.trim();
    const email = $("#custEmail").value.trim();
    const address = $("#custAddress").value.trim();

    if (name.length < 2) {
      setFieldError("#custName", "#errCustName", "Please enter your full name.");
      valid = false;
    }
    if (phone.replace(/\D/g, "").length < 8) {
      setFieldError("#custPhone", "#errCustPhone", "Please enter a valid phone number.");
      valid = false;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError("#custEmail", "#errCustEmail", "Please enter a valid email address.");
      valid = false;
    }
    if (state.fulfillment === "delivery" && address.length < 8) {
      setFieldError("#custAddress", "#errCustAddress", "Please provide your full delivery address.");
      valid = false;
    }

    if (state.paymentMethod === "card") {
      const cardDigits = $("#cardNumber").value.replace(/\D/g, "");
      const holder = $("#cardHolder").value.trim();
      const expiry = $("#cardExpiry").value.trim();
      const cvv = $("#cardCvv").value.replace(/\D/g, "");

      if (cardDigits.length < 15) {
        setFieldError("#cardNumber", "#errCardNumber", "Enter a valid 15 or 16-digit card number.");
        valid = false;
      }
      if (holder.length < 2) {
        setFieldError("#cardHolder", "#errCardHolder", "Enter the name printed on the card.");
        valid = false;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        setFieldError("#cardExpiry", "#errCardExpiry", "Use MM/YY format.");
        valid = false;
      }
      if (cvv.length < 3) {
        setFieldError("#cardCvv", "#errCardCvv", "Enter 3 or 4-digit CVV.");
        valid = false;
      }
    } else if (state.paymentMethod === "fpx") {
      if (!$("#fpxBankSelect").value) {
        setFieldError("#fpxBankSelect", "#errFpxBank", "Please select your FPX bank.");
        valid = false;
      }
    }

    if (!valid) {
      const firstInvalid = $("#checkoutForm .invalid");
      if (firstInvalid) firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return valid;
  }

  function handleCheckoutSubmit(e) {
    e.preventDefault();
    if (state.isSubmitting || state.cart.length === 0) return;
    if (!validateCheckoutForm()) {
      showToast("Please check the highlighted details.", "error");
      return;
    }

    state.isSubmitting = true;
    const btn = $("#payNowBtn");
    const label = btn.querySelector(".btn-label");
    const spinner = btn.querySelector(".btn-spinner");
    btn.disabled = true;
    label.textContent = "Processing payment...";
    spinner.hidden = false;

    const totals = calculateTotals();
    const customerData = {
      name: $("#custName").value.trim(),
      phone: $("#custPhone").value.trim(),
      email: $("#custEmail").value.trim(),
      address: state.fulfillment === "delivery" ? $("#custAddress").value.trim() : "",
      deliveryNote: state.fulfillment === "delivery" ? $("#deliveryNote").value.trim() : ""
    };
    saveJSON(STORAGE_KEYS.customer, customerData);

    let paymentInfo;
    const randRef = Math.floor(100000 + Math.random() * 900000);
    if (state.paymentMethod === "card") {
      const digits = $("#cardNumber").value.replace(/\D/g, "");
      const last4 = digits.slice(-4);
      paymentInfo = {
        method: "card",
        label: `${detectCardBrand(digits)} (•••• ${last4})`,
        ref: `CH-${randRef}`,
        paid: true
      };
    } else if (state.paymentMethod === "duitnow") {
      paymentInfo = {
        method: "duitnow",
        label: "DuitNow QR",
        ref: $("#qrRefInput").value.trim() || `DN-${randRef}`,
        paid: true
      };
    } else if (state.paymentMethod === "fpx") {
      paymentInfo = {
        method: "fpx",
        label: `FPX — ${$("#fpxBankSelect").value}`,
        ref: `FPX-${randRef}`,
        paid: true
      };
    } else {
      const tender = $("#cashTenderNote").value.trim();
      paymentInfo = {
        method: "cash",
        label:
          state.fulfillment === "delivery"
            ? `Cash on Delivery${tender ? ` (change for ${tender})` : ""}`
            : "Pay at Counter",
        ref: `COD-${randRef}`,
        paid: false
      };
    }

    setTimeout(() => {
      const newOrder = {
        id: generateOrderId(),
        createdAt: new Date().toISOString(),
        status: "confirmed",
        fulfillment: state.fulfillment,
        slot: $("#fulfillSlot").value,
        customer: customerData,
        payment: paymentInfo,
        items: state.cart.map((c) => ({
          productId: c.productId,
          name: c.name,
          variantLabel: c.variantLabel,
          image: c.image,
          price: c.price,
          qty: c.qty,
          note: c.note
        })),
        promoCode: totals.appliedPromo ? totals.appliedPromo.code : null,
        subtotal: totals.subtotal,
        discount: totals.discount,
        deliveryFee: totals.deliveryFee,
        tax: totals.tax,
        total: totals.total
      };

      state.orders.unshift(newOrder);
      saveJSON(STORAGE_KEYS.orders, state.orders);
      state.lastCreatedOrderId = newOrder.id;

      // Clear cart & promo
      state.cart = [];
      state.promoCode = null;
      saveJSON(STORAGE_KEYS.cart, []);
      saveJSON(STORAGE_KEYS.promo, null);

      // Reset card sensitive fields
      $("#cardCvv").value = "";
      $("#qrRefInput").value = "";

      // Restore button
      state.isSubmitting = false;
      btn.disabled = false;
      spinner.hidden = true;

      updateHeaderBadges();
      renderCartDrawer();
      openSuccessModal(newOrder);
    }, 1100);
  }

  // ---------- Success Modal ----------
  function openSuccessModal(order) {
    $("#smSubtitle").textContent =
      order.fulfillment === "delivery"
        ? "We received your order and our bakers are preparing it for delivery."
        : "We received your order and will have it fresh and warm for pickup.";

    $("#smSummary").innerHTML = `
      <div class="sm-row"><span>Order ID</span><strong>${escapeHtml(order.id)}</strong></div>
      <div class="sm-row"><span>Fulfillment</span><strong>${order.fulfillment === "delivery" ? "Delivery" : "Store Pickup"} &middot; ${escapeHtml(order.slot)}</strong></div>
      <div class="sm-row"><span>Payment</span><strong>${escapeHtml(order.payment.label)}</strong></div>
      <div class="sm-row"><span>Status</span><strong>${order.payment.paid ? "Paid" : "Pay on Arrival/Pickup"}</strong></div>
      <div class="sm-row"><span>Total Amount</span><strong>${formatMoney(order.total)}</strong></div>
    `;

    $("#successModalBackdrop").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeSuccessModal() {
    $("#successModalBackdrop").hidden = true;
    document.body.style.overflow = "";
  }

  // ---------- Orders View ----------
  function renderOrdersView() {
    // Stats
    const activeCount = state.orders.filter(
      (o) => o.status !== "completed" && o.status !== "cancelled"
    ).length;
    const completedCount = state.orders.filter((o) => o.status === "completed").length;
    const totalSpent = state.orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + o.total, 0);

    $("#ordersStatsBar").innerHTML = `
      <div class="stat-card"><span>Total Orders</span><strong>${state.orders.length}</strong></div>
      <div class="stat-card"><span>In Progress</span><strong>${activeCount}</strong></div>
      <div class="stat-card"><span>Completed</span><strong>${completedCount}</strong></div>
      <div class="stat-card"><span>Total Spent</span><strong>${formatMoney(totalSpent)}</strong></div>
    `;

    const query = state.orderSearch.trim().toLowerCase();
    const filtered = state.orders.filter((o) => {
      let matchStatus = true;
      if (state.orderStatusFilter === "active") {
        matchStatus = o.status !== "completed" && o.status !== "cancelled";
      } else if (state.orderStatusFilter === "completed") {
        matchStatus = o.status === "completed";
      } else if (state.orderStatusFilter === "cancelled") {
        matchStatus = o.status === "cancelled";
      }

      const matchQuery =
        !query ||
        o.id.toLowerCase().includes(query) ||
        o.customer.name.toLowerCase().includes(query) ||
        o.items.some((i) => i.name.toLowerCase().includes(query));
      return matchStatus && matchQuery;
    });

    const container = $("#ordersListContainer");
    const empty = $("#ordersEmptyState");

    if (filtered.length === 0) {
      container.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    container.innerHTML = filtered
      .map((o) => {
        const meta = getStatusMeta(o.status);
        const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
        const firstTwoNames = o.items
          .slice(0, 2)
          .map((i) => `${i.qty}× ${i.name}`)
          .join(", ");
        const moreCount = o.items.length > 2 ? ` +${o.items.length - 2} more` : "";
        const thumbs = o.items
          .slice(0, 3)
          .map((i) => `<img src="${escapeHtml(i.image)}" alt="${escapeHtml(i.name)}" />`)
          .join("");

        const progressHtml =
          o.status === "cancelled"
            ? ""
            : `<div class="order-progress">
                ${DATA.statusSteps
                  .map((step, idx) => {
                    const cls =
                      o.status === "completed"
                        ? "completed done"
                        : idx < meta.step
                        ? "done"
                        : idx === meta.step
                        ? "current"
                        : "";
                    return `
                      <div class="prog-step ${cls}">
                        <div class="prog-bar"></div>
                        <span>${escapeHtml(step.label)}</span>
                      </div>
                    `;
                  })
                  .join("")}
              </div>`;

        return `
          <article class="order-card">
            <div class="order-card-top">
              <div>
                <div class="order-id-line">
                  <span class="order-id">${escapeHtml(o.id)}</span>
                  <span class="status-pill ${meta.cls}">${escapeHtml(meta.label)}</span>
                </div>
                <div class="order-meta">
                  ${escapeHtml(formatDateTime(o.createdAt))} &middot;
                  ${o.fulfillment === "delivery" ? "Delivery" : "Store Pickup"} (${escapeHtml(o.slot)}) &middot;
                  ${escapeHtml(o.payment.label)}
                </div>
              </div>
              <div class="order-total-col">
                <span>${totalQty} item${totalQty === 1 ? "" : "s"} &middot; ${o.payment.paid ? "Paid" : "Unpaid"}</span>
                <strong>${formatMoney(o.total)}</strong>
              </div>
            </div>

            <div class="order-card-mid">
              <div class="order-thumbs">
                <div class="thumb-stack">${thumbs}</div>
                <div class="order-items-summary">
                  <strong>${escapeHtml(firstTwoNames + moreCount)}</strong>
                  <small>For ${escapeHtml(o.customer.name)} (${escapeHtml(o.customer.phone)})</small>
                </div>
              </div>
            </div>

            ${progressHtml}

            <div class="order-card-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-reorder-id="${escapeHtml(o.id)}">Reorder</button>
              <button type="button" class="btn btn-primary btn-sm" data-view-order-id="${escapeHtml(o.id)}">View Receipt &amp; Track</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Order Detail / Receipt Modal ----------
  function openOrderModal(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    state.activeOrderId = orderId;
    renderOrderModalContent(order);
    $("#orderModalBackdrop").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeOrderModal() {
    $("#orderModalBackdrop").hidden = true;
    state.activeOrderId = null;
    document.body.style.overflow = "";
  }

  function renderOrderModalContent(order) {
    const meta = getStatusMeta(order.status);
    const canAdvance = order.status !== "completed" && order.status !== "cancelled";
    const canCancel = order.status === "confirmed" || order.status === "baking";

    const timelineHtml =
      order.status === "cancelled"
        ? `<div class="info-callout" style="margin-bottom:18px;border-color:rgba(169,62,51,0.3);background:var(--danger-bg);">
            <strong style="color:var(--danger);">Order Cancelled</strong>
            <span>This order was cancelled and will not be baked or billed.</span>
          </div>`
        : `<div class="receipt-timeline">
            ${DATA.statusSteps
              .map((step, idx) => {
                const isDone = order.status === "completed" || idx < meta.step;
                const isActive = order.status !== "completed" && idx === meta.step;
                return `
                  <div class="rt-step ${isDone ? "done" : ""} ${isActive ? "active" : ""}">
                    <span class="rt-dot">${isDone ? "✓" : idx + 1}</span>
                    <span>${escapeHtml(step.label)}</span>
                  </div>
                `;
              })
              .join("")}
          </div>`;

    const itemsHtml = order.items
      .map(
        (i) => `
          <div class="receipt-item">
            <div>
              <strong>${i.qty}× ${escapeHtml(i.name)}</strong>
              <small>${escapeHtml(i.variantLabel)}${i.note ? ` · "${escapeHtml(i.note)}"` : ""}</small>
            </div>
            <strong>${formatMoney(i.price * i.qty)}</strong>
          </div>
        `
      )
      .join("");

    $("#orderModalContent").innerHTML = `
      <div class="receipt-head">
        <span class="status-pill ${meta.cls}">${escapeHtml(meta.label)}</span>
        <h2 id="omTitle">Order ${escapeHtml(order.id)}</h2>
        <div class="order-meta">Placed on ${escapeHtml(formatDateTime(order.createdAt))}</div>
      </div>

      ${timelineHtml}

      <dl class="receipt-info-grid">
        <div>
          <dt>Customer</dt>
          <dd>${escapeHtml(order.customer.name)}<br/><small style="font-weight:500;color:var(--text-muted);">${escapeHtml(order.customer.phone)}</small></dd>
        </div>
        <div>
          <dt>Fulfillment</dt>
          <dd>${order.fulfillment === "delivery" ? "Delivery" : "Store Pickup"}<br/><small style="font-weight:500;color:var(--text-muted);">${escapeHtml(order.slot)}</small></dd>
        </div>
        <div>
          <dt>Payment Method</dt>
          <dd>${escapeHtml(order.payment.label)}<br/><small style="font-weight:500;color:var(--text-muted);">Ref: ${escapeHtml(order.payment.ref)} · ${order.payment.paid ? "Paid" : "Pay on collection"}</small></dd>
        </div>
        <div>
          <dt>${order.fulfillment === "delivery" ? "Delivery Address" : "Pickup Branch"}</dt>
          <dd style="font-weight:500;font-size:0.82rem;">${
            order.fulfillment === "delivery"
              ? escapeHtml(order.customer.address)
              : "Amsyar Bakery, 42 Jalan Telawi 3, Bangsar"
          }</dd>
        </div>
      </dl>

      <div class="receipt-items">${itemsHtml}</div>

      <div class="totals-list" style="margin-bottom:0;">
        <div class="total-row"><span>Subtotal</span><span>${formatMoney(order.subtotal)}</span></div>
        ${order.discount > 0 ? `<div class="total-row discount"><span>Discount (${escapeHtml(order.promoCode || "Promo")})</span><span>−${formatMoney(order.discount)}</span></div>` : ""}
        <div class="total-row"><span>${order.fulfillment === "delivery" ? "Delivery Fee" : "Store Pickup"}</span><span>${order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)}</span></div>
        <div class="total-row"><span>SST (6%)</span><span>${formatMoney(order.tax)}</span></div>
        <div class="total-row grand"><span>Total</span><span>${formatMoney(order.total)}</span></div>
      </div>

      <div class="receipt-actions">
        <div class="receipt-actions-left">
          <button type="button" class="btn btn-secondary btn-sm" id="printReceiptBtn">Print Receipt</button>
          ${canCancel ? `<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-order="${escapeHtml(order.id)}">Cancel Order</button>` : ""}
        </div>
        <div class="receipt-actions-right">
          ${canAdvance ? `<button type="button" class="btn btn-secondary btn-sm" data-advance-order="${escapeHtml(order.id)}">Advance Status →</button>` : ""}
          <button type="button" class="btn btn-primary btn-sm" data-reorder-id="${escapeHtml(order.id)}">Reorder</button>
        </div>
      </div>
    `;
  }

  function advanceOrderStatus(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const seq = ["confirmed", "baking", "ready", "completed"];
    const idx = seq.indexOf(order.status);
    if (idx === -1 || idx >= seq.length - 1) return;
    order.status = seq[idx + 1];
    if (order.status === "completed") order.payment.paid = true;
    saveJSON(STORAGE_KEYS.orders, state.orders);
    renderOrderModalContent(order);
    renderOrdersView();
    showToast(`${order.id} updated to "${getStatusMeta(order.status).label}"`, "success");
  }

  function cancelOrder(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    if (!window.confirm(`Cancel order ${order.id}?`)) return;
    order.status = "cancelled";
    saveJSON(STORAGE_KEYS.orders, state.orders);
    renderOrderModalContent(order);
    renderOrdersView();
    showToast(`Order ${order.id} has been cancelled`);
  }

  function reorderItems(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    let added = 0;
    order.items.forEach((item) => {
      const product = getProductById(item.productId);
      if (!product) return;
      const variant =
        product.variants.find((v) => v.label === item.variantLabel) || product.variants[0];
      const cleanNote = (item.note || "").trim();
      const key = `${product.id}__${variant.id}__${cleanNote.toLowerCase()}`;
      const existing = state.cart.find((c) => c.key === key);
      if (existing) {
        existing.qty += item.qty;
      } else {
        state.cart.push({
          key,
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          variantLabel: variant.label,
          image: product.image,
          price: variant.price,
          qty: item.qty,
          note: cleanNote
        });
      }
      added += item.qty;
    });

    if (added > 0) {
      closeOrderModal();
      persistCartAndRender();
      openCartDrawer();
      showToast(`Added ${added} item${added === 1 ? "" : "s"} from ${order.id} to your basket!`, "success");
    }
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    // Navigation
    $("#brandHomeBtn").addEventListener("click", () => switchView("menu"));
    $$(".nav-link").forEach((btn) =>
      btn.addEventListener("click", () => switchView(btn.dataset.view))
    );
    document.addEventListener("click", (e) => {
      const goBtn = e.target.closest("[data-go-view]");
      if (goBtn) switchView(goBtn.dataset.goView);
    });

    $("#heroOrderBtn").addEventListener("click", () => {
      $("#menuCatalog").scrollIntoView({ behavior: "smooth" });
    });
    $("#heroOrdersBtn").addEventListener("click", () => switchView("orders"));
    $("#backToMenuFromCheckout").addEventListener("click", () => switchView("menu"));

    // Menu Filters
    $("#categoryTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".cat-tab");
      if (!tab) return;
      state.category = tab.dataset.category;
      $$("#categoryTabs .cat-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderMenu();
    });

    $("#menuSearchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      $("#clearSearchBtn").hidden = !state.search;
      renderMenu();
    });
    $("#clearSearchBtn").addEventListener("click", () => {
      state.search = "";
      $("#menuSearchInput").value = "";
      $("#clearSearchBtn").hidden = true;
      renderMenu();
    });
    $("#menuSortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderMenu();
    });
    $("#resetMenuFiltersBtn").addEventListener("click", () => {
      state.category = "all";
      state.search = "";
      state.sort = "featured";
      $("#menuSearchInput").value = "";
      $("#clearSearchBtn").hidden = true;
      $("#menuSortSelect").value = "featured";
      $$("#categoryTabs .cat-tab").forEach((t) =>
        t.classList.toggle("active", t.dataset.category === "all")
      );
      renderMenu();
    });

    // Product Grid Actions
    $("#productGrid").addEventListener("click", (e) => {
      const quickAdd = e.target.closest("[data-quick-add]");
      if (quickAdd) {
        const p = getProductById(quickAdd.dataset.quickAdd);
        if (p) addToCart(p.id, p.variants[0].id, 1, "");
        return;
      }
      const openBtn = e.target.closest("[data-open-product]");
      if (openBtn) {
        openProductModal(openBtn.dataset.openProduct);
      }
    });

    // Product Modal
    $("#closeProductModalBtn").addEventListener("click", closeProductModal);
    $("#productModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "productModalBackdrop") closeProductModal();
    });
    $("#pmVariantsGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-variant-id]");
      if (!btn) return;
      state.modalVariantId = btn.dataset.variantId;
      renderModalVariants();
      updateModalAddPrice();
    });
    $("#pmQtyMinus").addEventListener("click", () => {
      if (state.modalQty > 1) {
        state.modalQty -= 1;
        $("#pmQtyValue").textContent = String(state.modalQty);
        updateModalAddPrice();
      }
    });
    $("#pmQtyPlus").addEventListener("click", () => {
      state.modalQty += 1;
      $("#pmQtyValue").textContent = String(state.modalQty);
      updateModalAddPrice();
    });
    $("#pmAddToCartBtn").addEventListener("click", () => {
      if (!state.modalProduct) return;
      addToCart(
        state.modalProduct.id,
        state.modalVariantId,
        state.modalQty,
        $("#pmNoteInput").value
      );
      closeProductModal();
    });

    // Cart Drawer
    $("#openCartBtn").addEventListener("click", openCartDrawer);
    $("#mcbOpenCartBtn").addEventListener("click", openCartDrawer);
    $("#closeCartBtn").addEventListener("click", closeCartDrawer);
    $("#cartBackdrop").addEventListener("click", closeCartDrawer);
    $("#cartBrowseBtn").addEventListener("click", () => {
      closeCartDrawer();
      switchView("menu");
    });
    $("#clearCartBtn").addEventListener("click", () => {
      if (window.confirm("Remove all items from your basket?")) clearCart();
    });
    $("#proceedToCheckoutBtn").addEventListener("click", () => {
      closeCartDrawer();
      switchView("checkout");
    });
    $("#editCartFromCheckout").addEventListener("click", openCartDrawer);

    $$("[data-cart-fulfillment]").forEach((btn) =>
      btn.addEventListener("click", () => setFulfillment(btn.dataset.cartFulfillment))
    );
    $$("[data-fulfillment]").forEach((btn) =>
      btn.addEventListener("click", () => setFulfillment(btn.dataset.fulfillment))
    );

    $("#cartItemsContainer").addEventListener("click", (e) => {
      const minus = e.target.closest("[data-qty-minus]");
      const plus = e.target.closest("[data-qty-plus]");
      const remove = e.target.closest("[data-remove-key]");
      if (minus) updateCartQty(minus.dataset.qtyMinus, -1);
      if (plus) updateCartQty(plus.dataset.qtyPlus, 1);
      if (remove) removeCartItem(remove.dataset.removeKey);
    });

    // Promo Codes
    $("#cartApplyPromoBtn").addEventListener("click", () =>
      applyPromoCode($("#cartPromoInput").value, "#cartPromoFeedback")
    );
    $("#checkoutApplyPromoBtn").addEventListener("click", () =>
      applyPromoCode($("#checkoutPromoInput").value, "#checkoutPromoFeedback")
    );
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-remove-promo]")) removePromoCode();
    });

    // Payment Method Switch
    $$(".pay-option").forEach((lbl) =>
      lbl.addEventListener("click", () => {
        state.paymentMethod = lbl.dataset.method;
        clearFormErrors();
        syncPaymentMethodUI();
      })
    );

    // Live Card Preview & Formatting
    $("#cardNumber").addEventListener("input", (e) => {
      e.target.value = formatCardNumber(e.target.value);
      updateVirtualCardPreview();
    });
    $("#cardHolder").addEventListener("input", updateVirtualCardPreview);
    $("#cardExpiry").addEventListener("input", (e) => {
      let digits = e.target.value.replace(/\D/g, "").slice(0, 4);
      if (digits.length >= 3) digits = `${digits.slice(0, 2)}/${digits.slice(2)}`;
      e.target.value = digits;
      updateVirtualCardPreview();
    });
    $("#cardCvv").addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
    });

    // Checkout Submit
    $("#checkoutForm").addEventListener("submit", handleCheckoutSubmit);

    // Orders View Filters
    $("#orderStatusTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".cat-tab");
      if (!tab) return;
      state.orderStatusFilter = tab.dataset.status;
      $$("#orderStatusTabs .cat-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderOrdersView();
    });

    $("#orderSearchInput").addEventListener("input", (e) => {
      state.orderSearch = e.target.value;
      renderOrdersView();
    });

    // Delegated Order Actions (view, reorder, advance, cancel, print)
    document.addEventListener("click", (e) => {
      const viewBtn = e.target.closest("[data-view-order-id]");
      const reorderBtn = e.target.closest("[data-reorder-id]");
      const advBtn = e.target.closest("[data-advance-order]");
      const cancelBtn = e.target.closest("[data-cancel-order]");
      if (viewBtn) openOrderModal(viewBtn.dataset.viewOrderId);
      if (reorderBtn) reorderItems(reorderBtn.dataset.reorderId);
      if (advBtn) advanceOrderStatus(advBtn.dataset.advanceOrder);
      if (cancelBtn) cancelOrder(cancelBtn.dataset.cancelOrder);
      if (e.target.closest("#printReceiptBtn")) window.print();
    });

    $("#closeOrderModalBtn").addEventListener("click", closeOrderModal);
    $("#orderModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "orderModalBackdrop") closeOrderModal();
    });

    // Success Modal
    $("#smViewOrderBtn").addEventListener("click", () => {
      closeSuccessModal();
      switchView("orders");
      if (state.lastCreatedOrderId) {
        openOrderModal(state.lastCreatedOrderId);
      }
    });
    $("#smContinueBtn").addEventListener("click", () => {
      closeSuccessModal();
      switchView("menu");
    });

    // Escape key closes overlays
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!$("#productModalBackdrop").hidden) closeProductModal();
        else if (!$("#orderModalBackdrop").hidden) closeOrderModal();
        else if (!$("#successModalBackdrop").hidden) closeSuccessModal();
        else if ($("#cartDrawer").classList.contains("open")) closeCartDrawer();
      }
    });
  }

  // ---------- Init ----------
  function init() {
    renderMenu();
    renderCartDrawer();
    updateHeaderBadges();
    bindEvents();
  }

  init();
})();
