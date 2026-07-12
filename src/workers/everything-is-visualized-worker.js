// ==========================================
// Cloudflare Worker: EVZ -  Visualizer
// Version: 3.0 | Modular Flat-Bucket Support
// ==========================================

const TRACKS = {
  'hydrogen': {
    name: 'Hydrogen', bpm: 132, key: 'D Major', symbol: 'H', color: '#25daf0', length: '5:16',
    master: '1.Hydrogen_Master.m4a',
    images: ['Hydrogen-Symbol-1000x1000.png', 'Hydrogen-1000x1000.png'],
    geometry: { name: 'Octahedron', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L22 12L12 22L2 12Z"/><path d="M12 2V22"/><path d="M2 12H22"/></svg>' },
    particleEffects: [3, 7, 14, 15]
  },
  'lithium': {
    name: 'Lithium', bpm: 124, key: 'G minor', symbol: 'Li', color: '#cf2739', length: '5:27',
    master: '2.Lithium_Master.m4a',
    images: ['Lithium-Symbol-1000x1000.png', 'Lithium-1000x1000.png'],
    geometry: { name: 'Plane', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="8"/><path d="M4 12H20"/></svg>' },
    particleEffects: [2, 8, 16, 17]
  },
  'sodium': {
    name: 'Sodium', bpm: 140, key: 'G minor', symbol: 'Na', color: '#f7ca47', length: '5:04',
    master: '3.Sodium_Master.m4a',
    images: ['Sodium-Symbol-1000x1000.png', 'Sodium-1000x1000.png'],
    geometry: { name: 'Box', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="5" width="14" height="14"/><path d="M5 5L2 8M19 5L22 8M5 19L2 16M19 19L22 16"/><rect x="2" y="8" width="20" height="8" opacity="0.3"/></svg>' },
    particleEffects: [4, 9, 18, 19]
  },
  'potassium': {
    name: 'Potassium', bpm: 90, key: 'C Major', symbol: 'K', color: '#8f01ff', length: '4:09',
    master: '4.Potassium_Master.m4a',
    images: ['Potassium-Symbol-1000x1000.png', 'Potassium-1000x1000.png'],
    geometry: { name: 'Cone', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L22 20H2Z"/><ellipse cx="12" cy="20" rx="10" ry="2"/><path d="M12 2L12 20"/></svg>' },
    particleEffects: [0, 10, 20, 21]
  },
  'rubidium': {
    name: 'Rubidium', bpm: 132, key: 'G Major', symbol: 'Rb', color: '#c71585', length: '4:36',
    master: '5.Rubidium_Master.m4a',
    images: ['Rubidium-Symbol-1000x1000.png', 'Rubidium-1000x1000.png'],
    geometry: { name: 'Cylinder', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="6" ry="2"/><ellipse cx="12" cy="18" rx="6" ry="2"/><path d="M6 6V18"/><path d="M18 6V18"/></svg>' },
    particleEffects: [6, 11, 22, 23]
  },
  'caesium': {
    name: 'Caesium', bpm: 130, key: 'C Major', symbol: 'Cs', color: '#afa0ef', length: '3:56',
    master: '6.Caesium_Master.m4a',
    images: ['Caesium-Symbol-1000x1000.png', 'Caesium-1000x1000.png'],
    geometry: { name: 'Torus', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="8" ry="4"/><ellipse cx="12" cy="12" rx="4" ry="8"/></svg>' },
    particleEffects: [5, 12, 24, 25]
  },
  'francium': {
    name: 'Francium', bpm: 128, key: 'B Major', symbol: 'Fr', color: '#c1c1c1', length: '4:54',
    master: '7.Francium_Master.m4a',
    images: ['Francium-Symbol-1000x1000.png', 'Francium-1000x1000.png'],
    geometry: { name: 'Torus Knot', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4C8 4 6 8 8 12C10 16 14 16 16 12C18 8 16 4 12 4"/><circle cx="12" cy="12" r="2"/></svg>' },
    particleEffects: [1, 13, 26, 27]
  },
};

const PARTICLE_EFFECT_NAMES = ['SPIRAL', 'WARP', 'RAIN', 'BREATH', 'SWARM', 'RINGS', 'BUBBLES', 'CONSTELLATION', 'WAVE', 'GRID', 'VORTEX', 'HELIX', 'FIREFLIES', 'STROBE', 'ORBITAL', 'FUSION', 'CHARGE', 'CRYSTAL', 'ION', 'MIST', 'PULSE', 'FLAME', 'SPECTRUM', 'DECAY', 'CHRONOS', 'FLUID', 'FISSION', 'PHANTOM'];

let cachedAssets = null;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. ASSET HANDLER (JS, CSS, JSON, Modules) — flat bucket: use filename only
    if (path.startsWith('/assets/') || path.match(/\.(js|css|json|png|jpg|jpeg)$/)) {
      const flatName = path.replace('/assets/', '').replace(/^\//, '').split('/').pop();
      return handleAssetRequest(flatName, request, env, ctx);
    }

    // 2. MEDIA
    if (path.startsWith('/audio/') || path.startsWith('/image/')) {
      const type = path.startsWith('/audio/') ? 'audio' : 'image';
      const trackId = path.split('/')[2];
      return handleMediaRequest(trackId, type, request, env, ctx, url);
    }

    // 3. DATA
    if (!cachedAssets) {
      const [lyricsRaw, manifestoRaw, rosettaRaw] = await Promise.all([
        fetchAssetSafely(env, 'lyrics.json', true),
        fetchAssetSafely(env, 'manifesto.json', true),
        fetchAssetSafely(env, 'rosetta.json', true)
      ]);
      const lyricsData = lyricsRaw ? JSON.parse(lyricsRaw) : {};
      const manifestoLines = manifestoRaw ? JSON.parse(manifestoRaw) : [];
      const rosetta = rosettaRaw ? JSON.parse(rosettaRaw) : {};
      cachedAssets = {
        lyricsData,
        manifestoLines,
        rosetta,
        // Pre-serialized — same on every request, avoid per-request JSON.stringify
        manifestoJson: JSON.stringify(manifestoLines),
        rosettaJson: JSON.stringify(rosetta)
      };
    }

    const { lyricsData, manifestoJson, rosettaJson } = cachedAssets;
    const trackId = resolveTrackId(path);
    const track = trackId ? TRACKS[trackId] : null;
    return serveApp(track, trackId, lyricsData, manifestoJson, rosettaJson, url.searchParams.get('p'));
  },
};

function assetContentType(flatName) {
  if (flatName.endsWith('.css')) return 'text/css';
  if (flatName.endsWith('.json')) return 'application/json';
  if (flatName.endsWith('.png')) return 'image/png';
  if (flatName.endsWith('.jpg') || flatName.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/javascript';
}

function assetNotFound(flatName) {
  return new Response(JSON.stringify({ error: 'Asset Not Found', tried: flatName }), {
    status: 404, headers: { 'Content-Type': 'application/json' }
  });
}

// Robust ETag comparison: tolerate weak (W/) prefixes, comma-separated lists, and `*`.
function etagMatches(ifNoneMatch, etag) {
  if (!ifNoneMatch || !etag) return false;
  const target = etag.replace(/^W\//, '');
  return ifNoneMatch.split(',').some(t => {
    t = t.trim();
    return t === '*' || t.replace(/^W\//, '') === target;
  });
}

// Asset serving with caching.
//  - Images: immutable (artwork for a given filename never changes) + edge Cache API
//    so R2 is hit at most once per POP.
//  - JS/CSS/JSON: ETag revalidation. The browser revalidates every load (max-age=0),
//    but unchanged assets return a tiny 304 with NO body transfer from R2 — so repeat
//    loads cost almost nothing while a new deploy is always picked up immediately
//    (no version-bust required for the build-step-less flat bucket).
async function handleAssetRequest(flatName, request, env, ctx) {
  if (!env.ASSETS) return assetNotFound(flatName);
  const contentType = assetContentType(flatName);
  const isImage = /\.(png|jpe?g)$/.test(flatName);

  if (isImage) {
    const cache = caches.default;
    const cacheKey = new Request(`https://evz.assets.internal/${flatName}`);
    const hit = await cache.match(cacheKey);
    if (hit) return hit;

    const obj = await env.ASSETS.get(flatName);
    if (!obj) return assetNotFound(flatName);
    const resp = new Response(obj.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      }
    });
    ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  }

  // Code/data: revalidate against the current R2 object's ETag.
  const obj = await env.ASSETS.get(flatName);
  if (!obj) return assetNotFound(flatName);
  const etag = obj.httpEtag;
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Access-Control-Allow-Origin': '*',
  };
  if (etag) headers['ETag'] = etag;

  if (etagMatches(request.headers.get('If-None-Match'), etag)) {
    // Unchanged — 304, body stream is never consumed (no R2 egress).
    return new Response(null, { status: 304, headers });
  }
  return new Response(obj.body, { headers });
}

async function fetchAssetSafely(env, filename, asText = false) {
  if (!env.ASSETS) return null;
  try {
    const obj = await env.ASSETS.get(filename);
    if (!obj) return null;
    if (typeof obj === 'string') return obj;
    // asText for JSON parsing; otherwise stream body to preserve binary data
    if (asText && obj.text) return await obj.text();
    if (obj.body) return obj.body;
    return obj;
  } catch (e) { return null; }
}

function resolveTrackId(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  for (const seg of segments) if (TRACKS[seg]) return seg;
  return '';
}

async function handleMediaRequest(trackId, type, request, env, ctx, url) {
  if (!TRACKS[trackId]) return new Response('Track not found', { status: 404 });
  let filename = type === 'audio' ? TRACKS[trackId].master : TRACKS[trackId].images[parseInt(url.searchParams.get('i')) || 0];
  const bucket = env[trackId.toUpperCase()];
  if (!bucket) return fetch(`https://${trackId}.ichbinsoftware.com/${filename}`, { headers: request.headers });
  
  const object = await bucket.get(filename);
  if (!object) return new Response('Not Found', { status: 404 });
  
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(object.body, { headers });
}

async function serveApp(track, trackId, lyricsData, manifestoJson, rosettaJson, debugPhase) {
  const trackJson = track ? JSON.stringify(track) : 'null';
  const trackGeoJson = (track && track.geometry) ? JSON.stringify(track.geometry) : 'null';
  const trackLyrics = lyricsData[trackId] || '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <title>${track ? `${track.name} - EVZ` : 'EVZ'}</title>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  ${!track ? '<link rel="modulepreload" href="/assets/app/modules/visualizer-carousel.js">' : ''}
  <link rel="modulepreload" href="/assets/app/visualizer-app.js">
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/app/visualizer-style.css">
  <style>:root { --accent: ${track ? track.color : '#fff'}; }</style>
</head>
<body>
  <div id="loader"><div class="loader-text">SYSTEM INITIALIZING</div></div>
  ${track ? `<div id="aperture" class="state-loading"><div id="aperture-glow"></div><canvas id="viz"></canvas></div>` : '<canvas id="viz"></canvas>'}
  <div id="ui">
    <header>
      <div>
        <span class="status-dot"></span>${track ? 'ONLINE' : 'STANDBY'}
        <button id="themeToggle" class="theme-toggle" aria-label="Toggle theme">
          <svg class="sun-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
          <svg class="moon-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
        </button>
      </div>
      <div>${track ? track.name.toUpperCase() : ''}</div>
      <div id="header-countdown">${track ? track.length : 'EVZ'}</div>
    </header>
    ${!track ? `
      <div class="carousel-info" id="carousel-info">
        <div class="carousel-info-symbol" id="ci-symbol">${TRACKS[Object.keys(TRACKS)[0]].symbol}</div>
        <div class="carousel-info-name" id="ci-name">${TRACKS[Object.keys(TRACKS)[0]].name.toUpperCase()}</div>
        <div class="carousel-info-meta" id="ci-meta">${TRACKS[Object.keys(TRACKS)[0]].geometry.name} | ${TRACKS[Object.keys(TRACKS)[0]].bpm} | ${TRACKS[Object.keys(TRACKS)[0]].length}</div>
        <a href="#" class="carousel-info-hint" id="ci-hint">CLICK TO ENTER</a>
      </div>
      <div class="carousel-fallback" id="carousel-fallback" style="display:none;">
        <div style="overflow-y: auto; height: 100%; -webkit-overflow-scrolling: touch;">
          <div class="track-grid">
            ${Object.keys(TRACKS).map(id => `
              <a href="/${id}" class="track-card" style="--accent: ${TRACKS[id].color}">
                <div class="symbol">${TRACKS[id].symbol}</div>
                <strong>${TRACKS[id].name.toUpperCase()}</strong>
                <div class="geo-row">
                   <span class="geo-icon">${TRACKS[id].geometry.icon}</span>
                   <span class="geo-name">${TRACKS[id].geometry.name}</span>
                </div>
              </a>
            `).join('')}
          </div>
          <footer>
            <p><strong>Everything is Free</strong> · CC0 1.0 Universal · Zero Restrictions</p>
            <p style="margin-top: 8px;">
              <a href="https://github.com/ichbinsoftware/everythingisvisualized" target="_blank" rel="noopener noreferrer">GitHub</a>
              &nbsp;·&nbsp;
              <a href="https://software-entwicklungskit.bandcamp.com" target="_blank" rel="noopener noreferrer">Bandcamp</a>
            </p>
          </footer>
        </div>
      </div>
      <footer class="carousel-footer">
        <p><strong>Everything is Free</strong> · CC0 1.0 Universal · Zero Restrictions</p>
        <p style="margin-top: 8px;">
          <a href="https://github.com/ichbinsoftware/everythingisvisualized" target="_blank" rel="noopener noreferrer">GitHub</a>
          &nbsp;·&nbsp;
          <a href="https://software-entwicklungskit.bandcamp.com" target="_blank" rel="noopener noreferrer">Bandcamp</a>
        </p>
      </footer>
    ` : `
      <div id="center-stage"></div>
      <div id="time-display"></div>
      <div class="controls"><button id="back-btn"><</button><button id="reload-btn">↻</button><button id="play-btn">PLAY</button></div>
    `}
  </div>
  <script>
    const CONFIG = {
      track: ${trackJson}, id: "${trackId}", geo: ${trackGeoJson}, lyrics: ${JSON.stringify(trackLyrics)},
      manifesto: ${manifestoJson}, rosetta: ${rosettaJson},
      debugPhase: ${JSON.stringify(debugPhase || '')},
      particleEffects: ${trackId ? JSON.stringify(TRACKS[trackId].particleEffects) : 'null'},
      particleNames: ${JSON.stringify(PARTICLE_EFFECT_NAMES)}
    };
  </script>
  <script type="module" src="/assets/app/visualizer-app.js"></script>
  ${!track ? `<script>
    window.__EVZ_TRACKS = ${JSON.stringify(Object.fromEntries(
      Object.entries(TRACKS).map(([id, t]) => [id, { name: t.name, symbol: t.symbol, color: t.color, bpm: t.bpm, key: t.key, length: t.length, geometry: { name: t.geometry.name } }])
    ))};
  </script>
  <script type="module">
    import { initCarousel } from '/assets/app/modules/visualizer-carousel.js';
    const canvas = document.getElementById('viz');
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const lastTrack = sessionStorage.getItem('evz-last-track') || '';
    const carousel = initCarousel(canvas, window.__EVZ_TRACKS, theme, lastTrack);
    if (carousel) {
      document.body.classList.add('carousel-active');
      carousel.setInfoPanel(
        document.getElementById('carousel-info'),
        {
          symbol: document.getElementById('ci-symbol'),
          name: document.getElementById('ci-name'),
          meta: document.getElementById('ci-meta'),
          hint: document.getElementById('ci-hint'),
        }
      );
    } else {
      document.getElementById('carousel-fallback').style.display = '';
      document.getElementById('carousel-info').style.display = 'none';
      document.querySelector('.carousel-footer').style.display = 'none';
    }
  </script>` : ''}
</body></html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' } });
}