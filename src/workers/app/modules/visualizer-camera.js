// ==========================================
// EVZ - Camera
// Version: 3.0 | Camera mode handlers and projection updates
// ==========================================

import { lerp } from './visualizer-utils.js';
import { PERF_CONFIG } from './visualizer-config-system.js';

// Frame-rate independent lerp alpha: converts a 60fps fixed-alpha to dt-corrected alpha
// baseAlpha: the original per-frame alpha (e.g. 0.05), ts: dt * 60 (frame-rate normalization)
function dtAlpha(baseAlpha, ts) {
  return 1 - Math.pow(1 - baseAlpha, ts);
}

// Pre-allocated objects for knot_racer (avoids per-frame GC)
const _knotPos = { x: 0, y: 0, z: 0 };
const _knotTarget = { x: 0, y: 0, z: 0 };

function torusKnotPoint(ang, out) {
  const cosQ = Math.cos(3 * ang);
  out.x = (1.0 + cosQ * 0.3) * Math.cos(2 * ang);
  out.y = (1.0 + cosQ * 0.3) * Math.sin(2 * ang);
  out.z = Math.sin(3 * ang) * 0.3;
}

// Deterministic pseudo-random noise (replaces Math.random() in per-frame code)
function hash(n) {
  const x = Math.sin(n) * 43758.5453;
  return x - Math.floor(x);
}

// Camera mode handlers - each returns updated camera state
// All handlers receive dt for frame-rate independent interpolation
const cameraModeHandlers = {
  inside: (camera, time, state, audioData, dt) => {
    const ts = dt * 60;
    const a005 = dtAlpha(0.05, ts);
    const a002 = dtAlpha(0.02, ts);
    camera.position.z = lerp(camera.position.z, 0.5, a005);
    camera.position.x = lerp(camera.position.x, Math.sin(time * 0.1) * 0.2, a002);
    camera.position.y = lerp(camera.position.y, Math.cos(time * 0.15) * 0.2, a002);
  },

  pullback: (camera, time, state, audioData, dt) => {
    const a001 = dtAlpha(0.01, dt * 60);
    camera.position.z = lerp(camera.position.z, state.camZ + time * 0.02, a001);
    camera.position.x = lerp(camera.position.x, 0, a001);
    camera.position.y = lerp(camera.position.y, 0, a001);
  },

  topdown: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.x = lerp(camera.position.x, 0, a005);
    camera.position.y = lerp(camera.position.y, state.camZ, a005);
    camera.position.z = lerp(camera.position.z, 0.1, a005);
    camera.lookAt(0, 0, 0);
  },

  static: (camera, time, state, audioData, dt) => {
    camera.position.set(0, 0, state.camZ);
    camera.lookAt(0, 0, 0);
  },

  racing: (camera, time, state, audioData, dt) => {
    const speed = time * 2;
    camera.position.x = Math.sin(speed) * 3;
    camera.position.y = Math.sin(speed * 0.7) * 1;
    camera.position.z = 2 + Math.cos(speed * 0.9) * 1;
  },

  inside_storm: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.z = lerp(camera.position.z, 1.5, a005);
    const wobble = time * 0.2;
    camera.position.x = Math.sin(wobble) * 0.5;
    camera.position.y = Math.cos(wobble * 1.3) * 0.3;
  },

  inside_network: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.z = lerp(camera.position.z, 1.5, a005);
    const wobble = time * 0.2;
    camera.position.x = Math.sin(wobble) * 0.5;
    camera.position.y = Math.cos(wobble * 1.3) * 0.3;
  },

  macro: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.z = lerp(camera.position.z, 0.8, a005);
    camera.position.x = lerp(camera.position.x, 0, a005);
    camera.position.y = lerp(camera.position.y, 0, a005);
  },

  microscopic: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.z = lerp(camera.position.z, 0.8, a005);
    camera.position.x = lerp(camera.position.x, 0, a005);
    camera.position.y = lerp(camera.position.y, 0, a005);
  },

  looking_up: (camera, time, state, audioData, dt) => {
    const a005 = dtAlpha(0.05, dt * 60);
    camera.position.x = lerp(camera.position.x, 0, a005);
    camera.position.y = lerp(camera.position.y, -state.camZ * 0.8, a005);
    camera.position.z = lerp(camera.position.z, state.camZ * 0.3, a005);
    camera.lookAt(0, 0, 0);
  },

  aerial_survey: (camera, time, state, audioData, dt) => {
    const ts = dt * 60;
    const a002 = dtAlpha(0.02, ts);
    const a005 = dtAlpha(0.05, ts);
    camera.position.x = lerp(camera.position.x, Math.sin(time * 0.1) * 2, a002);
    camera.position.y = lerp(camera.position.y, 8, a005);
    camera.position.z = lerp(camera.position.z, Math.cos(time * 0.1) * 2, a002);
    camera.lookAt(0, 0, 0);
  },

  microscope: (camera, time, state, audioData, dt) => {
    camera.position.set(0, 0, state.camZ);
    camera.lookAt(0, 0, 0);
  },

  molecular: (camera, time, state, audioData, dt) => {
    // Gentle gliding movement around the core
    const t = time * 0.2;
    camera.position.x = Math.sin(t) * 1.5;
    camera.position.y = Math.cos(t * 0.7) * 1.0;
    camera.position.z = state.camZ + Math.sin(t * 0.5) * 0.5;

    // Look slightly off-center for dynamic feel
    camera.lookAt(Math.sin(t * 0.3) * 0.5, Math.cos(t * 0.4) * 0.5, 0);
  },

  orbital: (camera, time, state, audioData, dt) => {
    const orbitRadius = state.camZ;
    const orbitSpeed = time * 0.05;
    camera.position.x = Math.sin(orbitSpeed) * orbitRadius;
    camera.position.y = Math.sin(orbitSpeed * 0.7) * orbitRadius * 0.3;
    camera.position.z = Math.cos(orbitSpeed) * orbitRadius;
    camera.lookAt(0, 0, 0);
  },

  construction_view: (camera, time, state, audioData, dt) => {
    const a002 = dtAlpha(0.02, dt * 60);
    // Smooth orbital drift around the scene - spatial computing feel
    const drift = time * 0.15;
    const radius = state.camZ * 0.8;
    const targetX = Math.sin(drift) * radius * 0.6;
    const targetY = state.camZ * 0.5 + Math.sin(drift * 0.7) * radius * 0.2;
    const targetZ = Math.cos(drift) * radius * 0.6 + radius * 0.5;
    camera.position.x = lerp(camera.position.x, targetX, a002);
    camera.position.y = lerp(camera.position.y, targetY, a002);
    camera.position.z = lerp(camera.position.z, targetZ, a002);
    camera.lookAt(0, 0, 0);
  },

  underground: (camera, time, state, audioData, dt) => {
    const ts = dt * 60;
    const a002 = dtAlpha(0.02, ts);
    const a005 = dtAlpha(0.05, ts);
    camera.position.x = lerp(camera.position.x, Math.sin(time * 0.1) * 0.5, a002);
    camera.position.y = lerp(camera.position.y, -2, a005);
    camera.position.z = lerp(camera.position.z, state.camZ * 0.5, a005);
    camera.lookAt(0, 1, 0);
  },

  monument: (camera, time, state, audioData, dt) => {
    camera.position.set(0, 0, state.camZ);
    camera.lookAt(0, 0, 0);
  },

  tracking_shot: (camera, time, state, audioData, dt) => {
    const trackTime = time * 0.05;
    camera.position.x = Math.sin(trackTime) * state.camZ * 0.8;
    camera.position.y = state.camZ * 0.5;
    camera.position.z = Math.cos(trackTime) * state.camZ * 0.8;
    camera.lookAt(Math.sin(trackTime + 0.5) * 1, 0, Math.cos(trackTime + 0.5) * 1);
  },

  inside_organism: (camera, time, state, audioData, dt) => {
    const a002 = dtAlpha(0.02, dt * 60);
    const pulse = Math.sin(time * 0.5) * 0.2;
    camera.position.x = lerp(camera.position.x, Math.sin(time * 0.1) * 0.3, a002);
    camera.position.y = lerp(camera.position.y, pulse, a002);
    camera.position.z = lerp(camera.position.z, state.camZ * (1 + pulse * 0.1), a002);
    camera.lookAt(0, 0, 0);
  },

  split_view: (camera, time, state, audioData, dt) => {
    const side = Math.sin(time * 0.2) > 0 ? 1 : -1;
    camera.position.x = side * state.camZ * 0.7;
    camera.position.y = state.camZ * 0.3;
    camera.position.z = state.camZ * 0.9;
    camera.lookAt(side * 0.5, 0, 0);
  },

  latent_drift: (camera, time, state, audioData, dt) => {
    const drift = time * 0.03;
    const radius = state.camZ * (0.8 + Math.sin(drift * 0.7) * 0.3);
    camera.position.x = Math.sin(drift) * radius * 0.7;
    camera.position.y = Math.sin(drift * 1.3) * state.camZ * 0.3;
    camera.position.z = Math.cos(drift) * radius;
    const lookOffset = Math.sin(drift * 0.5) * 0.3;
    camera.lookAt(lookOffset, 0, 0);
  },

  knot_racer: (camera, time, state, audioData, dt) => {
    const t = time * 0.2;
    torusKnotPoint(t, _knotPos);
    torusKnotPoint(t + 0.1, _knotTarget);

    camera.position.set(_knotPos.x, _knotPos.y, _knotPos.z);
    camera.lookAt(_knotTarget.x, _knotTarget.y, _knotTarget.z);

    // Deterministic shake for speed feeling
    camera.rotation.z += (hash(time * 113.0) - 0.5) * 0.05 * audioData.bass;
  },

  drone_flyover: (camera, time, state, audioData, dt) => {
    // Flyover skimming the surface tightly
    // Most geometries are radius 1.5, so 1.6 is "hugging"
    const baseHeight = 1.6;
    // Add audio reactive height (dips closer on bass)
    const skimHeight = baseHeight - (audioData.bass * 0.1);
    const speed = time * 0.4;

    // Lissajous-ish orbital path
    const x = Math.sin(speed) * skimHeight;
    const y = Math.cos(speed * 0.7) * skimHeight;
    const z = Math.sin(speed * 0.3) * skimHeight;

    // Normalize to exact skim height surface
    const len = Math.sqrt(x*x + y*y + z*z);
    camera.position.set(x/len * skimHeight, y/len * skimHeight, z/len * skimHeight);

    // Look forward (tighter lookAhead for more immersive POV)
    const lookAhead = speed + 0.05;
    const tx = Math.sin(lookAhead) * skimHeight;
    const ty = Math.cos(lookAhead * 0.7) * skimHeight;
    const tz = Math.sin(lookAhead * 0.3) * skimHeight;

    camera.lookAt(tx, ty, tz);

    // Bank into turns (more aggressive banking for "drone" feel)
    const bank = Math.sin(speed * 2.0) * 0.5;
    camera.rotation.z += bank;

    // Deterministic micro-vibrations
    camera.position.x += (hash(time * 97.0) - 0.5) * 0.01;
    camera.position.y += (hash(time * 131.0) - 0.5) * 0.01;
  },

  core: (camera, time, state, audioData, dt) => {
    // Tight orbit around mesh center — bass pulls camera closer
    const t = time * 0.25;
    const baseRadius = state.camZ * 0.6;
    const radius = baseRadius - audioData.bass * 0.3;
    camera.position.x = Math.sin(t) * radius;
    camera.position.z = Math.cos(t) * radius;
    // Thermal convection wobble
    camera.position.y = Math.sin(t * 1.7) * 0.15 + audioData.treble * 0.1;
  },

  // Default/standard handler with phase-specific movements
  standard: (camera, time, state, audioData, phaseName, dt) => {
    const ts = dt * 60;
    const a002 = dtAlpha(0.02, ts);
    const a003 = dtAlpha(0.03, ts);
    const a005 = dtAlpha(0.05, ts);
    const a01 = dtAlpha(0.1, ts);
    camera.position.z = state.camZ;

    if (phaseName === 'SPLICE') {
      const orbitRadius = 0.5 + audioData.bass * 0.2;
      camera.position.x = lerp(camera.position.x, Math.sin(time * 0.3) * orbitRadius, a002);
      camera.position.y = lerp(camera.position.y, Math.cos(time * 0.2) * orbitRadius * 0.5, a002);
    } else if (phaseName === 'QUANTUM') {
      const shake = state.glitch * 0.1;
      camera.position.x = lerp(camera.position.x, (hash(time * 73.0) - 0.5) * shake, a01);
      camera.position.y = lerp(camera.position.y, (hash(time * 89.0) - 0.5) * shake, a01);
    } else if (phaseName === 'FLUID') {
      camera.position.x = lerp(camera.position.x, Math.sin(time * 0.15) * 0.3, a003);
      camera.position.y = lerp(camera.position.y, Math.sin(time * 0.2) * 0.2, a003);
    } else {
      camera.position.x = lerp(camera.position.x, 0, a005);
      camera.position.y = lerp(camera.position.y, 0, a005);
    }
  }
};

// Modes that call camera.lookAt() themselves — the scene should NOT override them.
const MANAGES_LOOKAT = new Set([
  'topdown', 'static', 'looking_up', 'aerial_survey', 'microscope',
  'molecular', 'orbital', 'construction_view', 'underground', 'monument',
  'tracking_shot', 'inside_organism', 'split_view', 'latent_drift',
  'knot_racer', 'drone_flyover'
]);

// Apply camera mode - main export function
// Returns true when the handler managed its own lookAt target
export function applyCameraMode(camera, cameraMode, time, state, audioData, phaseName, dt) {
  const handler = cameraModeHandlers[cameraMode] || cameraModeHandlers.standard;

  if (cameraMode === 'standard' || !cameraModeHandlers[cameraMode]) {
    handler(camera, time, state, audioData, phaseName, dt);
  } else {
    handler(camera, time, state, audioData, dt);
  }

  return MANAGES_LOOKAT.has(cameraMode);
}

// Update wireframe with phase-specific behaviors
export function updateWireframe(wireMesh, mesh, phaseName, time, state, audioData) {
  if (!wireMesh) return;

  wireMesh.rotation.x = mesh.rotation.x;
  wireMesh.rotation.y = mesh.rotation.y;
  wireMesh.rotation.z = mesh.rotation.z;
  wireMesh.position.copy(mesh.position);

  let wireScale = 1.05 + (audioData.treble * 0.1) + (state.holo * 0.2);

  if (phaseName === 'CRYSTALLIZE') {
    const steps = 8;
    wireScale = Math.floor(wireScale * steps) / steps + 0.02;
  }

  wireMesh.scale.setScalar(wireScale);
  // Enhanced wireframe opacity: brighter base, more glow response (max 1.0)
  wireMesh.material.opacity = Math.min(1.0, 0.4 + (state.holo * 0.3) + (state.wireframeGlow * 0.4));

  if (phaseName === 'QUANTUM') {
    wireMesh.rotation.x += Math.sin(time * 2) * 0.02;
    wireMesh.rotation.y += Math.cos(time * 1.5) * 0.02;
  }
}

// Update mesh scale with phase-specific behaviors
export function updateMeshScale(mesh, phaseName, time, state, audioData, dt) {
  if (!mesh) return;

  const ts = dt * 60;
  if (phaseName === 'BIOLUME' || phaseName === 'POLYMER') {
    const breathe = Math.sin(time * 0.7) * 0.05 + 1;
    mesh.scale.setScalar(breathe * (1 + state.organicPulse * 0.2));
  } else if (phaseName === 'QUANTUM') {
    const quantum = 1 + (hash(time * 61.0) - 0.5) * state.quantumBlur * 0.02;
    mesh.scale.setScalar(lerp(mesh.scale.x, quantum, dtAlpha(0.1, ts)));
  } else {
    mesh.scale.setScalar(lerp(mesh.scale.x, 1, dtAlpha(0.05, ts)));
  }
}
