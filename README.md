# Popmelle Jacket Preview Studio

Internal tool for generating customer approval previews of custom kids denim jackets.

---

## Deploy to Vercel

**Option A — drag and drop (no git)**

```bash
npm i -g vercel
cd popmelle-studio
vercel        # answer the prompts, accept all defaults
vercel --prod
```

**Option B — GitHub**

1. Push this folder to a new GitHub repo.
2. vercel.com → Add New → Project → import the repo.
3. Deploy. No environment variables, no build settings to change — Vercel detects Next.js automatically.

**Run locally**

```bash
npm install
npm run dev     # http://localhost:3000
```

---

## The one rule this app is built around

**Patches are physical objects and cannot be scaled.**

A chenille heart is 2 inches on a size 1 and 2 inches on a size 14. What changes between sizes is the *jacket*, not the patch. Every measurement in this codebase is stored in real inches, and the renderer converts to pixels only at draw time.

This is why:

- There are no resize handles on the canvas.
- The properties panel shows patch dimensions as read-only.
- When a name is too wide, the app wraps it to a second line or tells you it does not fit — it never shrinks the letters, because the factory cannot shrink them either.

If you ever find yourself adding a "scale" slider, the preview will start lying to customers.

---

## Adding real assets

The app ships with vector stand-ins so it works before anything is photographed. Drop real PNGs in and they take over automatically — **no code changes**.

| What | Where | Filename |
|---|---|---|
| Letters | `public/letters/` | `A-white.png`, `A-pink.png`, `M-lavender.png` … |
| Patches | `public/patches/` | matches the `image` field in `data/patches.json` |

Use transparent-background PNGs, trimmed tight to the patch edge including the gold glitter border. Shoot them flat, straight on, evenly lit. Roughly 600 px on the long edge is plenty.

Letter colour ids are in `data/letters.json` under `colors`.

---

## Data files — edit these, not the code

**`data/jacket-sizes.json`** — one entry per size, derived from your size chart.

- `backPanel.widthIn` = chest circumference ÷ 2
- `printArea` = the usable rectangle, inset from the panel edges and between the yoke seam and the hem band
- `crownZone` = where the crown sits, above the yoke seam

⚠️ **The yoke and hem depths are estimated** at 24% and 13% of garment length, read off your sample photo. Measure two or three real jackets across the size range and correct them before this drives production.

**`data/letters.json`** — per-letter widths.

⚠️ **These widths are estimates.** Measure your actual chenille letters with calipers and replace them. Everything about centring and fit depends on these numbers being right. The height is uniform; the widths are not — an `I` is roughly half an `M`, which is exactly why the layout engine sums real widths instead of assuming a fixed pitch.

**`data/patches.json`** — the catalogue. Add a patch by appending an object:

```json
{
  "id": "blue-star",
  "name": "Blue Star",
  "category": "Stars",
  "colors": ["Blue", "Gold"],
  "widthIn": 2.0,
  "heightIn": 2.0,
  "licensed": false,
  "placeholderGlyph": "star",
  "image": "/patches/blue-star.png",
  "inStock": true
}
```

`placeholderGlyph` only picks the vector stand-in used until you add a photo. Available: `heart star crown diamond shield flower bow paw oval ball smiley rainbow` and a generic rounded rectangle for anything else.

`licensed: true` marks third-party IP (Barbie, Hello Kitty, Spider-Man, and so on). It shows an amber dot in the library so you can find them quickly. Use photographs of the physical patches you purchased as the image asset.

---

## Storage

Previews are saved to **browser localStorage**, because Vercel's filesystem is read-only at runtime. This means:

- Previews are per-browser and per-device. They do not sync between designers.
- Clearing site data deletes them. Export anything you need to keep.

To move to Supabase later, replace the six functions at the bottom of `lib/store.ts` (`listDesigns`, `getDesign`, `saveDesign`, `deleteDesign`, `duplicateDesign`, `patchUsage`). Nothing else in the codebase touches persistence, and the `Design` type already serialises to a clean table row.

---

## Project structure

```
app/
  page.tsx              dashboard, recent previews, patch usage
  new/page.tsx          order intake form
  editor/[id]/page.tsx  the studio
  patches/page.tsx      browsable catalogue
components/
  JacketCanvas.tsx      canvas, drag, snapping, selection
  NameBuilder.tsx       name input, per-letter colours, fit report
  PatchLibrary.tsx      search and filter
  PatchThumb.tsx        thumbnail renderer
  SidePanels.tsx        layers + properties
lib/
  types.ts              shared types, coordinate system notes
  layout.ts             fit engine, auto-centring, collision detection
  render.ts             all canvas drawing, asset fallbacks
  export.ts             PNG / JPEG / PDF / WhatsApp card
  store.ts              data access + localStorage
data/                   the three JSON files above
public/letters|patches|jackets   drop real assets here
```

---

## Keyboard shortcuts

| | |
|---|---|
| Arrow keys | nudge 0.05″ |
| Shift + arrows | nudge 0.25″ |
| Delete / Backspace | remove selection |
| Ctrl/Cmd + D | duplicate |
| Ctrl/Cmd + Z | undo |
| Ctrl/Cmd + Shift + Z | redo |

---

## Exports

| Format | Notes |
|---|---|
| PNG | 300 DPI, denim background |
| JPEG | 300 DPI, white background |
| PDF | 300 DPI, page sized to true physical inches |
| WhatsApp card | 1080 × 1500 approval card with order details |

"Open WhatsApp with message" copies the approval text to your clipboard and opens WhatsApp — attach the downloaded card image.

---

## Known gaps

- Back panel only. Front, sleeves and multiple jacket colours are scaffolded in the types but not built.
- No multi-user login or server sync.
- No CSV import from Shopify yet.
- The denim background is drawn procedurally. To use real jacket photos instead, add `public/jackets/size-N.png` and load it in `drawDenim()` in `lib/render.ts`.
