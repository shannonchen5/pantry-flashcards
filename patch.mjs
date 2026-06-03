import fs from "fs";

const dir = "c:/Users/shann/pantry-flashcards";
let html = fs.readFileSync(`${dir}/index.html`, "utf8");

// Replace inline DATA with external scripts
const scriptStart = html.indexOf("<script>\nconst DATA");
const navStart = html.indexOf("let navStack");
const scriptEnd = html.lastIndexOf("</script>");
let app = html.slice(navStart, scriptEnd).trim();

app = `function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function initHomeCounts() {
  document.getElementById("food-type-count").textContent =
    Object.keys(DATA["food-type"].subcategories).length + " categories";
  document.getElementById("location-count").textContent =
    Object.keys(DATA.location.subcategories).length + " locations";
  document.getElementById("bought-prepped-count").textContent =
    Object.keys(DATA["bought-prepped"].subcategories).length + " categories";
}

${app.replace(/function renderItems\(items\) \{[\s\S]*?\n\}/m, `function renderItemMeta(item) {
  let meta = "<p><span>Unit:</span> " + escapeHtml(item.unit) + "</p>";
  meta += "<p><span>Location:</span> " + escapeHtml(item.location) + "</p>";
  if (item.prepDate !== undefined) meta += "<p><span>Prep date:</span> " + escapeHtml(item.prepDate || "____") + "</p>";
  if (item.prepTime !== undefined) meta += "<p><span>Prep time:</span> " + escapeHtml(item.prepTime || "____") + "</p>";
  return meta;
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
      '<div class="item-card-front"><p class="item-name">' + escapeHtml(item.name) + "</p></div>" +
      '<div class="item-card-back">' + renderItemMeta(item) + "</div>";
    grid.appendChild(card);
  });
}`)}

initHomeCounts();
`;

fs.writeFileSync(`${dir}/app.js`, app);

html =
  html.slice(0, scriptStart) +
  '<script src="inventory-data.js"></script>\n<script src="app.js"></script>\n' +
  html.slice(scriptEnd + "</script>".length);

html = html.replace(
  '<div class="card-count">12 categories</div>',
  '<div class="card-count" id="food-type-count"></div>'
);
html = html.replace(
  '<div class="card-count">7 locations</div>',
  '<div class="card-count" id="location-count"></div>'
);
html = html.replace(
  '<div class="card-count">2 categories</div>',
  '<div class="card-count" id="bought-prepped-count"></div>'
);

const figmaCss = `
    --card-face-pink: rgba(255, 225, 225, 0.86);
    --card-back-pink: #bb7a7a;
    --card-face-green: rgba(220, 240, 225, 0.9);
    --card-back-green: #6d9a78;
    --card-face-blue: rgba(225, 230, 255, 0.9);
    --card-back-blue: #7a88c4;
`;

if (!html.includes("--card-face-pink")) {
  html = html.replace("--radius-sm: 10px;", `--radius-sm: 10px;${figmaCss}`);
}

const oldItemCss = `.item-card {
    background: white;
    border: 1.5px solid var(--border);
    border-radius: var(--radius);
    padding: 0;
    overflow: hidden;
    transition: all 0.2s cubic-bezier(0.23, 1, 0.32, 1);
    display: flex;
    flex-direction: column;
    min-height: 160px;
  }

  .item-card:hover {
    transform: translateY(-3px);
    box-shadow: var(--card-shadow-hover);
    border-color: transparent;
  }

  .item-card-body {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px 16px;
    text-align: center;
  }

  .item-name {
    font-family: 'DM Serif Display', serif;
    font-size: 17px;
    line-height: 1.3;
    color: var(--text);
  }

  .item-card-footer {
    padding: 10px 14px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .item-meta {
    font-size: 11.5px;
    color: var(--text-muted);
    font-weight: 400;
    line-height: 1.4;
  }

  .item-meta span {
    font-weight: 600;
    color: var(--text);
  }

  .item-card-footer.pink { background: var(--pink-light); border-top-color: #f5c6c3; }
  .item-card-footer.green { background: var(--green-light); border-top-color: #c3dfc8; }
  .item-card-footer.blue { background: var(--blue-light); border-top-color: #c5ccf5; }

  .item-meta.pink span { color: var(--pink-dark); }
  .item-meta.green span { color: var(--green-dark); }
  .item-meta.blue span { color: var(--blue-dark); }`;

const newItemCss = `.card-grid.items-grid {
    grid-template-columns: 1fr;
    gap: 14px;
    max-width: 900px;
  }

  .item-card {
    display: flex;
    flex-direction: row;
    min-height: 120px;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: var(--card-shadow);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }

  .item-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--card-shadow-hover);
  }

  .item-card-front,
  .item-card-back {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px 16px;
    text-align: center;
  }

  .item-card.pink .item-card-front { background: var(--card-face-pink); }
  .item-card.pink .item-card-back { background: var(--card-back-pink); }
  .item-card.green .item-card-front { background: var(--card-face-green); }
  .item-card.green .item-card-back { background: var(--card-back-green); }
  .item-card.blue .item-card-front { background: var(--card-face-blue); }
  .item-card.blue .item-card-back { background: var(--card-back-blue); }

  .item-name {
    font-family: 'DM Sans', sans-serif;
    font-size: 1.05rem;
    font-weight: 500;
    line-height: 1.3;
    color: var(--text);
    text-transform: lowercase;
  }

  .item-card-back {
    flex: 1.15;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    text-align: left;
    gap: 4px;
  }

  .item-card-back p {
    font-size: 0.8rem;
    line-height: 1.45;
    color: var(--text);
    margin: 0;
  }

  .item-card-back span {
    font-weight: 600;
  }`;

html = html.replace(oldItemCss, newItemCss);
html = html.replace(/motionless-div/g, "div");

fs.writeFileSync(`${dir}/index.html`, html);
console.log("Patched index.html and app.js");
