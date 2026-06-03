import fs from "fs";

const CSV_PATH = "c:/Users/shann/Downloads/Assignment 8 - COGS 187A - Record.csv";
const OUT_PATH = "c:/Users/shann/pantry-flashcards/inventory-data.js";

const OLD_FOOD_CATEGORIES = [
  { key: "faux-meats", label: "Faux meats", icon: "🌱" },
  { key: "faux-cheeses", label: "Faux cheeses", icon: "🧀" },
  { key: "vegetables-herbs", label: "Vegetables & herbs", icon: "🥬" },
  { key: "carbs", label: "Carbs", icon: "🍞" },
  { key: "sweets", label: "Sweets", icon: "🍬" },
  { key: "condiments-sauces", label: "Condiments & sauces", icon: "🫙" },
  { key: "seasonings", label: "Seasonings", icon: "🧂" },
  { key: "ingredients", label: "Ingredients", icon: "🫙" },
  { key: "drinks", label: "Drinks", icon: "🥤" },
  { key: "other", label: "Other", icon: "📦" },
];

function slugify(s) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[''`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeLocation(s) {
  return s
    .replace(/\u00b7/g, " · ")
    .replace(/\s*·\s*/g, " · ")
    .replace(/\u2011/g, "-")
    .replace(/\u2013|\u2014/g, "-")
    .trim();
}

function stripEmoji(s) {
  return s.replace(/^[\p{Extended_Pictographic}\p{Emoji_Presentation}\s]+/u, "").trim();
}

function titleCaseWords(s) {
  return s
    .split(/\s+/)
    .map((w) => {
      if (!w) return w;
      const lower = w.toLowerCase();
      if (lower === "walk-in") return "Walk-in";
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function parseCsv(content) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function iconFor(label) {
  const key = label.toLowerCase();
  const map = {
    carbs: "🍞",
    "dry carbs": "🍞",
    "faux meat": "🌱",
    "faux meats": "🌱",
    "faux cheese": "🧀",
    "faux cheeses": "🧀",
    produce: "🥬",
    "vegetables & herbs": "🥬",
    "condiments & dairy alternatives": "🫙",
    "condiments & sauces": "🫙",
    condiments: "🫙",
    beverages: "🥤",
    drinks: "🥤",
    "prepped sides & garnish": "🥗",
    "prepped sides": "🥗",
    "prepped sauces & condiments": "🫙",
    "prepped mains": "🍽️",
    "prepped batter & sweets": "🍰",
    "sauces & condiments": "🫙",
    "spices & seasonings": "🧂",
    seasonings: "🧂",
    "dry goods & baking": "🥡",
    ingredients: "🫙",
    "meal kits & mixes": "📦",
    "alcohol & cooking liquids": "🍷",
    "sweets & toppings": "🍬",
    sweets: "🍬",
    oreos: "🍪",
    syrups: "🍯",
    bread: "🍞",
    oils: "🫗",
    supplies: "📦",
    pasta: "🍝",
    other: "📦",
    "walk-in freezer": "🧊",
    "kitchen freezer": "🧊",
    "walk-in fridge": "❄️",
    "deli fridge": "🍱",
    "chef's base fridge": "👨‍🍳",
    "kitchen dry storage": "🧂",
    "dry storage": "📦",
    prepped: "👨‍🍳",
    bought: "🛍️",
  };
  return map[key] || "📦";
}

function mapToOldFoodKey(subLabel, itemName = "") {
  const name = itemName.toLowerCase();
  if (/fried onion/.test(name)) return "condiments-sauces";

  const s = subLabel.toLowerCase();
  if (s.includes("faux meat")) return "faux-meats";
  if (s.includes("faux cheese")) return "faux-cheeses";
  if (s === "produce") return "vegetables-herbs";
  if (s === "carbs" || s === "dry carbs" || s === "bread" || s === "pasta") return "carbs";
  if (s.includes("sweet") || s.includes("batter")) return "sweets";
  if (s.includes("beverage")) return "drinks";
  if (s.includes("spice") || s.includes("seasoning")) return "seasonings";
  if (s.includes("condiment") || s.includes("sauce")) return "condiments-sauces";
  if (s.includes("dry goods") || s.includes("meal kit") || s.includes("baking")) return "ingredients";
  if (s.includes("oil") || s.includes("alcohol") || s.includes("suppl") || s === "other") return "other";
  if (/^prepped\b/.test(s)) return null;
  return "other";
}

function isPreppedItem(name, subLabel) {
  if (/\(prepped\)/i.test(name)) return true;
  return /^prepped\b/i.test(subLabel || "");
}

function parseAssignment8(rows) {
  const locations = {};
  let currentLocationKey = null;
  let currentSubKey = null;
  let currentSubLabel = null;

  for (let i = 1; i < rows.length; i++) {
    const item = (rows[i][0] || "").trim();
    const unit = (rows[i][1] || "").trim();
    const loc = (rows[i][2] || "").trim();

    if (!item && !unit && !loc) continue;

    if (item.startsWith("↳")) {
      currentSubLabel = item.replace(/^↳\s*/, "").trim();
      currentSubKey = slugify(currentSubLabel);
      if (currentLocationKey) {
        const locEntry = locations[currentLocationKey];
        if (!locEntry.subcategories[currentSubKey]) {
          locEntry.subcategories[currentSubKey] = {
            label: currentSubLabel,
            icon: iconFor(currentSubLabel),
            items: [],
          };
        }
      }
      continue;
    }

    if (item && !unit && !loc) {
      const label = titleCaseWords(stripEmoji(item));
      currentLocationKey = slugify(label);
      locations[currentLocationKey] = {
        label,
        icon: iconFor(label),
        subcategories: {},
      };
      currentSubKey = null;
      currentSubLabel = null;
      continue;
    }

    if (item && unit && loc && currentLocationKey && currentSubKey) {
      locations[currentLocationKey].subcategories[currentSubKey].items.push({
        name: item,
        unit,
        location: normalizeLocation(loc),
      });
    }
  }

  return locations;
}

function initOldFoodTree() {
  const tree = {};
  for (const old of OLD_FOOD_CATEGORIES) {
    tree[old.key] = { label: old.label, icon: old.icon, subcategories: {} };
  }
  return tree;
}

function normalizeCategoryName(s) {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function singularCategoryName(s) {
  const n = normalizeCategoryName(s);
  if (n.endsWith("ies") && n.length > 4) return n.slice(0, -3) + "y";
  if (n.endsWith("es") && n.length > 4) return n.slice(0, -2);
  if (n.endsWith("s") && n.length > 3) return n.slice(0, -1);
  return n;
}

function isRedundantSubcategory(parentLabel, childLabel) {
  const parent = normalizeCategoryName(parentLabel);
  const child = normalizeCategoryName(childLabel);
  if (parent === child) return true;
  if (singularCategoryName(parentLabel) === singularCategoryName(childLabel)) return true;
  const shorter = parent.length <= child.length ? parent : child;
  const longer = parent.length > child.length ? parent : child;
  return longer.startsWith(shorter) && shorter.length >= 4;
}

/** If only one sheet subcategory and it matches the parent (e.g. Faux cheeses → Faux Cheese), show items directly. */
function flattenRedundantSingleSub(node) {
  if (!node.subcategories) return node;
  const keys = Object.keys(node.subcategories);
  if (keys.length !== 1) return node;
  const child = node.subcategories[keys[0]];
  if (!child.items || child.subcategories) return node;
  if (!isRedundantSubcategory(node.label, child.label)) return node;
  return { label: node.label, icon: node.icon, items: child.items };
}

function flattenFoodTrees(tree) {
  for (const key of Object.keys(tree)) {
    tree[key] = flattenRedundantSingleSub(tree[key]);
  }
  return tree;
}

function addToNestedBucket(parent, a8SubKey, a8SubLabel, item, seen) {
  if (!parent.subcategories[a8SubKey]) {
    parent.subcategories[a8SubKey] = {
      label: a8SubLabel,
      icon: iconFor(a8SubLabel),
      items: [],
    };
    seen[a8SubKey] = new Set();
  }
  const key = item.name.toLowerCase();
  if (seen[a8SubKey].has(key)) return;
  seen[a8SubKey].add(key);
  parent.subcategories[a8SubKey].items.push({ ...item });
}

function buildFoodTypeSubs(locations) {
  const foodSubs = initOldFoodTree();
  const seenPerOld = {};

  for (const old of OLD_FOOD_CATEGORIES) {
    seenPerOld[old.key] = {};
  }

  for (const loc of Object.values(locations)) {
    for (const [a8SubKey, a8Sub] of Object.entries(loc.subcategories)) {
      if (isPreppedItem("", a8Sub.label)) continue;
        for (const item of a8Sub.items) {
          if (isPreppedItem(item.name, a8Sub.label)) continue;
          const oldKey = mapToOldFoodKey(a8Sub.label, item.name);
          if (!oldKey || !foodSubs[oldKey]) continue;
          addToNestedBucket(foodSubs[oldKey], a8SubKey, a8Sub.label, item, seenPerOld[oldKey]);
      }
    }
  }

  return foodSubs;
}

const BOUGHT_CARB_BUCKETS = [
  { key: "bread", label: "Bread", icon: "🍞" },
  { key: "potatoes", label: "Potatoes", icon: "🥔" },
  { key: "pasta", label: "Pasta", icon: "🍝" },
  { key: "other", label: "Other", icon: "📦" },
];

function classifyBoughtCarbItem(item, sourceKey, sourceLabel) {
  const name = item.name.toLowerCase();
  const src = `${sourceKey} ${sourceLabel}`.toLowerCase();

  if (/rice/.test(name) || /tortilla/.test(name)) return "other";
  if (/fries|potato wedge|potato wedges/.test(name) || /\bpotato\b/.test(name)) return "potatoes";
  if (/bread|bun|toast|roll|bagel|brioche/.test(name) || src === "bread") return "bread";
  if (/pasta|lasagna|elbow|macaroni|noodle|spaghetti/.test(name) || src.includes("pasta")) return "pasta";
  return "other";
}

const CONDIMENT_BUCKETS = [
  { key: "condiments", label: "Condiments", icon: "🫙" },
  { key: "sauces", label: "Sauces", icon: "🫙" },
  { key: "dairy-alternatives", label: "Dairy alternatives", icon: "🥛" },
];

function classifyCondimentItem(item, sourceKey, sourceLabel) {
  const name = item.name.toLowerCase();
  const src = `${sourceKey} ${sourceLabel}`.toLowerCase();

  if (/miso|pesto|relish|ketchup|sambal|chili crisp|cornstarch|fried onion/.test(name)) return "condiments";
  if (
    /oat milk|vegenaise|vegan mayo|vegan ranch|\bbutter\b|cream|plant-based/.test(name) ||
    (src.includes("dairy") && !/miso|pesto|relish/.test(name))
  ) {
    return "dairy-alternatives";
  }
  if (
    /\bsauce\b|sriracha|bbq|sweet chili|bulgogi|cholula|peri peri|browning sauce|worcestershire|mushroom sauce|teriyaki|marinara/.test(
      name
    ) ||
    (src.includes("sauce") && !src.includes("dairy"))
  ) {
    return "sauces";
  }
  return "condiments";
}

/** Food Type › Condiments & sauces → condiments, sauces, dairy alternatives. */
function reorganizeCondimentsSubs(categories) {
  const group = categories["condiments-sauces"];
  if (!group?.subcategories) return;

  const buckets = Object.fromEntries(
    CONDIMENT_BUCKETS.map((b) => [b.key, { label: b.label, icon: b.icon, items: [] }])
  );
  const seen = Object.fromEntries(CONDIMENT_BUCKETS.map((b) => [b.key, new Set()]));

  for (const [subKey, sub] of Object.entries(group.subcategories)) {
    for (const item of sub.items || []) {
      const bucketKey = classifyCondimentItem(item, subKey, sub.label);
      const dedupe = item.name.toLowerCase();
      if (seen[bucketKey].has(dedupe)) continue;
      seen[bucketKey].add(dedupe);
      buckets[bucketKey].items.push({ ...item });
    }
  }

  group.subcategories = Object.fromEntries(CONDIMENT_BUCKETS.map((b) => [b.key, buckets[b.key]]));
}

/** Carbs category uses bread, potatoes, pasta, and other (not sheet subcategory names). */
function reorganizeCarbsSubs(categories) {
  const carbs = categories.carbs;
  if (!carbs?.subcategories) return;

  const buckets = Object.fromEntries(
    BOUGHT_CARB_BUCKETS.map((b) => [b.key, { label: b.label, icon: b.icon, items: [] }])
  );
  const seen = Object.fromEntries(BOUGHT_CARB_BUCKETS.map((b) => [b.key, new Set()]));

  for (const [subKey, sub] of Object.entries(carbs.subcategories)) {
    for (const item of sub.items || []) {
      const bucketKey = classifyBoughtCarbItem(item, subKey, sub.label);
      const dedupe = item.name.toLowerCase();
      if (seen[bucketKey].has(dedupe)) continue;
      seen[bucketKey].add(dedupe);
      buckets[bucketKey].items.push({ ...item });
    }
  }

  carbs.subcategories = Object.fromEntries(
    BOUGHT_CARB_BUCKETS.map((b) => [b.key, buckets[b.key]])
  );
}

const SWEETS_BUCKETS = [
  { key: "oreos", label: "Oreos", icon: "🍪" },
  { key: "syrups", label: "Syrups", icon: "🍯" },
];

function classifySweetsItem(item) {
  const name = item.name.toLowerCase();
  if (/oreo/.test(name)) return "oreos";
  if (/syrup/.test(name)) return "syrups";
  return "oreos";
}

/** Sweets → oreos and syrups (not sheet subcategory names). */
function reorganizeSweetsSubs(categories) {
  const sweets = categories.sweets;
  if (!sweets) return;

  const buckets = Object.fromEntries(
    SWEETS_BUCKETS.map((b) => [b.key, { label: b.label, icon: b.icon, items: [] }])
  );
  const seen = Object.fromEntries(SWEETS_BUCKETS.map((b) => [b.key, new Set()]));

  const sources = sweets.subcategories
    ? Object.values(sweets.subcategories)
    : sweets.items
      ? [{ items: sweets.items }]
      : [];

  for (const sub of sources) {
    for (const item of sub.items || []) {
      const bucketKey = classifySweetsItem(item);
      const dedupe = item.name.toLowerCase();
      if (seen[bucketKey].has(dedupe)) continue;
      seen[bucketKey].add(dedupe);
      buckets[bucketKey].items.push({ ...item });
    }
  }

  sweets.subcategories = Object.fromEntries(SWEETS_BUCKETS.map((b) => [b.key, buckets[b.key]]));
  delete sweets.items;
}

function buildBoughtPreppedSubs(locations) {
  const preppedItems = [];
  const preppedSeen = new Set();
  const boughtOld = initOldFoodTree();
  const seenPerOld = {};
  for (const old of OLD_FOOD_CATEGORIES) {
    seenPerOld[old.key] = {};
  }

  for (const loc of Object.values(locations)) {
    for (const [a8SubKey, a8Sub] of Object.entries(loc.subcategories)) {
      for (const item of a8Sub.items) {
        if (isPreppedItem(item.name, a8Sub.label)) {
          const key = item.name.toLowerCase();
          if (!preppedSeen.has(key)) {
            preppedSeen.add(key);
            preppedItems.push({
              ...item,
              prepDate: "____",
              prepTime: "____",
            });
          }
          continue;
        }
        const oldKey = mapToOldFoodKey(a8Sub.label, item.name);
        if (!oldKey || !boughtOld[oldKey]) continue;
        addToNestedBucket(boughtOld[oldKey], a8SubKey, a8Sub.label, item, seenPerOld[oldKey]);
      }
    }
  }

  return {
    prepped: { label: "Prepped", icon: "👨‍🍳", items: preppedItems },
    bought: { label: "Bought", icon: "🛍️", subcategories: boughtOld },
  };
}

const content = fs.readFileSync(CSV_PATH, "utf8");
const rows = parseCsv(content);
const locationSubs = parseAssignment8(rows);
const foodSubs = buildFoodTypeSubs(locationSubs);
reorganizeCondimentsSubs(foodSubs);
reorganizeCarbsSubs(foodSubs);
reorganizeSweetsSubs(foodSubs);
flattenFoodTrees(foodSubs);

const boughtSubs = buildBoughtPreppedSubs(locationSubs);
reorganizeCondimentsSubs(boughtSubs.bought.subcategories);
reorganizeCarbsSubs(boughtSubs.bought.subcategories);
reorganizeSweetsSubs(boughtSubs.bought.subcategories);
flattenFoodTrees(boughtSubs.bought.subcategories);

const DATA = {
  "food-type": {
    label: "Food Type",
    color: "pink",
    icon: "🥕",
    subtitle: "Browse items by what kind of food they are.",
    subcategories: foodSubs,
  },
  location: {
    label: "Location",
    color: "green",
    icon: "📍",
    subtitle: "Find items by where they're stored in the kitchen.",
    subcategories: locationSubs,
  },
  "bought-prepped": {
    label: "Bought or Prepped",
    color: "blue",
    icon: "🛒",
    subtitle: "See what was bought vs. what was made in-house.",
    subcategories: boughtSubs,
  },
};

const js = `// Auto-generated from Assignment 8 CSV — do not edit by hand\nconst DATA = ${JSON.stringify(DATA, null, 2)};\n`;
fs.writeFileSync(OUT_PATH, js);

function countNested(subs) {
  return Object.values(subs).reduce((n, s) => {
    if (s.subcategories) {
      return (
        n +
        Object.values(s.subcategories).reduce((m, c) => m + (c.items?.length || 0), 0)
      );
    }
    return n + (s.items?.length || 0);
  }, 0);
}

console.log("Wrote", OUT_PATH);
console.log("Location L2:", Object.keys(locationSubs).length, "locations (L3 sheet subcategories inside)");
console.log("Food type L2:", Object.keys(foodSubs).length, "old categories,", countNested(foodSubs), "items");
console.log(
  "Bought L3:",
  Object.keys(boughtSubs.bought.subcategories).length,
  "old categories under Bought; Prepped:",
  boughtSubs.prepped.items.length
);
