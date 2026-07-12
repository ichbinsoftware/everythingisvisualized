// ==========================================
// EVZ - Orchestrator
// Version: 4.0 | Core engine class managing scene lifecycle and worker messages
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { PERF_CONFIG, POINTER_FORCE } from './visualizer-config-system.js';
import { PHASE_NAMES, PHASE_CONFIG } from './visualizer-config-phases.js';
import { VisualizerScene } from './visualizer-scene.js';
import { TransitionManager } from './visualizer-transition.js';
import { PhaseBagManager, TransitionBagManager } from './visualizer-state.js';
import { detectDeviceTier, yieldFrame } from './visualizer-utils.js';
import { disposeGeometryPool } from './visualizer-geometry.js';
import { clearShaderCache } from './visualizer-shaders.js';

const TRANSITION_NAMES = [
    'Crossfade',    // 0
    'Luminance',    // 1
    'Dissolve',     // 2
    'Chromatic',    // 3
    'Organic',      // 4
    'Shatter',      // 5
    'Radial',       // 6
    'Swirl',        // 7
    'Ripple',       // 8
    'Cascade',      // 9
    'Erode',        // 10
    'Glitch',       // 11
    'Polychrome',   // 12
    'Melt',         // 13
    'Quantum',      // 14
    'Shockwave',    // 15
    'Datamosh',     // 16
    'Interlace',    // 17
    'Spiral',       // 18
    'Scan',         // 19
];

const MOTION_NAMES = [
    'SPIN', 'DRIFT', 'SHAKE', 'ORBIT', 'PULSE', 'DOLLY', 'QUANTIZED', 'TUMBLE',
    'SPIRAL', 'VORTEX', 'CRANE', 'GIMBAL', 'TESSERACT', 'CHRONOS', 'EMERGENCE',
    'MEDITATION', 'SCANNER', 'STORM', 'CRYSTALLIZE', 'FLOAT', 'ASCEND', 'NETWORK',
    'IMPRESSIONIST', 'ACTION', 'COLLAPSE', 'TIDAL', 'PORTAL'
];

const SPECTRUM_WIDTH = 128;
const SPECTRUM_HEIGHT = 64;

const { MOMENTUM_FRICTION, DRAG_SENSITIVITY, DRAG_SMOOTHING } = PERF_CONFIG;

class VisualizerEngine {
    constructor() {
        this.isDisposed = false;

        // Renderer & Scenes
        this.renderer = null;
        this.transitionManager = null;
        this.currentScene = null;
        this.nextScene = null;
        this.canvas = null;

        // Transition State
        this.isTransitioning = false;
        this.transitionStartTime = 0;
        this.postTransitionFade = 0; // Brief buffer-path fadeout after finalize
        this.animationFrameId = null;
        this.currentPhaseIndex = 0;
        this.transitionBagManager = null;
        this.currentTransitionMode = 0;
        this.postTransitionMode = 0;

        // Deferred disposal queue to prevent GC spikes
        this.disposalQueue = [];

        // Audio State
        this.phaseBagManager = null;
        this.audioData = { bass: 0.0, treble: 0.0, historyOffset: 0.0 };

        // Spectral History
        this.spectralHistoryTexture = null;
        this.spectralHistoryBuffer = null;
        this.spectralHistoryOffset = 0;

        // Configuration
        this.width = 100;
        this.height = 100;
        this.globalTextures = [];
        this.globalNoiseTex = null;
        this.baseColor = '#ffffff';
        this.proceduralConfig = {};
        this.isPlaying = false;
        this.isVisible = true;
        this.contextLost = false;
        this.debugPhase = null;

        // Loading State
        this.isLoading = true;
        this.loadingProgress = 0;

        // Mouse & Input State
        this.mouse = { x: 0, y: 0, isDown: false, pulse: 0 };
        this.targetRotation = { x: 0, y: 0 };

        // Frame timing
        this.lastFrameTime = 0;
        this.targetFrameMs = 1000 / 60;

        // Bound handlers
        this.loop = this.loop.bind(this);
        this._onContextLost = this._onContextLost.bind(this);
        this._onContextRestored = this._onContextRestored.bind(this);
    }

    // Initialize
    async init(payload) {
        const { canvas, width: w, height: h, imageUrls, color, proceduralConfig: pConfig, bpm, debugPhase: dbg, pixelRatio, trackId } = payload;

        this.width = w;
        this.height = h;
        this.baseColor = color;
        this.proceduralConfig = pConfig;
        this.debugPhase = dbg;
        this.canvas = canvas;

        // Initialize phase bag with track-specific phases
        this.phaseBagManager = new PhaseBagManager(trackId);
        if (this.debugPhase) console.log(`[EVZ] Track: ${trackId || 'unknown'}, Available phases: ${this.phaseBagManager.getPhaseCount()}`);

        // Initialize transition bag
        this.transitionBagManager = new TransitionBagManager(TRANSITION_NAMES.length);
        this.currentTransitionMode = this.transitionBagManager.getNext();

        // 1. Setup Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas, alpha: true, antialias: false,
            powerPreference: "high-performance",
            stencil: false,
            depth: true
        });

        // Handle Context Loss
        canvas.addEventListener('webglcontextlost', this._onContextLost);
        canvas.addEventListener('webglcontextrestored', this._onContextRestored);

        this.renderer.setPixelRatio(Math.min(pixelRatio || 1, 1.5));
        this.renderer.setSize(this.width, this.height, false);

        // Set frame rate target based on device capability
        const tier = detectDeviceTier();
        const targetFps = tier === 'low' ? PERF_CONFIG.TARGET_FPS_LOW
                        : tier === 'medium' ? PERF_CONFIG.TARGET_FPS_MEDIUM
                        : tier === 'high' ? PERF_CONFIG.TARGET_FPS_HIGH
                        : PERF_CONFIG.TARGET_FPS_HIGH;
        this.targetFrameMs = 1000 / targetFps;
        if (this.debugPhase) console.log(`[EVZ] Device tier: ${tier}, target: ${targetFps}fps`);

        // 2. Load Assets
        const loader = new THREE.ImageBitmapLoader();
        const loadTex = url => new Promise((resolve, reject) => loader.load(url, bmp => {
            const t = new THREE.Texture(bmp); t.needsUpdate = true; resolve(t);
        }, undefined, err => {
            console.error('[EVZ] Texture load failed:', url, err);
            reject(err);
        }));
        this.globalTextures = await Promise.all(imageUrls.map(loadTex));

        // Generate Noise
        const noiseSize = 128;
        const noiseData = new Uint8Array(noiseSize * noiseSize * 4);
        for (let i = 0; i < noiseSize * noiseSize * 4; i++) noiseData[i] = Math.floor(Math.random() * 256);
        this.globalNoiseTex = new THREE.DataTexture(noiseData, noiseSize, noiseSize, THREE.RGBAFormat);
        this.globalNoiseTex.needsUpdate = true;

        // Initialize Spectral History Texture (128 freq × 64 time frames)
        this.spectralHistoryBuffer = new Float32Array(SPECTRUM_WIDTH * SPECTRUM_HEIGHT);
        this.spectralHistoryTexture = new THREE.DataTexture(
            this.spectralHistoryBuffer,
            SPECTRUM_WIDTH,
            SPECTRUM_HEIGHT,
            THREE.RedFormat,
            THREE.FloatType
        );
        this.spectralHistoryTexture.magFilter = THREE.LinearFilter;
        this.spectralHistoryTexture.minFilter = THREE.LinearFilter;
        this.spectralHistoryTexture.needsUpdate = true;

        // 3. Setup Transition Manager
        this.transitionManager = new TransitionManager(this.renderer, this.width, this.height);

        // 4. Create Initial Scene
        this.currentPhaseIndex = this.phaseBagManager.getNext();
        if (this.debugPhase) {
            const idx = PHASE_NAMES.indexOf(this.debugPhase.toUpperCase());
            if (idx !== -1) this.currentPhaseIndex = idx;
        }

        this.currentScene = new VisualizerScene(this.renderer, this.width, this.height, this.globalTextures, this.globalNoiseTex, this.spectralHistoryTexture);
        await this.currentScene.prepare(this.currentPhaseIndex, this.proceduralConfig, this.baseColor);

        // Async compile — avoids blocking render thread
        await this.renderer.compileAsync(this.currentScene.scene, this.currentScene.camera);

        // Start Loop
        self.postMessage({ type: 'RENDER_STARTED' });
        const initialPhase = PHASE_CONFIG[this.currentPhaseIndex] || {};
        self.postMessage({
            type: 'PHASE_CHANGE',
            payload: {
                name: PHASE_NAMES[this.currentPhaseIndex],
                particle: initialPhase.particleFormation || 'STANDARD',
                renderMode: initialPhase.renderMode || 'standard',
                motionMode: MOTION_NAMES[initialPhase.motionMode ?? 0] || 'SPIN',
                transition: ''
            }
        });

        const now = performance.now();
        this.loop(now);
    }

    _onContextLost(e) {
        e.preventDefault();
        this.contextLost = true;
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
    }

    _onContextRestored() {
        this.contextLost = false;
        self.postMessage({ type: 'CONTEXT_RESTORED' });
        if (!this.animationFrameId) {
            this.lastFrameTime = performance.now();
            this.animationFrameId = requestAnimationFrame(this.loop);
        }
    }

    // Main Loop
    loop(now) {
        if (this.contextLost || !this.isVisible) {
            this.animationFrameId = null;
            return;
        }

        // Frame rate throttling
        const elapsed = now - this.lastFrameTime;
        if (elapsed < this.targetFrameMs - 1) {
            this.animationFrameId = requestAnimationFrame(this.loop);
            return;
        }

        const dt = this.lastFrameTime > 0 ? Math.min(elapsed * 0.001, PERF_CONFIG.MAX_DELTA_TIME) : PERF_CONFIG.DEFAULT_DELTA_TIME;
        this.lastFrameTime = now;
        const time = now * 0.001;

        // Handle Rotation Momentum (frame-rate independent decay)
        if (!this.mouse.isDown) {
            const frictionFactor = Math.pow(1.0 - MOMENTUM_FRICTION, dt * 60.0);
            this.targetRotation.x *= frictionFactor;
            this.targetRotation.y *= frictionFactor;
        }

        // Tier 1: decay the tap-to-pulse envelope (frame-rate independent)
        if (this.mouse.pulse > 0.001) this.mouse.pulse *= Math.pow(POINTER_FORCE.TAP_DECAY, dt * 60.0);
        else this.mouse.pulse = 0;

        // 1. Loading Animation
        if (this.isLoading) {
            this.loadingProgress += dt * PERF_CONFIG.FADE_IN_SPEED;
            if (this.loadingProgress >= 1.0) {
                this.isLoading = false;
                self.postMessage({ type: 'VISUALIZER_READY' });
            }
        }

        // 2. State Logic
        if (this.isPlaying && !this.isLoading && !this.isTransitioning && !this.nextScene) {
            if (!this.currentScene.startTime) this.currentScene.startTime = time;
            const phaseDuration = PERF_CONFIG.PHASE_DURATION_SECONDS;
            const phaseElapsed = time - this.currentScene.startTime;
            if (phaseElapsed > phaseDuration - PERF_CONFIG.PRELOAD_LEAD_TIME_SECONDS && !this.nextScene) {
                this.prepareNextScene();
            }
        }

        // 3. Scene Updates
        if (this.currentScene) {
            this.currentScene.internalRotation.x = this.targetRotation.x;
            this.currentScene.internalRotation.y = this.targetRotation.y;
            this.currentScene.update(dt, time, this.audioData, this.mouse, this.isPlaying, this.isLoading);
        }
        if (this.nextScene && this.nextScene.isReady) {
            this.nextScene.internalRotation.x = this.targetRotation.x;
            this.nextScene.internalRotation.y = this.targetRotation.y;
            this.nextScene.update(dt, time, this.audioData, this.mouse, this.isPlaying, this.isLoading);
        }

        // 4. Render
        if (this.isTransitioning && this.nextScene && this.nextScene.isReady) {
            const progress = (time - this.transitionStartTime) / PERF_CONFIG.TRANSITION_DURATION_SECONDS;
            if (progress >= 1.0) {
                this.finalizeTransition();
                // Start post-transition fade: keep rendering through the compositor
                // with the same transition mode so glow accents persist and taper
                // smoothly. sceneB=null triggers self-blend in TransitionManager.
                // Increased to 0.1 for a longer, smoother tail.
                this.postTransitionFade = 0.1;
                this.transitionManager.render(this.currentScene, null, this.postTransitionFade, this.postTransitionMode, time);
            } else {
                this.transitionManager.render(this.currentScene, this.nextScene, progress, this.currentTransitionMode, time);
            }
        } else {
            // Post-transition fade: keep transition mode's glow accents alive
            // while decaying progress smoothly. sceneB=null triggers
            // self-blend (bufferA used for both inputs) so no stale frame artifacts.
            if (this.postTransitionFade > 0.001) {
                this.postTransitionFade *= Math.pow(0.92, dt * 60.0); // ~1.0s to near-zero
                this.transitionManager.render(this.currentScene, null, this.postTransitionFade, this.postTransitionMode, time);
            } else {
                this.postTransitionFade = 0;

                // When transition is imminent (next scene ready, near phase end), route
                // current scene through the buffer path so the GPU-side FBO for bufferA
                // is already warm when the transition starts — avoids a render-path switch hitch.
                // Window reduced to 0.1s to minimize exposure to the compositor resolution switch.
                const useBufferedPath = this.nextScene && this.nextScene.isReady &&
                    this.currentScene.startTime &&
                    (time - this.currentScene.startTime) > PERF_CONFIG.PHASE_DURATION_SECONDS - 0.1;

                if (useBufferedPath) {
                    // FIX: Pass nextScene (not null) to force Buffer B allocation/warmup
                    this.transitionManager.render(this.currentScene, this.nextScene, 0.002, 0, time);
                } else {
                    this.transitionManager.render(this.currentScene, null, 0, 0, time);
                }
            }

            if (this.nextScene && this.nextScene.isReady && !this.isTransitioning) {
                const phaseElapsed = time - this.currentScene.startTime;
                if (phaseElapsed > PERF_CONFIG.PHASE_DURATION_SECONDS) {
                    this.startTransition(time);
                }
            }
        }
        
        // Process disposal queue (1 item per frame to spread load)
        if (this.disposalQueue.length > 0) {
            const item = this.disposalQueue[0];
            item.framesLeft--;
            if (item.framesLeft <= 0) {
                if (item.scene) {
                    item.scene.dispose();
                    // Flush render lists after disposal to free GPU memory
                    if (this.renderer.renderLists) this.renderer.renderLists.dispose();
                }
                this.disposalQueue.shift();
            }
        }

        this.animationFrameId = requestAnimationFrame(this.loop);
    }

    async prepareNextScene() {
        if (this.nextScene) return;
        const nextIdx = this.phaseBagManager.getNext();
        if (this.debugPhase) console.log(`Pre-loading phase: ${PHASE_NAMES[nextIdx]}`);
        this.nextScene = new VisualizerScene(this.renderer, this.width, this.height, this.globalTextures, this.globalNoiseTex, this.spectralHistoryTexture);
        try {
            const tTotal = performance.now();

            const tPrep = performance.now();
            await this.nextScene.prepare(nextIdx, this.proceduralConfig, this.baseColor);
            const dPrep = performance.now() - tPrep;

            // State inheritance removed — the transition compositor already blends
            // both scenes visually, so effect-level inheritance is redundant and
            // dilutes new phase identity. Each phase starts with its own clean config.

            // Yield: isolate compile on its own frame so its sync overhead doesn't bunch with prepare's tail
            await yieldFrame();

            const tCompile = performance.now();
            await this.renderer.compileAsync(this.nextScene.scene, this.nextScene.camera);
            const dCompile = performance.now() - tCompile;

            // Yield: isolate the warmup draw on its own frame (it's 20-38ms sync — biggest single chunk)
            await yieldFrame();

            // Warmup render: force GPU-side resource allocation (FBOs, texture uploads,
            // buffer binds) during preload so the first transition frame isn't a hitch.
            const tWarmup = performance.now();
            this.nextScene.render(this.transitionManager.bufferB);
            const dWarmup = performance.now() - tWarmup;

            if (this.debugPhase) {
                const dTotal = performance.now() - tTotal;
                const ext = this.renderer.getContext().getExtension('KHR_parallel_shader_compile');
                console.log(`[EVZ] preload[${PHASE_NAMES[nextIdx]}] total=${dTotal.toFixed(1)}ms prepare=${dPrep.toFixed(1)} compile=${dCompile.toFixed(1)} warmup=${dWarmup.toFixed(1)} parallelCompile=${!!ext}`);
            }
        } catch (e) {
            console.error('[EVZ] prepareNextScene failed:', e);
            if (this.nextScene) { this.nextScene.dispose(); this.nextScene = null; }
        }
    }

    startTransition(time) {
        this.isTransitioning = true;
        this.transitionStartTime = time;

        // Reset birthTime so the earlyBoost identity snap happens when the transition
        // actually becomes visible, not while pre-loading in the background.
        if (this.nextScene) this.nextScene.birthTime = time;

        const transitionName = TRANSITION_NAMES[this.currentTransitionMode] || 'Crossfade';
        if (this.debugPhase) console.log(`[EVZ] Transition: ${transitionName}`);
        const nextPhase = PHASE_CONFIG[this.nextScene.phaseIndex] || {};
        self.postMessage({
            type: 'PHASE_CHANGE',
            payload: {
                name: PHASE_NAMES[this.nextScene.phaseIndex],
                particle: nextPhase.particleFormation || 'STANDARD',
                renderMode: nextPhase.renderMode || 'standard',
                motionMode: MOTION_NAMES[nextPhase.motionMode ?? 0] || 'SPIN',
                transition: transitionName
            }
        });
    }

    finalizeTransition() {
        this.isTransitioning = false;

        // Defer old scene disposal — spread GPU cleanup across frames
        // to avoid a synchronous stall on this finalize frame
        const oldScene = this.currentScene;
        this.currentScene = this.nextScene;
        this.currentScene.startTime = this.transitionStartTime + PERF_CONFIG.TRANSITION_DURATION_SECONDS;

        this.nextScene = null;

        // Preserve the mode that was active so post-fade glow accents match
        this.postTransitionMode = this.currentTransitionMode;

        // Cycle to next transition mode for even distribution
        this.currentTransitionMode = this.transitionBagManager.getNext();

        // Queue old scene for disposal after 5 frames of settling
        this.disposalQueue.push({ scene: oldScene, framesLeft: 5 });
    }

    // Update spectral history texture with new spectrum data
    updateSpectralHistory(spectrum) {
        if (!this.spectralHistoryBuffer || !this.spectralHistoryTexture || !spectrum) return;

        // Zero-copy Circular Buffer Implementation
        this.spectralHistoryOffset = (this.spectralHistoryOffset - 1 + SPECTRUM_HEIGHT) % SPECTRUM_HEIGHT;

        // Write new data to the current row
        const startIdx = this.spectralHistoryOffset * SPECTRUM_WIDTH;
        const len = Math.min(SPECTRUM_WIDTH, spectrum.length);
        for (let i = 0; i < len; i++) {
            this.spectralHistoryBuffer[startIdx + i] = spectrum[i] / 255.0;
        }

        // Share normalized offset (0.0 to 1.0) with scenes
        this.audioData.historyOffset = this.spectralHistoryOffset / SPECTRUM_HEIGHT;

        this.spectralHistoryTexture.needsUpdate = true;
    }

    handleMessage(type, payload) {
        if (this.isDisposed) return;

        switch (type) {
        case 'AUDIO':
            this.audioData.bass = payload.bass;
            this.audioData.treble = payload.treble;
            if (payload.spectrum) this.updateSpectralHistory(payload.spectrum);
            break;
        case 'INPUT':
            this.mouse.x = payload.x;
            this.mouse.y = payload.y;
            if (payload.isDown !== undefined) this.mouse.isDown = payload.isDown;
            if (this.mouse.isDown) {
                this.targetRotation.x = (this.targetRotation.x * (1 - DRAG_SMOOTHING)) + (payload.dy * DRAG_SENSITIVITY * DRAG_SMOOTHING);
                this.targetRotation.y = (this.targetRotation.y * (1 - DRAG_SMOOTHING)) + (payload.dx * DRAG_SENSITIVITY * DRAG_SMOOTHING);
            }
            break;
        case 'TAP':
            // Tier 1: a tap/click (or hold) fires a burst centred on the press point,
            // scaled by hold-charge strength (1 = quick tap, up to 1+HOLD_GAIN = long hold).
            this.mouse.x = payload.x;
            this.mouse.y = payload.y;
            this.mouse.pulse = payload.strength || 1.0;
            break;
        case 'PLAY_STATE': {
            const playing = typeof payload === 'object' ? payload.playing : payload;
            this.isPlaying = playing;
            if (playing && this.currentScene) {
                if (typeof payload === 'object' && payload.retriggerBoost) {
                    this.currentScene.birthTime = performance.now() * 0.001;
                }
                this.currentScene.startTime = null; // Reset phase timer
            }
            if (!playing && this.currentScene) {
                const dur = (typeof payload === 'object' && payload.transitionDuration) ? payload.transitionDuration / 1000 : 0.7;
                this.currentScene.beginDeceleration(dur);
            }
            break;
        }
        case 'VISIBILITY':
            this.isVisible = payload;
            if (this.isVisible && !this.animationFrameId && this.renderer) {
                this.lastFrameTime = performance.now();
                this.animationFrameId = requestAnimationFrame(this.loop);
            }
            break;
        case 'RESIZE':
            this.width = payload.width;
            this.height = payload.height;
            if (this.renderer) this.renderer.setSize(this.width, this.height, false);
            if (this.transitionManager) this.transitionManager.resize(this.width, this.height);
            if (this.currentScene) this.currentScene.resize(this.width, this.height);
            if (this.nextScene) this.nextScene.resize(this.width, this.height);
            break;
        case 'DISPOSE':
            this.dispose();
            break;
        }
    }

    dispose() {
        this.isDisposed = true;

        if (this.currentScene) this.currentScene.dispose();
        if (this.nextScene) this.nextScene.dispose();

        // Flush deferred disposal queue
        for (let i = 0; i < this.disposalQueue.length; i++) {
            if (this.disposalQueue[i].scene) this.disposalQueue[i].scene.dispose();
        }
        this.disposalQueue.length = 0;
        if (this.transitionManager) this.transitionManager.dispose();

        // Dispose global textures to prevent GPU memory leaks
        for (let i = 0; i < this.globalTextures.length; i++) {
            this.globalTextures[i].dispose();
        }
        this.globalTextures.length = 0;

        if (this.globalNoiseTex) { this.globalNoiseTex.dispose(); this.globalNoiseTex = null; }
        if (this.spectralHistoryTexture) { this.spectralHistoryTexture.dispose(); this.spectralHistoryTexture = null; }
        this.spectralHistoryBuffer = null;

        disposeGeometryPool();
        clearShaderCache();

        // Remove context loss listeners
        if (this.canvas) {
            this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
            this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
        }

        if (this.renderer) {
            this.renderer.forceContextLoss();
            this.renderer.dispose();
        }

        cancelAnimationFrame(this.animationFrameId);

        this.renderer = null;
        this.currentScene = null;
        this.nextScene = null;
        this.transitionManager = null;
        this.canvas = null;
        this.animationFrameId = null;
        this.phaseBagManager = null;
    }
}

// Thin message wrapper — engine lifecycle managed here
let engine = null;
self.onmessage = (e) => {
    const { type, payload } = e.data;
    if (type === 'INIT') {
        engine = new VisualizerEngine();
        engine.init(payload);
    } else if (engine) {
        engine.handleMessage(type, payload);
        if (type === 'DISPOSE') engine = null;
    }
};
