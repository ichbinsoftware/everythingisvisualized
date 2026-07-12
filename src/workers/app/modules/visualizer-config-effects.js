// ==========================================
// EVZ - Effects Configuration
// Version: 3.0 | Effect definitions, defaults, and cascade logic
// ==========================================

export const EFFECT_KEYS = [
  'warp', 'spike', 'holo', 'glitch', 'singularity', 'laser', 'shatter', 'static',
  'chrome', 'mosaic', 'rim', 'tachyon', 'zenith', 'lcd', 'lattice', 'field',
  'isotope', 'vector', 'uplink', 'synapse', 'nova', 'refract', 'quantum',
  'nebula', 'shards', 'caustic', 'wormhole', 'mirror', 'flatten', 'invert',
  // TIER 1 & 2 NEW EFFECTS
  'bloom', 'bloomThreshold', 'vignette', 'toon', 'toonLevels', 'outline', 'outlineWidth',
  'turbulence', 'turbulenceOctaves', 'saturation', 'hueShift', 'twist', 'bend',
  'fresnel', 'fresnelPower', 'xray', 'xrayFalloff', 'gooch', 'aberration',
  'iridescence', 'wireframeGlow', 'wireframeThickness', 'pulseFreq', 'pulseAmount', 'kaleidoscope',
  // TIER 3 SAFE EFFECTS
  'lensDistortion', 'pixelate', 'scanlines', 'scanlinesFreq', 'sketch', 'sketchJitter',
  // ADDITIONAL TIER 1 EFFECTS
  'contrast', 'brightness',
  // AUDIO-REACTIVE & UNIQUE EFFECTS
  'audioDisplacement', 'audioDisplacementFreq', 'beatPulse', 'spectrumRipple',
  'shear', 'depthOfField', 'dofFocus', 'filmGrain', 'posterize',
  // ADDITIONAL NPR EFFECTS
  'hatching', 'hatchingDensity', 'halftone', 'halftoneSize', 'edgeGlow',
  // PIXIE DUST: NEW NEURAL & ORGANIC EFFECTS (Tier 1)
  'neuralGrowth', 'organicPulse', 'bioluminescence', 'energyField', 'plasmaGlow',
  'liquidChrome', 'spectrumFlow',
  // PIXIE DUST: ADVANCED STYLIZATION (Tier 2)
  'dataCorruption', 'pixelSort', 'technicalPen', 'annotationGlow', 'crtBurn',
  'magneticDistortion', 'volumetricLaser',
  // PIXIE DUST: INTERACTIVE & RESPONSIVE (Tier 3)
  'bioElectric', 'quantumBlur', 'crystallization', 'sketchAnimation', 'subpixelGrid',
  'neuralNetwork', 'pointCloud',
  // PIXIE DUST: SPECIAL EFFECTS
  'dimensionalTear', 'temporalEcho', 'particleIntelligence', 'audioReactive2', 'gPhase', 'fractalPhase', 'chasmPhase',
  'auroraPhase', 'membranePhase', 'matrixPhase',
  // V2-G PHASES
  'sigilPhase', 'borealisPhase', 'cymaticsPhase', 'metropolisPhase',
  // HOLODECK Phase
  'holodeckPhase',
  // ORBITAL Phase
  'orbitalPhase',
  // NEW PHASES (7 additional - organic/gentle/tangible)
  'abyssPhase', 'canvasPhase', 'gildedPhase', 'wispPhase', 'cocoonPhase', 'petalPhase', 'veilPhase',
  // ORGANIC EFFECTS: Water/Ocean
  'ripple', 'rippleFreq', 'underwaterCaustics', 'depthFog', 'depthFogDensity', 'surfaceTension',
  // ORGANIC EFFECTS: Natural Light
  'godRays', 'godRaysIntensity', 'warmGlow', 'shimmer', 'shimmerSpeed', 'softFocus',
  // ORGANIC EFFECTS: Growth
  'tendrils', 'tendrilsSpeed', 'cellular', 'breathing', 'breathingRate', 'bloomOrganic',
  // ORGANIC EFFECTS: Artistic Texture
  'watercolor', 'watercolorBleed', 'inkWash', 'softPastel', 'paperTexture',
  // ORGANIC EFFECTS: Atmospheric
  'mistDrift', 'mistDensity', 'dustMotes', 'dustMotesDensity', 'aura', 'auraSize', 'haze',
  // NEW EFFECTS FOR UNIQUE PHASES
  'impact', 'lightning', 'cutout', 'rust', 'sepia', 'ascii',
  'edgeDetection', 'ssaoLite', 'softBody', 'spectralSculpt',
  'fakeFluid', 'sssLite',
  'chainsPhase', 'debrisPhase', 'tickerPhase',
  // FISSION Phase
  'fissionPhase',
  // NEW BESPOKE PHASE KEYS
  'voidPhase', 'protoPhase', 'fluxPhase', 'impulsePhase', 'halitePhase', 'brinePhase', 'synapsePhase',
  'breathPhase', 'diffractPhase', 'moirePhase', 'chronosPhase', 'mercuryPhase', 'islandPhase', 'nucleusPhase'
];
export const EFFECT_KEYS_SET = new Set(EFFECT_KEYS);

// Pre-built name→index map for O(1) lookups
export const EFFECT_INDEX = {};
EFFECT_KEYS.forEach((key, i) => { EFFECT_INDEX[key] = i; });

// Default values for all effects - used for initialization and data-driven resets
export const EFFECT_DEFAULTS = {
  // Core vertex effects
  warp: 0.1, spike: 0.0, mirror: 0.0, flatten: 0.0, invert: 0.0,

  // Visual effects
  holo: 0.0, glitch: 0.0, singularity: 0.0, laser: 0.0, shatter: 0.0,
  static: 0.0, chrome: 0.0, mosaic: 0.0, rim: 0.0, tachyon: 0.0,
  zenith: 0.0, lcd: 0.0, lattice: 0.0, field: 0.0, isotope: 0.0,
  vector: 0.0, uplink: 0.0, synapse: 0.0,

  // New effects
  nova: 0.0, refract: 0.0, quantum: 0.0, nebula: 0.0, shards: 0.0,
  caustic: 0.0, wormhole: 0.0,

  // Tier 1 & 2 effects
  bloom: 0.0, bloomThreshold: 0.5, vignette: 0.0,
  toon: 0.0, toonLevels: 4.0, outline: 0.0, outlineWidth: 1.5,
  turbulence: 0.0, turbulenceOctaves: 4.0,
  saturation: 1.0, hueShift: 0.0,
  twist: 0.0, bend: 0.0,
  fresnel: 0.0, fresnelPower: 2.0,
  xray: 0.0, xrayFalloff: 2.5,
  gooch: 0.0, aberration: 0.0, iridescence: 0.0,
  wireframeGlow: 0.0, wireframeThickness: 1.0,
  pulseFreq: 2.0, pulseAmount: 0.0, kaleidoscope: 0.0,

  // Tier 3 safe effects
  lensDistortion: 0.0, pixelate: 0.0,
  scanlines: 0.0, scanlinesFreq: 100.0,
  sketch: 0.0, sketchJitter: 0.3,

  // Additional Tier 1
  contrast: 1.0, brightness: 1.0,

  // Audio-reactive effects
  audioDisplacement: 0.0, audioDisplacementFreq: 0.0,
  beatPulse: 0.0, spectrumRipple: 0.0, shear: 0.0,
  depthOfField: 0.0, dofFocus: 5.0,
  filmGrain: 0.0, posterize: 0.0,

  // NPR effects
  hatching: 0.0, hatchingDensity: 8.0,
  halftone: 0.0, halftoneSize: 5.0, edgeGlow: 0.0,

  // Pixie Dust: Neural & Organic
  neuralGrowth: 0.0, organicPulse: 0.0, bioluminescence: 0.0,
  energyField: 0.0, plasmaGlow: 0.0, liquidChrome: 0.0, spectrumFlow: 0.0,

  // Pixie Dust: Advanced Stylization
  dataCorruption: 0.0, pixelSort: 0.0, technicalPen: 0.0, annotationGlow: 0.0,
  crtBurn: 0.0, magneticDistortion: 0.0, volumetricLaser: 0.0,

  // Pixie Dust: Interactive
  bioElectric: 0.0, quantumBlur: 0.0, crystallization: 0.0, sketchAnimation: 0.0,
  subpixelGrid: 0.0, neuralNetwork: 0.0, pointCloud: 0.0,

  // Pixie Dust: Special
  dimensionalTear: 0.0, temporalEcho: 0.0, particleIntelligence: 0.0, audioReactive2: 0.0, gPhase: 0.0, fractalPhase: 0.0, chasmPhase: 0.0,
  auroraPhase: 0.0, membranePhase: 0.0, matrixPhase: 0.0,

  // V2-G Phases
  sigilPhase: 0.0, borealisPhase: 0.0, cymaticsPhase: 0.0, metropolisPhase: 0.0,
  // HOLODECK Phase
  holodeckPhase: 0.0,
  // ORBITAL Phase
  orbitalPhase: 0.0,
  // NEW PHASES (7 additional - organic/gentle/tangible)
  abyssPhase: 0.0, canvasPhase: 0.0, gildedPhase: 0.0, wispPhase: 0.0, cocoonPhase: 0.0, petalPhase: 0.0, veilPhase: 0.0,

  // ORGANIC EFFECTS: Water/Ocean
  ripple: 0.0, rippleFreq: 3.0,              // Concentric rings from center
  underwaterCaustics: 0.0,                    // Dancing light patterns
  depthFog: 0.0, depthFogDensity: 1.0,       // Distance-based atmospheric haze
  surfaceTension: 0.0,                        // Liquid membrane wobble

  // ORGANIC EFFECTS: Natural Light
  godRays: 0.0, godRaysIntensity: 1.0,       // Volumetric light shafts
  warmGlow: 0.0,                              // Soft amber/golden radiance
  shimmer: 0.0, shimmerSpeed: 1.0,           // Gentle sparkling highlights
  softFocus: 0.0,                             // Dreamy gaussian blur

  // ORGANIC EFFECTS: Growth
  tendrils: 0.0, tendrilsSpeed: 1.0,         // Vine-like growing patterns
  cellular: 0.0,                              // Cell division/membrane patterns
  breathing: 0.0, breathingRate: 1.0,        // Slow rhythmic expansion
  bloomOrganic: 0.0,                          // Flower opening animation

  // ORGANIC EFFECTS: Artistic Texture
  watercolor: 0.0, watercolorBleed: 0.5,     // Soft color bleeding edges
  inkWash: 0.0,                               // Flowing ink in water
  softPastel: 0.0,                            // Chalky, muted texture
  paperTexture: 0.0,                          // Subtle paper grain overlay

  // ORGANIC EFFECTS: Atmospheric
  mistDrift: 0.0, mistDensity: 0.5,          // Slow-moving fog particles
  dustMotes: 0.0, dustMotesDensity: 0.5,     // Floating particles in light
  aura: 0.0, auraSize: 1.0,                  // Soft halo around objects
  haze: 0.0,                                   // Gentle atmospheric diffusion
  // NEW EFFECTS FOR UNIQUE PHASES
  impact: 0.0, lightning: 0.0, cutout: 0.0, rust: 0.0, sepia: 0.0, ascii: 0.0,
  edgeDetection: 0.0, ssaoLite: 0.0, softBody: 0.0, spectralSculpt: 0.0,
  fakeFluid: 0.0, sssLite: 0.0,
  chainsPhase: 0.0, debrisPhase: 0.0, tickerPhase: 0.0,
  // FISSION Phase
  fissionPhase: 0.0,
  // BESPOKE TRACK PHASES
  voidPhase: 0.0, protoPhase: 0.0, fluxPhase: 0.0, impulsePhase: 0.0, halitePhase: 0.0, brinePhase: 0.0, synapsePhase: 0.0,
  breathPhase: 0.0, diffractPhase: 0.0, moirePhase: 0.0, chronosPhase: 0.0, mercuryPhase: 0.0, islandPhase: 0.0, nucleusPhase: 0.0
};

// Non-effect state defaults (not in shader uniforms array)
export const NON_EFFECT_DEFAULTS = {
  speed: 0.005, camZ: 3.5, roll: 0.0, fov: 75.0,
  motionMode: 0, colorMode: 0, colorShift: 0.0,
  bassMultiplier: 1.0, trebleMultiplier: 1.0
};

// Effect compatibility groups - effects in the same group can be preserved between phases
export const EFFECT_COMPATIBILITY_GROUPS = {
  // Glow effects - compatible with each other
  glow: ['bloom', 'plasmaGlow', 'wireframeGlow', 'edgeGlow', 'annotationGlow', 'energyField', 'rim', 'warmGlow', 'godRays', 'aura'],

  // Organic effects - natural, flowing effects
  organic: ['organicPulse', 'bioluminescence', 'neuralGrowth', 'liquidChrome', 'spectrumFlow', 'nebula', 'caustic', 'tendrils', 'cellular', 'breathing', 'bloomOrganic', 'surfaceTension'],

  // Glitch/distortion effects - digital artifacts
  glitch: ['glitch', 'static', 'dataCorruption', 'pixelSort', 'aberration', 'crtBurn', 'magneticDistortion'],

  // Geometric effects - structure-based
  geometric: ['kaleidoscope', 'mosaic', 'crystallization', 'shards', 'lattice', 'vector', 'technicalPen'],

  // Color effects - non-structural color changes
  color: ['saturation', 'hueShift', 'contrast', 'brightness', 'iridescence', 'chrome'],

  // Post-processing effects - screen-space effects
  postProcess: ['vignette', 'filmGrain', 'scanlines', 'bloomThreshold', 'lensDistortion', 'softFocus', 'haze', 'depthFog'],

  // Audio effects - always safe to preserve
  audio: ['audioDisplacement', 'audioDisplacementFreq', 'beatPulse', 'spectrumRipple', 'audioReactive2'],

  // Stylization effects - artistic rendering
  stylization: ['toon', 'toonLevels', 'outline', 'outlineWidth', 'sketch', 'sketchJitter', 'hatching', 'halftone', 'watercolor', 'inkWash', 'softPastel', 'paperTexture', 'cutout', 'rust'],

  // Physics effects - motion and dynamics
  physics: ['warp', 'turbulence', 'turbulenceOctaves', 'spike', 'shear', 'twist', 'bend', 'impact'],

  // Quantum/sci-fi effects
  quantum: ['quantum', 'quantumBlur', 'temporalEcho', 'dimensionalTear', 'wormhole', 'tachyon', 'singularity'],

  // Atmospheric effects - environmental
  atmospheric: ['mistDrift', 'dustMotes', 'haze', 'depthFog', 'godRays', 'shimmer', 'ripple', 'underwaterCaustics', 'lightning']
};

// Effects that should always reset between phases (incompatible with preservation)
export const ALWAYS_RESET_EFFECTS = [
  'renderMode', 'particleFormation', 'motionMode', 'cameraMode',
  'speed', 'camZ', 'colorMode', 'colorShift', 'fov', 'roll'
];
export const ALWAYS_RESET_EFFECTS_SET = new Set(ALWAYS_RESET_EFFECTS);

// Creates a Proxy that maps effect-name writes directly to a Float32Array.
// Non-effect keys (speed, camZ, fov, etc.) stored on a backing object.
export function createEffectsState(effectArray, defaults) {
    const backing = {};
    for (const key in defaults) {
        const idx = EFFECT_INDEX[key];
        if (idx !== undefined) {
            effectArray[idx] = defaults[key];
        } else {
            backing[key] = defaults[key];
        }
    }

    return new Proxy(backing, {
        get(target, prop) {
            if (typeof prop === 'symbol') return target[prop];
            const idx = EFFECT_INDEX[prop];
            if (idx !== undefined) return effectArray[idx];
            return target[prop];
        },
        set(target, prop, value) {
            if (typeof prop === 'symbol') { target[prop] = value; return true; }
            const idx = EFFECT_INDEX[prop];
            if (idx !== undefined) { effectArray[idx] = value; return true; }
            target[prop] = value;
            return true;
        },
        has(target, prop) {
            return EFFECT_INDEX[prop] !== undefined || prop in target;
        },
        ownKeys(target) {
            return [...EFFECT_KEYS, ...Object.keys(target)];
        },
        getOwnPropertyDescriptor(target, prop) {
            const idx = EFFECT_INDEX[prop];
            if (idx !== undefined) {
                return { value: effectArray[idx], writable: true, enumerable: true, configurable: true };
            }
            return Object.getOwnPropertyDescriptor(target, prop);
        }
    });
}
