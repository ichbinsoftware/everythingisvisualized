// ==========================================
// EVZ - System Configuration
// Version: 3.0 | Performance, Transition, and System Settings
// ==========================================

export const PERF_CONFIG = {
  // Geometry subdivisions (lower = better performance)
  GEO_DETAIL_HIGH: 30,
  GEO_DETAIL_MEDIUM: 15,
  GEO_DETAIL_LOW: 8,

  // Particle system
  PARTICLE_COUNT_HIGH: 1200,
  PARTICLE_COUNT_MEDIUM: 600,
  PARTICLE_COUNT_LOW: 300,

  // Phase timing
  PHASE_DURATION_SECONDS: 7.0,

  // Camera
  DEFAULT_CAMERA_Z: 3.5,

  // Momentum/Physics
  MOMENTUM_FRICTION: 0.02,
  DRAG_SENSITIVITY: 0.02,
  DRAG_SMOOTHING: 0.3,

  // Frame rate control (lower = better battery life)
  TARGET_FPS_HIGH: 60,      // Desktop/high-end: smooth 60fps
  TARGET_FPS_MEDIUM: 45,    // Mid-range: balanced
  TARGET_FPS_LOW: 30,       // Low-end/mobile: battery-saving 30fps

  // Transition system
  TRANSITION_DURATION_SECONDS: 5.0,

  // Pre-loading
  PRELOAD_LEAD_TIME_SECONDS: 3.0,

  // Frame timing
  MAX_DELTA_TIME: 0.05,
  DEFAULT_DELTA_TIME: 0.016,

  // Loading fade-in
  FADE_IN_SPEED: 0.5
};

// Pointer Force (Tier 1 interactivity) — the cursor/finger acts on the scene.
// Builds on the existing uMouse pipeline + particle mouse force. Fully tunable;
// set ENABLED:false to revert behaviour. Works on desktop (hover) and touch (drag).
export const POINTER_FORCE = {
  ENABLED: true,
  PARTICLE_MIN_INFLUENCE: 0.55, // floor so particles answer the pointer in EVERY phase (not just a few)
  PARTICLE_GAIN: 2.5,           // multiplier on the existing swirl/repel particle forces
  MESH_LEAN: 0.14,              // radians the mesh tilts toward the pointer (felt in mesh-only phases)
  LEAN_SMOOTH: 6.0,             // frame-rate-independent smoothing of the lean (higher = snappier)
  // Tap-to-pulse: a tap/click fires a decaying burst at the pointer.
  TAP_BURST: 1.2,              // radial impulse that shoves particles outward from the tap point
  TAP_MESH: 0.18,             // mesh scale punch on tap
  TAP_DECAY: 0.88             // pulse envelope decay per frame at 60fps (~0.3s tail)
};

// Motion Tuning Parameters
export const MOTION_TUNING = {
  ORBIT_SPEED_MULT: 10.0,
  PULSE_FREQ_DEFAULT: 2.0,
  PULSE_AMOUNT_DEFAULT: 0.1,
  DOLLY_ZOOM_BASE_TAN: 0.767,
  QUANTIZED_FPS: 12,
  SPIRAL_RADIUS: 3.5,
  VORTEX_RADIUS_MAX: 5.0,
  VORTEX_RADIUS_MIN: 2.0,
  CRANE_SWEEP_SPEED: 0.15
};
