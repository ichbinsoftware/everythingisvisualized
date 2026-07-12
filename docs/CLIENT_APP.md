# Client Application

This document covers the client-side application logic, which is managed by `app/visualizer-app.js` and coordinates specialized modules for audio analysis and lyric distribution.

## Modular Class-Based Architecture

The client application is split into specialized modules to improve maintainability and performance:

- **`visualizer-app.js`**: The main thread orchestrator. Manages UI, worker communication, and coordinates other modules.
- **`modules/visualizer-audio.js`**: Encapsulates the `AudioController` for Web Audio API analysis.
- **`modules/visualizer-lyrics.js`**: Encapsulates the `LyricEngine` and `SpanPool` for text distribution and effects.

---

## Audio Analysis System (`AudioController`)

The visualizer uses the Web Audio API for real-time frequency analysis, encapsulated in the `AudioController` class.

### Pipeline
1.  **Source:** `MediaElementSource` from the `<audio>` tag.
2.  **Gain:** `GainNode` for smooth fade-in (500ms) and fade-out (400ms) transitions.
3.  **Analysis:** `AnalyserNode` with FFT size 256 (128 frequency bins).
4.  **Destination:** Connected to audio hardware.

### Reactivity
The `getAnalysis()` method calculates metrics sent to the worker:
- **Bass:** Weighted average of sub-bass (0-4) and mid-bass (4-16) bins.
- **Treble:** Weighted average of high-mid (64-96) and treble (96-128) bins.
- **Spectrum:** Full 128-bin `Uint8Array` of frequency data for the **Spectral History Texture**.

**Attack/Release Smoothing:**
Uses an asymmetrical lerp (Fast up: 0.4, Slow down: 0.05) to ensure "voluptuous" and responsive motion.

---

## Aperture State System (Dimensional Breach)

The visualizer uses a `clip-path`-driven aperture on `<div id="aperture">` that wraps the canvas on track pages.

### States
| State | CSS Class | Description |
|-------|-----------|-------------|
| **Loading** | `.state-loading` | Expanding circle driven by `--load-radius` variable (30% → 50% → 70%). |
| **Playing** | `.state-playing` | Full viewport immersion (`inset(0%)`). |
| **Contracting** | `.state-contracting` | Transitioning from playing to idle (700ms duration). |
| **Idle** | `.state-idle` | Rounded window (`inset(12% 8% 20% 8% round 16px)`) with mouse parallax. |

### Mouse Parallax
In the `idle` state, mouse/touch position drives `--parallax-x` and `--parallax-y` CSS properties (normalized -1.5% to +1.5%) for a subtle 3D depth effect.

---

## Lyric Engine (`LyricEngine`)

A sophisticated multilingual text display system that interweaves lyrics with manifesto statements, encapsulated in the `LyricEngine` class.

### Text Distribution
- **Scheduling:** Displays one line every 10 seconds, starting after a 12-second intro delay.
- **Shuffling:** Fisher-Yates shuffle used on both lyrics and manifesto arrays.
- **Interweaving:** Manifesto lines are inserted between lyrics to fill the track duration.
- **Object Pooling:** Uses `SpanPool` to reuse DOM elements, eliminating per-line Garbage Collection.

### Rosetta System (Multilingual)
- **Supported Languages (14):** English, German, Spanish, Chinese, Ukrainian, Arabic, Japanese, French, Portuguese, Hindi, Hebrew, Swahili, Korean, Indonesian.
- **Logic:** 50% chance to swap a line to an alternate language via `rosetta.json`.
- **Tracking:** Ensures all 13 alternate languages are shown before repeating.

### Visual Effects
- **Character-level Glitch:** 0.05% chance per frame for characters to swap to symbols (`_`, `+`, `=`).
- **Dimming:** Subtle character dimming effects.
- **Manifesto Style:** Inverted/slanted styling via `.manifesto-hack`.

---

## UI & State Management

### Theme System
- **Modes:** Light / Dark (saved in `localStorage`).
- **Persistence:** CSS variables (`--bg`, `--fg`, `--accent`) update dynamically.

### HUD & Time Display
- **Status:** Shows `PHASE | RENDER | MOTION | LANGUAGE` (or `STANDBY`).
- **Countdown:** Header display shows remaining time, updating once per second.
- **Throttling:** HUD updates are throttled via string comparison to minimize DOM writes.

### Interaction System
- **Buffering:** Input events (move, drag) are buffered and sent to the worker exactly once per frame in the `animate()` loop.
- **Pointer Force (Tier 1 interactivity):** the cursor/finger acts on the scene — particles swirl/repel around it, the mesh leans toward it, and a tap (or charged hold) fires a `TAP` burst at the press point. Tunable via `POINTER_FORCE` (config) + `TAP_MS`/`HOLD_MS`/`HOLD_GAIN` (app). Full reference in `INTERACTIVITY.md §7`.
- **Page Visibility:** Suspends `AudioContext` and notifies worker when the tab is hidden to save battery and resources.
- **Cleanup:** Rigorous disposal of worker and audio resources on page exit or track change.
