# Everything is Visualized

This file provides context for **AI Agents** (like you) working on the **Everything is Visualized (EVZ)** codebase.

## 1. Project Context

**EVZ** is a high-performance, browser-based music visualizer that runs entirely on **Cloudflare Workers** without a build step.

-   **Stack:** Plain ES6 JavaScript, Three.js (r160), GLSL.
-   **Environment:** Cloudflare Workers (Service Worker API) + OffscreenCanvas.
-   **Constraint:** **NO BUILD STEP.** All files are served directly. Imports use `.js` extensions. Native ES6 modules only.
-   **Architecture:** Version 3.0 | Modular Registry + Double-Buffered Transition System.

**Key Documentation:**
-   `docs/ARCHITECTURE.md` - Core system overview and "Three-File" strategy (~11k total JS lines).
-   `docs/PHASE_APPROACH.md` - 82 phases, track identities, and cinematic transitions.
-   `docs/VISUALIZER_SYSTEM.md` - Modular engine details, 181 effects, and `uAudioHistory`.
-   `docs/CLIENT_APP.md` - AudioController, LyricEngine, and the **Dimensional Breach** aperture.
-   `docs/SERVER_WORKER.md` - Cloudflare Worker routing and **Flat-Bucket** asset serving.
-   `docs/GUIDES.md` - Procedures for adding tracks, effects, and visual phases.
-   `docs/USAGE_MATRIX.md` - Detailed audit of phase, motion, and camera mode utilization.

## 2. Architecture Map

The visualizer engine uses a **double-buffered scene architecture** with specialized modules:

| Layer | Key File | Responsibility |
| :--- | :--- | :--- |
| **Server** | `everything-is-visualized-worker.js` (~285 lines) | **Entry Point.** Routing, flat-bucket asset proxying, HTML shell generation. |
| **Client** | `app/visualizer-app.js` (~530 lines) | **Main Thread.** Class-based orchestrator: Coordinates Audio, Lyrics, and UI. |
| **Engine** | `modules/visualizer-engine.js` (~560 lines) | **Orchestrator.** `VisualizerEngine` class. Double-buffering, pre-loading, spectral history. |
| **Scene** | `modules/visualizer-scene.js` (~430 lines) | **Phase Unit.** Isolated scene graph, camera, mesh, particles, Proxy-backed state. |
| **Transition** | `modules/visualizer-transition.js` (~580 lines) | **Compositor.** `TransitionManager` class - 20 blend modes via off-screen buffers. |
| **Carousel** | `modules/visualizer-carousel.js` (~580 lines) | **Selection.** Orbital 3D track selector for the home page. |
| **Audio** | `modules/visualizer-audio.js` (~140 lines) | **Analysis.** `AudioController` class. Web Audio API analysis and reactivity. |
| **Lyrics** | `modules/visualizer-lyrics.js` (~250 lines) | **Display.** `LyricEngine` class. Multilingual text distribution and effects. |
| **Config** | `modules/visualizer-config-*.js` | **Data.** System, effects (181), and phase (82) definitions. |
| **Shaders** | `modules/visualizer-shader-*.js` | **GLSL.** Modular registry for vertex, fragment, and bespoke phase logic. |
| **Particles** | `modules/visualizer-particles.js` (~720 lines) | **System.** `ParticleSystem` class with `SpatialGrid` and formation transitions. |
| **Motion** | `modules/visualizer-motion.js` (~430 lines) | **Math.** 27 motion algorithms with frame-rate independent physics. |
| **Camera** | `modules/visualizer-camera.js` (~350 lines) | **Control.** 25 camera mode handlers (aerial, drone, microscopic, etc.). |

## 3. Key Mental Models

### A. Double-Buffered Transition System
The system eliminates stutters by pre-loading and warming up the **NextScene** 3 seconds before transition. The **TransitionManager** blends both scenes over 5 seconds using off-screen `WebGLRenderTargets`.

### B. Dimensional Breach Aperture
A `clip-path`-driven system on the `<div id="aperture">` element. Transitions between `loading`, `idle` (porthole with parallax), and `playing` (full immersion) states. PAUSE/END triggers a 700ms contraction.

### C. Modular Shader Registry
Do not manually edit large shader strings. Register chunks in `visualizer-shader-*.js` files using the `shaderRegistry` and dynamic indexing via `getIdx('effectName')`.

### D. Spectral History Texture
The `uAudioHistory` (128x64) texture captures both frequency spectrum and time depth, enabling sophisticated "Spectral Sculpting" displacement and history-based visuals.

### E. GC-Free & Performance
Reuse objects at module scope. All lerps must be frame-rate independent (`Math.exp` or `Math.pow`). The visualizer throttles based on three device tiers (High/Medium/Low).

## 4. Development Standards

1. **Imports:** Always use `.js` extension.
2. **State:** Use the `state` Proxy for writes; hot-loops should use `effectArray` for direct access.
3. **Phases:** Every phase is isolated; do not rely on state carrying over from the previous phase.
4. **Disposal:** Atomic cleanup of geometries, materials, and textures is mandatory in `VisualizerScene.dispose()`.
