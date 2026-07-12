// ==========================================
// EVZ - Utilities
// Version: 3.0 | Math helpers, device detection, and data generation
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// Device capability detection
export function detectDeviceTier() {
  const ua = navigator.userAgent;
  // UA check + touch fallback for iPadOS (reports desktop UA) and foldables
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)
      || ('ontouchstart' in globalThis && navigator.maxTouchPoints > 1);

  let gpuTier = 'high'; // default
  try {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const gpu = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        if (/Mali|Adreno [1-5]|PowerVR/i.test(gpu)) gpuTier = 'low';
        else if (/Intel.*HD|Intel.*UHD|Intel.*Iris|Apple GPU/i.test(gpu)) gpuTier = 'medium';
      }
    } else {
      gpuTier = 'low';
    }
  } catch(e) { gpuTier = 'low'; }

  // Combine mobile status with GPU capability
  if (isMobile && gpuTier === 'low') return 'low';
  if (isMobile) return 'medium';
  if (gpuTier === 'low') return 'medium'; // Low-end desktop (Chromebook, old Intel)
  return 'high';
}

export const lerp = (start, end, amt) => (1 - amt) * start + amt * end;

// Yield to the next animation frame so the render loop can run between heavy chunks.
// Used to spread scene preload work across multiple frames instead of blocking on one.
export const yieldFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

// Smoothstep - smooth acceleration and deceleration (Hermite interpolation)
export const smoothstep = (t) => t * t * (3 - 2 * t);

// Smootherstep - even smoother, no velocity discontinuity (Ken Perlin's improvement)
export const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Exponential smoothing - frame-rate independent, no "jumping" when target changes
// decay: higher = faster approach (4-8 typical), dt: delta time in seconds
export const expSmooth = (current, target, decay, dt) => {
  return target + (current - target) * Math.exp(-decay * dt);
};

// Easing functions for beautiful transitions
export const easingFunctions = {
  linear: t => t,
  easeInOutQuad: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  easeInOutQuart: t => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
  smoothstep: smoothstep,
  smootherstep: smootherstep
};

export function getEasedValue(curve, t) {
  const clamped = Math.max(0, Math.min(1, t)); // Clamp t to [0, 1]
  return easingFunctions[curve] ? easingFunctions[curve](clamped) : clamped;
}

// PRE-COMPUTE PARTICLE ATLAS (Optimization)
export function createParticleAtlas(count) {
  const width = count;
  const height = 28;
  const data = new Float32Array(width * height * 4);

  for (let m = 0; m < height; m++) {
    for (let i = 0; i < width; i++) {
      const stride = (m * width + i) * 4;
      // Default Random
      let x = (Math.random() - 0.5) * 12;
      let y = (Math.random() - 0.5) * 12;
      let z = (Math.random() - 0.5) * 12;
      let w = Math.random(); // Random phase/seed

      // SHAPE GENERATION LOGIC (Ported from Shader)
      if (m === 7) { // CONSTELLATION
         const centers = [
           [2,0,0], [-2,0,0], [0,2,0], [0,-2,0], [0,0,2], [0,0,-2]
         ];
         const c = centers[i % 6];
         x = c[0] + (Math.random()-0.5); 
         y = c[1] + (Math.random()-0.5); 
         z = c[2] + (Math.random()-0.5);
      } else if (m === 9 || m === 17) { // GRID / CRYSTAL
         const snap = m === 9 ? 2.0 : 0.5;
         x = Math.floor(x / snap) * snap;
         y = Math.floor(y / snap) * snap;
         z = Math.floor(z / snap) * snap;
      } else if (m === 11) { // HELIX (particle formation)
         const phase = (i % 2) * Math.PI;
         const angle = y * 0.8 + phase;
         const r = 1.5;
         x = Math.cos(angle) * r;
         z = Math.sin(angle) * r;
      } else if (m === 14) { // ORBITAL
         const ring = i % 3;
         const r = 2.0;
         const ang = Math.random() * Math.PI * 2;
         if(ring===0) { x=Math.cos(ang)*r; y=Math.sin(ang)*r; z=0; }
         else if(ring===1) { x=Math.cos(ang)*r; z=Math.sin(ang)*r; y=0; }
         else { y=Math.cos(ang)*r; z=Math.sin(ang)*r; x=0; }
      } else if (m === 18) { // ION
         // Vector field start positions
         x = (Math.random()-0.5) * 6; y = (Math.random()-0.5) * 6; z = (Math.random()-0.5) * 6;
      } else if (m === 24) { // CHRONOS
         // Clock ticks
         const step = Math.PI / 6.0;
         const angle = Math.floor(Math.atan2(z, x) / step) * step;
         const r = Math.sqrt(x*x + z*z);
         x = Math.cos(angle) * r; z = Math.sin(angle) * r;
      }

      data[stride] = x; data[stride+1] = y; data[stride+2] = z; data[stride+3] = w;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}
