# Visualizer System

This document describes the `visualizer-engine.js` (OffscreenCanvas worker), which handles all rendering, shaders, and visual effects using a double-buffered scene architecture.

## Module Architecture

The visualizer engine uses a modular architecture with 20 specialized modules for maintainability, performance, and clear separation of concerns.

### Core Engine
**File:** `src/workers/app/modules/visualizer-engine.js` (~550 lines)
- **VisualizerEngine class**: Scene lifecycle orchestrator managing `CurrentScene` and `NextScene`
- Double-buffered rendering via `TransitionManager`
- Worker message handler (INIT, RESIZE, INPUT, PLAY_STATE, AUDIO, VISIBILITY, DISPOSE)
- PLAY_STATE accepts boolean (legacy) or object payload `{ playing, retriggerBoost, transitionDuration }` for aperture-synchronized state changes
- Pre-loads next scene 3 seconds before transition for seamless handoff
- Shader pre-compilation and LRU caching to eliminate runtime stutter
- **Spectral History**: Zero-copy circular buffer (128x64) for real-time frequency history
- **Deferred Disposal**: Implements a "Death Row" queue (`disposalQueue`) to stagger GPU resource cleanup over 5 frames at the end of a transition, preventing frame hitches.

### Module: Scene
**File:** `src/workers/app/modules/visualizer-scene.js` (~430 lines)
- **VisualizerScene class**: Self-contained phase unit with isolated resources
- **Typed Proxy**: Uses `createEffectsState` to map effect names to a shared `Float32Array` (`uEffects`). Both `state` and `targetState` are Proxy-backed Float32Arrays. The per-frame effect smoothing loop operates directly on the backing arrays (`effectArray`, `targetEffectArray`) bypassing Proxy traps entirely for performance.
- **Properties**: `scene`, `camera`, `mesh`, `wireMesh`, `particles`, `uniforms`, `state`, `targetState`, `effectArray`, `targetEffectArray`
- **Lifecycle Methods**:
    - `prepare(phaseIndex, config, color)`: Async setup of geometry, materials, shaders
    - `update(dt, time, audioData, mouse, isPlaying, isLoading)`: Motion, state smoothing (frame-rate independent via `Math.exp`), particle updates
    - `beginDeceleration(duration)`: Triggers playing→idle wind-down (quadratic ease-out, mesh/camera lerp to origin)
    - `render(target)`: Draws to provided WebGLRenderTarget
    - `resize(width, height)`: Updates camera aspect and uniforms
    - `dispose()`: Atomic cleanup of all GPU resources
- **Deceleration**: When pausing, `beginDeceleration(0.7)` smoothly winds down mesh rotation/position toward origin and recedes camera slightly over 700ms, matching the aperture contraction timing
- **Isolation**: Each scene has its own Three.js scene graph, preventing state leaks between phases. No state is inherited between scenes — the transition compositor handles visual continuity.

### Module: Transition
**File:** `src/workers/app/modules/visualizer-transition.js` (~580 lines)
- **TransitionManager class**: Compositor for double-buffered blending
- **Buffers**: Two `WebGLRenderTarget` textures (Buffer A, Buffer B). Buffer B receives a warmup render during preload to avoid first-frame GPU allocation stalls.
- **Buffer Scale**:
    - High (Desktop) & Medium (Tablet / modern phone): **1.0x** (full resolution)
    - Low (old phones): **0.85x**
    - Buffer textures use `colorSpace = SRGBColorSpace` so the scene→render-target→quad round-trip is brightness-neutral. Full-res on medium avoids the "bloom-then-snap" artifact that occurred when the buffered transition path rendered at a lower resolution than the direct path and upscaled bright lines.
- **Pre-Warm**: 0.1s before transition, `TransitionManager` renders both current and next scenes (at `progress=0.002`) to force full GPU memory allocation before the visible transition starts.
- **Blend Modes** (20 total, cycled via `TransitionBagManager` shuffle-bag):
    - **0 - Crossfade**: Standard smooth opacity mix
    - **1 - Luminance**: Diagonal scanning beam with edge bloom
    - **2 - Dissolve**: Noise threshold with glowing edge
    - **3 - Chromatic**: RGB channel separation melt
    - **4 - Organic**: Reaction-diffusion morphing (Voronoi)
    - **5 - Shatter**: Voronoi cell fragmentation
    - **6 - Radial**: Zoom blur from center
    - **7 - Swirl**: Spiral distortion blend
    - **8 - Ripple**: Concentric wave propagation
    - **9 - Cascade**: Vertical scanline waterfall
    - **10 - Erode**: Luminance-based pixel erosion
    - **11 - Glitch**: Digital artifact transition
    - **12 - Polychrome**: Spectral color splitting + stochastic quantization
    - **13 - Melt**: Column pixel sort melt
    - **14 - Quantum**: Dissolving into drifting pixels
    - **15 - Shockwave**: Single blast ring with radial UV push
    - **16 - Datamosh**: Sobel gradient motion vector displacement
    - **17 - Interlace**: CRT two-field scanline interleave with phosphor bleed
    - **18 - Spiral**: Archimedean spiral polar threshold
    - **19 - Scan**: Gaussian scan-head sweeps top to bottom
- **Uniforms**: `mixRatio`, `mode`, `uTime`, `uResolution`
- **Post-Transition Fade**: After finalize, buffer-path progress decays from 0.1 → 0 (multiplicative `*= 0.92` per frame at 60fps) to ensure a clean handoff from composited buffer to direct-to-screen rendering.
- **Pipeline**: Renders Scene A -> Buffer A, Scene B -> Buffer B, then blends via full-screen quad (5-second duration)

### Module: Carousel
**File:** `src/workers/app/modules/visualizer-carousel.js` (~580 lines)
- **Orbital Track Selection**: 3D orbital carousel for track selection on the home page.
- **Momentum Physics**: Smooth rotation with drag momentum and auto-snap to nearest track.
- **Responsive Layout**: Adjusts orbital radius and element scaling based on viewport size.
- **Interactivity**: Raycasting for track selection and hover effects.

### Module: Audio
**File:** `src/workers/app/modules/visualizer-audio.js` (~140 lines)
- **AudioController class**: Encapsulates Web Audio API analysis.
- **audioMsg**: Pre-allocated message object for worker communication.
- **Reactivity**: Computes bass/treble metrics and handles 128-bin spectrum extraction.

### Module: Lyrics
**File:** `src/workers/app/modules/visualizer-lyrics.js` (~250 lines)
- **LyricEngine class**: Orchestrates scheduled, multilingual text display.
- **SpanPool class**: Object pool for reusing DOM elements to eliminate GC pauses.
- **Rosetta Integration**: Logic for real-time translation and language cycling.

### Module: Configuration
The configuration is split across three files for better organization:

**File:** `src/workers/app/modules/visualizer-config-system.js` (~60 lines)
- **PERF_CONFIG**: Performance configuration for device tiers (FPS, particle counts, geo detail, phase/transition timings)
- **MOTION_TUNING**: Motion algorithm parameters (orbit speed, pulse frequency, vortex radius, etc.)

**File:** `src/workers/app/modules/visualizer-config-effects.js` (~270 lines)
- **EFFECT_KEYS**: Complete list of 181 effect property names
- **EFFECT_DEFAULTS** / **NON_EFFECT_DEFAULTS**: Default values for all effects and non-effect parameters
- **EFFECT_COMPATIBILITY_GROUPS**: Effects in the same group can be preserved between phases
- **Typed Proxy**: `createEffectsState()` for high-performance uniform updates (writes directly to backing `Float32Array`)

**File:** `src/workers/app/modules/visualizer-config-phases.js` (~340 lines)
- **PHASE_NAMES**: Array of 82 single-word phase names
- **PHASE_CONFIG**: Full configuration for all phases
- **SHARED_PHASES**: 16 phases available to all tracks
- **TRACK_PHASES**: 66 exclusive phases distributed across 7 tracks (8-11 per track)

### Module: Shaders (Registry System)
The shader system uses a self-registering registry pattern for extreme modularity.

**Main Entry:** `src/workers/app/modules/visualizer-shaders.js` (~70 lines)
- **generateMainShaders(activeEffects)**: Assembly engine that builds shaders from active registry chunks.
- Orchestrates 181 effects across vertex and fragment pipelines using an "Injection Pattern".

**Shader Utilities:** `src/workers/app/modules/visualizer-shader-utils.js` (~70 lines)
- **shaderRegistry**: Global registry for vertex/fragment/phase chunks.
- **getIdx(key)**: Dynamic lookup for effect indices in `uEffects`.
- **LRU Cache**: Prevents redundant recompilation of identical effect sets.

**Vertex Shaders:** `src/workers/app/modules/visualizer-shader-vertex.js` (~460 lines)
- Self-registers structural vertex logic and displacement chunks.
- **Chunks**: warp, spike, twist, bend, turbulence, softBody, spectralSculpt, jitter (treble-reactive), etc.

**Fragment Core:** `src/workers/app/modules/visualizer-shader-fragment-core.js` (~1430 lines)
- Self-registers structural fragment logic and stylization chunks.
- **Chunks**: bloom, ascii, sepia, ssaoLite, edgeDetection, fakeFluid, toon, outline, gooch, xray, etc.

**Phase Shaders:** `src/workers/app/modules/visualizer-shader-phases.js` (~2160 lines)
- Self-registers 37 phase-specific shader modules (chains, debris, ticker, void, proto, flux, impulse, halite, brine, synapse, breath, diffract, moire, chronos, mercury, island, nucleus, etc.).

### Module: Particles
**File:** `src/workers/app/modules/visualizer-particles.js` (~720 lines)
- **ParticleSystem class**: CPU-based physics (separation, alignment, cohesion), run in the OffscreenCanvas worker.
- **SpatialGrid**: O(n) neighbor lookups for efficient flocking.
- **Formations**: binary, flow, electric, ascending, fusion, matrix_rain, camps, exodus (managed via `visualizer-formations.js`).
- **Memory Pooling**: Implements `_attributePool` to reuse `Float32Array` buffers across phases, eliminating Garbage Collection spikes during scene creation.
- **Optimizations**: Static buffer attributes (`pIndex`, `properties`) use `StaticDrawUsage`; easing function hoisted above particle loop; single `PHASE_CONFIG` lookup per frame; per-frame phase-identity booleans hoisted out of the per-particle loop (avoids thousands of redundant string compares); atlas texture explicitly disposed on cleanup.

### Module: Formations
**File:** `src/workers/app/modules/visualizer-formations.js` (~120 lines)
- **Particle Layouts**: Pure functions defining 3D positions for particle formations (Sphere, Box, Helix, Grid, etc.).
- **Transitions**: Smooth interpolation between formations during phase changes.


## Double-Buffered Transition System

### How It Works

1. **Steady State**: Only `CurrentScene` renders to Buffer A, which passes through to screen
2. **Pre-Load (3s before transition)**: `NextScene` created, geometry built, shaders compiled. **Warmup render** touches Buffer B to allocate memory.
3. **Transition**: Both scenes render to their buffers; `TransitionManager` blends them over 5 seconds
4. **Completion**: `CurrentScene` queued for deferred disposal, `NextScene` becomes `CurrentScene`

## Visual Effects System (181 Effects)

### New GLSL Effects Library (Modular Registry)

-   **ascii**: 8x8 character grid mapping (dots, crosses, circles, boxes) to brightness.
-   **sepia**: Vintage warm-toning with film grain.
-   **ssaoLite**: Screen-space ambient occlusion approximation (absNdotV).
-   **edgeDetection**: High-frequency brightness detection (fwidth).
-   **fakeFluid**: Reactive UV distortion based on time and audio history.
-   **softBody**: Vertex-based jiggle physics driven by bass energy.
-   **spectralSculpt**: Vertex displacement directly driven by 128-bin audio history.
-   **sssLite**: Sub-surface scattering approximation for backlight wrapping.
-   **tickerPhase**: Horizontal scrolling logic with spectral EQ height modulation.

## Spectral History Texture

The visualizer includes a real-time spectral history texture that captures both frequency spectrum and time depth.

-   **Resolution**: 128 (frequency) × 64 (time)
-   **Implementation**: Zero-copy circular buffer in `visualizer-engine.js`.
-   **Access**: Use the `sampleAudioHistory(float freqBin, float timeOffset)` helper.
-   **Coverage**: Significant portion of phases use spectral history for geometry or color modulation.

## Performance System

The visualizer includes an adaptive performance system with three device tiers:
- **High (Desktop/High-end):** 60 FPS, 30 Geo Detail, 1200 Particles, 1.0x Transition Buffer.
- **Medium (Mid-range Mobile/Tablet):** 45 FPS, 15 Geo Detail, 600 Particles, 1.0x Transition Buffer.
- **Low (Low-end):** 30 FPS, 8 Geo Detail, 300 Particles, 0.85x Transition Buffer.
