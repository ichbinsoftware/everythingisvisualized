# Everything is Visualized

[![License: CC0-1.0](https://img.shields.io/badge/License-CC0%201.0-lightgrey.svg?style=flat-square)](http://creativecommons.org/publicdomain/zero/1.0/)
[![Status: Public Infrastructure](https://img.shields.io/badge/Status-Public_Infrastructure-2ecc71.svg?style=flat-square)](https://evz.ichbinsoftware.com/)
![Tracks: 7](https://img.shields.io/badge/Stems-7-yellow.svg?style=flat-square)


<div align="center">
  <img src="src/images/evz.png" width="640" alt="Software-Entwicklungskit - Everything is Visualized">
</div>

<br/>

A real-time 3D music visualizer for the album **[Everything is Free](https://github.com/ichbinsoftware/everythingisfree)** — seven tracks, each rendered as its own living world of geometry, light, and motion by a custom WebGL engine that runs entirely inside a single Cloudflare Worker.

Point it at a track and the sound becomes structure: the geometry answers the bass, the surface flickers with the treble, and a rolling history of the full frequency spectrum drives the shaders frame by frame. Every few seconds the scene dissolves into the next of **82 hand-built visual phases** — each with its own shape language, palette, motion, and camera — so no two minutes look alike. The manifesto streams across the screen in thirteen languages as it plays.

Nothing is compiled or hidden: no build step, no black box — just native ES6 modules and standard WebGL, every shader and motion algorithm exposed, all of it CC0.

**[evz.ichbinsoftware.com](https://evz.ichbinsoftware.com)**

---

## ✨ What it does

Each track has a unique visual identity — dedicated geometry, color palette, and a pool of exclusive phases that only appear for that track. Phases cycle every 7 seconds with cinematic double-buffered transitions between them.

- **82 visual phases** across 7 tracks (16 shared + 66 track-exclusive)
- **181 configurable effects** — bloom, glitch, toon, ASCII, spectral sculpting, and more
- **27 motion modes** and **25 camera handlers**
- **20 transition blend modes** — Crossfade, Shatter, Datamosh, Spiral, Glitch, and more
- **Spectral History Texture** — 128×64 rolling audio buffer available to all shaders
- **Dimensional Breach Aperture** — clip-path porthole that opens to full-screen on play

## Rosetta

The lyric engine distributes the manifesto text across the screen in **13 languages simultaneously** — Arabic, French, German, Hebrew, Hindi, Indonesian, Japanese, Korean, Mandarin, Portuguese, Spanish, Swahili, and Ukrainian — cycling translations mid-phrase so no two viewings are identical.

## 🎵 Tracks

7 tracks, Named after alkali metals.

| # | Track | Symbol | BPM | Key | Stems | Link |
|:--|:------|:------:|:---:|:---:|:-----:|:-----|
| 1 | Hydrogen | <img src="src/1.Hydrogen/artwork/Hydrogen-Symbol-1000x1000.png" width="40" height="40" alt="H"> | 132 | D Major | 12 | [View →](https://evz.ichbinsoftware.com/hydrogen) |
| 2 | Lithium | <img src="src/2.Lithium/artwork/Lithium-Symbol-1000x1000.png" width="40" height="40" alt="Li"> | 124 | G minor | 38 | [View →](https://evz.ichbinsoftware.com/lithium) |
| 3 | Sodium | <img src="src/3.Sodium/artwork/Sodium-Symbol-1000x1000.png" width="40" height="40" alt="Na"> | 140 | G minor | 28 | [View →](https://evr.ichbinsoftware.com/sodium) |
| 4 | Potassium | <img src="src/4.Potassium/artwork/Potassium-Symbol-1000x1000.png" width="40" height="40" alt="K"> | 90 | C Major | 19 | [View →](https://evz.ichbinsoftware.com/potassium) |
| 5 | Rubidium | <img src="src/5.Rubidium/artwork/Rubidium-Symbol-1000x1000.png" width="40" height="40" alt="Rb"> | 132 | G Major | 9 | [View →](https://evz.ichbinsoftware.com/rubidium) |
| 6 | Caesium | <img src="src/6.Caesium/artwork/Caesium-Symbol-1000x1000.png" width="40" height="40" alt="Cs"> | 130 | C Major | 16 | [View →](https://evz.ichbinsoftware.com/caesium) |
| 7 | Francium | <img src="src/7.Francium/artwork/Francium-Symbol-1000x1000.png" width="40" height="40" alt="Fr"> | 128 | B♭ Major | 26 | [View →](https://evz.ichbinsoftware.com/francium) |


### 🏗️ Architecture 

No build step. Plain ES6 modules served directly from a Cloudflare Worker.

```
Cloudflare Worker → visualizer-app.js (main thread)
                      → visualizer-engine.js (OffscreenCanvas worker)
```

Three.js r160 · OffscreenCanvas · Web Audio API · Cloudflare R2

## Deployment

Runs as a single Cloudflare Worker. Deployment configuration is not included in this repository.

## 📚 Documentation

See [`docs/`](docs/) for architecture, phase design, effects system, and development guides.


## 👥 Credits

- **Music & Production:** Software-Entwicklungskit · [@ichbinsoftware](https://www.instagram.com/ichbinsoftware/)
- **Artwork:** Maubere

## ⚖️ License

**CC0 1.0 Universal** — Public Domain

You may copy, modify, distribute, remix, and commercialize this work without permission, credit, or restriction.

## 🔗 Related

- [ichbinsoftware/everythingisfree](https://github.com/ichbinsoftware/everythingisfree) — Album stems, artwork, npm package

- [ichbinsoftware/everythingisremixed](https://github.com/ichbinsoftware/everythingisremixed) — Online remixer, efffects bus and online sharing

---

> *The music is free. So is the code that plays it.* — [MANIFESTO.md](MANIFESTO.md)