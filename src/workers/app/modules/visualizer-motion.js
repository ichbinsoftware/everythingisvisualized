// ==========================================
// EVZ - Motion
// Version: 3.0 | Pure functions for mesh and camera movement algorithms
// ==========================================

import { lerp, getEasedValue } from './visualizer-utils.js';
import { MOTION_TUNING } from './visualizer-config-system.js';

// Deterministic pseudo-random noise (replaces Math.random() in render loop)
// Returns 0-1, seeded by any float. Same input → same output.
function hash(n) {
    const x = Math.sin(n) * 43758.5453;
    return x - Math.floor(x);
}

// Pre-allocated pose data for ACTION mode (avoids per-frame array allocation)
const _actionPoses = [
    { x: 0.5, y: -0.3, z: 0.8, scale: 1.2 },
    { x: -0.7, y: 0.4, z: -0.6, scale: 0.9 },
    { x: 0.3, y: 0.0, z: 1.2, scale: 1.1 },
    { x: -0.4, y: -0.2, z: -0.9, scale: 1.0 },
    { x: 0.0, y: 0.6, z: 0.0, scale: 1.3 }
];

// Pre-allocated node positions for NETWORK mode (cube vertices)
const _networkNodes = [
    {x: -1, y: -1, z: -1}, {x: 1, y: -1, z: -1},
    {x: -1, y: 1, z: -1}, {x: 1, y: 1, z: -1},
    {x: -1, y: -1, z: 1}, {x: 1, y: -1, z: 1},
    {x: -1, y: 1, z: 1}, {x: 1, y: 1, z: 1}
];

// Optimization: Reuse result object to avoid GC
const _result = {
    rotation: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 0, z: 0 },
    scale: 1.0,
    cameraPos: { x: 0, y: 0, z: 0 },
    fov: 75.0
};

// Capture current motion state for blending
export function captureMotionState(mesh, camera, state) {
  state.rotation.x = mesh.rotation.x;
  state.rotation.y = mesh.rotation.y;
  state.rotation.z = mesh.rotation.z;

  state.position.x = mesh.position.x;
  state.position.y = mesh.position.y;
  state.position.z = mesh.position.z;

  state.scale = mesh.scale.x;

  state.cameraPos.x = camera.position.x;
  state.cameraPos.y = camera.position.y;
  state.cameraPos.z = camera.position.z;

  state.fov = camera.fov;
}

// Pure motion mode calculator - computes state without side effects
// Optimized to reuse the _result object
// dt: frame delta in seconds — all additive rotations are scaled by dt*60 for frame-rate independence
export function computeMotionMode(mode, mesh, camera, audioData, currentState, targetRotation, uniforms, dt) {
  // Reset result object defaults
  _result.rotation.x = mesh.rotation.x;
  _result.rotation.y = mesh.rotation.y;
  _result.rotation.z = mesh.rotation.z;
  _result.position.x = mesh.position.x;
  _result.position.y = mesh.position.y;
  _result.position.z = mesh.position.z;
  _result.scale = mesh.scale.x;
  _result.cameraPos.x = camera.position.x;
  _result.cameraPos.y = camera.position.y;
  _result.cameraPos.z = camera.position.z;
  _result.fov = camera.fov;

  const time = uniforms.uTime.value;
  // Frame-rate normalization: 1.0 at 60fps, 2.0 at 30fps, 0.5 at 120fps
  const ts = dt * 60.0;

  // Pre-computed frame-rate independent lerp alphas (equivalent to fixed alphas at 60fps)
  const a005 = 1 - Math.pow(0.95, ts);   // replaces lerp(..., 0.05)
  const a01 = 1 - Math.pow(0.90, ts);    // replaces lerp(..., 0.1)

  // Mode 0: SPIN (Classic rotation)
  if (mode === 0) {
    _result.rotation.y += (currentState.speed + targetRotation.y + (audioData.treble * 0.01)) * ts;
    _result.rotation.x += ((currentState.speed * 0.5) + targetRotation.x) * ts;
    _result.position.y = lerp(_result.position.y, 0, a005);
    _result.position.x = lerp(_result.position.x, 0, a01);
    _result.position.z = lerp(_result.position.z, 0, a01);
  }
  // Mode 1: DRIFT (Levitate & Bob)
  else if (mode === 1) {
    _result.rotation.y += (currentState.speed * 0.2 + targetRotation.y) * ts;
    _result.rotation.x += targetRotation.x * ts;
    const bob = Math.sin(time * 0.5) * 0.2;
    _result.position.y = lerp(_result.position.y, bob, a005);
    _result.position.x = lerp(_result.position.x, 0, a01);
    _result.position.z = lerp(_result.position.z, 0, a01);
  }
  // Mode 2: SHAKE (Glitch vibration)
  else if (mode === 2) {
    const shake = (hash(time * 113.1) - 0.5) * (0.02 + audioData.bass * 0.05);
    _result.rotation.y += (shake + targetRotation.y) * ts;
    _result.rotation.x += (shake + targetRotation.x) * ts;
    _result.position.y = lerp(_result.position.y, 0, a01);
    _result.position.x = lerp(_result.position.x, 0, a01);
    _result.position.z = lerp(_result.position.z, 0, a01);
  }
  // Mode 3: ORBIT (Camera circles mesh)
  else if (mode === 3) {
    const orbitSpeed = currentState.speed * 0.5;
    const dist = currentState.camZ;
    _result.cameraPos.x = Math.sin(time * orbitSpeed * MOTION_TUNING.ORBIT_SPEED_MULT) * dist;
    _result.cameraPos.z = Math.cos(time * orbitSpeed * MOTION_TUNING.ORBIT_SPEED_MULT) * dist;
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 4: PULSE (Respiratory Motion)
  else if (mode === 4) {
    const freq = currentState.pulseFreq || MOTION_TUNING.PULSE_FREQ_DEFAULT;
    const amount = currentState.pulseAmount || MOTION_TUNING.PULSE_AMOUNT_DEFAULT;
    const breath = Math.sin(time * freq) * amount;
    const kick = audioData.bass * 0.3;
    _result.scale = 1.0 + breath + kick;
    _result.rotation.y += currentState.speed * 0.1 * ts;
    _result.rotation.x = lerp(_result.rotation.x, 0, a01);
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 5: DOLLY ZOOM (Vertigo Effect)
  else if (mode === 5) {
    const t = Math.sin(time * 0.5) * 0.5 + 0.5;
    _result.fov = lerp(30, 120, t);
    const baseTan = MOTION_TUNING.DOLLY_ZOOM_BASE_TAN;
    const currentTan = Math.tan((_result.fov * Math.PI) / 360);
    _result.cameraPos.z = (3.5 * baseTan) / currentTan;
    _result.rotation.y += currentState.speed * 2.0 * ts;
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 6: QUANTIZED (Stop-Motion / Anime)
  else if (mode === 6) {
    const step = 1 / MOTION_TUNING.QUANTIZED_FPS;
    const frame = Math.floor(time / step);
    if (frame > (mesh.userData.lastFrame || 0)) {
      mesh.userData.lastFrame = frame;
      _result.rotation.y += currentState.speed * 10.0;
      _result.rotation.x += (hash(frame * 7.31) - 0.5) * 0.1;
    }
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 7: TUMBLE (Zero-G Rotation)
  else if (mode === 7) {
    _result.rotation.x += currentState.speed * 0.7 * ts;
    _result.rotation.y += currentState.speed * 0.5 * ts;
    _result.rotation.z += currentState.speed * 0.3 * ts;
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 8: SPIRAL (DNA Strand Spiral)
  else if (mode === 8) {
    const t = time * 0.3;
    const verticalSpeed = 0.4;
    const baseRadius = MOTION_TUNING.SPIRAL_RADIUS;
    const radius = baseRadius - (audioData.bass * 1.5); // Tighten on bass
    _result.cameraPos.x = Math.cos(t) * radius;
    _result.cameraPos.z = Math.sin(t) * radius;
    _result.cameraPos.y = Math.sin(t * verticalSpeed) * 2.0; // Oscillate up/down
    _result.rotation.y += currentState.speed * 0.2 * ts; // Gentle counter-rotation
    _result.rotation.x = lerp(_result.rotation.x, 0, a01);
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 9: VORTEX (Black Hole Spiral)
  else if (mode === 9) {
    const t = time * 0.5;
    const phase = Math.sin(t * 0.2) * 0.5 + 0.5; // 0 to 1 oscillation
    const bassBoost = audioData.bass * 2.0; // Keep multiplier local for now, could be tunable
    const radius = lerp(MOTION_TUNING.VORTEX_RADIUS_MAX, MOTION_TUNING.VORTEX_RADIUS_MIN, phase + bassBoost * 0.3); // Pull in on bass
    const rotSpeed = lerp(1.0, 3.0, phase + bassBoost * 0.2); // Speed up as it pulls in
    _result.cameraPos.x = Math.cos(t * rotSpeed) * radius;
    _result.cameraPos.z = Math.sin(t * rotSpeed) * radius;
    _result.cameraPos.y = Math.sin(t * 0.3) * 0.5; // Gentle vertical wobble
    _result.rotation.y -= currentState.speed * 2.0 * ts; // Aggressive counter-rotate
    _result.rotation.x = lerp(_result.rotation.x, 0, a005);
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 10: CRANE (Boom/Jib Arc)
  else if (mode === 10) {
    const t = Math.sin(time * 0.3) * 0.5 + 0.5; // 0 to 1 smooth oscillation
    const eased = getEasedValue('easeInOutQuart', t);
    const arcHeight = lerp(-1.5, 2.5, eased) + (audioData.bass * 0.5); // Bass triggers upward sweep
    const arcDistance = lerp(4.0, 3.0, getEasedValue('easeInOutQuad', t)); // Slight push in
    const sweep = Math.sin(time * MOTION_TUNING.CRANE_SWEEP_SPEED) * 1.5; // Horizontal sweep
    _result.cameraPos.x = sweep;
    _result.cameraPos.y = arcHeight;
    _result.cameraPos.z = arcDistance;
    _result.rotation.y += currentState.speed * 0.1 * ts; // Minimal rotation for stability
    _result.rotation.x = lerp(_result.rotation.x, 0, a01);
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 11: GIMBAL (Pendulum Physics)
  else if (mode === 11) {
    if (!mesh.userData.momentum) mesh.userData.momentum = { x: 0, y: 0, z: 0 };
    const momentum = mesh.userData.momentum;

    // Extremely slow pendulum physics (scale forces by ts for consistency)
    const swingForce = Math.sin(time * 0.2) * 0.001;
    const bassKick = audioData.bass * 0.002;
    momentum.x += (swingForce + bassKick - momentum.x * 0.2) * ts;
    momentum.y += (Math.cos(time * 0.15) * 0.001 - momentum.y * 0.2) * ts;

    _result.rotation.x += momentum.x * 0.5 * ts;
    _result.rotation.y += (currentState.speed * 0.2 + momentum.y * 0.5) * ts;
    _result.rotation.z = lerp(_result.rotation.z, 0, a01);
    _result.cameraPos.y = Math.sin(time * 0.1) * 0.15;
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 12: TESSERACT (4D Hypercube) — absolute positions, already frame-rate independent
  else if (mode === 12) {
    const w = time * (0.4 + audioData.treble * 0.6);
    const wRotation = Math.sin(w);
    _result.rotation.x = Math.sin(time * 0.5) * Math.cos(w) * Math.PI;
    _result.rotation.y = Math.cos(time * 0.3) * Math.sin(w) * Math.PI;
    _result.rotation.z = Math.sin(time * 0.7) * wRotation * Math.PI;
    const r = 3.5 + Math.sin(w) * 0.5;
    _result.cameraPos.x = Math.cos(time * 0.6) * r;
    _result.cameraPos.y = Math.sin(time * 0.4) * r * 0.5;
    _result.cameraPos.z = Math.sin(time * 0.6) * r;
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 13: CHRONOS (Bullet-Time / Time Dilation)
  else if (mode === 13) {
    const cycle = Math.sin(time * 0.2) * 0.5 + 0.5;
    const frozenTime = cycle < 0.3 || audioData.bass > 0.7;
    if (frozenTime) {
      if (!mesh.userData.freezeStart) mesh.userData.freezeStart = time;
      const sweepAngle = (time - mesh.userData.freezeStart) * 2.0;
      _result.cameraPos.x = Math.cos(sweepAngle) * 4.0;
      _result.cameraPos.z = Math.sin(sweepAngle) * 4.0;
      _result.cameraPos.y = Math.sin(sweepAngle * 0.5) * 1.0;
    } else {
      mesh.userData.freezeStart = null;
      _result.rotation.y += currentState.speed * 3.0 * ts;
      _result.rotation.x += currentState.speed * 1.5 * ts;
      _result.cameraPos.x = lerp(_result.cameraPos.x, 0, a01);
      _result.cameraPos.y = lerp(_result.cameraPos.y, 0, a01);
      _result.cameraPos.z = lerp(_result.cameraPos.z, 3.5, a01);
    }
    _result.position.x = 0;
    _result.position.y = 0;
    _result.position.z = 0;
  }
  // Mode 14: EMERGENCE (Particles coalesce into form)
  else if (mode === 14) {
    const emergence = Math.min(1.0, (time % 10.0) / 10.0);
    const scatter = 1.0 - emergence;
    _result.position.x = Math.sin(time * 0.3) * scatter;
    _result.position.y = Math.cos(time * 0.4) * scatter;
    _result.position.z = Math.sin(time * 0.5) * scatter;
    _result.scale = 0.5 + emergence * 0.5;
    _result.rotation.y += currentState.speed * emergence * ts;
  }
  // Mode 15: MEDITATION (Slow breathing with micro-rotations)
  else if (mode === 15) {
    const breath = Math.sin(time * 0.3) * 0.5 + 0.5;
    _result.scale = 0.95 + breath * 0.1;
    _result.rotation.y += currentState.speed * 0.1 * ts;
    _result.rotation.x = Math.sin(time * 0.2) * 0.05;
    _result.rotation.z = Math.cos(time * 0.15) * 0.05;
    _result.position.y = Math.sin(time * 0.25) * 0.1;
  }
  // Mode 16: SCANNER (Gentle mesh rotation - camera handles orbital movement)
  else if (mode === 16) {
    // Slow, smooth rotation - let construction_view camera do the heavy lifting
    _result.rotation.y += currentState.speed * 0.3 * ts;
    _result.rotation.x = Math.sin(time * 0.1) * 0.05;
  }
  // Mode 17: STORM (Chaotic with lightning strikes)
  else if (mode === 17) {
    const h1 = hash(time * 73.1);
    const h2 = hash(time * 137.3);
    const h3 = hash(time * 271.7);
    const h4 = hash(time * 419.9);
    const lightning = h1 < 0.02;
    _result.rotation.x += (h2 - 0.5) * currentState.speed * 5.0 * ts;
    _result.rotation.y += (h3 - 0.5) * currentState.speed * 5.0 * ts;
    _result.rotation.z += (h4 - 0.5) * currentState.speed * 3.0 * ts;
    if (lightning) {
      _result.position.x = (hash(time * 531.1) - 0.5) * 2.0;
      _result.position.y = (hash(time * 643.7) - 0.5) * 2.0;
    } else {
      _result.position.x = lerp(_result.position.x, 0, a01);
      _result.position.y = lerp(_result.position.y, 0, a01);
    }
  }
  // Mode 18: CRYSTALLIZE (Angular snapping movements) — absolute positions, already frame-rate independent
  else if (mode === 18) {
    const snapAngle = Math.PI / 6;
    const snapTime = Math.floor(time * 2.0);
    _result.rotation.x = Math.floor(_result.rotation.x / snapAngle) * snapAngle;
    _result.rotation.y = snapTime * snapAngle;
    _result.rotation.z = Math.floor(Math.sin(time) * 2) * snapAngle * 0.5;
    const crystalGrow = audioData.bass * 0.2;
    _result.scale = 1.0 + crystalGrow;
  }
  // Mode 19: FLOAT (Weightless drifting) — mostly absolute, one additive line
  else if (mode === 19) {
    _result.position.x = Math.sin(time * 0.1) * 0.5;
    _result.position.y = Math.sin(time * 0.15) * 0.3;
    _result.position.z = Math.cos(time * 0.12) * 0.4;
    _result.rotation.x = Math.sin(time * 0.08) * 0.3;
    _result.rotation.y += currentState.speed * 0.05 * ts;
    _result.rotation.z = Math.cos(time * 0.09) * 0.2;
  }
  // Mode 20: ASCEND (Accelerating upward spiral)
  else if (mode === 20) {
    const ascendTime = time * 0.5;
    const acceleration = Math.min(3.0, ascendTime * 0.1);
    _result.position.y = acceleration;
    _result.rotation.y += currentState.speed * acceleration * ts;
    const spiral = ascendTime * 2.0;
    _result.cameraPos.x = Math.sin(spiral) * 3.0;
    _result.cameraPos.z = Math.cos(spiral) * 3.0;
    _result.cameraPos.y = acceleration * 0.5;
  }
  // Mode 21: NETWORK (Node-based graph movement)
  else if (mode === 21) {
    const nodeTime = time * 0.3;
    const nodeIndex = Math.floor(nodeTime) % 8;
    const nodeProgress = nodeTime % 1.0;
    const currentNode = _networkNodes[nodeIndex];
    const nextNode = _networkNodes[(nodeIndex + 1) % 8];
    _result.position.x = lerp(currentNode.x, nextNode.x, nodeProgress);
    _result.position.y = lerp(currentNode.y, nextNode.y, nodeProgress);
    _result.position.z = lerp(currentNode.z, nextNode.z, nodeProgress);
    _result.rotation.y += currentState.speed * ts;
  }
  // Mode 22: IMPRESSIONIST (Loose, artistic movements)
  else if (mode === 22) {
    const brush = time * 0.2;
    _result.rotation.x = Math.sin(brush * 1.1) * 0.3 + Math.sin(brush * 3.7) * 0.1;
    _result.rotation.y += (currentState.speed + Math.sin(brush * 2.3) * 0.05) * ts;
    _result.rotation.z = Math.cos(brush * 1.5) * 0.2;
    _result.position.x = Math.sin(brush * 0.7) * 0.2;
    _result.position.y = Math.cos(brush * 0.9) * 0.15;
    _result.scale = 1.0 + Math.sin(brush * 1.3) * 0.05;
  }
  // Mode 23: ACTION (Dramatic comic book poses)
  else if (mode === 23) {
    const poseTime = Math.floor(time * 0.5);
    const poseIndex = poseTime % 5;
    const transition = (time * 0.5) % 1.0;
    const currentPose = _actionPoses[poseIndex];
    const nextPose = _actionPoses[(poseIndex + 1) % 5];
    _result.rotation.x = lerp(currentPose.x, nextPose.x, transition);
    _result.rotation.y += currentState.speed * 2.0 * ts;
    _result.rotation.z = lerp(currentPose.z, nextPose.z, transition);
    _result.scale = lerp(currentPose.scale, nextPose.scale, transition);
  }
  // Mode 24: COLLAPSE (Gravity simulation)
  else if (mode === 24) {
    const collapseTime = Math.sin(time * 0.2) * 0.5 + 0.5; // 0 to 1 oscillation
    const radius = 3.0 - collapseTime * 2.0;
    const accel = 1.0 + collapseTime * 2.0;
    _result.rotation.y += currentState.speed * accel * ts;
    _result.rotation.x += currentState.speed * 0.5 * accel * ts;
    _result.cameraPos.x = Math.sin(time * 0.3) * (radius + 2.0);
    _result.cameraPos.z = Math.cos(time * 0.3) * (radius + 2.0);
    _result.cameraPos.y = Math.sin(time * 0.2) * 0.5;
    _result.scale = Math.max(0.3, 1.0 - collapseTime * 0.4);
  }
  // Mode 25: TIDAL (Orbital flow patterns)
  else if (mode === 25) {
    const tide = time * 0.4;
    const wave1 = Math.sin(tide) * Math.cos(tide * 0.7);
    const wave2 = Math.cos(tide * 1.3) * Math.sin(tide * 0.5);
    _result.position.x = wave1 * 0.5;
    _result.position.y = wave2 * 0.3;
    _result.position.z = Math.sin(tide * 0.8) * 0.4;
    _result.rotation.x = wave1 * 0.3;
    _result.rotation.y += (currentState.speed + wave2 * 0.1) * ts;
    _result.rotation.z = Math.sin(tide * 1.1) * 0.2;
    const tidalScale = 1.0 + Math.sin(tide * 2.0) * 0.1;
    _result.scale = tidalScale;
  }
  // Mode 26: PORTAL (Through dimensional rifts)
  else if (mode === 26) {
    const portalTime = time * 0.5;
    const phase = portalTime % 4.0;
    if (phase < 1.0) {
      _result.cameraPos.z = lerp(5.0, 1.0, phase);
      _result.scale = lerp(1.0, 0.5, phase);
    } else if (phase < 2.0) {
      const distort = phase - 1.0;
      _result.rotation.x = Math.sin(distort * 10.0) * 1.0;
      _result.rotation.y += currentState.speed * 5.0 * ts;
      _result.rotation.z = Math.cos(distort * 15.0) * 1.5;
      _result.scale = 0.5 + Math.sin(distort * 20.0) * 0.15;
    } else if (phase < 3.0) {
      const exit = phase - 2.0;
      _result.cameraPos.z = lerp(1.0, 5.0, exit);
      _result.scale = lerp(0.5, 1.0, exit);
      _result.rotation.y += currentState.speed * (3.0 - exit * 2.0) * ts;
    } else {
      _result.rotation.y += currentState.speed * ts;
    }
  }

  return _result;
}
