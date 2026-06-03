# Kitchen Inventory V2

Location-colored item lists with a sidebar legend. The original app at the repo root is unchanged.

## Run locally

From this folder:

```bash
npx serve .. -l 3000
```

Open http://localhost:3000/v2/

Or open `v2/index.html` via any static server that serves the parent `inventory-data.js`.

## Live app

**https://pantry-flashcards-v2.vercel.app**

Also mirrored at https://pantry-flashcards.vercel.app/v2/ (same repo, subfolder).

## Deploy (standalone V2 project)

```bash
node ../build-data.mjs
node -e "require('fs').copyFileSync('../inventory-data.js','inventory-data.js')"
cd v2
npx vercel deploy --prod --yes
```

## Regenerate `index.html` after V1 style changes

```bash
node v2/setup-index.mjs
```
