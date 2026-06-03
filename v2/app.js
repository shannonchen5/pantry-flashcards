let navStack = [];
let currentColor = "pink";
let currentCategoryPalette = "coral";
let currentItems = [];
let confirmedInCategory = new Set();
let currentCategorySession = null;
let highlightItemName = null;
let globalSearchIndex = [];
let activePreviewCard = null;
let touchPreviewCard = null;
let previewHideTimer = null;

const PALETTE = ["coral", "amber", "teal", "plum", "sky", "rose", "lime", "terracotta", "mint", "sage"];
const canHoverPreview = window.matchMedia("(hover: hover)").matches;
const isCoarsePointer = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
const PREVIEW_EXT_MAX_H = 220;
const PREVIEW_HIDE_MS = 350;
const PREVIEW_ZONE_PAD = 12;
const PREVIEW_PAGE_MARGIN = 48;

/** V2: storage-location colors for item list cards */
const LOCATION_THEME = {
  "walk-in-freezer": { label: "Walk-in Freezer", bg: "#e3f2fd", border: "#1e88e5", dark: "#0d47a1" },
  "kitchen-freezer": { label: "Kitchen Freezer", bg: "#e0f7fa", border: "#00838f", dark: "#004d40" },
  "walk-in-fridge": { label: "Walk-in Fridge", bg: "#e8f5e9", border: "#43a047", dark: "#1b5e20" },
  "deli-fridge": { label: "Deli Fridge", bg: "#f3e5f5", border: "#8e24aa", dark: "#4a148c" },
  "chefs-base-fridge": { label: "Chef's Base Fridge", bg: "#fff3e0", border: "#fb8c00", dark: "#e65100" },
  "kitchen-dry-storage": { label: "Kitchen Dry Storage", bg: "#fff8e1", border: "#f9a825", dark: "#f57f17" },
  "dry-storage": { label: "Dry Storage", bg: "#efebe9", border: "#6d4c41", dark: "#3e2723" },
  unknown: { label: "Unknown location", bg: "#f5f5f5", border: "#9e9e9e", dark: "#616161" },
};

const locationLabelToKey = {};

function stripLeadingEmoji(s) {
  return String(s)
    .replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}\s]+/u, "")
    .trim();
}

function normalizeLocName(s) {
  return s.toLowerCase().replace(/[''`]/g, "").replace(/\s+/g, " ").trim();
}

function initLocationColorIndex() {
  if (!DATA?.location?.subcategories) return;
  for (const [key, node] of Object.entries(DATA.location.subcategories)) {
    const label = stripLeadingEmoji(node.label);
    locationLabelToKey[normalizeLocName(label)] = key;
  }
}

function matchLocationKey(segment) {
  const n = normalizeLocName(stripLeadingEmoji(segment));
  if (locationLabelToKey[n]) return locationLabelToKey[n];
  for (const [label, key] of Object.entries(locationLabelToKey)) {
    if (n === label || n.includes(label) || label.includes(n)) return key;
  }
  return null;
}

function resolveItemLocationKeys(locationStr) {
  if (!locationStr) return [];
  const keys = [];
  for (const seg of locationStr.split(/\s*·\s*/)) {
    const k = matchLocationKey(seg);
    if (k && !keys.includes(k)) keys.push(k);
  }
  return keys;
}

function applyLocationColorsToCard(card, locationStr) {
  const keys = resolveItemLocationKeys(locationStr);
  const fallback = LOCATION_THEME.unknown;
  let locClass = "loc-unknown";
  let theme = fallback;

  if (keys.length === 1) {
    locClass = "loc-" + keys[0];
    theme = LOCATION_THEME[keys[0]] || fallback;
  } else if (keys.length > 1) {
    locClass = "loc-multi";
    const colors = keys.map((k) => (LOCATION_THEME[k] || fallback).border);
    card.style.setProperty("--loc-multi-border", "linear-gradient(180deg, " + colors.join(", ") + ")");
    theme = LOCATION_THEME[keys[0]] || fallback;
  }

  card.style.setProperty("--loc-bg", theme.bg);
  card.style.setProperty("--loc-border", theme.border);
  card.style.setProperty("--loc-dark", theme.dark);
  return locClass;
}

function renderLocationLegend() {
  const list = document.getElementById("locationLegendList");
  if (!list || !DATA?.location?.subcategories) return;

  let html = "";
  for (const key of Object.keys(DATA.location.subcategories)) {
    const node = DATA.location.subcategories[key];
    const theme = LOCATION_THEME[key];
    if (!theme) continue;
    const label = stripLeadingEmoji(node.label);
    html +=
      '<li><span class="legend-swatch" style="--swatch-bg:' +
      theme.bg +
      ";--swatch-border:" +
      theme.border +
      '"></span><span><span class="legend-label">' +
      escapeHtml(label) +
      "</span></span></li>";
  }

  const sample = ["walk-in-freezer", "walk-in-fridge", "kitchen-dry-storage"]
    .map((k) => LOCATION_THEME[k].border)
    .join(",");
  html +=
    '<li><span class="legend-swatch multi" style="--swatch-gradient:linear-gradient(90deg,' +
    sample +
    ')"></span><span><span class="legend-label">Multiple locations</span>Left stripe blends each place when the sheet lists more than one.</span></li>';

  list.innerHTML = html;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function paletteClassForKey(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return "cat-" + PALETTE[Math.abs(h) % PALETTE.length];
}

function sortByLabel(entries) {
  return [...entries].sort((a, b) => a[1].label.localeCompare(b[1].label, undefined, { sensitivity: "base" }));
}

function sortItems(items) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

function itemSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function categorySessionKey(topKey, subPath) {
  return topKey + "|" + subPath.join("/");
}

function resolveNode(topKey, subPath) {
  let node = DATA[topKey];
  for (const key of subPath) {
    node = node.subcategories[key];
  }
  return node;
}

function pathLabels(topKey, subPath) {
  const labels = [DATA[topKey].label];
  let node = DATA[topKey];
  for (const key of subPath) {
    node = node.subcategories[key];
    labels.push(node.label);
  }
  return labels;
}

function initHomeCounts() {
  document.getElementById("food-type-count").textContent =
    Object.keys(DATA["food-type"].subcategories).length + " categories";
  document.getElementById("location-count").textContent =
    Object.keys(DATA.location.subcategories).length + " locations";
  document.getElementById("bought-prepped-count").textContent =
    Object.keys(DATA["bought-prepped"].subcategories).length + " categories";
}

function buildGlobalSearchIndex() {
  globalSearchIndex = [];
  Object.keys(DATA).forEach((topKey) => {
    const section = DATA[topKey];
    function walk(node, subPath, labels) {
      if (!node.subcategories) return;
      Object.entries(node.subcategories).forEach(([key, sub]) => {
        const newPath = subPath.concat(key);
        const newLabels = labels.concat(sub.label);
        if (sub.items) {
          sortItems(sub.items).forEach((item) => {
            globalSearchIndex.push({
              name: item.name,
              unit: item.unit,
              location: item.location,
              topKey,
              subPath: newPath,
              sectionLabel: section.label,
              categoryLabel: sub.label,
              path: newLabels.join(" › "),
            });
          });
        }
        if (sub.subcategories) walk(sub, newPath, newLabels);
      });
    }
    walk({ subcategories: section.subcategories }, [], [section.label]);
  });
}

function syncNavUI() {
  const bc = document.getElementById("breadcrumb");
  const backSub = document.getElementById("backBtnSub");
  const backItems = document.getElementById("backBtnItems");
  const activeScreen = document.querySelector(".screen.active")?.id;
  const hasNav = navStack.length > 0;

  let html = '<span class="crumb" onclick="showScreen(\'top\')">Home</span>';
  navStack.forEach((item, i) => {
    html += '<span class="sep">›</span>';
    if (i < navStack.length - 1) {
      html += '<span class="crumb" onclick="navTo(' + i + ')">' + escapeHtml(item.label) + "</span>";
    } else {
      html += '<span class="crumb active">' + escapeHtml(item.label) + "</span>";
    }
  });
  if (bc) bc.innerHTML = html;

  if (backSub) backSub.classList.toggle("visible", hasNav && activeScreen === "screen-sub");
  if (backItems) backItems.classList.toggle("visible", hasNav && activeScreen === "screen-items");
}

function buildBreadcrumb() {
  syncNavUI();
}

function getSubGroup(topKey, subPath) {
  return resolveNode(topKey, subPath).subcategories || {};
}

function descendToDestination(topKey, startPath) {
  let path = startPath.slice();
  let node = resolveNode(topKey, path);

  while (node.subcategories) {
    const entries = Object.entries(node.subcategories);
    if (entries.length !== 1) break;
    const [key, child] = entries[0];
    path.push(key);
    node = child;
  }

  if (node.items && !node.subcategories) {
    return { type: "items", path, label: node.label };
  }

  return {
    type: "sub",
    path,
    label: path.length ? node.label : DATA[topKey].label,
  };
}

function proceedFromPath(topKey, subPath) {
  const dest = descendToDestination(topKey, subPath);

  if (dest.type === "items") {
    navStack.push({ screen: "items", topKey, subPath: dest.path, label: dest.label });
    buildBreadcrumb();
    showItemsScreen(dest.label, topKey, dest.path);
    return;
  }

  navStack.push({ screen: "sub", topKey, subPath: dest.path, label: dest.label });
  buildBreadcrumb();
  showSubScreen(topKey, dest.path);
}

function subScreenSubtitle(topKey, subPath) {
  if (subPath.length === 0) return DATA[topKey].subtitle;
  if (topKey === "location" && subPath.length === 1) {
    return "Choose a category in this location.";
  }
  if (topKey === "food-type" && subPath.length === 1) {
    return "Choose a subcategory from the inventory sheet.";
  }
  if (topKey === "bought-prepped" && subPath[0] === "bought" && subPath.length === 1) {
    return "Choose a category to browse bought items.";
  }
  if (topKey === "bought-prepped" && subPath[0] === "bought" && subPath.length === 2) {
    return "Choose a subcategory from the inventory sheet.";
  }
  return "Choose a category.";
}

function choiceCardClass(topKey, subPath, key, data) {
  const depth = subPath.length;
  if (depth === 0) return "choice-card " + data.color;
  if (topKey === "bought-prepped" && subPath[0] === "bought" && depth === 1) {
    return "choice-card " + data.color;
  }
  return "choice-card sub-category-card " + paletteClassForKey(key);
}

function subCardCount(sub) {
  if (sub.subcategories) {
    const n = Object.keys(sub.subcategories).length;
    return n + " categor" + (n !== 1 ? "ies" : "y");
  }
  const n = sub.items.length;
  return n + " item" + (n !== 1 ? "s" : "");
}

function getNextLevelPreview(sub) {
  if (sub.subcategories && Object.keys(sub.subcategories).length > 0) {
    return sortByLabel(Object.entries(sub.subcategories)).map(([, child]) => child.label);
  }
  if (sub.items && sub.items.length > 0) {
    return sortItems(sub.items).map((item) => item.name);
  }
  return [];
}

function clearPreviewPageExtension() {
  document.body.style.paddingBottom = "";
}

function syncPreviewPosition(anchor, pop) {
  const rect = anchor.getBoundingClientRect();
  let left = rect.left + window.scrollX;
  const width = rect.width;
  const top = rect.bottom + window.scrollY - 1;

  if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8 + window.scrollX;
  if (left < 8) left = 8 + window.scrollX;

  pop.style.width = width + "px";
  pop.style.top = top + "px";
  pop.style.left = left + "px";
}

function applyPreviewPageExtension(pop) {
  clearPreviewPageExtension();
  if (!pop?.classList.contains("visible")) return;

  const popRect = pop.getBoundingClientRect();
  const overflow = Math.ceil(popRect.bottom - window.innerHeight + PREVIEW_PAGE_MARGIN);
  if (overflow <= 0) return;

  document.body.style.paddingBottom = overflow + "px";
}

function cancelHidePreview() {
  if (previewHideTimer) {
    clearTimeout(previewHideTimer);
    previewHideTimer = null;
  }
}

function scheduleHidePreview() {
  cancelHidePreview();
  previewHideTimer = setTimeout(hideCategoryPreview, PREVIEW_HIDE_MS);
}

function hideCategoryPreview() {
  cancelHidePreview();
  const pop = document.getElementById("categoryPreview");
  if (pop) {
    pop.classList.remove("visible", "preview-attached");
    pop.setAttribute("aria-hidden", "true");
  }
  if (activePreviewCard) {
    activePreviewCard.classList.remove("preview-source-open");
  }
  activePreviewCard = null;
  clearPreviewPageExtension();
}

function showCategoryPreview(anchor, sub) {
  const pop = document.getElementById("categoryPreview");
  if (!pop) return;

  const entries = getNextLevelPreview(sub);
  if (entries.length === 0) return;

  const listHtml = entries.map((label) => "<li>" + escapeHtml(label) + "</li>").join("");
  const heading =
    sub.subcategories && Object.keys(sub.subcategories).length > 0 ? "Includes" : "Items";

  pop.innerHTML =
    '<div class="preview-heading">' +
    escapeHtml(heading) +
    '</div><div class="preview-scroll"><ul>' +
    listHtml +
    "</ul></div>";

  pop.classList.add("visible", "preview-attached");
  pop.setAttribute("aria-hidden", "false");
  pop.style.visibility = "hidden";

  const extH = PREVIEW_EXT_MAX_H;

  pop.style.height = extH + "px";
  pop.style.maxHeight = extH + "px";
  syncPreviewPosition(anchor, pop);
  pop.style.visibility = "visible";

  if (activePreviewCard && activePreviewCard !== anchor) {
    activePreviewCard.classList.remove("preview-source-open");
  }
  activePreviewCard = anchor;
  anchor.classList.add("preview-source-open");

  layoutPreviewScroll(pop, extH, anchor);
}

function layoutPreviewScroll(pop, boxHeight, anchor) {
  const apply = () => {
    const scroll = pop.querySelector(".preview-scroll");
    const heading = pop.querySelector(".preview-heading");
    if (!scroll) return;

    const chrome = (heading?.offsetHeight || 0) + 20;
    const scrollH = Math.max(64, boxHeight - chrome);

    scroll.style.flex = "none";
    scroll.style.height = scrollH + "px";
    scroll.style.maxHeight = scrollH + "px";
    scroll.style.overflowY = "scroll";
    scroll.scrollTop = 0;

    if (anchor) {
      syncPreviewPosition(anchor, pop);
      applyPreviewPageExtension(pop);
    }
  };

  requestAnimationFrame(() => requestAnimationFrame(apply));
}

function onPreviewViewportChange() {
  const pop = document.getElementById("categoryPreview");
  if (!pop?.classList.contains("visible") || !activePreviewCard) return;
  syncPreviewPosition(activePreviewCard, pop);
  applyPreviewPageExtension(pop);
}

function isPointInRect(clientX, clientY, rect, pad) {
  return (
    clientX >= rect.left - pad &&
    clientX <= rect.right + pad &&
    clientY >= rect.top - pad &&
    clientY <= rect.bottom + pad
  );
}

function isPointerInPreviewZone(clientX, clientY) {
  if (!activePreviewCard) return false;

  const cardRect = activePreviewCard.getBoundingClientRect();
  const pop = document.getElementById("categoryPreview");
  const pad = PREVIEW_ZONE_PAD;

  if (isPointInRect(clientX, clientY, cardRect, pad)) return true;
  if (!pop?.classList.contains("visible")) return false;

  const popRect = pop.getBoundingClientRect();
  if (isPointInRect(clientX, clientY, popRect, pad)) return true;

  const bridgeTop = Math.min(cardRect.bottom, popRect.top) - pad;
  const bridgeBottom = Math.max(cardRect.bottom, popRect.top) + pad;
  const bridgeLeft = Math.min(cardRect.left, popRect.left) - pad;
  const bridgeRight = Math.max(cardRect.right, popRect.right) + pad;

  return (
    clientX >= bridgeLeft &&
    clientX <= bridgeRight &&
    clientY >= bridgeTop &&
    clientY <= bridgeBottom
  );
}

function pointerMovingToPreviewTarget(relatedTarget) {
  if (!relatedTarget) return false;
  const pop = document.getElementById("categoryPreview");
  if (pop && (pop === relatedTarget || pop.contains(relatedTarget))) return true;
  if (activePreviewCard && (activePreviewCard === relatedTarget || activePreviewCard.contains(relatedTarget))) {
    return true;
  }
  return false;
}

function cardPreviewLeaveHandler(e) {
  if (pointerMovingToPreviewTarget(e.relatedTarget)) return;
  if (e.clientX !== 0 && e.clientY !== 0 && isPointerInPreviewZone(e.clientX, e.clientY)) return;
  scheduleHidePreview();
}

function popPreviewLeaveHandler(e) {
  if (pointerMovingToPreviewTarget(e.relatedTarget)) return;
  if (e.clientX !== 0 && e.clientY !== 0 && isPointerInPreviewZone(e.clientX, e.clientY)) return;
  scheduleHidePreview();
}

function attachPreviewHandlers(card, sub) {
  if (!canHoverPreview) return;

  card.addEventListener("mouseenter", () => {
    cancelHidePreview();
    showCategoryPreview(card, sub);
  });
  card.addEventListener("mouseleave", cardPreviewLeaveHandler);
}

function initPreviewPopoverHandlers() {
  const pop = document.getElementById("categoryPreview");
  if (!pop || pop.dataset.bound) return;
  pop.dataset.bound = "1";

  pop.addEventListener("mouseenter", cancelHidePreview);
  pop.addEventListener("mouseleave", popPreviewLeaveHandler);

  document.addEventListener(
    "mousemove",
    (e) => {
      if (!pop.classList.contains("visible")) return;
      if (isPointerInPreviewZone(e.clientX, e.clientY)) cancelHidePreview();
      else scheduleHidePreview();
    },
    { passive: true }
  );

  document.documentElement.addEventListener("mouseleave", (e) => {
    if (!e.relatedTarget && pop.classList.contains("visible")) hideCategoryPreview();
  });
}

function enterSubcategory(topKey, key, sub, subPath) {
  hideCategoryPreview();
  touchPreviewCard = null;
  proceedFromPath(topKey, subPath.concat(key));
}

function handleSubCardActivate(card, topKey, key, sub, subPath) {
  if (isCoarsePointer) {
    if (touchPreviewCard === card && card.dataset.previewOpen === "1") {
      card.dataset.previewOpen = "0";
      hideCategoryPreview();
      enterSubcategory(topKey, key, sub, subPath);
    } else {
      if (touchPreviewCard && touchPreviewCard !== card) {
        touchPreviewCard.dataset.previewOpen = "0";
      }
      showCategoryPreview(card, sub);
      touchPreviewCard = card;
      card.dataset.previewOpen = "1";
    }
    return;
  }
  enterSubcategory(topKey, key, sub, subPath);
}

function navTo(index) {
  hideCategoryPreview();
  navStack = navStack.slice(0, index + 1);
  const item = navStack[navStack.length - 1];
  if (item.screen === "sub") showSubScreen(item.topKey, item.subPath || []);
  else if (item.screen === "items") {
    showItemsScreen(item.label, item.topKey, item.subPath);
  }
}

function goBack() {
  hideCategoryPreview();
  if (navStack.length === 0) return;
  navStack.pop();
  if (navStack.length === 0) {
    showScreen("top");
    return;
  }
  const item = navStack[navStack.length - 1];
  if (item.screen === "sub") showSubScreen(item.topKey, item.subPath || []);
  else if (item.screen === "items") {
    showItemsScreen(item.label, item.topKey, item.subPath);
  }
}

function showScreen(id) {
  hideCategoryPreview();
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-" + id).classList.add("active");
  if (id === "top") {
    navStack = [];
    const g = document.getElementById("globalSearchInput");
    if (g) g.value = "";
    hideGlobalSearchResults();
  }
  syncNavUI();
}

function navigate(key, label) {
  hideCategoryPreview();
  touchPreviewCard = null;
  navStack = [{ screen: "sub", topKey: key, subPath: [], label: DATA[key].label }];
  const dest = descendToDestination(key, []);

  if (dest.type === "items") {
    navStack.push({ screen: "items", topKey: key, subPath: dest.path, label: dest.label });
    buildBreadcrumb();
    showItemsScreen(dest.label, key, dest.path);
    return;
  }

  if (dest.path.length > 0) {
    navStack.push({
      screen: "sub",
      topKey: key,
      subPath: dest.path,
      label: resolveNode(key, dest.path).label,
    });
  }

  buildBreadcrumb();
  showSubScreen(key, dest.path);
}

function showSubScreen(topKey, subPath) {
  const data = DATA[topKey];
  currentColor = data.color;
  const subs = getSubGroup(topKey, subPath);
  const parent = subPath.length ? resolveNode(topKey, subPath) : null;
  const labels = pathLabels(topKey, subPath);

  document.getElementById("sub-badge").innerHTML =
    '<span class="section-badge ' + data.color + '">' + data.icon + " " + escapeHtml(labels.join(" › ")) + "</span>";
  document.getElementById("sub-title").textContent = parent ? parent.label : data.label;
  document.getElementById("sub-subtitle").textContent = subScreenSubtitle(topKey, subPath);

  const grid = document.getElementById("sub-grid");
  grid.innerHTML = "";

  sortByLabel(Object.entries(subs)).forEach(([key, sub]) => {
    const cardClass = choiceCardClass(topKey, subPath, key, data);
    const iconClass = cardClass.includes("sub-category-card") ? paletteClassForKey(key) : data.color;
    const card = document.createElement("div");
    card.className = cardClass;
    card.tabIndex = 0;
    card.role = "button";
    card.innerHTML =
      '<div class="card-icon ' + iconClass + '">' + sub.icon + "</div>" +
      '<div class="card-label">' + escapeHtml(sub.label) + "</div>" +
      '<div class="card-count">' + subCardCount(sub) + "</div>";

    card.onclick = () => handleSubCardActivate(card, topKey, key, sub, subPath);
    card.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        card.click();
      }
    };
    attachPreviewHandlers(card, sub);
    grid.appendChild(card);
  });

  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-sub").classList.add("active");
  syncNavUI();
}

function updateConfirmCounter(displayedItems) {
  const el = document.getElementById("itemsConfirmCounter");
  if (!el) return;
  const items = displayedItems || currentItems;
  const total = items.length;
  if (total === 0) {
    el.innerHTML = "";
    el.classList.remove("visible");
    return;
  }
  let stocked = 0;
  for (const item of items) {
    if (confirmedInCategory.has(item.name)) stocked++;
  }
  const unstocked = total - stocked;
  el.innerHTML =
    '<span class="stock-fraction in-stock">' +
    stocked +
    "/" +
    total +
    " in stock</span>" +
    '<span class="stock-fraction unstocked">' +
    unstocked +
    "/" +
    total +
    " need restocking</span>";
  el.classList.add("visible");
}

function showItemsScreen(label, topKey, subPath, scrollToName) {
  const data = DATA[topKey];
  const sub = resolveNode(topKey, subPath);
  currentColor = data.color;
  currentCategoryPalette = paletteClassForKey(subPath[subPath.length - 1] || "");
  currentItems = sortItems(sub.items);

  const session = categorySessionKey(topKey, subPath);
  if (currentCategorySession !== session) {
    confirmedInCategory = new Set();
    currentCategorySession = session;
  }

  highlightItemName = scrollToName || null;

  const badgeLabel = pathLabels(topKey, subPath).join(" › ");
  document.getElementById("items-badge").innerHTML =
    '<span class="section-badge ' + data.color + '">' + data.icon + " " + escapeHtml(badgeLabel) + "</span>";
  document.getElementById("items-title").textContent = sub.label;
  document.getElementById("items-subtitle").textContent =
    currentItems.length +
    " item" +
    (currentItems.length !== 1 ? "s" : "") +
    " — colors show storage location (see legend)";

  const searchInput = document.getElementById("searchInput");
  if (searchInput) searchInput.value = "";
  renderItems(currentItems);
  updateConfirmCounter();

  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-items").classList.add("active");
  syncNavUI();

  if (highlightItemName) {
    requestAnimationFrame(() => scrollToHighlightedItem());
  }
}

function scrollToHighlightedItem() {
  const slug = itemSlug(highlightItemName);
  const card = document.querySelector('.item-card[data-item-slug="' + slug + '"]');
  if (card) {
    card.classList.add("highlight-flash");
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => card.classList.remove("highlight-flash"), 2500);
  }
  highlightItemName = null;
}

function stockTagHtml(isConfirmed) {
  if (isConfirmed) {
    return '<span class="stock-tag in-stock">In stock</span>';
  }
  return '<span class="stock-tag needs-restocking">Needs restocking</span>';
}

function applyStockState(card, isConfirmed) {
  card.classList.toggle("confirmed", isConfirmed);
  const tag = card.querySelector(".stock-tag");
  if (tag) {
    tag.className = "stock-tag " + (isConfirmed ? "in-stock" : "needs-restocking");
    tag.textContent = isConfirmed ? "In stock" : "Needs restocking";
  }
  const btn = card.querySelector(".confirm-btn");
  if (btn) {
    btn.classList.toggle("checked", isConfirmed);
    btn.setAttribute("aria-pressed", isConfirmed ? "true" : "false");
  }
}

function toggleItemConfirmed(itemName, card) {
  if (confirmedInCategory.has(itemName)) confirmedInCategory.delete(itemName);
  else confirmedInCategory.add(itemName);
  applyStockState(card, confirmedInCategory.has(itemName));
  const q = document.getElementById("searchInput")?.value.toLowerCase().trim();
  if (q) {
    updateConfirmCounter(
      currentItems.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.location && i.location.toLowerCase().includes(q)) ||
          (i.unit && i.unit.toLowerCase().includes(q))
      )
    );
  } else {
    updateConfirmCounter(currentItems);
  }
}

function renderItems(items) {
  const grid = document.getElementById("items-grid");
  const none = document.getElementById("no-results");
  grid.innerHTML = "";

  if (items.length === 0) {
    none.style.display = "block";
    updateConfirmCounter(items);
    return;
  }
  none.style.display = "none";

  sortItems(items).forEach((item) => {
    const card = document.createElement("article");
    const slug = itemSlug(item.name);
    const isConfirmed = confirmedInCategory.has(item.name);
    card.dataset.itemSlug = slug;

    let meta =
      '<div class="item-meta"><span>Unit:</span> ' + escapeHtml(item.unit) + "</div>" +
      '<div class="item-meta"><span>Location:</span> ' + escapeHtml(item.location) + "</div>";
    if (item.prepDate !== undefined) {
      meta += '<div class="item-meta"><span>Prep date:</span> ' + escapeHtml(item.prepDate || "____") + "</div>";
    }
    if (item.prepTime !== undefined) {
      meta += '<div class="item-meta"><span>Prep time:</span> ' + escapeHtml(item.prepTime || "____") + "</div>";
    }

    card.innerHTML =
      '<button type="button" class="confirm-btn' +
      (isConfirmed ? " checked" : "") +
      '" aria-label="Confirm in stock" aria-pressed="' +
      (isConfirmed ? "true" : "false") +
      '">✓</button>' +
      '<div class="item-list-content">' +
      '<div class="item-card-body">' +
      stockTagHtml(isConfirmed) +
      '<div class="item-name">' +
      escapeHtml(item.name) +
      "</div></div>" +
      '<div class="item-card-footer">' +
      meta +
      "</div></div>";

    const locClass = applyLocationColorsToCard(card, item.location);
    card.className = "item-card " + locClass + (isConfirmed ? " confirmed" : "");

    const btn = card.querySelector(".confirm-btn");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleItemConfirmed(item.name, card);
    });

    grid.appendChild(card);
  });

  updateConfirmCounter(items);
}

function filterItems() {
  const q = document.getElementById("searchInput").value.toLowerCase().trim();
  if (!q) {
    renderItems(currentItems);
    return;
  }
  renderItems(
    currentItems.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.location && i.location.toLowerCase().includes(q)) ||
        (i.unit && i.unit.toLowerCase().includes(q))
    )
  );
}

function hideGlobalSearchResults() {
  const box = document.getElementById("globalSearchResults");
  if (box) {
    box.innerHTML = "";
    box.classList.remove("visible");
  }
}

function filterGlobalSearch() {
  const input = document.getElementById("globalSearchInput");
  const box = document.getElementById("globalSearchResults");
  if (!input || !box) return;

  const q = input.value.toLowerCase().trim();
  if (!q) {
    hideGlobalSearchResults();
    return;
  }

  const matches = globalSearchIndex
    .filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.categoryLabel.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.path.toLowerCase().includes(q)
    )
    .slice(0, 12);

  if (matches.length === 0) {
    box.innerHTML = '<div class="global-search-empty">No items found</div>';
    box.classList.add("visible");
    return;
  }

  box.innerHTML = matches
    .map(
      (e, i) =>
        '<button type="button" class="global-search-row" data-idx="' +
        i +
        '">' +
        '<span class="gs-name">' +
        escapeHtml(e.name) +
        "</span>" +
        '<span class="gs-meta">' +
        escapeHtml(e.categoryLabel) +
        " · " +
        escapeHtml(e.location) +
        "</span></button>"
    )
    .join("");
  box.classList.add("visible");

  box.querySelectorAll(".global-search-row").forEach((row, i) => {
    row.onclick = () => openSearchResult(matches[i]);
  });
}

function openSearchResult(entry) {
  hideGlobalSearchResults();
  const g = document.getElementById("globalSearchInput");
  if (g) g.value = entry.name;

  const { topKey, subPath, categoryLabel, name } = entry;
  currentColor = DATA[topKey].color;

  navStack = [{ screen: "sub", topKey, subPath: [], label: DATA[topKey].label }];
  for (let i = 0; i < subPath.length - 1; i++) {
    const partial = subPath.slice(0, i + 1);
    navStack.push({
      screen: "sub",
      topKey,
      subPath: partial,
      label: resolveNode(topKey, partial).label,
    });
  }
  navStack.push({ screen: "items", topKey, subPath, label: categoryLabel });
  buildBreadcrumb();
  showItemsScreen(categoryLabel, topKey, subPath, name);
}

document.addEventListener("click", (e) => {
  const wrap = document.querySelector(".home-search-wrap");
  if (wrap && !wrap.contains(e.target)) hideGlobalSearchResults();
  if (isCoarsePointer && touchPreviewCard && !e.target.closest(".sub-category-card") && !e.target.closest("#categoryPreview")) {
    touchPreviewCard.dataset.previewOpen = "0";
    touchPreviewCard = null;
    hideCategoryPreview();
  }
});

window.addEventListener("scroll", onPreviewViewportChange, { passive: true });
window.addEventListener("resize", () => {
  const pop = document.getElementById("categoryPreview");
  if (pop?.classList.contains("visible")) onPreviewViewportChange();
  else hideCategoryPreview();
});

document.querySelectorAll("#screen-top .choice-card").forEach((card) => {
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") card.click();
  });
});

const globalInput = document.getElementById("globalSearchInput");
if (globalInput) {
  globalInput.addEventListener("input", filterGlobalSearch);
  globalInput.addEventListener("focus", filterGlobalSearch);
}

function initHomePreviewHandlers() {
  if (!canHoverPreview) return;
  const keys = ["food-type", "location", "bought-prepped"];
  document.querySelectorAll("#screen-top .choice-card").forEach((card, i) => {
    const topKey = keys[i];
    if (topKey && DATA[topKey]) attachPreviewHandlers(card, DATA[topKey]);
  });
}

buildGlobalSearchIndex();
initLocationColorIndex();
renderLocationLegend();
initHomeCounts();
initPreviewPopoverHandlers();
initHomePreviewHandlers();
