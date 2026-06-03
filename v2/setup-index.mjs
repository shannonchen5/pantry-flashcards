import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(dir, "..", "index.html"), "utf8");

let html = src
  .replace(
    "<title>Team SHAD - Group 5 - COGS 187A</title>",
    "<title>Team SHAD - Kitchen Inventory V2</title>"
  )
  .replace(
    '<div class="logo">Team SHAD - Group 5 - COGS 187A</div>',
    '<div class="logo">Team SHAD - Group 5 - COGS 187A <span class="v2-badge">V2</span></div>'
  )
  .replace('<script src="inventory-data.js"></script>', '<script src="inventory-data.js"></script>')
  .replace(
    `    <div class="card-grid items-grid" id="items-grid"></div>
    <div class="no-results" id="no-results" style="display:none">No items found</div>
  </div>`,
    `    <div class="items-view-layout">
      <div class="items-view-main">
        <div class="card-grid items-grid" id="items-grid"></div>
        <div class="no-results" id="no-results" style="display:none">No items found</div>
      </div>
      <aside class="location-legend" id="locationLegend" aria-label="Location color key">
        <h2>Location colors</h2>
        <p class="legend-hint">Each item row uses the color of where it is stored.</p>
        <ul id="locationLegendList"></ul>
      </aside>
    </div>
  </div>`
  );

const v2Css = `
  .v2-badge {
    font-family: 'DM Sans', sans-serif;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--pink-dark);
    background: var(--pink-light);
    padding: 3px 8px;
    border-radius: 6px;
    margin-left: 8px;
    vertical-align: middle;
  }

  .items-grid .item-card {
    background: var(--loc-bg, #ebe8e2);
    border: 1px solid color-mix(in srgb, var(--loc-border, #d8d4cc) 35%, #d8d4cc);
    border-left-color: var(--loc-border, #999);
  }

  .items-grid .item-card.confirmed {
    background: color-mix(in srgb, var(--loc-bg, var(--stock-ok-light)) 55%, var(--stock-ok-light));
    border-color: color-mix(in srgb, var(--loc-border, var(--stock-ok)) 40%, var(--stock-ok-border));
    border-left-color: var(--loc-border, var(--stock-ok)) !important;
  }

  .items-grid .item-card.confirmed .item-meta span {
    color: var(--loc-dark, var(--stock-ok-dark)) !important;
  }

  .items-grid .item-card .stock-tag.in-stock {
    background: var(--loc-border, var(--stock-ok));
    color: white;
  }

  .items-grid .item-card.highlight-flash {
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--loc-border, var(--stock-ok-mid)) 65%, transparent), 0 2px 8px rgba(0, 0, 0, 0.08);
    animation: pulseHighlightV2 1s ease 2;
  }

  @keyframes pulseHighlightV2 {
    0%, 100% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--loc-border, var(--stock-ok-mid)) 65%, transparent), var(--card-shadow-hover); }
    50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--loc-border, var(--stock-ok)) 35%, transparent), var(--card-shadow-hover); }
  }

  .items-grid .item-card .confirm-btn:hover {
    border-color: var(--loc-border, var(--stock-ok-mid));
    color: var(--loc-dark, var(--stock-ok-dark));
    background: var(--loc-bg, var(--stock-ok-light));
  }

  .items-grid .item-card .confirm-btn.checked {
    background: var(--loc-border, var(--stock-ok));
    border-color: var(--loc-border, var(--stock-ok));
    color: white;
  }

  .items-grid .item-card:hover {
    background: color-mix(in srgb, var(--loc-bg, #e2dfd8) 80%, #e2dfd8);
    border-color: color-mix(in srgb, var(--loc-border, #ccc8bf) 30%, #ccc8bf);
  }

  .items-grid .item-card.confirmed:hover {
    background: color-mix(in srgb, var(--loc-bg, #d6e8ed) 50%, var(--stock-ok-light));
    border-color: color-mix(in srgb, var(--loc-border, var(--stock-ok)) 35%, var(--stock-ok-border));
  }

  .items-grid .item-card.loc-multi {
    border-left-width: 6px;
    border-left-style: solid;
    border-image: var(--loc-multi-border) 1;
  }

  .items-view-layout {
    display: flex;
    gap: 28px;
    align-items: flex-start;
  }

  .items-view-main { flex: 1; min-width: 0; }

  .location-legend {
    width: 220px;
    flex-shrink: 0;
    position: sticky;
    top: 88px;
    padding: 16px 14px;
    background: white;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    box-shadow: var(--card-shadow);
  }

  .location-legend h2 {
    font-family: 'DM Serif Display', serif;
    font-size: 17px;
    margin-bottom: 4px;
    color: var(--text);
  }

  .location-legend .legend-hint {
    font-size: 11px;
    color: var(--text-light);
    line-height: 1.4;
    margin-bottom: 14px;
  }

  .location-legend ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .location-legend li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: 12px;
    line-height: 1.35;
    color: var(--text-muted);
  }

  .location-legend .legend-swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    flex-shrink: 0;
    margin-top: 2px;
    border: 2px solid var(--swatch-border, #999);
    background: var(--swatch-bg, #eee);
  }

  .location-legend .legend-swatch.multi {
    border: none;
    background: var(--swatch-gradient);
  }

  .location-legend .legend-label {
    font-weight: 600;
    color: var(--text);
    display: block;
  }

  @media (max-width: 960px) {
    .items-view-layout { flex-direction: column; }
    .location-legend { width: 100%; position: static; order: -1; }
  }
`;

html = html.replace("</style>", v2Css + "\n</style>");

fs.writeFileSync(path.join(dir, "index.html"), html);
console.log("Wrote v2/index.html");
