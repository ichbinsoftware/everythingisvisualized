# Architecture Overview

**Everything is Visualized (EVZ)** uses a clean separation of concerns across three JavaScript files with a modular visualizer engine. This architecture ensures durability, inspectability, and smooth performance.

## The Three-File Architecture

The application is split across three primary files:

### 1. Cloudflare Worker (Server-side)
**File:** `everything-is-visualized-worker.js` (~285 lines)
- **Role:** The entry point. Handles HTTP routing, request processing, and asset serving.
- **Key Functions:**
    - Serves the main HTML application shell via `serveApp()`.
    - Proxies audio files via `/audio/<trackId>` endpoints.
    - Proxies images via `/image/<trackId>?i=<index>` endpoints.
    - Serves client-side JavaScript assets from ASSETS binding.
    - Injects configuration data (track metadata, particle effects, geometry) into the HTML template.

### 2. Client Application
**File:** `app/visualizer-app.js` (~530 lines)
- **Role:** The main thread controller. Manages UI and Worker Coordination.
- **Key Functions:**
    - Worker messaging protocol (communicates with OffscreenCanvas worker).
    - UI interaction handlers (play/pause, drag-to-rotate, resize).
    - Coordinates Audio and Lyric modules.
    - Page Visibility API integration.
    - Light/dark theme system.

### 3. Visualizer Engine (Modular)
**Main File:** `app/modules/visualizer-engine.js` (~560 lines)
- **Role:** The graphics orchestrator. Runs in a separate thread (OffscreenCanvas).
- **Key Functions:**
    - `VisualizerEngine` class managing double-buffered scene lifecycle.
    - Pre-loads upcoming scenes 3 seconds before transition.
    - Shader pre-compilation and LRU caching via modular registry.
    - Zero-copy circular buffer for spectral history texture.
    - Dispatches to specialized modules for scene/transition handling.

**Modules (20+ total):**
- **visualizer-audio.js**: AudioController class. Web Audio API analysis and reactivity (~140 lines).
- **visualizer-lyrics.js**: LyricEngine and SpanPool classes. Multilingual text distribution (~250 lines).
- **visualizer-config-system.js**: System configuration (Performance, Transitions, Dissolve).
- **visualizer-config-effects.js**: Effect keys, defaults, and cascade tiers.
- **visualizer-config-phases.js**: Phase definitions, phase configuration, and track phase pools.
- **visualizer-utils.js**: detectDeviceTier, lerp, easing functions, particle atlas.
- **visualizer-motion.js**: 27 motion mode implementations (0-26). Computes mesh transform + camera position per frame.
- **visualizer-shaders.js**: Shader Registry orchestrator using "Injection Pattern".
- **visualizer-shader-utils.js**: Registry, cache management, and dynamic index lookup.
- **visualizer-shader-vertex.js**: Modular vertex displacement chunks.
- **visualizer-shader-fragment-core.js**: Post-processing and stylization chunks.
- **visualizer-shader-phases.js**: Phase-specific shader logic.
- **visualizer-state.js**: PhaseBagManager and effect compatibility.
- **visualizer-camera.js**: Camera mode handlers and mesh updates. Runs after motion; camera always looks at mesh.
- **visualizer-geometry.js**: Geometry pooling and factory functions.
- **visualizer-particles.js**: ParticleSystem class with CPU physics (spatial-grid flocking).
- **visualizer-animations.js**: Idle animation ("Drifting Lumina").
- **visualizer-scene.js**: VisualizerScene class encapsulating isolated phase resources.
- **visualizer-transition.js**: TransitionManager for double-buffered blending.
- **visualizer-carousel.js**: Orbital Track Selection component.

## Double-Buffered Scene Architecture

The visualizer uses a **double-buffered rendering pipeline** to eliminate frame drops and artifacts during phase transitions.

### The Problem (Solved)
The previous "mutate-in-place" architecture caused:
- **Stutters**: Heavy geometry generation blocked the main thread
- **Artifacts**: Old and new geometries occupied the same space during transitions
- **Limitations**: Transitions were limited to parameter morphing

### The Solution
Two parallel rendering pipelines: `CurrentScene` and `NextScene`.
- **Buffer A**: Holds the active phase (renders to WebGLRenderTarget)
- **Buffer B**: Holds the incoming phase (hidden until transition)

When a transition triggers, both scenes render to off-screen textures and blend using a dedicated **Transition Shader**.

### Pipeline Flow

1. **Steady State (T-0s)**
   - Only `CurrentScene` is active
   - `TransitionManager` passes Buffer A directly to screen
   - No double-rendering overhead

2. **Pre-Load (T-4s)**
   - Engine selects next phase via `PhaseBagManager`
   - `NextScene` is instantiated and prepared
   - Geometry generated, shaders compiled via `compileAsync`
   - Warmup render of `NextScene` to Buffer B (forces GPU resource allocation)

3. **Buffer Pre-Warm (T-6.9s)**
   - 0.1s before transition, `CurrentScene` routes through Buffer A compositor path
   - Eliminates render-path switch hitch when transition starts

4. **Transition Start (T-7s)**
   - `TransitionManager` enables Buffer B
   - `mixRatio` uniform animates 0.0 -> 1.0 (5-second duration)
   - Blend modes: 20 modes cycled round-robin via `TransitionBagManager` (shuffle-bag, no consecutive repeats)

5. **Completion (T-12s)**
   - `CurrentScene` disposed atomically
   - `renderer.renderLists.dispose()` purges stale GPU render lists
   - `NextScene` becomes `CurrentScene`
   - **Post-transition fade:** Buffer-path progress decays from 0.1 → 0 (multiplicative `*= 0.92` per frame at 60fps) to ensure a clean handoff from composited buffer to direct-to-screen rendering.
   - Return to Steady State

### Transition Blend Modes

| Mode | Name | Effect |
|------|------|--------|
| 0 | **Crossfade** | Standard smooth opacity mix |
| 1 | **Luminance** | Diagonal scanning beam |
| 2 | **Dissolve** | Noise threshold dissolve |
| 3 | **Chromatic** | RGB channel separation melt |
| 4 | **Organic** | Reaction-diffusion morphing (Voronoi) |
| 5 | **Shatter** | Geometric cell fragmentation |
| 6 | **Radial** | Zoom blur from center |
| 7 | **Swirl** | Spiral distortion blend |
| 8 | **Ripple** | Concentric wave propagation |
| 9 | **Cascade** | Vertical scanline waterfall |
| 10 | **Erode** | Luminance-based pixel erosion |
| 11 | **Glitch** | Digital artifact transition |
| 12 | **Polychrome** | Spectral color splitting |
| 13 | **Melt** | Column pixel sort melt |
| 14 | **Quantum** | Dissolving into drifting pixels |
| 15 | **Shockwave** | Single blast ring with radial UV push |
| 16 | **Datamosh** | Sobel gradient motion vector displacement |
| 17 | **Interlace** | CRT two-field scanline interleave |
| 18 | **Spiral** | Archimedean spiral polar threshold |
| 19 | **Scan** | Gaussian scan-head sweeps top to bottom |

### Module Dependency Graph

```
visualizer-engine.js (Orchestrator)
├── three.js (External: WebGL library)
├── visualizer-config-system.js
├── visualizer-config-phases.js
├── visualizer-utils.js
├── visualizer-scene.js
│   ├── three.js (Scene, Camera, Mesh)
│   ├── visualizer-config-system.js
│   ├── visualizer-config-effects.js
│   ├── visualizer-config-phases.js
│   ├── visualizer-geometry.js
│   ├── visualizer-particles.js
│   ├── visualizer-shaders.js
│   ├── visualizer-motion.js
│   ├── visualizer-camera.js
│   └── visualizer-animations.js
├── visualizer-transition.js
├── visualizer-state.js
└── visualizer-utils.js
```

**Module Responsibilities:**
- **constants**: Pure data - configuration objects, arrays, and default values
- **utils**: Pure functions - device detection, math utilities, data generation
- **motion**: Pure functions - computes mesh transform + cameraPos per frame (no side effects)
- **shaders**: Shader Registry orchestrator using self-registering modules
- **state**: Classes - phase bag management (shuffle-bag) and transition mode shuffle-bag
- **camera**: Pure functions - camera mode handlers, wireframe/mesh updates. Pipeline: motion cameraPos → camera mode → conditional lookAt(mesh). `applyCameraMode()` returns `true` when the handler manages its own lookAt (16 modes tracked via `MANAGES_LOOKAT` set); the scene only applies the default `lookAt(mesh.position)` when it returns `false`.
- **geometry**: Factory functions - geometry creation per render mode
- **particles**: Class - ParticleSystem with CPU physics (spatial-grid flocking)
- **animations**: Pure function - idle state handler for paused visualization
- **scene**: Class - VisualizerScene encapsulates isolated phase rendering. Each phase starts with clean config; no state inheritance between scenes. Includes `beginDeceleration(duration)` for smooth playing→idle wind-down.
- **transition**: Class - TransitionManager handles buffer blending with ultra-smooth modes
- **engine**: Orchestrator - manages scene lifecycle, transitions, worker messages

**Design Benefits:**
- **No Circular Dependencies**: Clean unidirectional dependency flow
- **Scene Isolation**: Each phase has its own scene graph, preventing state leaks
- **Smooth Transitions**: Double-buffering enables cinematic blend effects
- **Shader Pre-compilation**: Eliminates compile stutter by warming up shaders
- **Pure Functions**: Motion and utility modules use pure functions for predictable behavior
- **Testability**: Each module can be tested in isolation
- **Performance**: No build step overhead, native ES6 module loading
- **Maintainability**: Clear boundaries between configuration, logic, and rendering

## Worker Messaging Protocol

Communication between `visualizer-app.js` (main thread) and `visualizer-engine.js` (OffscreenCanvas worker) happens via a strictly defined message protocol.

### Messages from App -> Engine
- **INIT**: Initialize worker with canvas, dimensions, color, images, geometry config, BPM, debug phase, pixel ratio.
- **RESIZE**: Update canvas dimensions on window resize.
- **INPUT**: Mouse/touch interaction with normalized coordinates and drag state.
- **TAP**: Discrete tap/click (or hold-release) at a press point `{ x, y, strength }`. Fires a decaying pointer pulse (mesh punch + radial particle burst); `strength` encodes hold-charge. See `INTERACTIVITY.md §7`.
- **PLAY_STATE**: Notify worker of playback state changes. Accepts boolean (legacy) or object `{ playing, retriggerBoost, transitionDuration }`. `retriggerBoost` resets `birthTime` for earlyBoost convergence on play; `transitionDuration` triggers scene deceleration on pause.
- **AUDIO**: Real-time audio analysis data (bass/treble normalized 0.0-1.0).
- **VISIBILITY**: Page visibility state (tab hidden/visible).
- **DISPOSE**: Cleanup and terminate worker.

### Messages from Engine -> App
- **RENDER_STARTED**: Signals that the render loop has begun.
- **VISUALIZER_READY**: Initial setup complete, ready for playback.
- **PHASE_CHANGE**: Notifies app when visual phase changes.
    - Contains phase name and particle formation name.
    - Used to update the UI HUD immediately.
- **CONTEXT_RESTORED**: WebGL context recovered after loss.

## Performance System

The visualizer includes an adaptive performance system with three device tiers.

### Device Tiers & Configuration
**PERF_CONFIG Constants:**
- **High (Desktop/High-end):** 60 FPS, 30 Geo Detail, 1200 Particles.
- **Medium (Mid-range Mobile):** 45 FPS, 15 Geo Detail, 600 Particles.
- **Low (Low-end):** 30 FPS, 8 Geo Detail, 300 Particles.

### Features
- **Device Detection:** Detects mobile via user agent and probes GPU renderer.
- **Frame Rate Throttling:** Skips render frames to maintain target FPS, saving battery.
- **Visibility API Integration:** Stops animation loop completely when the tab is hidden.
- **Pixel Ratio Limiting:** Caps at 1.5x to prevent excessive rendering load on Retina displays.
- **Memory Management:** Scene `dispose()` clears geometries, materials, and textures atomically. Particle atlas textures explicitly disposed before material. Geometry pool capped at 20 entries with LRU eviction; pool key includes `renderMode:shapeStyle:detail:tubeDetail:radialDetail`.
- **Context Loss Handling:** Graceful recovery from WebGL context loss events.
- **Shader Caching:** LRU cache prevents recompilation for identical effect sets.
- **Asset Caching:** Code/data (`.js`/`.css`/`.json`) use ETag revalidation (`max-age=0, must-revalidate` + R2 `ETag`) — repeat loads are tiny `304`s, and redeploys (including manual R2 uploads) are picked up immediately with no version query. Images use `immutable` + the Cloudflare Cache API. See `docs/SERVER_WORKER.md`.
