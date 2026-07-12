# EVZ System Audit: Usage Matrix & Gap Analysis
**Date:** February 21, 2026
**Target:** Phase Distribution & Module Audit

This document provides a "Matrix of Usage" for the Everything is Visualized system, identifying actively utilized assets, modules, and visual modes.

## 1. Executive Summary

The system has **82 total phases** using a **Separate Phase Pools** architecture.

*   **Phase Count:** 82 total (16 Shared + 66 Track-Exclusive)
*   **Motion Modes:** 27 active
*   **Camera Modes:** 25 active
*   **Effects:** 181 total effects (`EFFECT_KEYS.length`)
*   **Transitions:** 20 blend modes cycled via `TransitionBagManager` shuffle-bag
*   **Architecture:** Track-specific phase selection via `PhaseBagManager(trackId)`
*   **Spectral History:** Integrated into ~40% of all phases via `uAudioHistory`

### Phase Pool Architecture

Each track's available phases = `SHARED_PHASES + TRACK_PHASES[trackId]`

| Track | Exclusive Phases | Total Available |
|-------|------------------|-----------------|
| **Hydrogen** | 10 | 26 |
| **Lithium** | 9 | 25 |
| **Sodium** | 10 | 26 |
| **Potassium** | 9 | 25 |
| **Rubidium** | 8 | 24 |
| **Caesium** | 11 | 27 |
| **Francium** | 9 | 25 |
| **Shared** | 16 | (Available to All) |

---

## 2. Track-Exclusive Phases (66 total)

| Phase Name | Track | Render Mode | Motion Mode | Camera Mode | Key Effects |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AETHER** | Hydrogen | `plane` | `19: FLOAT` | `aerial_survey` | `mistDrift`, `haze` |
| **SOURCE** | Hydrogen | `plane` | `1: DRIFT` | `underwater` | `liquidChrome`, `ripple` |
| **ORBITAL** | Hydrogen | `plane` | `19: FLOAT` | `molecular` | `orbitalPhase` |
| **BIOLUME** | Hydrogen | `translucent` | `19: FLOAT` | `microscopic` | `bioluminescence` |
| **WISP** | Hydrogen | `translucent` | `19: FLOAT` | `latent_drift` | `xray`, `fresnel` |
| **CYMATICS** | Hydrogen | `plane` | `4: PULSE` | `standard` | `cymaticsPhase` |
| **PULSAR** | Hydrogen | `particles_only` | `24: COLLAPSE` | `standard` | `lightning`, `godRays` |
| **QUARTZ** | Hydrogen | `low_poly` | `18: CRYSTALLIZE` | `molecular` | `refract`, `caustic` |
| **VOID** | Hydrogen | `particles_only` | `0: SPIN` | `observer` | `voidPhase`, `pointCloud` |
| **PROTO** | Hydrogen | `low_poly` | `0: SPIN` | `macro` | `protoPhase`, `technicalPen` |
| **FORGE** | Lithium | `low_poly` | `2: SHAKE` | `macro` | `impact`, `edgeGlow` |
| **SURGE** | Lithium | `plane` | `17: STORM` | `inside_storm` | `lightning`, `glitch` |
| **BATTERY** | Lithium | `standard` | `23: ACTION` | `standard` | `toon`, `outline` |
| **QUANTUM** | Lithium | `superposition` | `9: VORTEX` | `observer` | `quantumBlur`, `temporalEcho` |
| **LATTICE** | Lithium | `standard` | `3: ORBIT` | `standard` | `lattice`, `field` |
| **FRACTAL** | Lithium | `plane` | `0: SPIN` | `standard` | `fractalPhase` |
| **ATTRACTOR** | Lithium | `standard` | `8: SPIRAL` | `core` | `neuralNetwork` |
| **FLUX** | Lithium | `edges_only` | `7: TUMBLE` | `standard` | `fluxPhase`, `vector` |
| **IMPULSE** | Lithium | `standard` | `0: SPIN` | `standard` | `impulsePhase`, `impact` |
| **DUALITY** | Sodium | `plane` | `11: GIMBAL` | `split_view` | `mirror`, `invert` |
| **REACTION** | Sodium | `particles_only` | `24: COLLAPSE` | `core` | `nova`, `turbulence` |
| **FISSION** | Sodium | `shatter_box` | `0: SPIN` | `observer` | `fissionPhase` |
| **POLYMER** | Sodium | `chains` | `15: MEDITATION` | `molecular` | `gooch`, `organicPulse` |
| **COCOON** | Sodium | `cylinder_inside` | `14: EMERGENCE` | `inside_organism` | `cocoonPhase` |
| **GILDED** | Sodium | `particles_only` | `4: PULSE` | `core` | `gildedPhase`, `zenith` |
| **NOIR** | Sodium | `plane` | `22: IMPRESSIONIST` | `static` | `inkWash`, `ascii` |
| **MATRIX** | Sodium | `matrix` | `21: NETWORK` | `inside_network` | `matrixPhase` |
| **HALITE** | Sodium | `low_poly` | `0: SPIN` | `macro` | `halitePhase`, `refract` |
| **BRINE** | Sodium | `metaballs` | `0: SPIN` | `underwater` | `brinePhase`, `caustic` |
| **NERVE** | Potassium | `standard` | `21: NETWORK` | `microscope` | `neuralNetwork`, `bioElectric` |
| **VOLATILE** | Potassium | `standard` | `26: PORTAL` | `core` | `plasmaGlow`, `twist` |
| **ISOTOPE** | Potassium | `metaballs` | `0: SPIN` | `molecular` | `isotope`, `pixelate` |
| **PETAL** | Potassium | `standard` | `1: DRIFT` | `macro` | `petalPhase`, `spectrumFlow` |
| **ABYSS** | Potassium | `plane` | `5: DOLLY` | `underground` | `abyssPhase`, `pointCloud` |
| **SUMI** | Potassium | `plane` | `1: DRIFT` | `macro` | `inkWash`, `hatching` |
| **TICKER** | Potassium | `matrix` | `16: SCANNER` | `split_view` | `tickerPhase`, `subpixelGrid` |
| **SYNAPSE** | Potassium | `chains` | `0: SPIN` | `microscope` | `synapsePhase`, `neuralNetwork` |
| **BREATH** | Potassium | `standard` | `0: SPIN` | `latent_drift` | `breathPhase`, `breathing` |
| **OPTICS** | Rubidium | `low_poly` | `6: QUANTIZED` | `macro` | `laser`, `spectrumFlow` |
| **MONARCH** | Rubidium | `standard` | `22: IMPRESSIONIST` | `standard` | `watercolor`, `kaleidoscope` |
| **EFFLORESCE** | Rubidium | `low_poly` | `14: EMERGENCE` | `macro` | `crystallization`, `shimmer` |
| **NACRE** | Rubidium | `translucent` | `12: TESSERACT` | `inside` | `iridescence`, `liquidChrome` |
| **WAVE** | Rubidium | `plane` | `1: DRIFT` | `pullback` | `gPhase`, `beatPulse` |
| **KINETO** | Rubidium | `standard` | `6: QUANTIZED` | `standard` | `filmGrain`, `sepia`, `ascii` |
| **DIFFRACT** | Rubidium | `standard` | `0: SPIN` | `macro` | `diffractPhase`, `refract` |
| **MOIRE** | Rubidium | `plane` | `0: SPIN` | `topdown` | `moirePhase`, `subpixelGrid` |
| **SECOND** | Caesium | `standard` | `13: CHRONOS` | `monument` | `subpixelGrid`, `technicalPen` |
| **FLOW** | Caesium | `standard` | `25: TIDAL` | `macro` | `liquidChrome`, `surfaceTension` |
| **MEMBRANE** | Caesium | `standard` | `0: SPIN` | `standard` | `membranePhase`, `iridescence` |
| **GLACIER** | Caesium | `low_poly` | `6: QUANTIZED` | `monument` | `crystallization`, `softFocus` |
| **SIGIL** | Caesium | `cylinder_inside` | `0: SPIN` | `static` | `sigilPhase` |
| **BOREALIS** | Caesium | `dome` | `14: EMERGENCE` | `looking_up` | `borealisPhase` |
| **KINETIC** | Caesium | `low_poly` | `13: CHRONOS` | `monument` | `impact`, `shatter`, `vector` |
| **FERRO** | Caesium | `metaballs` | `25: TIDAL` | `macro` | `liquidChrome`, `spike` |
| **CORONA** | Caesium | `torus` | `24: COLLAPSE` | `observer` | `bloom`, `edgeGlow`, `aura` |
| **CHRONOS** | Caesium | `standard` | `13: CHRONOS` | `monument` | `chronosPhase`, `temporalEcho` |
| **MERCURY** | Caesium | `standard` | `0: SPIN` | `macro` | `mercuryPhase`, `liquidChrome` |
| **SPLICE** | Francium | `dna_helix` | `8: SPIRAL` | `microscope` | `organicPulse`, `bioluminescence` |
| **DRONE** | Francium | `standard` | `0: SPIN` | `drone_flyover` | `scanlines`, `edgeGlow` |
| **MONOLITH** | Francium | `brutalist_knot` | `5: DOLLY` | `construction_view` | `outline`, `filmGrain` |
| **TOPOLOGY** | Francium | `edges_only` | `7: TUMBLE` | `latent_drift` | `wireframeGlow`, `beatPulse` |
| **DECAY** | Francium | `low_poly` | `14: EMERGENCE` | `macro` | `rust`, `hatching` |
| **TESSELLATE** | Francium | `plane` | `0: SPIN` | `topdown` | `kaleidoscope`, `crystallization` |
| **MIRAGE** | Francium | `plane` | `19: FLOAT` | `aerial_survey` | `lensDistortion`, `haze` |
| **ISLAND** | Francium | `standard` | `0: SPIN` | `observer` | `islandPhase`, `vignette` |
| **NUCLEUS** | Francium | `standard` | `0: SPIN` | `core` | `nucleusPhase`, `nova` |

---

## 3. Shared Phases (16)

| Phase Name | Category | Render Mode | Motion Mode | Camera Mode | Key Effects |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CRYSTALLIZE** | Geometric | `low_poly` | `18: CRYSTALLIZE` | `macro` | `crystallization`, `mosaic` |
| **HOLODECK** | Spatial | `volumetric_grid` | `16: SCANNER` | `construction_view` | `holodeckPhase`, `lattice` |
| **FUSION** | Energy | `particles_only` | `24: COLLAPSE` | `core` | `nova`, `nebula` |
| **FLUID** | Atmospheric | `metaballs` | `25: TIDAL` | `underwater` | `nebula`, `liquidChrome` |
| **CHASM** | Spatial | `chasm` | `0: SPIN` | `standard` | `chasmPhase`, `edgeGlow` |
| **AURORA** | Atmospheric | `plane` | `20: ASCEND` | `latent_drift` | `auroraPhase` |
| **METROPOLIS** | Spatial | `metropolis` | `10: CRANE` | `aerial_survey` | `metropolisPhase`, `edgeGlow` |
| **CANVAS** | Organic | `plane` | `22: IMPRESSIONIST` | `standard` | `canvasPhase`, `sketch` |
| **VEIL** | Organic | `plane` | `13: CHRONOS` | `standard` | `veilPhase`, `fresnel` |
| **TIDE** | Nature | `plane` | `7: TUMBLE` | `racing` | `ripple`, `underwaterCaustics` |
| **VESSEL** | Nature | `cylinder_inside` | `3: ORBIT` | `inside` | `cellular`, `breathing` |
| **BLOOM** | Nature | `standard` | `15: MEDITATION` | `macro` | `bloomOrganic`, `tendrils` |
| **KINTSUKI** | Research | `low_poly` | `6: QUANTIZED` | `macro` | `warmGlow`, `shimmer` |
| **FROND** | Research | `standard` | `20: ASCEND` | `macro` | `tendrils`, `cellular` |
| **JOYRIDE** | Global | `standard` | `0: SPIN` | `knot_racer` | `toon`, `outline` |
| **OBSIDIAN** | Material | `low_poly` | `18: CRYSTALLIZE` | `macro` | `chrome`, `fresnel` |

---

## 4. Motion Mode Audit

**Status:** 27 active, 0 dormant. All modes are now fully utilized across the 82 phases.

| Mode ID | Name | Usage Summary |
| :--- | :--- | :--- |
| `0-7` | Classic | SPIN, DRIFT, SHAKE, ORBIT, PULSE, DOLLY, QUANTIZED, TUMBLE |
| `8-13` | Extended | SPIRAL, VORTEX, CRANE, GIMBAL, TESSERACT, CHRONOS |
| `14-26` | Pixie Dust | EMERGENCE, MEDITATION, SCANNER, STORM, CRYSTALLIZE, FLOAT, ASCEND, NETWORK, IMPRESSIONIST, ACTION, COLLAPSE, TIDAL, PORTAL |

---

## 5. Camera Mode Audit

**Status:** 25 active, 0 dormant. New modes include `microscopic`, `microscope`, `split_view`, `knot_racer`, and `core`.

---

## 6. Effect Inventory Refinement

*   **Bespoke Phases:** 37 phases now utilize self-registering phase shaders (e.g., `voidPhase`, `nucleusPhase`, `synapsePhase`).
*   **Audio Fidelity:** All phases now send a full 128-bin spectrum to the worker for the `uAudioHistory` texture.
*   **UI/UX:** The `aperture` system is fully integrated with playback lifecycle, including smooth wind-down via `beginDeceleration()`.
