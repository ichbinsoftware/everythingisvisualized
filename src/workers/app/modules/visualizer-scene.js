// ==========================================
// EVZ - Scene
// Version: 3.0 | Isolated phase rendering unit with its own scene graph
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { PERF_CONFIG, POINTER_FORCE } from './visualizer-config-system.js';
import { PHASE_NAMES, PHASE_CONFIG } from './visualizer-config-phases.js';
import { EFFECT_KEYS, EFFECT_KEYS_SET, EFFECT_DEFAULTS, NON_EFFECT_DEFAULTS, createEffectsState } from './visualizer-config-effects.js';
import { createGeometry, createMeshes, releaseGeometry } from './visualizer-geometry.js';
import { ParticleSystem } from './visualizer-particles.js';
import { generateMainShaders } from './visualizer-shaders.js';
import { detectDeviceTier, yieldFrame } from './visualizer-utils.js';
import { computeMotionMode } from './visualizer-motion.js';
import { applyCameraMode, updateWireframe, updateMeshScale } from './visualizer-camera.js';
import { updateIdleAnimation } from './visualizer-animations.js';

const DEVICE_TIER = detectDeviceTier();

export class VisualizerScene {
  constructor(renderer, width, height, globalTextures, globalNoise, spectralHistoryTex) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    this.textures = globalTextures;
    this.noiseTex = globalNoise;
    this.spectralHistoryTex = spectralHistoryTex;

    this.scene = new THREE.Scene();

    // Ambient and Directional Lights for Mesh depth
    const ambient = new THREE.HemisphereLight('#ffffff', '#000000', 1.5);
    this.scene.add(ambient);
    const dirLight = new THREE.DirectionalLight('#ffffff', 0.8);
    dirLight.position.set(0, 5, 5);
    this.scene.add(dirLight);

    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 100);
    this.camera.position.z = PERF_CONFIG.DEFAULT_CAMERA_Z;

    this.mesh = null;
    this.wireMesh = null;
    this.particles = null;
    this.material = null;
    this.uniforms = null;

    this.isReady = false;
    this.phaseIndex = -1;
    this.config = null;
    this.color = '#ffffff';
    this.birthTime = -1; // Set on first update for age-based lerp boost

    // Deceleration state (playing → idle wind-down)
    this.decelerating = false;
    this.decelDuration = 0.7;
    this.decelStartTime = -1;


    this.state = null;           // Proxy created in prepare() — writes directly to uEffects Float32Array
    this.targetState = null;      // Proxy created in prepare() — writes directly to targetEffectArray
    this.effectArray = null;      // Direct ref to state's backing Float32Array (hot-loop access)
    this.targetEffectArray = null; // Direct ref to targetState's backing Float32Array

    this.internalRotation = { x: 0, y: 0 };

    // Pre-bound update helper — avoids per-frame closure allocation
    this._updateState = (key, val) => {
        if (key in this.targetState) this.targetState[key] = val;
    };
  }

  async prepare(phaseIndex, proceduralConfig, baseColor) {
    this.phaseIndex = phaseIndex;
    this.config = proceduralConfig;
    this.color = baseColor;
    
    const phaseConfig = PHASE_CONFIG[phaseIndex] || {};
    const renderMode = phaseConfig.renderMode || 'standard';
    
    const effectValues = new Float32Array(EFFECT_KEYS.length);
    this.effectArray = effectValues;
    this.state = createEffectsState(effectValues, { ...EFFECT_DEFAULTS, ...NON_EFFECT_DEFAULTS });

    const targetEffectValues = new Float32Array(EFFECT_KEYS.length);
    this.targetEffectArray = targetEffectValues;
    this.targetState = createEffectsState(targetEffectValues, { ...EFFECT_DEFAULTS, ...NON_EFFECT_DEFAULTS });

    const baseColorObj = new THREE.Color(baseColor);
    const hsl = { h: 0, s: 0, l: 0 };
    baseColorObj.getHSL(hsl);
    const altColor = new THREE.Color().setHSL((hsl.h + 0.5) % 1.0, hsl.s, hsl.l);

    this.uniforms = {
      uTime: { value: 0 },
      uBpm: { value: 120 },
      uBass: { value: 0 },
      uTreble: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uMousePulse: { value: 0.0 },
      uColor: { value: baseColorObj },
      uAltColor: { value: altColor },
      uTex1: { value: this.textures[0] },
      uTex2: { value: this.textures[1] },
      uNoiseTex: { value: this.noiseTex },
      uAudioHistory: { value: this.spectralHistoryTex },
      uHistoryOffset: { value: 0.0 },
      uEffects: { value: effectValues },
      uResolution: { value: new THREE.Vector2(this.width, this.height) },
      uColorMode: { value: 0 },
      uColorShift: { value: 0.0 },
      uPrevColorMode: { value: 0 },
      uColorTransition: { value: 0.0 },
      uTransitionProgress: { value: 0.0 },
      uTransitionPhase: { value: 0 }, // 0: stable, 1: pre, 2: crossing, 3: post
      uPreMorphFactor: { value: 0.0 },
      uDissolveProgress: { value: 0.0 }
    };

    const activeEffects = new Set([
        'warp', 'organicPulse', 'bioluminescence', 'nebula', 'temporalEcho', 
        'bloom', 'particleIntelligence'
    ]);
    
    // Add all effects from the phase config to the active set
    for (const key in phaseConfig) {
        if (EFFECT_KEYS_SET.has(key)) {
            activeEffects.add(key);
        }
    }
    
    // Explicitly add phase-specific shader chunks based on keys present in config
    PHASE_NAMES.forEach(name => {
        const phaseKey = name.toLowerCase() + 'Phase';
        if (phaseConfig[phaseKey] !== undefined) {
            activeEffects.add(phaseKey);
        }
    });

    // Explicitly add gPhase, holodeckPhase etc if they are present in renderMode
    if (renderMode === 'volumetric_grid') activeEffects.add('holodeckPhase');
    if (renderMode === 'plane' && phaseConfig.gPhase) activeEffects.add('gPhase');
    if (renderMode === 'plane' && phaseConfig.fractalPhase) activeEffects.add('fractalPhase');
    if (renderMode === 'chasm') activeEffects.add('chasmPhase');
    if (renderMode === 'matrix') activeEffects.add('matrixPhase');
    if (renderMode === 'metropolis') activeEffects.add('metropolisPhase');
    if (renderMode === 'chains') activeEffects.add('chainsPhase');
    if (renderMode === 'debris_field') activeEffects.add('debrisPhase');
    if (renderMode === 'matrix' && phaseConfig.tickerPhase) activeEffects.add('tickerPhase');
    else if (renderMode === 'matrix') activeEffects.add('matrixPhase');

    const { vertexShader, fragmentShader } = generateMainShaders(activeEffects);
    
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader,
      fragmentShader,
      // Always use wireframe vision
      wireframe: true
    });

    // Yield: let the render loop run between shader/material setup and geometry creation
    await yieldFrame();

    let detail, tubeDetail, radialDetail;
    if (DEVICE_TIER === 'high') {
      detail = PERF_CONFIG.GEO_DETAIL_HIGH; tubeDetail = 200; radialDetail = 40;
    } else if (DEVICE_TIER === 'medium') {
      detail = PERF_CONFIG.GEO_DETAIL_MEDIUM; tubeDetail = 100; radialDetail = 20;
    } else {
      detail = PERF_CONFIG.GEO_DETAIL_LOW; tubeDetail = 50; radialDetail = 10;
    }

    const geo = createGeometry(renderMode, { detail, tubeDetail, radialDetail }, this.config);
    const meshes = createMeshes(geo, this.material, renderMode, this.color, phaseConfig);

    this.mesh = meshes.mesh;
    this.wireMesh = meshes.wireMesh;

    this.scene.add(this.mesh);
    if (this.wireMesh) {
      this.mesh.add(this.wireMesh);
    }

    // Yield: let the render loop run before the heavy particle system init (1200-iter loop + atlas)
    await yieldFrame();

    this.particles = new ParticleSystem(this, this.config, DEVICE_TIER, this.color);

    // Set particle formation from phase config (fixes formation never being read from config)
    if (phaseConfig.particleFormation && this.particles) {
        this.particles.currentFormation = phaseConfig.particleFormation;
    }

    this.applyPhaseConfig(phaseConfig);

    this.isReady = true;
  }

  applyPhaseConfig(config) {
    // Clean slate: reset ALL effects to defaults before applying new phase
    // This prevents stale values from previous phases lingering
    for (const key of EFFECT_KEYS) {
      this.state[key] = EFFECT_DEFAULTS[key] !== undefined ? EFFECT_DEFAULTS[key] : 0;
      this.targetState[key] = this.state[key];
    }
    // Reset non-effect keys too
    for (const key in NON_EFFECT_DEFAULTS) {
      if (key in this.state) {
        this.state[key] = NON_EFFECT_DEFAULTS[key];
        this.targetState[key] = NON_EFFECT_DEFAULTS[key];
      }
    }

    // Now apply the new phase's specific config
    for (const key in config) {
      if (key !== 'name' && key in this.state) {
        this.state[key] = config[key];
        this.targetState[key] = config[key];
      }
    }
  }

  beginDeceleration(duration) {
    this.decelerating = true;
    this.decelDuration = duration;
    this.decelStartTime = -1; // Will be set on first update tick
  }

  update(dt, time, audioData, mouse, isPlaying, isLoading) {
    if (!this.isReady) return;

    // 1. Idle Animation (when not playing)
    if (!isPlaying) {
        const currentPhase = PHASE_CONFIG[this.phaseIndex] || {};
        updateIdleAnimation(currentPhase, this._updateState, this.mesh, time, dt);
    }

    // 2. Uniforms & State Smoothing
    this.uniforms.uTime.value = time;
    this.uniforms.uBass.value = audioData.bass * this.state.bassMultiplier;
    this.uniforms.uTreble.value = audioData.treble * this.state.trebleMultiplier;
    this.uniforms.uHistoryOffset.value = audioData.historyOffset;
    this.uniforms.uMouse.value.set(mouse.x, mouse.y);
    this.uniforms.uMousePulse.value = mouse.pulse || 0;

    // Track birth time for age-based lerp boost
    if (this.birthTime < 0) this.birthTime = time;
    const age = time - this.birthTime;

    // Age-based convergence boost: 1.5x in first 1.5s, tapering to 1x
    // Ensures new phase's identity appears immediately while remaining smooth.
    // Reduced from 3x to prevent the "glow flash" at the start of transitions.
    const earlyBoost = age < 1.5 ? 1.0 + 0.5 * (1.0 - age / 1.5) : 1.0;

    // Exponential smoothing with snap-to-target: when delta falls below threshold,
    // snap to exact target to prevent asymptotic drift (Float32 precision limits).
    // Thresholds are tuned per-parameter based on perceptual sensitivity.
    // Frame-rate independent exponential smoothing: alpha = 1 - exp(-decay * dt)
    // This is the analytical solution to dx/dt = decay*(target - x), replacing the
    // linear approximation (delta * decay * dt) which diverges at low frame rates.
    const smoothing = 5.0 * earlyBoost;
    const effectAlpha = 1 - Math.exp(-smoothing * dt);
    // Hot loop: iterate backing Float32Arrays directly, bypassing Proxy traps
    const effectArr = this.effectArray;
    const targetArr = this.targetEffectArray;
    const effectCount = effectArr.length;
    for (let i = 0; i < effectCount; i++) {
        const current = effectArr[i];
        const target = targetArr[i];
        const delta = target - current;
        effectArr[i] = Math.abs(delta) < 0.0001 ? target : current + delta * effectAlpha;
    }


    const coreSmoothing = 4.0 * earlyBoost;
    const coreAlpha = 1 - Math.exp(-coreSmoothing * dt);
    const rollAlpha = 1 - Math.exp(-6.0 * earlyBoost * dt);
    const dSpeed = this.targetState.speed - this.state.speed;
    this.state.speed = Math.abs(dSpeed) < 0.00001 ? this.targetState.speed : this.state.speed + dSpeed * coreAlpha;
    const dCamZ = this.targetState.camZ - this.state.camZ;
    this.state.camZ = Math.abs(dCamZ) < 0.001 ? this.targetState.camZ : this.state.camZ + dCamZ * coreAlpha;
    const dRoll = this.targetState.roll - this.state.roll;
    this.state.roll = Math.abs(dRoll) < 0.0001 ? this.targetState.roll : this.state.roll + dRoll * rollAlpha;
    const dFov = this.targetState.fov - this.state.fov;
    this.state.fov = Math.abs(dFov) < 0.01 ? this.targetState.fov : this.state.fov + dFov * coreAlpha;

    // Update non-effect uniforms from state
    this.uniforms.uColorMode.value = Math.round(this.state.colorMode);
    this.uniforms.uColorShift.value = this.state.colorShift;
    
    // Sync transition-related uniforms
    if (this.uniforms.uPrevColorMode) this.uniforms.uPrevColorMode.value = Math.round(this.state.prevColorMode || 0);
    if (this.uniforms.uColorTransition) this.uniforms.uColorTransition.value = this.state.colorTransition || 0;
    if (this.uniforms.uTransitionProgress) this.uniforms.uTransitionProgress.value = this.state.transitionProgress || 0;
    if (this.uniforms.uTransitionPhase) this.uniforms.uTransitionPhase.value = Math.round(this.state.transitionPhase || 0);
    if (this.uniforms.uPreMorphFactor) this.uniforms.uPreMorphFactor.value = this.state.preMorphFactor || 0;

    // 3. Apply camera position/fov ALWAYS (prevents jolt when transitioning to play)
    this.camera.position.z = this.state.camZ;
    const newFov = this.state.fov;
    if (this.camera.fov !== newFov) {
        this.camera.fov = newFov;
        this.camera.updateProjectionMatrix();
    }

    // Ensure camera looks at origin during idle (matches applyCameraMode behavior)
    if (!isPlaying) {
        this.camera.position.x = 0;
        this.camera.position.y = 0;
        this.camera.lookAt(0, 0, 0);
    }

    // 4a. Deceleration (playing → idle wind-down)
    if (this.decelerating && this.mesh) {
        if (this.decelStartTime < 0) this.decelStartTime = time;
        const t = Math.min((time - this.decelStartTime) / this.decelDuration, 1.0);
        const factor = 1.0 - t * t; // Quadratic ease-out

        // Wind down mesh rotation/position toward origin
        this.mesh.rotation.x *= factor;
        this.mesh.rotation.y *= factor;
        this.mesh.rotation.z *= factor;
        this.mesh.position.x *= factor;
        this.mesh.position.y *= factor;
        this.mesh.position.z *= factor;

        // Camera recedes slightly (scene "shrinks into the window")
        this.camera.position.z += (1.0 - factor) * 0.05;

        if (t >= 1.0) {
            this.mesh.rotation.set(0, 0, 0);
            this.mesh.position.set(0, 0, 0);
            this.decelerating = false;
            this.decelStartTime = -1;
        }
    }

    // 4. Motion & Camera Logic (only when playing)
    if (this.mesh && isPlaying) {
        // computeMotionMode seeds its accumulator from mesh.rotation/scale (visualizer-motion.js:66-72),
        // then accumulates with `+=`. So any pointer offset we baked into the mesh last frame would be
        // read back and COMPOUND into runaway spin/scale. Strip last frame's offsets to a clean base first.
        this.mesh.rotation.x -= this._poRotX || 0;
        this.mesh.rotation.y -= this._poRotY || 0;
        if (this._poScale) this.mesh.scale.divideScalar(this._poScale);

        const motionState = computeMotionMode(this.state.motionMode, this.mesh, this.camera, audioData, this.state, this.internalRotation, this.uniforms, dt);
        this.mesh.rotation.set(motionState.rotation.x, motionState.rotation.y, motionState.rotation.z);
        this.mesh.position.set(motionState.position.x, motionState.position.y, motionState.position.z);
        this.mesh.scale.setScalar(motionState.scale);

        // Re-apply pointer offsets ON TOP of clean motion; track them so they're stripped next frame.
        let poRotX = 0, poRotY = 0, poScale = 1;
        if (POINTER_FORCE.ENABLED) {
            // Tier 1: mesh leans toward the pointer (smoothed; felt in mesh-dominant phases).
            if (this._leanX === undefined) { this._leanX = 0; this._leanY = 0; }
            const leanAlpha = 1 - Math.exp(-POINTER_FORCE.LEAN_SMOOTH * dt);
            this._leanX += (mouse.x - this._leanX) * leanAlpha;
            this._leanY += (mouse.y - this._leanY) * leanAlpha;
            poRotY = this._leanX * POINTER_FORCE.MESH_LEAN;
            poRotX = -this._leanY * POINTER_FORCE.MESH_LEAN;
            poScale = 1 + (mouse.pulse || 0) * POINTER_FORCE.TAP_MESH; // tap-to-pulse scale punch
            this.mesh.rotation.x += poRotX;
            this.mesh.rotation.y += poRotY;
            if (poScale !== 1) this.mesh.scale.multiplyScalar(poScale);
        }
        this._poRotX = poRotX;
        this._poRotY = poRotY;
        this._poScale = poScale;

        // Apply motion-computed camera position before camera mode runs.
        // Camera modes that set absolute positions will overwrite; lerp-based
        // modes will smoothly converge from here — keeps mesh and camera in sync.
        this.camera.position.set(motionState.cameraPos.x, motionState.cameraPos.y, motionState.cameraPos.z);
        if (motionState.fov !== this.camera.fov) {
            this.camera.fov = motionState.fov;
            this.camera.updateProjectionMatrix();
        }

        const currentPhase = PHASE_CONFIG[this.phaseIndex] || {};
        const cameraMode = currentPhase.cameraMode || 'standard';
        const handledLookAt = applyCameraMode(this.camera, cameraMode, time, this.state, audioData, currentPhase.name, dt);

        // Only apply default lookAt when the camera mode didn't set its own target.
        // Prevents overwriting intentional lookAt in modes like knot_racer, drone_flyover, etc.
        if (!handledLookAt) {
            this.camera.lookAt(this.mesh.position);
        }

        updateWireframe(this.wireMesh, this.mesh, currentPhase.name, time, this.state, audioData);
        updateMeshScale(this.mesh, currentPhase.name, time, this.state, audioData, dt);
    }
    
    if (this.particles) {
        this.particles.update(dt, this.uniforms, audioData, this.state, this.phaseIndex, this.mesh, isPlaying, isLoading);
    }
  }

  render(target) {
    if (!this.isReady) return;
    this.renderer.setRenderTarget(target);
    this.renderer.clear(true, true, true); // Clear color, depth, stencil — prevents contamination from previous scene
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }
  
  resize(width, height) {
      this.width = width;
      this.height = height;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      if (this.uniforms) this.uniforms.uResolution.value.set(width, height);
  }

  dispose() {
    if (this.wireMesh) {
       // Dispose child materials if any (e.g. from multi-layer effects)
       for (let i = this.wireMesh.children.length - 1; i >= 0; i--) {
         const child = this.wireMesh.children[i];
         if (child.material) child.material.dispose();
       }
       if (this.wireMesh.material) this.wireMesh.material.dispose();
       if (this.wireMesh.geometry) releaseGeometry(this.wireMesh.geometry);
       if (this.mesh) this.mesh.remove(this.wireMesh);
    }
    if (this.mesh) {
       this.scene.remove(this.mesh);
       releaseGeometry(this.mesh.geometry);
    }
    if (this.material) this.material.dispose();
    if (this.particles) this.particles.dispose();
    this.isReady = false;
    this.mesh = null;
    this.material = null;
    this.wireMesh = null;
    this.particles = null;
    this.scene = null;
  }
}