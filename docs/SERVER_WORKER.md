# Server & Worker Documentation

This document details the server-side logic handled by the Cloudflare Worker.

## Core Responsibilities

The worker (`everything-is-visualized-worker.js`) is the single entry point for the application, versioned as **3.0** with **Modular Flat-Bucket Support**. It manages routing, proxies content, and injects configuration into the HTML shell.

### Route Handling
- `/` → Serves the **Orbital Carousel** (home page) via `visualizer-carousel.js`.
- `/<trackId>` → Serves the track-specific visualizer app shell via `serveApp()`.
- `/audio/<trackId>` → Proxies audio files from R2 (whole-object; HTTP Range requests are not yet handled).
- `/image/<trackId>?i=<index>` → Proxies track images (Symbol, Full).
- `/assets/app/modules/*.js` → Serves ES6 modules from the ASSETS bucket (flat-file lookup).
- `/assets/app/visualizer-app.js` → Serves the main client orchestrator.

## Flat-Bucket Asset System
The worker uses a "Flat-Bucket" strategy for assets. All paths requested under `/assets/` are mapped to their final filename segment (e.g., `/assets/app/modules/visualizer-engine.js` becomes `visualizer-engine.js`) and fetched from the `ASSETS` R2 binding. This simplifies deployment and folder management within the bucket.

## Asset Caching (`handleAssetRequest`)
Because the flat bucket has no build step / content hashing, asset filenames are stable across deploys, so caching uses two strategies:

- **Code & data (`.js`/`.css`/`.json`):** **ETag revalidation.** Served with `Cache-Control: public, max-age=0, must-revalidate` plus the R2 object's `ETag`. The browser revalidates on every load via `If-None-Match`; unchanged files return a tiny `304` with no body (R2 stream is never consumed), and a redeploy returns a fresh `200` immediately. R2 derives the `ETag` from object content on every upload, so a manual re-upload is picked up automatically — no purge or version query needed. `etagMatches()` tolerates weak (`W/`) ETags, comma-lists, and `*`. There is intentionally **no edge cache** for these (each revalidation hits the worker + R2) — that is what guarantees deploys are never stale without versioned URLs.
- **Images (`.png`/`.jpg` via `/assets/`):** `Cache-Control: public, max-age=31536000, immutable` and stored in the Cloudflare Cache API (`caches.default`) so R2 is hit at most once per POP. Re-uploading a same-named image would require a cache purge — but track artwork is served via `/image/<trackId>` (below), not this route.

The dynamic HTML shell is served `no-store` (it injects per-track `CONFIG`).

## Environment Bindings

1.  **ASSETS (R2):**
    - Stores all client-side code, CSS, and shared JSON data (`lyrics.json`, `manifesto.json`, `rosetta.json`).
2.  **Track R2 Buckets (HYDROGEN, LITHIUM, etc.):**
    - One R2 bucket per track (uppercase name).
    - Stores audio masters (`.m4a`) and image assets (`.png`).
    - **Fallback:** If a bucket is missing, the worker proxies from `https://<trackId>.ichbinsoftware.com/<filename>`.

## Global Caching System
To minimize latency and R2 operations, the worker uses a global in-memory cache (`cachedAssets`) for JSON metadata. It persists for the lifetime of the worker isolate, pre-serializing `manifestoJson` and `rosettaJson` to avoid redundant stringification on every request.

## Track Configuration (`TRACKS`)
Each track is defined with:
- **Metadata:** Name, BPM, Key, Symbol, Color, Length.
- **Assets:** Master filename, image filenames.
- **Geometry:** Name and SVG icon for the UI/Carousel.
- **Particle Effects:** Array of 4 indices (0-27) defining the track's exclusive particle pool.

## The HTML Shell
The worker generates a dynamic HTML template with:
- **Dimensional Breach Aperture:** Track pages wrap the canvas in `<div id="aperture" class="state-loading">`.
- **Carousel Mode:** The home page initializes the `VisualizerCarousel` module.
- **Module Preloading:** Uses `<link rel="modulepreload">` for critical modules to reduce TTFB.
- **Boot Configuration:** Injects a global `CONFIG` object containing track metadata, lyrics, and rosetta data.

## Media Request Flow
1. Client requests `/audio/hydrogen`.
2. Worker resolves `hydrogen` and fetches `1.Hydrogen_Master.m4a`.
3. Worker checks for `env.HYDROGEN` R2 bucket.
4. If present, it serves the whole object from R2 with `writeHttpMetadata` (Content-Type, ETag) and an `Access-Control-Allow-Origin: *` header. (Range/`206 Partial Content` is not implemented.)
5. If absent, it falls back to the remote origin server.
