const CATEGORY_LABELS = {
  tech: "Tech & Gadgets",
  fashion: "Fashion & Wear",
  home: "Home & Living",
  fitness: "Fitness & Sports",
  luxury: "Watches & Luxury",
  subscriptions: "Subscriptions",
};
const CATEGORY_ICONS = { tech: "💻", fashion: "🧥", home: "⌂", fitness: "⚡", luxury: "⌚", subscriptions: "◷" };
const VISUALS = { laptop: "💻", phone: "📱", headphones: "🎧", chair: "🪑", jacket: "🧥", camera: "📷", watch: "⌚", coffee: "☕", treadmill: "⚡" };
const FREQUENCIES = { daily: 365, workdays: 240, weekends: 104, weekly: 52, monthly: 12 };
const CURRENCY_SYMBOLS = { USD: "$", HKD: "HK$", EUR: "€", GBP: "£", JPY: "¥" };

let deferredInstallPrompt = null;
let backgroundRemovalSessionPromise = null;
let backgroundRemovalProgressHandler = null;

const state = {
  data: null,
  selectedCategory: "all",
  statusFilter: "in_service",
  sort: "unit_asc",
  view: "grid",
  search: "",
  tab: "showcase",
  editId: null,
  selectedVisual: "laptop",
  quickReceipt: "",
  imageProcessingToken: 0,
  sim: { name: "Sony WH-1000XM5 Headphones", category: "tech", price: 399, lifespan: 30, frequency: "daily", resale: 35 },
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function uid(prefix = "id") {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function pad(value) { return String(value).padStart(2, "0"); }
function isoDate(value) { const date = value instanceof Date ? value : new Date(value); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
function today() { return isoDate(new Date()); }
function daysBetween(start, end = today()) { const from = new Date(`${start}T00:00:00`); const to = new Date(`${end}T00:00:00`); return Math.max(1, Math.ceil((to - from) / 86400000)); }
function dateLabel(value) { return value ? new Intl.DateTimeFormat("en-HK", { month: "short", day: "numeric", year: "numeric" }).format(new Date(`${value}T00:00:00`)) : "—"; }
function currency() { return state.data?.currency || "USD"; }
function symbol() { return CURRENCY_SYMBOLS[currency()] || currency(); }
function money(value, decimals = 0) { const number = Number(value || 0); return `${number < 0 ? "−" : ""}${symbol()}${new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Math.abs(number))}`; }
function escapeHtml(value) { return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;"); }
function categoryLabel(category) { return CATEGORY_LABELS[category] || "Other"; }
function categoryIcon(category) { return CATEGORY_ICONS[category] || "•"; }
function showToast(message, error = false) { const toast = $("#toast"); toast.textContent = message; toast.classList.toggle("error", error); toast.classList.add("show"); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove("show"), 3400); }
function setupMobileHeaderAutoHide() {
  const header = $(".app-header");
  if (!header) return;
  let lastY = Math.max(0, window.scrollY);
  const updateHeader = () => {
    const y = Math.max(0, window.scrollY);
    if (window.innerWidth > 820 || y < 32) header.classList.remove("mobile-header-hidden");
    else if (y > lastY + 8) header.classList.add("mobile-header-hidden");
    else if (y < lastY - 8) header.classList.remove("mobile-header-hidden");
    lastY = y;
  };
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("resize", updateHeader, { passive: true });
}
function setupPWA() {
  if ("serviceWorker" in navigator) {
    const alreadyControlled = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!alreadyControlled || window.__lumaRefreshingForWorker) return;
      window.__lumaRefreshingForWorker = true;
      window.location.reload();
    });
    navigator.serviceWorker.register("./service-worker.js?v=6", { updateViaCache: "none" }).then((registration) => {
      registration.update().catch(() => {});
      const checkForUpdate = () => { if (document.visibilityState === "visible") registration.update().catch(() => {}); };
      window.addEventListener("pageshow", checkForUpdate);
      document.addEventListener("visibilitychange", checkForUpdate);
    }).catch(() => {});
  }
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); deferredInstallPrompt = event; $("#install-app-btn").classList.remove("hidden"); });
  window.addEventListener("appinstalled", () => { deferredInstallPrompt = null; $("#install-app-btn").classList.add("hidden"); showToast("Luma was added to your home screen."); });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
  if (isIOS && !isStandalone) $("#install-app-btn").classList.remove("hidden");
}
async function installApp() {
  if (!deferredInstallPrompt) { showToast("On iPhone or iPad, tap Share, then Add to Home Screen."); return; }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $("#install-app-btn").classList.add("hidden");
}

function sampleData() {
  const now = new Date();
  const yearsAgo = (years, month, day) => isoDate(new Date(now.getFullYear() - years, month - 1, day));
  return {
    version: 2,
    currency: "USD",
    theme: "light",
    accent: "forest",
    radius: "soft",
    density: "airy",
    glassStrength: 92,
    profileName: "Alex",
    assets: [
      { id: uid("asset"), name: "MacBook Pro 14 M3", category: "tech", price: 2399, purchaseDate: yearsAgo(1, 2, 15), trackingMode: "calendar", uses: 1, target: 2.5, resaleValue: 1300, visual: "laptop", notes: "The daily workstation · AppleCare until 2027", status: "in_service" },
      { id: uid("asset"), name: "Sony WH-1000XM5", category: "tech", price: 399, purchaseDate: yearsAgo(2, 3, 10), trackingMode: "usage", uses: 1014, target: 1, resaleValue: 160, visual: "headphones", notes: "Commute workhorse", status: "in_service" },
      { id: uid("asset"), name: "Herman Miller Aeron", category: "home", price: 1450, purchaseDate: yearsAgo(3, 5, 12), trackingMode: "calendar", uses: 1, target: 1.5, resaleValue: 900, visual: "chair", notes: "Used every workday", status: "in_service" },
      { id: uid("asset"), name: "Foldable Treadmill", category: "fitness", price: 850, purchaseDate: yearsAgo(1, 8, 20), trackingMode: "usage", uses: 14, target: 2, resaleValue: 500, visual: "treadmill", notes: "Be honest about this one", status: "in_service" },
      { id: uid("asset"), name: "Cashmere Coat", category: "fashion", price: 199, purchaseDate: yearsAgo(2, 11, 10), trackingMode: "usage", uses: 63, target: 2, resaleValue: 45, visual: "jacket", notes: "Winter rotation", status: "in_service" },
      { id: uid("asset"), name: "Omega Seamaster", category: "luxury", price: 5200, purchaseDate: yearsAgo(3, 9, 1), trackingMode: "usage", uses: 620, target: 3, resaleValue: 4800, visual: "watch", notes: "Bought pre-owned", status: "in_service" },
      { id: uid("asset"), name: "Dyson Airwrap", category: "home", price: 599, purchaseDate: yearsAgo(2, 1, 15), trackingMode: "usage", uses: 228, target: 1.5, resaleValue: 320, visual: "coffee", notes: "Shared household asset", status: "in_service" },
      { id: uid("asset"), name: "Notion Pro", category: "subscriptions", price: 96, purchaseDate: yearsAgo(0, 1, 8), trackingMode: "calendar", uses: 1, target: 0.5, resaleValue: 0, visual: "laptop", notes: "Annual subscription", status: "in_service" },
      { id: uid("asset"), name: "AirPods Pro 2", category: "tech", price: 249, purchaseDate: yearsAgo(2, 6, 14), trackingMode: "usage", uses: 385, target: 1, resaleValue: 120, visual: "headphones", notes: "Sold after upgrade", status: "sold", soldPrice: 120, soldDate: isoDate(new Date(now.getFullYear(), now.getMonth() - 2, 12)), soldPlatform: "Carousell" },
      { id: uid("asset"), name: "Canon EOS M50", category: "tech", price: 899, purchaseDate: yearsAgo(4, 4, 5), trackingMode: "calendar", uses: 1, target: 2, resaleValue: 420, visual: "camera", notes: "Sold to a friend", status: "sold", soldPrice: 420, soldDate: isoDate(new Date(now.getFullYear(), now.getMonth() - 5, 21)), soldPlatform: "Friend" },
    ],
    wishlist: [],
    expenses: [], budgets: {}, recurring: [], goals: [],
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem("iasset-workspace-v1");
    if (raw) {
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.assets)) {
        const migrated = { ...sampleData(), ...data, assets: data.assets, wishlist: data.wishlist || [], expenses: data.expenses || [], budgets: data.budgets || {}, recurring: data.recurring || [], goals: data.goals || [] };
        if (Number(data.version || 1) < 2) migrated.theme = "light";
        migrated.version = 2;
        return migrated;
      }
    }
  } catch (_) { /* fall back to sample data */ }
  return sampleData();
}
function persist() { localStorage.setItem("iasset-workspace-v1", JSON.stringify(state.data)); }
function applyGlassMaterial() {
  const raw = Number(state.previewGlassStrength ?? state.data?.glassStrength ?? 92);
  const strength = Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 82));
  const root = document.documentElement;
  root.style.setProperty("--glass-blur", `${Math.round(strength * 0.34)}px`);
  root.style.setProperty("--glass-alpha", (0.96 - strength * 0.0037).toFixed(3));
  root.style.setProperty("--glass-header-alpha", (0.98 - strength * 0.0015).toFixed(3));
  root.style.setProperty("--glass-saturation", `${Math.round(100 + strength * 0.85)}%`);
  root.dataset.glassStrength = String(strength);
  const slider = $("#glass-strength-slider");
  if (slider && document.activeElement !== slider) slider.value = strength;
  const label = $("#glass-strength-value");
  if (label) label.textContent = strength < 15 ? "Mostly solid" : strength < 45 ? "Soft glass" : strength < 75 ? "Liquid glass" : "Full glass";
}
function applyTheme() {
  document.body.classList.toggle("dark-theme", state.data.theme === "dark");
  document.documentElement.dataset.accent = state.data.accent || "forest";
  document.documentElement.dataset.radius = state.data.radius || "soft";
  document.documentElement.dataset.density = state.data.density || "airy";
  applyGlassMaterial();
  $("#theme-toggle").innerHTML = state.data.theme === "light" ? "☾" : "☼";
}
function renderPersonalTagline() {
  const name = String(state.data.profileName || "").trim();
  const label = /assets|collection|workspace/i.test(name) ? name : `${name}'s asset view`;
  $("#personal-tagline").textContent = name ? `${label} · Private by default` : "Your belongings, in view.";
}
function syncPersonalizeControls() {
  state.previewGlassStrength = null;
  const accent = state.data.accent || "forest";
  const theme = state.data.theme || "light";
  const radius = state.data.radius || "soft";
  const density = state.data.density || "airy";
  $("#personal-name").value = state.data.profileName || "";
  $("#personal-accent").value = accent;
  $("#personal-theme").value = theme;
  $("#personal-radius").value = radius;
  $("#personal-density").value = density;
  $("#glass-strength-slider").value = state.data.glassStrength ?? 92;
  applyGlassMaterial();
  $$("[data-accent-choice]").forEach((button) => button.classList.toggle("active", button.dataset.accentChoice === accent));
  $$("[data-theme-choice]").forEach((button) => button.classList.toggle("active", button.dataset.themeChoice === theme));
  $$("[data-radius-choice]").forEach((button) => button.classList.toggle("active", button.dataset.radiusChoice === radius));
  $$("[data-density-choice]").forEach((button) => button.classList.toggle("active", button.dataset.densityChoice === density));
  $("#accent-preview-label").textContent = ({ forest: "Forest", coral: "Terracotta", ocean: "Ocean", plum: "Plum", gold: "Ochre" })[accent] || "Forest";
  $("#theme-preview-label").textContent = theme === "dark" ? "Night garden" : "Light";
  $("#radius-preview-label").textContent = ({ soft: "Soft", sharp: "Clean", pill: "Playful" })[radius] || "Soft";
  $("#density-preview-label").textContent = density === "compact" ? "Compact" : "Airy";
}
function assetDays(asset) { return daysBetween(asset.purchaseDate, asset.status === "sold" ? asset.soldDate : today()); }
function netCost(asset) { return Math.max(0, Number(asset.price || 0) - Number(asset.status === "sold" ? asset.soldPrice ?? asset.resaleValue ?? 0 : asset.resaleValue || 0)); }
function dailyAmortization(asset) { return netCost(asset) / assetDays(asset); }
function unitCost(asset) { return asset.trackingMode === "usage" ? netCost(asset) / Math.max(1, Number(asset.uses || 1)) : dailyAmortization(asset); }
function unitLabel(asset) { return asset.trackingMode === "usage" ? "use" : "day"; }
function targetProgress(asset) { const cost = unitCost(asset); return cost <= 0 ? 100 : Math.min(100, Number(asset.target || 1) / cost * 100); }
function activeAssets() { return state.data.assets.filter((asset) => asset.status === "in_service"); }
function soldAssets() { return state.data.assets.filter((asset) => asset.status === "sold"); }

function renderCurrencyLabels() { $$(".curr-symbol").forEach((element) => { element.textContent = symbol(); }); }
function renderKpis() {
  const active = activeAssets(); const sold = soldAssets(); const purchase = active.reduce((sum, asset) => sum + Number(asset.price || 0), 0); const resale = active.reduce((sum, asset) => sum + Number(asset.resaleValue || 0), 0); const daily = active.reduce((sum, asset) => sum + dailyAmortization(asset), 0); const retention = purchase ? resale / purchase * 100 : 0;
  $("#kpi-active-count").textContent = `${active.length} ${active.length === 1 ? "item" : "items"}`; $("#showcase-counter").textContent = active.length; if($("#screen-asset-count")) $("#screen-asset-count").textContent = `${active.length} active ${active.length === 1 ? "asset" : "assets"}`; $("#resale-counter").textContent = sold.length; $("#kpi-net-worth").textContent = money(resale); $("#kpi-depreciation-pill").textContent = `Retention ${Math.round(retention)}%`; $("#kpi-daily-cost").textContent = money(daily, 2); $("#kpi-monthly-burn").textContent = `≈ ${money(daily * 30)} / mo`;
  const best = [...active].sort((a, b) => unitCost(a) - unitCost(b))[0]; const worst = [...active].sort((a, b) => unitCost(b) - unitCost(a))[0];
  if (best) { $("#hero-item-name").textContent = best.name; $("#hero-item-meta").textContent = `${best.trackingMode === "usage" ? best.uses.toLocaleString() + " uses logged" : assetDays(best).toLocaleString() + " days in service"}`; $("#hero-item-cost").textContent = `${money(unitCost(best), 2)} / ${unitLabel(best)}`; } else { $("#hero-item-name").textContent = "—"; $("#hero-item-meta").textContent = "Add an asset to begin"; $("#hero-item-cost").textContent = "—"; }
  if (worst) { $("#trap-item-name").textContent = worst.name; $("#trap-item-meta").textContent = `${worst.trackingMode === "usage" ? worst.uses.toLocaleString() + " uses logged" : assetDays(worst).toLocaleString() + " days in service"}`; $("#trap-item-cost").textContent = `${money(unitCost(worst), 2)} / ${unitLabel(worst)}`; } else { $("#trap-item-name").textContent = "—"; $("#trap-item-meta").textContent = "No high-cost items yet"; $("#trap-item-cost").textContent = "—"; }
}

function assetVisualMarkup(asset, small = false) { return asset.customImage ? `<img src="${escapeHtml(asset.customImage)}" alt="${escapeHtml(asset.name || "Asset photo")}" class="asset-custom-image ${small ? "small" : ""}">` : `<span class="asset-emoji ${small ? "small" : ""}">${VISUALS[asset.visual] || "◈"}</span>`; }
function statusLabel(status) { return status === "in_service" ? "In service" : status === "sold" ? "Sold" : "Retired"; }
function statusClass(status) { return status === "in_service" ? "" : status; }
function assetCard(asset) {
  const cost = unitCost(asset); const progress = targetProgress(asset); const targetMet = progress >= 100; const actionUse = asset.trackingMode === "usage" && asset.status === "in_service";
  return `<article class="asset-card"><div class="asset-visual"><span class="asset-category-pill">${categoryIcon(asset.category)} ${escapeHtml(categoryLabel(asset.category))}</span><span class="asset-status-pill ${statusClass(asset.status)}">${statusLabel(asset.status)}</span>${assetVisualMarkup(asset)}</div><div class="asset-body"><div class="asset-name-line"><h3 class="asset-name" title="${escapeHtml(asset.name)}">${escapeHtml(asset.name)}</h3><button class="asset-menu" data-edit-id="${asset.id}" type="button" aria-label="Edit asset">···</button></div><p class="asset-note" title="${escapeHtml(asset.notes || "")}">${escapeHtml(asset.notes || "No notes added")}</p><div class="asset-metric-grid"><div class="asset-metric"><span>True cost / ${unitLabel(asset)}</span><strong class="${targetMet ? "text-green" : ""}">${money(cost, 2)}</strong></div><div class="asset-metric"><span>${asset.trackingMode === "usage" ? "Uses logged" : "In service"}</span><strong>${asset.trackingMode === "usage" ? Number(asset.uses || 0).toLocaleString() : assetDays(asset).toLocaleString() + "d"}</strong></div></div><div class="asset-progress"><div class="asset-progress-top"><span>Target ${money(asset.target, 2)} / ${unitLabel(asset)}</span><strong>${targetMet ? "Target met" : `${Math.round(progress)}%`}</strong></div><div class="progress-track ${targetMet ? "met" : ""}"><span style="width:${progress}%"></span></div></div><div class="asset-actions">${actionUse ? `<button class="use-btn" data-use-id="${asset.id}" type="button">＋1 use</button>` : ""}${asset.status === "sold" ? `<button data-show-resale type="button">View resale</button>` : `<button data-resale-id="${asset.id}" type="button">Sell</button><button data-toggle-status="${asset.id}" type="button">${asset.status === "retired" ? "Reactivate" : "Retire"}</button>`}<button data-delete-id="${asset.id}" type="button">Remove</button></div></div></article>`;
}
function tableRow(asset) {
  const cost = unitCost(asset); const progress = targetProgress(asset); return `<tr><td><div class="table-item"><span class="table-item-visual">${assetVisualMarkup(asset, true)}</span><span><strong>${escapeHtml(asset.name)}</strong><small>${categoryIcon(asset.category)} ${escapeHtml(categoryLabel(asset.category))}</small></span></div></td><td><span class="table-status ${statusClass(asset.status)}">${statusLabel(asset.status)}</span></td><td>${money(asset.price)}</td><td>${asset.trackingMode === "usage" ? Number(asset.uses || 0).toLocaleString() + " uses" : assetDays(asset).toLocaleString() + " days"}</td><td><strong class="${progress >= 100 ? "text-green" : ""}">${money(cost, 2)} / ${unitLabel(asset)}</strong></td><td>${Math.round(progress)}%</td><td>${money(asset.status === "sold" ? asset.soldPrice : asset.resaleValue)}</td><td><div class="table-actions"><button data-edit-id="${asset.id}" type="button">Edit</button>${asset.status !== "sold" ? `<button data-resale-id="${asset.id}" class="danger" type="button">Sell</button><button data-toggle-status="${asset.id}" type="button">${asset.status === "retired" ? "Reactivate" : "Retire"}</button>` : ""}</div></td></tr>`;
}
function filteredAssets() {
  let items = state.data.assets.filter((asset) => {
    const query = state.search.toLowerCase(); const matchesSearch = !query || [asset.name, asset.notes, categoryLabel(asset.category)].join(" ").toLowerCase().includes(query); const matchesCat = state.selectedCategory === "all" || asset.category === state.selectedCategory; const matchesStatus = state.statusFilter === "all" || asset.status === state.statusFilter; return matchesSearch && matchesCat && matchesStatus;
  });
  const sorters = { unit_asc: (a, b) => unitCost(a) - unitCost(b), unit_desc: (a, b) => unitCost(b) - unitCost(a), price_desc: (a, b) => b.price - a.price, days_desc: (a, b) => assetDays(b) - assetDays(a), target_desc: (a, b) => targetProgress(b) - targetProgress(a) }; items.sort(sorters[state.sort] || sorters.unit_asc); return items;
}
function renderInventory() {
  const items = filteredAssets(); const grid = $("#assets-grid-container"); const table = $("#assets-table-container"); const empty = $("#assets-empty-state"); grid.classList.toggle("hidden", state.view !== "grid" || !items.length); table.classList.toggle("hidden", state.view !== "list" || !items.length); empty.classList.toggle("hidden", items.length > 0); if (state.view === "grid") grid.innerHTML = items.map(assetCard).join(""); else $("#assets-table-body").innerHTML = items.map(tableRow).join(""); $$(".chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.category === state.selectedCategory)); $$(".view-btn").forEach((button) => button.classList.toggle("active", (button.id === "view-grid-btn" && state.view === "grid") || (button.id === "view-list-btn" && state.view === "list"))); $("#search-clear-btn").classList.toggle("hidden", !state.search); renderFilterCount();
}
function renderFilterCount() { const count = (state.selectedCategory !== "all" ? 1 : 0) + (state.statusFilter !== "in_service" ? 1 : 0); const node = $("#filter-count"); if (node) { node.textContent = count; node.classList.toggle("hidden", count === 0); } }

function renderRankings() {
  const active = activeAssets(); const best = [...active].sort((a, b) => unitCost(a) - unitCost(b)).slice(0, 5); const worst = [...active].sort((a, b) => unitCost(b) - unitCost(a)).slice(0, 5); const row = (asset, index) => `<div class="leaderboard-row"><span class="leaderboard-rank">0${index + 1}</span><span class="leaderboard-visual">${assetVisualMarkup(asset, true)}</span><span class="leaderboard-copy"><strong>${escapeHtml(asset.name)}</strong><small>${asset.trackingMode === "usage" ? Number(asset.uses || 0).toLocaleString() + " uses" : assetDays(asset).toLocaleString() + " days"}</small></span><strong class="leaderboard-cost ${index === 0 ? "text-green" : ""}">${money(unitCost(asset), 2)} / ${unitLabel(asset)}</strong></div>`; $("#leaderboard-best").innerHTML = best.length ? best.map(row).join("") : `<div class="no-data">Add an active asset.</div>`; $("#leaderboard-worst").innerHTML = worst.length ? worst.map(row).join("") : `<div class="no-data">Add an active asset.</div>`;
  const groups = {}; active.forEach((asset) => { groups[asset.category] ||= { value: 0, burn: 0 }; groups[asset.category].value += Number(asset.price || 0); groups[asset.category].burn += dailyAmortization(asset); }); const entries = Object.entries(groups).sort((a, b) => b[1].value - a[1].value); const max = Math.max(1, ...entries.map(([, value]) => value.value)); const totalValue = active.reduce((sum, asset) => sum + Number(asset.price || 0), 0); $("#category-summary-stats").innerHTML = `<span><strong>${money(totalValue)}</strong> invested</span><span><strong>${money(active.reduce((sum, asset) => sum + dailyAmortization(asset), 0), 2)}</strong> daily burn</span>`; $("#category-bars-container").innerHTML = entries.length ? entries.map(([category, value]) => `<div class="breakdown-row"><div class="breakdown-label">${categoryIcon(category)} ${escapeHtml(categoryLabel(category))}<small>${money(value.burn, 2)} / day burn</small></div><div class="breakdown-bar"><span style="width:${value.value / max * 100}%"></span></div><div class="breakdown-values"><strong>${money(value.value)}</strong>${Math.round(value.value / Math.max(1, totalValue) * 100)}% of buy value</div></div>`).join("") : `<div class="no-data">Add an active asset to see category distribution.</div>`;
}

function renderResale() {
  const sold = soldAssets(); const recovered = sold.reduce((sum, asset) => sum + Number(asset.soldPrice || 0), 0); const bought = sold.reduce((sum, asset) => sum + Number(asset.price || 0), 0); const totalDays = sold.reduce((sum, asset) => sum + assetDays(asset), 0); $("#resale-total-recovered").textContent = money(recovered); $("#resale-total-bought").textContent = money(bought); $("#resale-net-cost").textContent = money(Math.max(0, bought - recovered)); $("#resale-avg-cpu").textContent = money(totalDays ? (bought - recovered) / totalDays : 0, 2); $("#resale-days-summary").textContent = `Across ${totalDays.toLocaleString()} days owned`; $("#resale-table-body").innerHTML = sold.length ? sold.map((asset) => `<tr><td><div class="table-item"><span class="table-item-visual">${assetVisualMarkup(asset, true)}</span><span><strong>${escapeHtml(asset.name)}</strong><small>${categoryIcon(asset.category)} ${escapeHtml(categoryLabel(asset.category))}</small></span></div></td><td>${money(asset.price)}</td><td class="text-green">${money(asset.soldPrice)}</td><td>${money(Math.max(0, asset.price - asset.soldPrice))}</td><td>${assetDays(asset).toLocaleString()}</td><td>${money((asset.price - asset.soldPrice) / assetDays(asset), 2)}</td><td>${escapeHtml(asset.soldPlatform || "Private sale")}</td><td><button class="table-actions" data-edit-id="${asset.id}" type="button">Edit</button></td></tr>`).join("") : `<tr><td colspan="8"><div class="no-data">No resale records yet. Sell an asset to see realized P&amp;L here.</div></td></tr>`;
}

function updateSimulator() {
  state.sim.name = $("#sim-item-name").value; state.sim.category = $("#sim-category").value; state.sim.price = Number($("#sim-price").value || 0); state.sim.lifespan = Number($("#sim-lifespan").value || 1); state.sim.frequency = $("#sim-frequency").value; state.sim.resale = Number($("#sim-resale").value || 0); const days = Math.max(30, Math.round(state.sim.lifespan * 30.4)); const years = state.sim.lifespan / 12; const expectedUses = Math.max(1, Math.round(FREQUENCIES[state.sim.frequency] * years)); const recovered = state.sim.price * state.sim.resale / 100; const net = Math.max(0, state.sim.price - recovered); const daily = net / days; const perUse = net / expectedUses; const grade = perUse <= .5 ? "S" : perUse <= 1.5 ? "A" : perUse <= 4 ? "B" : perUse <= 10 ? "C" : "D"; const headlines = { S: "S-tier daily workhorse", A: "A-tier sensible buy", B: "B-tier depends on usage", C: "C-tier caution", D: "D-tier likely dust" }; const advice = { S: "Green light — this is a utility asset.", A: "Good value if you actually keep the habit.", B: "Set a reminder to make the usage real.", C: "Try renting, borrowing, or waiting first.", D: "Skip it unless your usage estimate changes." };
  $("#sim-lifespan-val").textContent = years < 1 ? `${Math.round(state.sim.lifespan)} months` : `${years % 1 === 0 ? years.toFixed(0) : years.toFixed(1)} years`; $("#sim-lifespan-days").textContent = `${days.toLocaleString()} days`; $("#sim-resale-val").textContent = `${state.sim.resale}%`; $("#sim-resale-cash").textContent = `≈ ${money(recovered)} recovered`; $("#verdict-grade").textContent = grade; $("#verdict-headline").textContent = headlines[grade]; $("#verdict-sub").textContent = `${money(perUse, 2)} per use over ${expectedUses.toLocaleString()} expected uses.`; $("#verdict-daily-cost").innerHTML = `${money(daily, 2)} <small>/ day</small>`; $("#verdict-use-cost").innerHTML = `${money(perUse, 2)} <small>/ use</small>`; $("#verdict-total-uses").textContent = `Based on ${expectedUses.toLocaleString()} uses`; $("#verdict-coffee-comp").innerHTML = `Costs <strong>${Math.round(daily / 5 * 100)}%</strong> of a ${money(5)} coffee per day.`; $("#verdict-breakeven-comp").innerHTML = `Reaches a ${money(1)}/use threshold after <strong>${Math.ceil(net).toLocaleString()} uses</strong>.`; $("#verdict-advice-comp").innerHTML = `<b>Recommendation:</b> ${advice[grade]}`; $("#verdict-badge-box").style.background = grade === "D" ? "var(--red-soft)" : grade === "C" ? "var(--amber-soft)" : "var(--green-soft)"; $("#verdict-grade").style.background = grade === "D" ? "var(--red)" : grade === "C" ? "var(--amber)" : "var(--green)"; $("#wishlist-count").textContent = `${state.data.wishlist.length} wishlist ${state.data.wishlist.length === 1 ? "item" : "items"}`;
}

function renderWishlist() {
  const target = $("#wishlist-items");
  if (!target) return;
  const items = state.data.wishlist || [];
  target.innerHTML = items.length ? `<div class="wishlist-list-label">Saved for later</div>${items.slice(-4).reverse().map((item) => `<div class="wishlist-row"><span>${categoryIcon(item.category)}</span><span><b>${escapeHtml(item.name)}</b><small>${money(item.price)} · ${item.resale}% resale estimate</small></span><button data-wishlist-add="${item.id}" type="button">Add</button><button data-wishlist-delete="${item.id}" type="button" aria-label="Remove wishlist item">×</button></div>`).join("")}` : "";
}
function currentBudgetMonth() { return $("#budget-month")?.value || today().slice(0, 7); }
function renderSpendingTrend(selectedMonth) {
  const chart = $("#spending-trend-chart");
  const summary = $("#spending-trend-summary");
  if (!chart || !summary) return;
  const [year, month] = selectedMonth.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (5 - index), 1));
    return { key: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`, label: new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(date) };
  });
  const totals = months.map(({ key }) => (state.data.expenses || []).reduce((sum, expense) => sum + ((expense.date || "").slice(0, 7) === key ? Number(expense.amount || 0) : 0), 0));
  const max = Math.max(1, ...totals);
  const selectedIndex = months.findIndex(item => item.key === selectedMonth);
  const previousTotal = selectedIndex > 0 ? totals[selectedIndex - 1] : null;
  if (previousTotal === null) summary.textContent = "No previous month in view";
  else if (previousTotal === 0 && totals[selectedIndex] === 0) summary.textContent = "No spend logged in either month";
  else if (previousTotal === 0) summary.textContent = "Spending started this month";
  else {
    const change = ((totals[selectedIndex] - previousTotal) / previousTotal) * 100;
    const direction = change > 0 ? "up" : change < 0 ? "down" : "unchanged";
    summary.innerHTML = `<strong class="${change > 0 ? "trend-up" : change < 0 ? "trend-down" : ""}">${direction === "unchanged" ? "No change" : `${Math.abs(Math.round(change))}% ${direction}`}</strong><span>vs previous month</span>`;
  }
  chart.setAttribute("aria-label", `Monthly spending for ${months.map((item, index) => `${item.label}: ${money(totals[index])}`).join(", ")}`);
  chart.innerHTML = months.map(({ key, label }, index) => {
    const height = totals[index] ? Math.max(5, totals[index] / max * 100) : 3;
    const isSelected = key === selectedMonth;
    return `<button class="trend-month${isSelected ? " selected" : ""}" type="button" data-trend-month="${key}" aria-pressed="${isSelected}" aria-label="${label} ${money(totals[index])}; select month"><span class="trend-value">${money(totals[index])}</span><span class="trend-track"><span class="trend-bar" style="height:${height}%"></span></span><span class="trend-label">${label}</span></button>`;
  }).join("");
}

function renderMoneyPlan() {
  if (!$("#budget-month")) return;
  if (!$("#budget-month").value) $("#budget-month").value = today().slice(0, 7);
  const month = currentBudgetMonth(); const expenses = state.data.expenses || []; const selected = expenses.filter((item) => (item.date || "").slice(0, 7) === month);
  const spent = selected.reduce((sum, item) => sum + Number(item.amount || 0), 0); const totalBudget = Object.values(state.data.budgets || {}).reduce((sum, amount) => sum + Number(amount || 0), 0);
  $("#budget-spent").textContent = money(spent); $("#budget-remaining").textContent = money(totalBudget - spent); $("#budget-remaining").classList.toggle("text-red", totalBudget > 0 && spent > totalBudget); $("#budget-limit-label").textContent = totalBudget ? `${money(totalBudget)} total category limits` : "Set category limits below";
  renderSpendingTrend(month);
  $("#expense-count").textContent = selected.length; const monthly = (state.data.recurring || []).reduce((sum, bill) => sum + Number(bill.amount || 0) * (bill.frequency === "weekly" ? 4.33 : bill.frequency === "yearly" ? 1 / 12 : 1), 0); $("#recurring-total").textContent = money(monthly);
  const cats = {}; selected.forEach((item) => { cats[item.category] = (cats[item.category] || 0) + Number(item.amount || 0); });
  $("#budget-category-list").innerHTML = Object.entries(state.data.budgets || {}).filter(([, limit]) => Number(limit) > 0).map(([cat, limit]) => { const amount = cats[cat] || 0; const pct = Math.min(100, amount / limit * 100); const over = amount > limit; const status = over ? `${money(amount - limit)} over limit` : `${money(limit - amount)} remaining`; return `<div class="leaderboard-row"><span class="leaderboard-copy"><strong>${escapeHtml(cat)}</strong><small>${money(amount)} of ${money(limit)} · ${Math.round(amount / limit * 100)}% · ${status}</small><span class="breakdown-bar" role="progressbar" aria-label="${escapeHtml(cat)} budget used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(amount / limit * 100))}"><span style="width:${pct}%;background:${over ? 'var(--red)' : ''}"></span></span></span><button type="button" data-budget-edit="${escapeHtml(cat)}">Edit</button><button type="button" data-budget-delete="${escapeHtml(cat)}" aria-label="Remove limit">×</button></div>`; }).join("") || `<div class="no-data">No category limits yet. Add a limit to make a monthly plan.</div>`;
  const max = Math.max(1, ...Object.values(cats)); $("#expense-category-bars").innerHTML = Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([cat,value]) => `<div class="breakdown-row"><div class="breakdown-label"><span class="breakdown-category-name">${escapeHtml(cat)}</span><small>${money(value)} spent</small></div><div class="breakdown-bar"><span style="width:${value/max*100}%"></span></div><div class="breakdown-values"><strong>${money(value)}</strong></div></div>`).join("") || `<div class="no-data">Category spending appears here after you log expenses.</div>`;
  const expenseQuery = $("#expense-search")?.value.trim().toLowerCase() || ""; const expenseCategory = $("#expense-category-filter")?.value || "all";
  const visibleExpenses = selected.filter(item => (!expenseQuery || `${item.name} ${item.note || ""} ${item.category}`.toLowerCase().includes(expenseQuery)) && (expenseCategory === "all" || item.category === expenseCategory));
  $("#expense-table-body").innerHTML = visibleExpenses.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(item=>`<tr><td><strong>${escapeHtml(item.name)}</strong>${item.note?`<small>${escapeHtml(item.note)}</small>`:""}${item.receiptImage?`<button class="receipt-inline-link" type="button" data-receipt-id="${escapeHtml(item.id)}">▧ View receipt</button>`:""}</td><td>${escapeHtml(item.category)}</td><td>${dateLabel(item.date)}</td><td>${money(item.amount)}</td><td class="expense-row-actions"><button type="button" data-expense-edit="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.name)}">Edit</button><button type="button" data-expense-delete="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}">×</button></td></tr>`).join("") || `<tr><td colspan="5"><div class="no-data">${selected.length ? "No expenses match these filters." : "No expenses logged for this month."}</div></td></tr>`;
  fitBudgetCategoryLabels();
  $("#recurring-list").innerHTML = (state.data.recurring || []).map(bill=>`<div class="leaderboard-row"><span class="leaderboard-copy"><strong>${escapeHtml(bill.name)}</strong><small>${escapeHtml(bill.frequency)} · next ${dateLabel(bill.nextDate)}</small></span><strong>${money(bill.amount)}</strong><button type="button" data-bill-paid="${bill.id}">Paid</button><button type="button" data-bill-delete="${bill.id}" aria-label="Remove bill">×</button></div>`).join("") || `<div class="no-data">No recurring bills tracked yet.</div>`;
  $("#savings-goals").innerHTML = (state.data.goals || []).map(goal=>{const pct=Math.min(100,Number(goal.saved||0)/Number(goal.target||1)*100);return `<div class="leaderboard-row"><span class="leaderboard-copy"><strong>${escapeHtml(goal.name)}</strong><small>${money(goal.saved)} saved of ${money(goal.target)} (${Math.round(pct)}%)</small><span class="breakdown-bar"><span style="width:${pct}%"></span></span></span><button type="button" data-goal-add="${goal.id}">＋ Add</button><button type="button" data-goal-delete="${goal.id}" aria-label="Delete goal">×</button></div>`;}).join("") || `<div class="no-data">Create a goal to track what you are saving for.</div>`;
}
function renderAll() { applyTheme(); if($("#mobile-currency-select")) $("#mobile-currency-select").value=state.data.currency; renderPersonalTagline(); renderCurrencyLabels(); renderKpis(); renderInventory(); renderRankings(); renderResale(); updateSimulator(); renderWishlist(); renderMoneyPlan(); }

function openModal(id) { $(`#${id}-modal`).classList.remove("hidden"); }
function closeModals() { $$(".modal-backdrop").forEach((modal) => modal.classList.add("hidden")); state.editId = null; state.imageProcessingToken += 1; if($("#save-asset-btn")) $("#save-asset-btn").disabled = false; state.previewGlassStrength = null; if(state.data) applyGlassMaterial(); }
function setTrackingMode(mode) { $$(".mode-pill").forEach((pill) => pill.classList.toggle("active", pill.querySelector("input")?.value === mode)); $("#usage-counter-row").classList.toggle("hidden", mode !== "usage"); $("#mode-help-text").textContent = mode === "usage" ? "Ideal for clothing, tools, fitness equipment, and anything you count." : "Ideal for tech, furniture, subscriptions, and continuously used items."; }
function updateAssetImagePreview(value) { const wrap=$("#asset-image-preview");const image=$("#asset-image-preview-img");if(!wrap||!image)return; if(value){image.src=value;wrap.classList.remove("hidden");}else{image.removeAttribute("src");wrap.classList.add("hidden");} }
const BACKGROUND_MODEL_URL = "https://cdn.jsdelivr.net/npm/@planby-tech/rmbg-webgpu@0.2.1/models/u2netp.onnx";
function prefersWasmBackgroundRemoval() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
async function removeAssetBackground(file, onProgress) {
  backgroundRemovalProgressHandler = onProgress;
  backgroundRemovalSessionPromise ||= (async () => {
    const module = await import("https://esm.sh/@planby-tech/rmbg-webgpu@0.2.1?bundle");
    return module.RmbgSession.create({
      model: "u2netp",
      modelUrl: BACKGROUND_MODEL_URL,
      // iOS Safari can advertise WebGPU while failing to initialize this model; WASM is more reliable there.
      executionProviders: prefersWasmBackgroundRemoval() ? ["wasm"] : ["webgpu", "wasm"],
      // This is a static site, so explicitly locate ONNX Runtime's external WASM assets.
      wasmPaths: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.27.0/dist/",
    });
  })().catch(error => {
    backgroundRemovalSessionPromise = null;
    throw error;
  });
  const session = await backgroundRemovalSessionPromise;
  backgroundRemovalProgressHandler?.(0, 0);
  return (await session.remove(file, { backgroundColor: null })).outputBlob;
}
function imageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not open the processed image.")); };
    image.src = url;
  });
}
async function prepareAssetImageData(blob, preserveTransparency = true) {
  const image = await imageFromBlob(blob);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("Image processing is not available in this browser.");
  const maxDataLength = 450_000;
  let data = "";
  // iOS Safari may not encode WebP; its PNG fallback can be much larger than
  // the original. Retry progressively smaller dimensions instead of rejecting
  // an otherwise valid photo at the first size.
  for (const maxDimension of [1200, 1000, 850, 720, 600, 500, 420, 350]) {
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!preserveTransparency) { context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (preserveTransparency) {
      data = canvas.toDataURL("image/webp", .78);
      if (!data.startsWith("data:image/webp")) data = canvas.toDataURL("image/png");
    } else {
      for (const quality of [.78, .64, .5, .38]) {
        data = canvas.toDataURL("image/jpeg", quality);
        if (data.length <= maxDataLength) break;
      }
    }
    if (data.length <= maxDataLength) break;
  }
  if (data.length > maxDataLength) throw new Error("This photo could not be reduced enough for local storage. Try a smaller or simpler image.");
  const stored = (state.data?.assets || []).filter(asset => asset.id !== state.editId && String(asset.customImage || "").startsWith("data:image/")).reduce((sum, asset) => sum + asset.customImage.length, 0);
  if (stored + data.length > 1_500_000) throw new Error("Local photo storage is nearly full. Remove another asset photo or choose a smaller image.");
  return data;
}
async function handleAssetImageFile(file) {
  if (!file) return;
  const token = ++state.imageProcessingToken;
  $("#save-asset-btn").disabled = false;
  const error = $("#asset-error");
  const help = $("#image-upload-help");
  if (!file.type.startsWith("image/")) { error.textContent = "Choose an image file such as a JPEG or PNG photo."; return; }
  if (file.size > 12 * 1024 * 1024) { error.textContent = "This photo is larger than 12 MB. Choose a smaller image."; return; }
  $("#save-asset-btn").disabled = true;
  error.textContent = "";
  help.textContent = "Removing background on this device… First use downloads the model and local runtime assets.";
  try {
    const foreground = await removeAssetBackground(file, (current, total) => {
      if (token !== state.imageProcessingToken || !help) return;
      if (total > 0) help.textContent = `Downloading local model… ${Math.min(99, Math.round(current / total * 100))}%`;
      else help.textContent = "Loading the local model and removing the background…";
    });
    if (token !== state.imageProcessingToken) return;
    const data = await prepareAssetImageData(foreground, true);
    if (token !== state.imageProcessingToken) return;
    $("#form-custom-image").value = data;
    updateAssetImagePreview(data);
    help.textContent = "Background removed locally. The photo stays on this device.";
    error.textContent = "";
    showToast("Background removed.");
  } catch (processingError) {
    if (token !== state.imageProcessingToken) return;
    console.error("Background removal failed", processingError);
    try {
      const originalData = await prepareAssetImageData(file, false);
      if (token !== state.imageProcessingToken) return;
      $("#form-custom-image").value = originalData;
      updateAssetImagePreview(originalData);
      const reason = processingError instanceof Error ? processingError.message : String(processingError || "Unknown processing error");
      error.textContent = `Background removal failed: ${reason.slice(0, 180)}. The original photo is ready to save instead.`;
      help.textContent = "Original photo kept on this device; background was not removed.";
    } catch (fallbackError) {
      if (token !== state.imageProcessingToken) return;
      error.textContent = fallbackError.message || processingError.message || "Could not prepare this photo.";
      help.textContent = "Item photos are processed on this device; no image is sent to a removal service.";
    }
  } finally {
    if (token === state.imageProcessingToken) $("#save-asset-btn").disabled = false;
  }
}
function openAssetModal(asset = null, prefill = {}) { state.editId = asset?.id || null; state.selectedVisual = asset?.visual || prefill.visual || "laptop"; $("#modal-asset-title").textContent = asset ? "Edit asset" : "Log new asset"; $("#form-name").value = asset?.name || prefill.name || ""; $("#form-category").value = asset?.category || prefill.category || "tech"; $("#form-price").value = asset?.price ?? prefill.price ?? ""; $("#form-date").value = asset?.purchaseDate || prefill.purchaseDate || today(); $("#form-status").value = asset?.status || prefill.status || "in_service"; $("#form-target").value = asset?.target ?? prefill.target ?? 1; $("#form-resale").value = asset?.resaleValue ?? prefill.resaleValue ?? 0; $("#form-uses-count").value = asset?.uses ?? prefill.uses ?? 1; $("#form-custom-image").value = asset?.customImage || prefill.customImage || ""; $("#form-image-file").value = ""; updateAssetImagePreview(asset?.customImage || prefill.customImage || ""); $("#form-notes").value = asset?.notes || prefill.notes || ""; const mode = asset?.trackingMode || prefill.trackingMode || "calendar"; const radio = document.querySelector(`#asset-form input[value="${mode}"]`); if (radio) radio.checked = true; $$(".preset-thumb").forEach((button) => button.classList.toggle("active", button.dataset.img === state.selectedVisual)); setTrackingMode(mode); $("#asset-error").textContent = ""; openModal("asset"); }
function saveAsset(event) { event.preventDefault(); const get = (id) => $(id).value; const name = get("#form-name").trim(); const price = Number(get("#form-price")); const date = get("#form-date"); const target = Number(get("#form-target")); const customImage = get("#form-custom-image").trim(); if (!name || !price || !date || !target) { $("#asset-error").textContent = "Add a name, price, purchase date, and target goal."; return; } if (customImage) { const localPhoto = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(customImage); if (!localPhoto) { try { const parsed = new URL(customImage); if (parsed.protocol !== "https:") throw new Error("invalid"); } catch (_) { $("#asset-error").textContent = "Use a valid HTTPS image URL, or choose a photo from your device."; return; } } } const mode = document.querySelector('input[name="tracking-mode"]:checked')?.value || "calendar"; const existing = state.data.assets.find((asset) => asset.id === state.editId); const status = get("#form-status") || existing?.status || "in_service"; const resaleValue = Math.max(0, Number(get("#form-resale")) || 0); const next = { id: state.editId || uid("asset"), name, category: get("#form-category"), price, purchaseDate: date, trackingMode: mode, uses: mode === "usage" ? Math.max(1, Number(get("#form-uses-count")) || 1) : 1, target, resaleValue, customImage, visual: state.selectedVisual, notes: get("#form-notes").trim(), status, soldPrice: status === "sold" ? (existing?.soldPrice ?? resaleValue) : existing?.soldPrice, soldDate: status === "sold" ? (existing?.soldDate || today()) : existing?.soldDate, soldPlatform: status === "sold" ? (existing?.soldPlatform || "Manual record") : existing?.soldPlatform }; if (existing) state.data.assets = state.data.assets.map((asset) => asset.id === state.editId ? next : asset); else state.data.assets.push(next); persist(); closeModals(); renderAll(); showToast(existing ? "Asset updated." : "Asset added to your inventory."); }

function populateResale(assetId) { const assets = state.data.assets.filter((asset) => asset.status !== "sold"); const selected = assets.find((asset) => asset.id === assetId) || assets[0]; if (!selected) { showToast("Add an active asset before recording a resale.", true); return; } $("#resale-asset-preview").innerHTML = `<span>${assetVisualMarkup(selected, true)}</span><span><strong id="resale-selected-name">${escapeHtml(selected.name)}</strong><small>${money(selected.price)} purchase price · ${assetDays(selected).toLocaleString()} days owned</small></span><select id="resale-asset-select" aria-label="Asset to sell">${assets.map((asset) => `<option value="${asset.id}" ${asset.id === selected.id ? "selected" : ""}>${escapeHtml(asset.name)}</option>`).join("")}</select>`; $("#resale-asset-id").value = selected.id; $("#resale-price").value = selected.resaleValue || ""; $("#resale-date").value = today(); $("#resale-platform").value = ""; $("#resale-error").textContent = ""; updateResalePreview(); openModal("resale"); }
function updateResalePreview() { const id = $("#resale-asset-select")?.value || $("#resale-asset-id").value; const asset = state.data.assets.find((item) => item.id === id); if (!asset) return; $("#resale-asset-id").value = id; const sale = Number($("#resale-price").value || 0); const saleDate = $("#resale-date").value || today(); const days = daysBetween(asset.purchaseDate, saleDate); $("#calc-net-spend").textContent = money(Math.max(0, asset.price - sale)); $("#calc-daily-cost").textContent = `${money(Math.max(0, asset.price - sale) / days, 2)} / day`; $("#resale-selected-name").textContent = asset.name; }
function saveResale(event) { event.preventDefault(); const id = $("#resale-asset-id").value; const asset = state.data.assets.find((item) => item.id === id); const sale = Number($("#resale-price").value); if (!asset || Number.isNaN(sale) || sale < 0) { $("#resale-error").textContent = "Choose an asset and enter a valid selling price."; return; } asset.status = "sold"; asset.soldPrice = sale; asset.soldDate = $("#resale-date").value || today(); asset.soldPlatform = $("#resale-platform").value.trim() || "Private sale"; asset.resaleValue = sale; persist(); closeModals(); renderAll(); showToast(`${asset.name} marked as sold. P&L updated.`); }

function removeAsset(id) { const asset = state.data.assets.find((item) => item.id === id); if (!asset || !window.confirm(`Remove “${asset.name}” from your inventory?`)) return; state.data.assets = state.data.assets.filter((item) => item.id !== id); persist(); renderAll(); showToast("Asset removed."); }
function incrementUse(id) { const asset = state.data.assets.find((item) => item.id === id); if (!asset || asset.trackingMode !== "usage") return; asset.uses = Number(asset.uses || 0) + 1; persist(); renderAll(); showToast(`${asset.name}: ${asset.uses.toLocaleString()} uses logged.`); }
function toggleStatus(id) { const asset = state.data.assets.find((item) => item.id === id); if (!asset || asset.status === "sold") return; asset.status = asset.status === "retired" ? "in_service" : "retired"; persist(); renderAll(); showToast(`${asset.name} is now ${asset.status === "retired" ? "retired" : "back in service"}.`); }
function exportData() { const payload = JSON.stringify(state.data, null, 2); const blob = new Blob([payload], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "iasset-backup.json"; link.click(); URL.revokeObjectURL(link.href); showToast("Backup downloaded."); }
function resetSample() { if (!window.confirm("Restore the sample inventory? Your current local data will be replaced.")) return; state.data = sampleData(); persist(); closeModals(); renderAll(); showToast("Sample inventory restored."); }
function importData(file) { const reader = new FileReader(); reader.onload = () => { try { const data = JSON.parse(reader.result); if (data?.lumaWidgetSync === true && Array.isArray(data.expenses)) { const merged = new Map((state.data.expenses || []).map((item) => [item.id, item])); data.expenses.forEach((item) => { if (item && typeof item.id === "string" && typeof item.name === "string" && Number.isFinite(Number(item.amount))) merged.set(item.id, item); }); state.data.expenses = Array.from(merged.values()); state.data.budgets = { ...(state.data.budgets || {}), ...(data.budgets && typeof data.budgets === "object" ? data.budgets : {}) }; if (["USD","HKD","EUR","GBP","JPY"].includes(data.currency)) state.data.currency = data.currency; persist(); closeModals(); renderAll(); showToast("Widget purchases merged. Your asset inventory was left unchanged."); return; } if (!data || !Array.isArray(data.assets)) throw new Error("Invalid backup"); state.data = { ...sampleData(), ...data, assets: data.assets, wishlist: data.wishlist || [] }; persist(); closeModals(); renderAll(); showToast("Backup imported."); } catch (_) { showToast("That backup file is not valid.", true); } }; reader.readAsText(file); }

function openPersonalizeModal() { syncPersonalizeControls(); openModal("personalize"); }
function savePersonalization(event) {
  event.preventDefault();
  state.data.profileName = $("#personal-name").value.trim() || "Alex";
  state.data.accent = $("#personal-accent").value || "forest";
  state.data.theme = $("#personal-theme").value || "light";
  state.data.radius = $("#personal-radius").value || "soft";
  state.data.density = $("#personal-density").value || "airy";
  state.data.glassStrength = Number($("#glass-strength-slider").value || 92);
  state.previewGlassStrength = null;
  persist();
  closeModals();
  renderAll();
  showToast("Your Luma view has been personalized.");
}
function switchTab(tab) { state.tab = tab; document.body.dataset.activeTab = tab; const morePage = !["showcase","money","rankings"].includes(tab); $$(".tab-pill").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab || (morePage && button.id === "more-nav-toggle"))); $$(".tab-panel").forEach((panel) => panel.classList.toggle("hidden", panel.id !== `tab-${tab}`)); if(tab === "money") requestAnimationFrame(() => { fitExpenseCategoryText(); fitBudgetCategoryLabels(); }); $("#more-nav-sheet")?.classList.add("hidden"); $("#more-nav-backdrop")?.classList.add("hidden"); $("#more-nav-toggle")?.setAttribute("aria-expanded", "false"); }
function saveWishlist() { const name = state.sim.name || "Untitled item"; const duplicate = state.data.wishlist.some((item) => item.name.toLowerCase() === name.toLowerCase()); if (duplicate) { showToast("That item is already on your wishlist."); return; } state.data.wishlist.push({ id: uid("wish"), name, category: state.sim.category, price: state.sim.price, resale: state.sim.resale, createdAt: today() }); persist(); renderAll(); showToast("Saved to your wishlist."); }
function addWishlistItem(id) { const item = state.data.wishlist.find((wish) => wish.id === id); if (!item) return; openAssetModal(null, { name: item.name, category: item.category, price: item.price, purchaseDate: today(), trackingMode: "usage", uses: 1, target: 1, resaleValue: item.price * item.resale / 100, visual: item.category === "fashion" ? "jacket" : item.category === "fitness" ? "treadmill" : "laptop" }); }
function deleteWishlistItem(id) { state.data.wishlist = state.data.wishlist.filter((item) => item.id !== id); persist(); renderAll(); showToast("Removed from wishlist."); }
function addSimulatorAsset() { openAssetModal(null, { name: state.sim.name, category: state.sim.category, price: state.sim.price, purchaseDate: today(), trackingMode: "usage", uses: 1, target: 1, resaleValue: state.sim.price * state.sim.resale / 100, visual: state.sim.category === "fashion" ? "jacket" : state.sim.category === "fitness" ? "treadmill" : "laptop" }); }

function addExpense(event) { event.preventDefault(); state.data.expenses ||= []; state.data.expenses.push({id:uid("expense"), name:$("#expense-name").value.trim(), amount:Number($("#expense-amount").value), category:$("#expense-category").value, date:$("#expense-date").value || today(), note:$("#expense-note").value.trim()}); persist(); event.target.reset(); $("#expense-date").value=today(); fitExpenseCategoryText(); renderAll(); showToast("Expense logged."); }
function openQuickExpense(expense = null) { state.expenseEditId = expense?.id || null; state.quickReceipt = expense?.receiptImage || ""; $("#quick-expense-form").reset(); $("#quick-expense-title").textContent = expense ? "Edit purchase" : "Log a purchase"; $("#quick-purchase-name").value = expense?.name || ""; $("#quick-purchase-amount").value = expense?.amount ?? ""; $("#quick-purchase-category").value = expense?.category || "Food"; $("#quick-purchase-date").value = expense?.date || today(); $("#quick-purchase-note").value = expense?.note || ""; $("#quick-purchase-submit").textContent = expense ? "Save changes" : "Save purchase"; $("#quick-receipt-preview").classList.toggle("hidden", !expense?.receiptImage); if (expense?.receiptImage) $("#quick-receipt-image").src = expense.receiptImage; else $("#quick-receipt-image").removeAttribute("src"); $("#quick-receipt-label").textContent = expense?.receiptImage ? "Receipt saved" : "Take receipt photo"; $("#quick-expense-error").textContent=""; openModal("quick-expense"); }
function processQuickReceipt(file) { if(!file)return;const error=$("#quick-expense-error");if(!file.type.startsWith("image/")){error.textContent="Choose an image file for your receipt.";return;}if(file.size>12*1024*1024){error.textContent="Receipt photo is too large (12 MB max).";return;}const reader=new FileReader();reader.onerror=()=>{error.textContent="Could not read that image. Try again.";};reader.onload=()=>{const img=new Image();img.onerror=()=>{error.textContent="This photo format is not supported here. Try JPEG or PNG.";};img.onload=()=>{try{const max=1200,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/jpeg",.68);if(data.length>350000){error.textContent="Receipt image is still too large. Try a smaller photo.";return;}const stored=(state.data.expenses||[]).reduce((n,x)=>n+String(x.receiptImage||"").length,0);if(stored+data.length>1000000){error.textContent="Receipt storage is full. Export a backup before adding more photos.";return;}state.quickReceipt=data;$("#quick-receipt-image").src=data;$("#quick-receipt-preview").classList.remove("hidden");$("#quick-receipt-label").textContent="Receipt ready";error.textContent="";}catch(_){error.textContent="Could not prepare the receipt photo.";}};img.src=String(reader.result);};reader.readAsDataURL(file); }
function saveQuickExpense(event) { event.preventDefault();const name=$("#quick-purchase-name").value.trim(),amount=Number($("#quick-purchase-amount").value),date=$("#quick-purchase-date").value;if(!name||!Number.isFinite(amount)||amount<=0||!date){$("#quick-expense-error").textContent="Add an item, valid amount, and date.";return;}state.data.expenses ||= [];const existing=state.data.expenses.find(item=>item.id===state.expenseEditId);const next={id:existing?.id||uid("expense"),name,amount,category:$("#quick-purchase-category").value,date,note:$("#quick-purchase-note").value.trim(),receiptImage:state.quickReceipt||""};if(existing)Object.assign(existing,next);else state.data.expenses.push(next);const wasEditing=Boolean(existing);state.expenseEditId=null;persist();state.quickReceipt="";$("#budget-month").value=date.slice(0,7);closeModals();renderAll();showToast(wasEditing?"Purchase updated.":"Purchase added to this month’s spending."); }
function showReceipt(id) { const item=(state.data.expenses||[]).find(x=>x.id===id);if(!item?.receiptImage)return;$("#receipt-viewer-title").textContent=`Receipt · ${item.name}`;$("#receipt-viewer-image").src=item.receiptImage;openModal("receipt-viewer"); }
function addRecurring(event) { event.preventDefault(); state.data.recurring ||= []; state.data.recurring.push({id:uid("bill"),name:$("#recurring-name").value.trim(),amount:Number($("#recurring-amount").value),frequency:$("#recurring-frequency").value,nextDate:$("#recurring-next").value}); persist(); event.target.reset(); renderAll(); showToast("Recurring bill added."); }
function addGoal(event) { event.preventDefault(); state.data.goals ||= []; state.data.goals.push({id:uid("goal"),name:$("#goal-name").value.trim(),target:Number($("#goal-target").value),saved:Number($("#goal-saved").value||0)}); persist(); event.target.reset(); renderAll(); showToast("Savings goal created."); }
function handleClick(event) {
  if(event.target.closest("#more-nav-toggle")){const sheet=$("#more-nav-sheet");const opening=sheet.classList.contains("hidden");sheet.classList.toggle("hidden",!opening);$("#more-nav-backdrop").classList.toggle("hidden",!opening);$("#more-nav-toggle").setAttribute("aria-expanded",String(opening));return;}
  if(event.target.closest("#more-nav-close")||event.target.closest("#more-nav-backdrop")){ $("#more-nav-sheet").classList.add("hidden");$("#more-nav-backdrop").classList.add("hidden");$("#more-nav-toggle").setAttribute("aria-expanded","false");return;}
  const moreAction=event.target.closest("[data-more-action]");if(moreAction){const targets={theme:"#theme-toggle",personalize:"#personalize-btn",data:"#data-tools-btn"};$(targets[moreAction.dataset.moreAction])?.click();$("#more-nav-sheet").classList.add("hidden");$("#more-nav-backdrop").classList.add("hidden");return;}
  const trendMonth = event.target.closest("[data-trend-month]"); if (trendMonth) { $("#budget-month").value = trendMonth.dataset.trendMonth; renderMoneyPlan(); return; }
  const tab = event.target.closest("[data-tab]"); if (tab) { switchTab(tab.dataset.tab); return; }
  const chip = event.target.closest("[data-category]"); if (chip) { state.selectedCategory = chip.dataset.category; renderInventory(); return; }
  if (event.target.closest("#filters-toggle")) { $("#filters-panel").classList.toggle("hidden"); $("#filters-toggle").classList.toggle("open"); return; }
  if(event.target.closest("#open-quick-purchase-btn")||event.target.closest("#quick-purchase-fab")){openQuickExpense();return;}
  const receiptView=event.target.closest("[data-receipt-id]");if(receiptView){showReceipt(receiptView.dataset.receiptId);return;}
  if(event.target.closest("#remove-quick-receipt")){state.quickReceipt="";$("#quick-receipt-file").value="";$("#quick-receipt-preview").classList.add("hidden");$("#quick-receipt-image").removeAttribute("src");$("#quick-receipt-label").textContent="Take receipt photo";return;}
  if (event.target.closest("#open-add-asset-btn") || event.target.closest("#mobile-add-asset-btn") || event.target.closest("#empty-add-btn") || event.target.closest("#philosophy-add-btn")) { openAssetModal(); return; }
  if (event.target.closest("#theme-toggle")) { state.data.theme = state.data.theme === "light" ? "dark" : "light"; persist(); applyTheme(); return; }
  if (event.target.closest("#install-app-btn")) { installApp(); return; }
  if (event.target.closest("#personalize-btn")) { openPersonalizeModal(); return; }
  const accentChoice = event.target.closest("[data-accent-choice]"); if (accentChoice) { $("#personal-accent").value = accentChoice.dataset.accentChoice; $$("[data-accent-choice]").forEach((button) => button.classList.toggle("active", button === accentChoice)); $("#accent-preview-label").textContent = accentChoice.querySelector("span")?.textContent || "Forest"; return; }
  const themeChoice = event.target.closest("[data-theme-choice]"); if (themeChoice) { $("#personal-theme").value = themeChoice.dataset.themeChoice; $$("[data-theme-choice]").forEach((button) => button.classList.toggle("active", button === themeChoice)); $("#theme-preview-label").textContent = themeChoice.dataset.themeChoice === "dark" ? "Night garden" : "Light"; return; }
  const radiusChoice = event.target.closest("[data-radius-choice]"); if (radiusChoice) { $("#personal-radius").value = radiusChoice.dataset.radiusChoice; $$("[data-radius-choice]").forEach((button) => button.classList.toggle("active", button === radiusChoice)); $("#radius-preview-label").textContent = radiusChoice.querySelector("b")?.textContent || "Soft"; return; }
  const densityChoice = event.target.closest("[data-density-choice]"); if (densityChoice) { $("#personal-density").value = densityChoice.dataset.densityChoice; $$("[data-density-choice]").forEach((button) => button.classList.toggle("active", button === densityChoice)); $("#density-preview-label").textContent = densityChoice.dataset.densityChoice === "compact" ? "Compact" : "Airy"; return; }
  if (event.target.closest("#data-tools-btn")) { openModal("data"); return; }
  if(event.target.closest("#remove-asset-image-btn")){ $("#form-custom-image").value="";$("#form-image-file").value="";updateAssetImagePreview("");return;}
  if (event.target.closest("[data-close-modal]")) { closeModals(); return; }
  if (event.target.classList.contains("modal-backdrop")) { closeModals(); return; }
  if (event.target.closest("#view-grid-btn")) { state.view = "grid"; renderInventory(); return; }
  if (event.target.closest("#view-list-btn")) { state.view = "list"; renderInventory(); return; }
  const edit = event.target.closest("[data-edit-id]"); if (edit) { const asset = state.data.assets.find((item) => item.id === edit.dataset.editId); if (asset) openAssetModal(asset); return; }
  const remove = event.target.closest("[data-delete-id]"); if (remove) { removeAsset(remove.dataset.deleteId); return; }
  const use = event.target.closest("[data-use-id]"); if (use) { incrementUse(use.dataset.useId); return; }
  const statusToggle = event.target.closest("[data-toggle-status]"); if (statusToggle) { toggleStatus(statusToggle.dataset.toggleStatus); return; }
  const resale = event.target.closest("[data-resale-id]"); if (resale) { populateResale(resale.dataset.resaleId); return; }
  if (event.target.closest("[data-show-resale]")) { switchTab("resale"); return; }
  if (event.target.closest("#open-resale-quick-btn")) { populateResale(); return; }
  const wishlistAdd = event.target.closest("[data-wishlist-add]"); if (wishlistAdd) { addWishlistItem(wishlistAdd.dataset.wishlistAdd); return; }
  const wishlistDelete = event.target.closest("[data-wishlist-delete]"); if (wishlistDelete) { deleteWishlistItem(wishlistDelete.dataset.wishlistDelete); return; }
  if (event.target.closest("#sim-add-asset-btn")) { addSimulatorAsset(); return; }
  if (event.target.closest("#sim-save-wishlist-btn")) { saveWishlist(); return; }
  if (event.target.closest("#dismiss-tip")) { event.target.closest(".mindset-pill-banner").style.display = "none"; return; }
  if (event.target.closest("#export-json-btn")) { exportData(); return; }
  if (event.target.closest("#reset-sample-data-btn")) { resetSample(); return; }
  const budgetEdit=event.target.closest("[data-budget-edit]"); if(budgetEdit){const category=budgetEdit.dataset.budgetEdit;const value=prompt(`Monthly limit for ${category}`,state.data.budgets[category]||"");if(value!==null&&Number(value)>0){state.data.budgets[category]=Number(value);persist();renderAll();}return;}
  if(event.target.closest("#add-budget-btn")){const category=prompt("Category name for this monthly limit (for example Food or Housing)");if(!category)return;const value=prompt(`Monthly limit for ${category}`,state.data.budgets[category]||"");if(value!==null&&Number(value)>0){state.data.budgets[category.trim()]=Number(value);persist();renderAll();}return;}
  const budgetDel=event.target.closest("[data-budget-delete]");if(budgetDel){delete state.data.budgets[budgetDel.dataset.budgetDelete];persist();renderAll();return;}
  const expEdit=event.target.closest("[data-expense-edit]");if(expEdit){const item=(state.data.expenses||[]).find(x=>x.id===expEdit.dataset.expenseEdit);if(item)openQuickExpense(item);return;}
  const expDel=event.target.closest("[data-expense-delete]");if(expDel){state.data.expenses=state.data.expenses.filter(x=>x.id!==expDel.dataset.expenseDelete);persist();renderAll();showToast("Expense removed.");return;}
  const billDel=event.target.closest("[data-bill-delete]");if(billDel){state.data.recurring=state.data.recurring.filter(x=>x.id!==billDel.dataset.billDelete);persist();renderAll();return;}
  const billPaid=event.target.closest("[data-bill-paid]");if(billPaid){const bill=state.data.recurring.find(x=>x.id===billPaid.dataset.billPaid);if(bill){state.data.expenses.push({id:uid("expense"),name:bill.name,amount:Number(bill.amount),category:"Subscriptions",date:bill.nextDate||today(),note:"Recurring bill paid"});const d=new Date(`${bill.nextDate||today()}T00:00:00`);if(bill.frequency==="weekly")d.setDate(d.getDate()+7);else if(bill.frequency==="yearly")d.setFullYear(d.getFullYear()+1);else d.setMonth(d.getMonth()+1);bill.nextDate=isoDate(d);persist();renderAll();showToast("Payment logged and next due date advanced.");}return;}
  const goalAdd=event.target.closest("[data-goal-add]");if(goalAdd){const goal=state.data.goals.find(x=>x.id===goalAdd.dataset.goalAdd);const amount=Number(prompt(`How much are you adding to ${goal?.name}?`,""));if(goal&&amount>0){goal.saved=Number(goal.saved||0)+amount;persist();renderAll();showToast("Contribution added.");}return;}
  const goalDel=event.target.closest("[data-goal-delete]");if(goalDel){state.data.goals=state.data.goals.filter(x=>x.id!==goalDel.dataset.goalDelete);persist();renderAll();return;}
  if(event.target.closest("#export-expenses-btn")){const rows=[["Date","Name","Category","Amount","Note"],...(state.data.expenses||[]).map(x=>[x.date,x.name,x.category,x.amount,x.note])];const csv=rows.map(r=>r.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="luma-expenses.csv";a.click();URL.revokeObjectURL(a.href);return;}
}

function handleInput(event) {
  if (event.target.id === "glass-strength-slider") { state.previewGlassStrength = Number(event.target.value); applyGlassMaterial(); return; }
  if (event.target.id === "inventory-search") { state.search = event.target.value; renderInventory(); return; }
  if (event.target.id === "expense-search") { renderMoneyPlan(); return; }
  if (event.target.id === "sim-item-name" || event.target.id === "sim-category" || event.target.id === "sim-price" || event.target.id === "sim-lifespan" || event.target.id === "sim-frequency" || event.target.id === "sim-resale") { updateSimulator(); return; }
  if (event.target.id === "resale-price" || event.target.id === "resale-date") { updateResalePreview(); return; }
  if (event.target.id === "form-category") return;
}
function setCurrencyPreference(value) { if(!value)return; const changed=state.data.currency!==value; state.data.currency=value; if($("#currency-select")) $("#currency-select").value=value; if($("#mobile-currency-select")) $("#mobile-currency-select").value=value; if(!changed)return; persist(); renderAll(); showToast(`Currency changed to ${value}.`); }
function fitBudgetCategoryLabels() {
  const canvas = fitBudgetCategoryLabels.canvas ||= document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  $$("#expense-category-bars .breakdown-category-name").forEach(element => {
    const text = element.textContent.trim();
    const style = getComputedStyle(element);
    const baseSize = Number(element.dataset.baseFontSize) || Number.parseFloat(style.fontSize) || 12;
    element.dataset.baseFontSize = String(baseSize);
    context.font = `${style.fontWeight} ${baseSize}px ${style.fontFamily}`;
    const available = Math.max(38, element.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0) - 14);
    const fitted = Math.max(9, Math.min(baseSize, baseSize * available / Math.max(context.measureText(text).width, 1)));
    element.style.setProperty("--budget-category-font-size", `${fitted.toFixed(1)}px`);
  });
}
function fitExpenseCategoryText(select = $("#expense-category")) {
  if (!select?.selectedOptions?.length) return;
  const option = select.selectedOptions[0];
  const style = getComputedStyle(select);
  const fontSize = Number(select.dataset.baseFontSize) || Number.parseFloat(style.fontSize) || 16;
  select.dataset.baseFontSize = String(fontSize);
  const canvas = fitExpenseCategoryText.canvas ||= document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  context.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
  const textWidth = context.measureText(option.textContent.trim()).width;
  const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0) + 34;
  const available = Math.max(48, select.clientWidth - padding);
  const fitted = Math.max(12, Math.min(fontSize, fontSize * available / Math.max(textWidth, 1)));
  select.style.setProperty("--expense-category-font-size", `${fitted.toFixed(1)}px`);
}
function handleChange(event) { if(event.target.id==="quick-receipt-file"){processQuickReceipt(event.target.files?.[0]);return;} if(event.target.id==="form-image-file"){handleAssetImageFile(event.target.files?.[0]);return;} if(event.target.id==="expense-category"){fitExpenseCategoryText(event.target);return;} if (event.target.id === "budget-month" || event.target.id === "expense-category-filter") { renderMoneyPlan(); return; } if (event.target.id === "currency-select" || event.target.id === "mobile-currency-select") { setCurrencyPreference(event.target.value); return; } if (event.target.id === "status-filter") { state.statusFilter = event.target.value; renderInventory(); return; } if (event.target.id === "sort-select") { state.sort = event.target.value; renderInventory(); return; } if (event.target.id === "import-json-file" && event.target.files[0]) { importData(event.target.files[0]); return; } if (event.target.name === "tracking-mode") { setTrackingMode(event.target.value); return; } if (event.target.id === "resale-asset-select") { populateResale(event.target.value); return; } }
function handleSubmit(event) { if (event.target.id === "asset-form") saveAsset(event); if (event.target.id === "resale-form") saveResale(event); if (event.target.id === "personalize-form") savePersonalization(event); if(event.target.id==="expense-form")addExpense(event); if(event.target.id==="recurring-form")addRecurring(event); if(event.target.id==="goal-form")addGoal(event); if(event.target.id==="quick-expense-form")saveQuickExpense(event); }

function bootstrap() { state.data = loadData(); document.body.dataset.activeTab="showcase"; setupPWA(); setupMobileHeaderAutoHide(); applyTheme(); $("#currency-select").value = state.data.currency; if($("#expense-date")) $("#expense-date").value=today(); if($("#recurring-next")) $("#recurring-next").value=today(); renderAll(); document.addEventListener("click", handleClick); document.addEventListener("input", handleInput); document.addEventListener("change", handleChange); window.addEventListener("resize",()=>{if(state.tab==="money"){fitExpenseCategoryText();fitBudgetCategoryLabels();}},{passive:true}); ["input","change"].forEach(type=>$("#mobile-currency-select")?.addEventListener(type,(event)=>{event.stopPropagation();setCurrencyPreference(event.currentTarget.value);})); document.addEventListener("submit", handleSubmit); document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeModals(); $("#more-nav-sheet")?.classList.add("hidden"); $("#more-nav-backdrop")?.classList.add("hidden"); $("#more-nav-toggle")?.setAttribute("aria-expanded","false"); } }); }
document.addEventListener("DOMContentLoaded", bootstrap);
