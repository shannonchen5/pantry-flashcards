import fs from "fs";

const code = `let navStack = [];
let currentColor = "pink";
let currentItems = [];

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function initHomeCounts() {
  document.getElementById("food-type-count").textContent =
    Object.keys(DATA["food-type"].subcategories).length + " categories";
  document.getElementById("location-count").textContent =
    Object.keys(DATA.location.subcategories).length + " locations";
  document.getElementById("bought-prepped-count").textContent =
    Object.keys(DATA["bought-prepped"].subcategories).length + " categories";
}

function buildBreadcrumb() {
  const bc = document.getElementById("breadcrumb");
  const back = document.getElementById("backBtn");
  let html = '<span class="crumb" onclick="showScreen(\\'top\\')">Home</span>';
  navStack.forEach((item, i) => {
    html += '<span class="sep">›</span>';
    if (i < navStack.length - 1) {
      html += '<span class="crumb" onclick="navTo(' + i + ')">' + escapeHtml(item.label) + '</span>';
    } else {
      html += '<span class="crumb active">' + escapeHtml(item.label) + '</span>';
    }
  });
  bc.innerHTML = html;
  back.classList.toggle("visible", navStack.length > 0);
}

function navTo(index) {
  navStack = navStack.slice(0, index + 1);
  const item = navStack[navStack.length - 1];
  if (item.screen === "sub") showSubScreen(item.topKey);
  else if (item.screen === "items") showItemsScreen(item.label, item.topKey, item.subKey);
}

function goBack() {
  if (navStack.length === 0) return;
  navStack.pop();
  if (navStack.length === 0) showScreen("top");
  else {
    const item = navStack[navStack.length - 1];
    if (item.screen === "sub") showSubScreen(item.topKey);
    else if (item.screen === "items") showItemsScreen(item.label, item.topKey, item.subKey);
  }
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-" + id).classList.add("active");
  if (id === "top") {
    navStack = [];
    buildBreadcrumb();
  }
}

function navigate(key, label, color) {
  currentColor = color || DATA[key]?.color || "pink";
  navStack = [{ screen: "sub", key, topKey: key, label }];
  buildBreadcrumb();
  showSubScreen(key);
}

function showSubScreen(topKey) {
  const data = DATA[topKey];
  currentColor = data.color;
  const subs = data.subcategories;

  document.getElementById("sub-badge").innerHTML =
    '<span class="section-badge ' + data.color + '">' + data.icon + ' ' + escapeHtml(data.label) + '</span>';
  document.getElementById("sub-title").textContent = data.label;
  document.getElementById("sub-subtitle").textContent = data.subtitle;

  const grid = document.getElementById("sub-grid");
  grid.innerHTML = "";
  Object.entries(subs).forEach(([key, sub]) => {
    const card = document.createElement("div");
    card.className = "choice-card " + data.color;
    card.tabIndex = 0;
    card.role = "button";
    card.innerHTML =
      '<div class="card-icon ' + data.color + '">' + sub.icon + '</div>' +
      '<div class="card-label">' + escapeHtml(sub.label) + '</div>' +
      '<div class="card-count">' + sub.items.length + ' item' + (sub.items.length !== 1 ? 's' : '') + '</div>';
    card.onclick = () => {
      navStack.push({ screen: "items", key: sub.label, topKey, subKey: key, label: sub.label });
      buildBreadcrumb();
      showItemsScreen(sub.label, topKey, key);
    };
    card.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") card.click(); };
    grid.appendChild(card);
  });

  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-sub").classList.add("active");
}

function showItemsScreen(label, topKey, subKey) {
  const data = DATA[topKey];
  const sub = data.subcategories[subKey];
  currentColor = data.color;
  currentItems = sub.items;

  document.getElementById("items-badge").innerHTML =
    '<span class="section-badge ' + data.color + '">' + data.icon + ' ' + escapeHtml(data.label) + ' › ' + escapeHtml(sub.label) + '</span>';
  document.getElementById("items-title").textContent = sub.label;
  document.getElementById("items-subtitle").textContent =
    sub.items.length + " item" + (sub.items.length !== 1 ? "s" : "") + " in this category";

  document.getElementById("searchInput").value = "";
  renderItems(currentItems);

  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById("screen-items").classList.add("active");
}

function renderItemMeta(item) {
  let html = '<p><span>Unit:</span> ' + escapeHtml(item.unit) + '</p>';
  html += '<p><span>Location:</span> ' + escapeHtml(item.location) + '</p>';
  if (item.prepDate !== undefined) html += '<p><span>Prep date:</span> ' + escapeHtml(item.prepDate || "____") + '</p>';
  if (item.prepTime !== undefined) html += '<p><span>Prep time:</span> ' + escapeHtml(item.prepTime || "____") + '</p>';
  return html;
}

function renderItems(items) {
  const grid = document.getElementById("items-grid");
  const none = document.getElementById("no-results");
  grid.innerHTML = "";

  if (items.length === 0) {
    none.style.display = "block";
    return;
  }
  none.style.display = "none";

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "item-card " + currentColor;
    card.innerHTML =
      '<div class="item-card-front"><p class="item-name">' + escapeHtml(item.name) + '</p></div>' +
      '<div class="item-card-back">' + renderItemMeta(item) + '</div>';
    grid.appendChild(card);
  });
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

document.querySelectorAll(".choice-card").forEach((card) => {
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") card.click();
  });
});

initHomeCounts();
`;

fs.writeFileSync("c:/Users/shann/pantry-flashcards/app.js", code);
