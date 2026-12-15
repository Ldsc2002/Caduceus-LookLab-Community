# Caduceus LookLab Community

A community recipe-sharing web app for [Caduceus for OM-3](https://github.com/androidfanman/caduceus-om3) and [Caduceus for E-P7](https://github.com/cakelesscoder/caduceus-ep7) film looks. All recipe previews are rendered live in the browser using LookLab's rendering engine—no user photos are ever uploaded or stored on a server.

## Features

- **OM-3 & E-P7 Cross-Compatibility:**
  - Submit recipes using OM-3 `op1_…` links/codes, E-P7 Crockford base32 share codes/links, `om3.1.`/`om3.2.` camera photo codes, or by dragging and dropping a Caduceus JPEG (EXIF extracted locally in the browser; image discarded immediately).
  - Automatic bidirectional calibration conversion between OM-3 (`OM3_CAL`) and E-P7 (`GAIN_POS`/`GAIN_NEG`, hue sign/scale, luminance, WB, halation, and grain) so recipes translate as closely as possible across both cameras.
  - Each recipe stores its original camera (`om3` or `ep7`), shown as a badge on gallery cards and detail pages, with an **All Cameras / OM-3 / E-P7** filter dropdown on the main gallery.
  - Recipe detail pages include an **OM-3 / E-P7** preview calibration toggle, a full **Recipe Settings** breakdown (Tone & Contrast, WB, Effects/Texture, an interactive **12-Sector Colour Wheel Visualizer** + table, and OM-3 Split Toning/RGB Curves/Colour Mix), client-side **Recipe Card & Preview Download**, **Shareable Links & QR Codes** (for the recipe page, OM-3 LookLab, or E-P7 Panel, plus Web Share API on mobile), copyable OM-3 `op1_…` and E-P7 share codes, and direct **Open in OM-3 LookLab** / **Open in E-P7 LookLab** links.
- **Client-Side LookLab Rendering:** Reuses LookLab's exact `op1_…` parser, E-P7 `sharecode.ts` codec, and Canvas 2D rendering pipeline via a singleton offscreen canvas render queue with `IntersectionObserver` lazy rendering and in-memory object URL caching.
- **Curated Scenes + Local Photo Testing:** Switch between 6 bundled CC0 reference scenes or load your own JPEG/PNG into browser memory (`URL.createObjectURL`) to preview every recipe locally.
- **Gallery, Detail View, Compare, Author Profiles, Saved Bank & My Recipes:** Search by title/author, filter by camera or tags, sort by Newest or Most Liked, scrub an interactive Before/After split slider, compare any two recipes side-by-side or with a split wipe plus settings diff (`/#/compare/:idA/:idB`), click any author's name to view their profile (`/#/user/:id`), like/save recipes to your **Saved** (`/#/saved`) collection and export them directly as an **OM-3 Bank (`ob1_…`, up to 20 looks)** or **E-P7 Pack (`pk1_…`, up to 32 looks)**, and manage your published recipes on **My Recipes** (`/#/my-recipes`).
- **PocketBase Backend:** Lightweight auth, `recipes` (including dedicated `camera` field), and `likes` collections with public read, authenticated create, and owner-only edit/delete API rules.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your PocketBase URL:
   ```bash
   cp .env.example .env
   ```
3. Import `pb_schema.json` into your PocketBase Admin UI (**Settings → Import collections**, leaving **Delete missing collections and fields** unchecked).
4. Start the dev server:
   ```bash
   npm run dev
   ```

## Deploying to GitHub Pages

1. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Go to **Settings → Secrets and variables → Actions → Variables → Repository variables** and add:
   - `VITE_PB_URL`: Your hosted PocketBase URL (e.g. `https://your-pod.pikapods.net`)
   - `VITE_LOOKLAB_URL` *(optional)*: Defaults to `https://androidfanman.github.io/caduceus-om3/looklab/`
   - `VITE_EP7_LOOKLAB_URL` *(optional)*: Defaults to `https://cakelesscoder.github.io/caduceus-ep7/`
3. Push to `main` — `.github/workflows/deploy.yml` will build and deploy `dist/` automatically.
