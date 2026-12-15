# AGENTS.md — Caduceus LookLab Community

This file provides architectural context, conventions, and gotchas for AI coding agents working in this repository.

## Project Overview

A community recipe-sharing web app for **Caduceus for OM-3** (`androidfanman/caduceus-om3`) and **Caduceus for E-P7** (`cakelesscoder/caduceus-ep7`) film looks.

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`), deployed to **GitHub Pages** via `.github/workflows/deploy.yml`.
- **Routing:** `react-router-dom` with `HashRouter` (`/#/`, `/#/recipe/:id`, `/#/my-recipes`) so refreshes never 404 on GitHub Pages. `vite.config.ts` uses `base: process.env.VITE_BASE_PATH || './'`.
- **Backend:** **PocketBase** (hosted on PikaPods) via the official `pocketbase` JS SDK (`src/lib/pb.ts`), configured via `VITE_PB_URL` in `.env` (or GitHub Repository Variables for CI).
- **Hard Constraint — Zero User Image Storage:** Never upload or store user photos on any server. All recipe previews are rendered client-side, local test photos use `URL.createObjectURL` in browser memory only, and Caduceus JPEG EXIF extraction reads only the first 256 KB in the browser and discards the file.

## Repository Structure

```text
.
├── .github/workflows/deploy.yml   # Builds dist/ and deploys to GitHub Pages
├── pb_schema.json                 # PocketBase v0.23+ importable schema (recipes + likes)
├── public/samples/                # 6 CC0 LookLab reference photos + CREDITS.md
└── src/
    ├── looklab/                   # Vendored LookLab engine & codecs
    │   ├── preview.ts             # Canvas 2D CPU renderLook() for both 'om3' and 'ep7'
    │   ├── codec.ts               # op1_… / E-P7 / EXIF codecs + toEp7Look/fromEp7Look
    │   ├── sharecode.ts           # E-P7 Crockford base32 share code encoder/decoder
    │   ├── pack.ts                # Shared Look & Pack types/parsers
    │   ├── om3.ts, om3films.ts    # OM-3 profile & photo code (om3.1./om3.2.) logic
    │   ├── tone.ts, split.ts, curves.ts, format.ts
    │   └── data/                  # om3films.json, tone_hsm.json
    ├── engine/
    │   └── renderQueue.ts         # Singleton offscreen <canvas> sequential render queue + LRU cache
    ├── hooks/
    │   └── useRecipePreview.ts    # IntersectionObserver + renderQueue hook
    ├── context/
    │   ├── AuthContext.tsx        # PocketBase authStore wrapper
    │   └── SampleImageContext.tsx # Curated scenes + local photo URL.createObjectURL lifecycle
    ├── lib/
    │   ├── pb.ts                  # PocketBase client instance
    │   └── recipes.ts             # CRUD, likes, and getRecipeOrigin()
    ├── components/
    │   ├── Header.tsx             # Single-line responsive header + SceneSwitcher
    │   ├── SceneSwitcher.tsx      # Mobile <select> dropdown / Desktop thumbnail pills
    │   ├── FilterBar.tsx          # Search, Camera dropdown (All/OM-3/E-P7), tags, sort
    │   ├── RecipeCard.tsx         # Lazy-rendered card with OM-3/E-P7 origin badge
    │   ├── SubmitRecipeModal.tsx  # Paste op1_… / E-P7 code or drop Caduceus JPEG
    │   └── AuthModal.tsx          # Login / Sign Up modal
    └── pages/
        ├── GalleryPage.tsx
        ├── RecipeDetailPage.tsx   # Before/After + OM-3/E-P7 preview toggle + share codes
        └── MyRecipesPage.tsx      # Logged-in user's published recipes with Edit/Delete
```

## Critical Implementation Details & Gotchas

1. **Singleton Render Queue (`src/engine/renderQueue.ts`):**
   - Lives outside React to avoid canvas/memory churn on scrolling grids.
   - Caches downscaled source `ImageData` per `(sampleId, maxWidth)` and rendered blob object URLs per `(recipeId, sampleId, maxWidth, camera)` with LRU eviction and `URL.revokeObjectURL` cleanup.
   - Always pair gallery cards with `useRecipePreview` (`IntersectionObserver`) so off-screen cards are not rendered eagerly.

2. **OM-3 ↔ E-P7 Compatibility (`src/looklab/codec.ts` & `src/looklab/sharecode.ts`):**
   - All recipes are stored canonically in PocketBase's `op1_code` field as `op1_…` deflated JSON, with the original camera stored in the dedicated `camera` field (`'om3' | 'ep7'`), **not** in `tags`.
   - **Important radix gotcha in `sharecode.ts`:** E-P7 v2/v4/v6/v8 share codes encode Blacks/Whites in `-5..5` (radix 11), whereas OM-3 `pack.ts` defines `TONE_BW_MAX = 7` (radix 15). `sharecode.ts` MUST continue using its local `ep7ToneLimit` (`±5` for Blacks/Whites, `±7` for H/S/M) rather than `pack.ts`'s `toneLimit`.
   - **Calibration remapping:** `toEp7Look()` remaps OM-3 `OM3_CAL` hue (including sign flip), saturation, luminance (`2.44×`), WB, halation, and grain to E-P7's scale. `fromEp7Look()` is its inverse when importing E-P7 share codes. Monochrome looks (`kind === 'mono'`) are E-P7-only and skip remapping.
   - **External LookLab URLs:** OM-3 LookLab lives at `https://androidfanman.github.io/caduceus-om3/looklab/?camera=om3#<op1>`, while E-P7 Control Panel lives at the root `https://cakelesscoder.github.io/caduceus-ep7/#<code>` (no `/looklab/` subpath).

3. **PocketBase Schema (`pb_schema.json`):**
   - Targets PocketBase v0.23+: every collection must include an explicit `primaryKey: true` `id` field and explicit `created`/`updated` `autodate` fields.
   - API rules enforce public read, authenticated create (`@request.body.author = @request.auth.id`), and owner-only update/delete.

4. **Mobile Responsiveness:**
   - Keep header action buttons single-line (`whitespace-nowrap shrink-0`).
   - Keep `SceneSwitcher` as a `<select>` dropdown on mobile (`sm:hidden`) and thumbnail pills on desktop (`hidden sm:flex`).
   - Avoid absolute-positioned icons overlapping `<select>` text on Safari/macOS; use flex containers instead.

## Commands & Conventions

- **Install:** `npm install`
- **Dev server:** `npm run dev`
- **Type-check & build:** `npm run build` (`tsc -b && vite build`) — always verify this passes before committing.
- **Secrets:** Never commit `.env` or `.env.*` (only `.env.example` is tracked).
- **Documentation:** Update `README.md` whenever making significant feature or setup changes.
