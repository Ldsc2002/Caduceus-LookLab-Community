# Caduceus LookLab Community

A community recipe-sharing web app for [Caduceus LookLab](https://github.com/androidfanman/caduceus-om3) (OM-3 film looks). All recipe previews are rendered live in the browser using LookLab's rendering engine—no user photos are ever uploaded or stored on a server.

## Features

- **Client-Side LookLab Rendering:** Reuses LookLab's `op1_…` parser and Canvas 2D rendering pipeline via a singleton offscreen canvas render queue with `IntersectionObserver` lazy rendering.
- **Curated Scenes + Local Photo Testing:** Switch between 6 bundled CC0 reference scenes or load your own JPEG/PNG into browser memory (`URL.createObjectURL`) to preview every recipe locally.
- **EXIF Recipe Extraction:** Drag and drop a Caduceus OM-3 JPEG to extract its embedded recipe in the browser (the photo is discarded immediately).
- **Gallery & Detail Views:** Search by title/author, filter by tags, sort by Newest or Most Liked, toggle Before/After, copy `op1_…` codes, or open directly in LookLab.
- **PocketBase Backend:** Lightweight auth, recipes, and likes collections with owner-only edit/delete rules.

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
2. Go to **Settings → Secrets and variables → Actions → Variables** and add:
   - `VITE_PB_URL`: Your hosted PocketBase URL (e.g. `https://your-pod.pikapods.net`)
   - `VITE_LOOKLAB_URL` *(optional)*: Defaults to `https://androidfanman.github.io/caduceus-om3/looklab/`
3. Push to `main` — `.github/workflows/deploy.yml` will build and deploy `dist/` automatically.
