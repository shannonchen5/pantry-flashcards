import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(dir, "..", "inventory-data.js");
const dest = path.join(dir, "inventory-data.js");
fs.copyFileSync(src, dest);
console.log("Copied inventory-data.js for deploy (" + fs.statSync(dest).size + " bytes)");
