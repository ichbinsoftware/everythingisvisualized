// ==========================================
// EVZ - Phase Configuration
// Version: 3.0 | Phase definitions, track mappings, and selection logic
// ==========================================

export const PHASE_NAMES = [
  'TESSELLATE', 'SPLICE', 'CRYSTALLIZE', 'BIOLUME',
  'HOLODECK', 'FUSION', 'QUANTUM', 'FLUID', 'POLYMER',
  'LATTICE', 'WAVE', 'FRACTAL', 'CHASM',
  'AURORA', 'MEMBRANE', 'MATRIX',
  'SIGIL', 'BOREALIS', 'CYMATICS', 'METROPOLIS',
  // NEW PHASES (7 organic)
  'ABYSS', 'CANVAS', 'GILDED', 'WISP', 'COCOON', 'PETAL', 'VEIL',
  // NEW PHASES (4 additional)
  'TIDE', 'GLACIER', 'VESSEL', 'BLOOM',
  // NEW PHASES (7 research-inspired)
  'KINTSUKI', 'NACRE', 'CORONA', 'EFFLORESCE', 'FROND',
  // NEW UNIQUE TRACK PHASES (21)
  'AETHER', 'SOURCE', 'ORBITAL',
  'FORGE', 'SURGE', 'BATTERY',
  'DUALITY', 'REACTION',
  'NERVE', 'VOLATILE', 'ISOTOPE',
  'OPTICS', 'MONARCH',
  'SECOND', 'FLOW',
  'JOYRIDE', 'DRONE', 'MONOLITH', 'TOPOLOGY', 'DECAY',
  // Box shatter/reform phase
  'FISSION',
  // MISSING LINKS
  'PULSAR', 'SUMI', 'KINETIC', 'QUARTZ',
  'FERRO', 'MIRAGE', 'NOIR', 'KINETO', 'ATTRACTOR',
  'OBSIDIAN', 'TICKER',
  // NEW BESPOKE TRACK PHASES
  'VOID', 'PROTO', 'FLUX', 'IMPULSE', 'HALITE', 'BRINE', 'SYNAPSE', 'BREATH', 'DIFFRACT', 'MOIRE', 'CHRONOS', 'MERCURY', 'ISLAND', 'NUCLEUS'
];

export const PHASE_CONFIG = [
  // TESSELLATE - "Infinite Grid": Flat plane extending to infinity
  { name: 'TESSELLATE', renderMode: 'plane', kaleidoscope: 12.0, crystallization: 0.8, spectrumFlow: 0.6, mirror: 1.0, iridescence: 0.8, bloom: 0.6, bloomThreshold: 0.5, wireframeGlow: 0.8, motionMode: 0, speed: 0.002, camZ: 6.0, cameraMode: 'topdown', colorMode: 5, colorShift: 0.9 },

  // SPLICE - "CRISPR Gene Editing": DNA double helix that unzips and rezips
  { name: 'SPLICE', renderMode: 'dna_helix', organicPulse: 1.0, bioluminescence: 1.0, twist: 1.0, synapse: 0.9, neuralGrowth: 0.7, spectrumFlow: 0.8, annotationGlow: 0.6, bioElectric: 0.5, wireframeGlow: 1.0, bloom: 0.5, motionMode: 8, speed: 0.006, camZ: 2.0, cameraMode: 'microscope', colorMode: 5, colorShift: 0.8 },

  // CRYSTALLIZE - "Digital Ice": Low-poly wireframe
  { name: 'CRYSTALLIZE', renderMode: 'low_poly', crystallization: 1.0, mosaic: 0.9, fresnel: 0.8, spectrumFlow: 0.6, iridescence: 0.6, wireframeGlow: 0.8, bloom: 0.5, bloomThreshold: 0.4, beatPulse: 0.5, spike: 0.3, motionMode: 18, speed: 0.006, camZ: 1.2, cameraMode: 'macro', colorMode: 3, colorShift: 0.5 },

  // BIOLUME - "Data Organism": Translucent with internal particles
  { name: 'BIOLUME', renderMode: 'translucent', particleFormation: 'internal', bioluminescence: 1.0, organicPulse: 1.0, liquidChrome: 0.4, energyField: 0.7, wireframeGlow: 0.8, bloom: 1.2, bloomThreshold: 0.2, saturation: 1.6, vignette: 0.5, motionMode: 19, speed: 0.008, camZ: 1.5, cameraMode: 'microscopic', colorMode: 5, colorShift: 0.8 },

  // HOLODECK - "Spatial Computing Grid": Instanced track shapes in 3D construction grid
  { name: 'HOLODECK', renderMode: 'volumetric_grid', holodeckPhase: 1.0, lattice: 0.6, vector: 0.8, technicalPen: 0.7, uplink: 0.6, wireframeGlow: 0.9, holo: 0.4, subpixelGrid: 0.3, motionMode: 16, speed: 0.004, camZ: 6.0, cameraMode: 'construction_view', colorMode: 3, colorShift: 0.4 },

  // FUSION - "Star Data": Particle simulation only (slowed down)
  { name: 'FUSION', renderMode: 'particles_only', particleFormation: 'fusion', nova: 1.0, nebula: 0.9, volumetricLaser: 0.6, particleIntelligence: 0.7, audioReactive2: 1.5, wireframeGlow: 1.1, bloom: 1.0, bloomThreshold: 0.3, energyField: 0.5, motionMode: 24, speed: 0.002, camZ: 1.0, cameraMode: 'core', colorMode: 5, colorShift: 0.95 },

  // QUANTUM - "Probability Cloud": Multiple ghost meshes
  { name: 'QUANTUM', renderMode: 'superposition', quantumBlur: 1.0, quantum: 1.0, temporalEcho: 0.9, glitch: 0.3, aberration: 0.6, static: 0.2, wireframeGlow: 0.9, bloom: 0.4, motionMode: 9, speed: 0.003, camZ: 4.0, cameraMode: 'observer', colorMode: 1, colorShift: 0.5 },

  // FLUID - "Data Ocean": Metaball particles (enhanced audio reactivity)
  { name: 'FLUID', renderMode: 'metaballs', nebula: 1.0, liquidChrome: 0.9, spectrumFlow: 0.8, caustic: 0.5, warp: 0.3, wireframeGlow: 0.8, bloom: 0.4, particleIntelligence: 0.7, audioReactive2: 1.5, beatPulse: 0.8, spectrumRipple: 0.7, audioDisplacement: 0.6, audioDisplacementFreq: 0.5, motionMode: 25, speed: 0.001, camZ: 2.5, cameraMode: 'underwater', colorMode: 2, colorShift: 0.7 },

  // POLYMER - "Chain Reaction": Connected chain structures
  { name: 'POLYMER', renderMode: 'chains', gooch: 0.9, organicPulse: 0.8, bioElectric: 0.6, fresnel: 0.6, fresnelPower: 2.0, wireframeGlow: 0.8, bloom: 0.4, saturation: 0.8, vignette: 0.4, motionMode: 15, speed: 0.006, camZ: 1.5, cameraMode: 'molecular', colorMode: 4, colorShift: 0.3 },

  // LATTICE - "Atomic Grid": Classic 3D lattice structure (Old-School)
  { name: 'LATTICE', renderMode: 'standard', lattice: 1.0, field: 0.4, wireframeGlow: 1.0, bloom: 0.5, bloomThreshold: 0.4, motionMode: 3, speed: 0.002, camZ: 4.5, colorMode: 3, colorShift: 0.6 },

  // WAVE - "G-Phase": Custom retro wave shader
  { name: 'WAVE', renderMode: 'plane', gPhase: 1.0, warp: 0.0, spike: 0.0, wireframeGlow: 0.8, bloom: 0.5, bloomThreshold: 0.4, beatPulse: 0.6, spectrumRipple: 0.5, motionMode: 1, speed: 0.0005, camZ: 3.5, cameraMode: 'pullback', colorMode: 0 },

  // FRACTAL - "Fractal Phase": Iterated function system
  { name: 'FRACTAL', renderMode: 'plane', fractalPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 0.9, bloom: 0.5, speed: 0.0, camZ: 3.5, colorMode: 0 },

  // CHASM - "Infinite Abyss": Curved tunnel of bordered boxes descending into void
  { name: 'CHASM', renderMode: 'chasm', chasmPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, bloom: 0.6, bloomThreshold: 0.4, wireframeGlow: 0.8, edgeGlow: 0.8, vignette: 0.4, motionMode: 0, speed: 0.008, camZ: 6.0, fov: 60, colorMode: 1, colorShift: 0.2 },

  // AURORA - "Northern Lights": Flowing curtains of light with shimmer
  { name: 'AURORA', renderMode: 'plane', auroraPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 1.0, bloom: 0.6, bloomThreshold: 0.3, motionMode: 20, speed: 0.003, camZ: 3.5, cameraMode: 'latent_drift', colorMode: 0 },

  // MEMBRANE - "Iridescent Cell": Organic cell membrane with rainbow shimmer on track's shape
  { name: 'MEMBRANE', renderMode: 'standard', membranePhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 0.8, bloom: 0.5, speed: 0.004, camZ: 3.5, colorMode: 0 },

  // MATRIX - "Infinite Grid": 3D cube matrix with ripple waves
  { name: 'MATRIX', renderMode: 'matrix', matrixPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, bloom: 0.5, wireframeGlow: 0.9, edgeGlow: 0.6, vignette: 0.3, motionMode: 21, speed: 0.01, camZ: 12.0, fov: 70, cameraMode: 'inside_network', colorMode: 1 },

  // SIGIL - "Sacred Geometry": Immersive sacred geometry surrounding the viewer
  { name: 'SIGIL', renderMode: 'cylinder_inside', sigilPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 1.2, bloom: 0.7, bloomThreshold: 0.3, speed: 0.004, camZ: 0.01, cameraMode: 'static', fov: 90, colorMode: 0 },

  // BOREALIS - "Northern Lights V2": Aurora curtains on a dome above
  { name: 'BOREALIS', renderMode: 'dome', borealisPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 0.9, bloom: 0.5, bloomThreshold: 0.3, motionMode: 14, speed: 0.002, camZ: 1.5, cameraMode: 'looking_up', colorMode: 0 },

  // CYMATICS - "Sound Vibration": Chladni figures that form nodal patterns
  { name: 'CYMATICS', renderMode: 'plane', cymaticsPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, wireframeGlow: 1.0, bloom: 0.6, bloomThreshold: 0.3, motionMode: 4, speed: 0.003, camZ: 3.5, colorMode: 0 },

  // METROPOLIS - "Procedural City": Flight over infinite glowing cityscape
  { name: 'METROPOLIS', renderMode: 'metropolis', metropolisPhase: 1.0, warp: 0.0, spike: 0.0, audioDisplacement: 0.0, pulseAmount: 0.0, bloom: 0.5, wireframeGlow: 0.9, edgeGlow: 0.7, vignette: 0.3, motionMode: 10, speed: 0.01, camZ: 10.0, fov: 60, cameraMode: 'aerial_survey', colorMode: 1, colorShift: 0.3 },

  // ABYSS - "Infinite Descent": Deep ocean dive through layers of digital depth
  { name: 'ABYSS', renderMode: 'plane', abyssPhase: 1.0, pointCloud: 0.8, vignette: 0.7, bloom: 0.4, bloomThreshold: 0.2, wireframeGlow: 0.8, bioluminescence: 0.5, depthOfField: 0.6, dofFocus: 4.0, filmGrain: 0.2, motionMode: 5, speed: 0.003, camZ: 8.0, fov: 70, cameraMode: 'underground', colorMode: 2, colorShift: 0.1 },

  // CANVAS - "Artist's Surface": Reality as a paintable medium
  { name: 'CANVAS', renderMode: 'plane', canvasPhase: 1.0, sketch: 0.7, sketchJitter: 0.5, halftone: 0.4, halftoneSize: 8.0, filmGrain: 0.3, saturation: 1.4, contrast: 1.2, bloom: 0.3, wireframeGlow: 0.8, motionMode: 22, speed: 0.002, camZ: 3.0, fov: 50, colorMode: 5, colorShift: 0.8 },

  // GILDED - "Golden Radiance": Pure golden light emanating outward
  { name: 'GILDED', renderMode: 'particles_only', gildedPhase: 1.0, zenith: 0.9, energyField: 0.8, plasmaGlow: 0.7, volumetricLaser: 0.5, bloom: 1.2, bloomThreshold: 0.2, wireframeGlow: 0.8, brightness: 1.3, saturation: 1.5, vignette: 0.4, motionMode: 4, speed: 0.002, camZ: 2.5, fov: 50, cameraMode: 'core', colorMode: 4, colorShift: 0.6 },

  // WISP - "Ethereal Ghost": Ghostly ethereal forms about to vanish
  { name: 'WISP', renderMode: 'translucent', wispPhase: 1.0, xray: 0.7, xrayFalloff: 3.0, fresnel: 0.8, fresnelPower: 3.0, organicPulse: 0.3, filmGrain: 0.25, vignette: 0.5, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, motionMode: 19, speed: 0.001, camZ: 3.0, fov: 45, cameraMode: 'latent_drift', colorMode: 1, colorShift: 0.7 },

  // COCOON - "Transformation Chrysalis": The chrysalis of becoming, wrapped in change
  { name: 'COCOON', renderMode: 'cylinder_inside', cocoonPhase: 1.0, organicPulse: 1.0, bioluminescence: 0.7, liquidChrome: 0.5, fresnel: 0.7, fresnelPower: 2.5, filmGrain: 0.2, bloom: 0.5, wireframeGlow: 0.8, vignette: 0.6, motionMode: 14, speed: 0.003, camZ: 0.5, fov: 100, cameraMode: 'inside_organism', colorMode: 5, colorShift: 0.7 },

  // PETAL - "Floral Organic": Floral organic beauty, seeking flowers
  { name: 'PETAL', renderMode: 'standard', petalPhase: 1.0, organicPulse: 0.8, spectrumFlow: 0.7, liquidChrome: 0.4, bend: 0.5, twist: 0.3, gooch: 0.6, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, saturation: 1.3, motionMode: 1, speed: 0.002, camZ: 2.0, fov: 40, cameraMode: 'macro', colorMode: 5, colorShift: 0.75 },

  // VEIL - "Thin Membrane": Thin barrier, shimmering translucence
  { name: 'VEIL', renderMode: 'plane', veilPhase: 1.0, xray: 0.5, xrayFalloff: 2.0, fresnel: 0.9, fresnelPower: 2.0, iridescence: 0.7, organicPulse: 0.3, bloom: 0.5, wireframeGlow: 0.8, vignette: 0.3, motionMode: 13, speed: 0.002, camZ: 3.5, fov: 55, cameraMode: 'standard', colorMode: 2, colorShift: 0.55 },

  // TIDE - "Ocean Rhythm": Underwater caustics and flowing surface tension
  { name: 'TIDE', renderMode: 'plane', ripple: 0.8, rippleFreq: 4.0, underwaterCaustics: 0.9, surfaceTension: 0.6, mistDrift: 0.4, mistDensity: 0.6, depthFog: 0.5, depthFogDensity: 0.8, bloom: 0.4, wireframeGlow: 0.8, motionMode: 7, speed: 0.003, camZ: 4.0, fov: 60, cameraMode: 'racing', colorMode: 2, colorShift: 0.4 },

  // GLACIER - "Frozen Time": Slow crystalline formations with icy stillness
  { name: 'GLACIER', renderMode: 'low_poly', crystallization: 0.9, softFocus: 0.5, depthFog: 0.7, depthFogDensity: 1.2, shimmer: 0.4, shimmerSpeed: 0.3, haze: 0.5, fresnel: 0.7, fresnelPower: 2.5, bloom: 0.4, wireframeGlow: 0.8, motionMode: 6, speed: 0.001, camZ: 6.0, fov: 50, cameraMode: 'monument', colorMode: 2, colorShift: 0.2 },

  // VESSEL - "Inner Chamber": Inside an organic vessel with living walls
  { name: 'VESSEL', renderMode: 'cylinder_inside', cellular: 0.8, breathing: 0.9, breathingRate: 0.7, surfaceTension: 0.6, bioluminescence: 0.5, organicPulse: 0.6, liquidChrome: 0.3, bloom: 0.5, vignette: 0.5, wireframeGlow: 0.8, motionMode: 3, speed: 0.002, camZ: 0.3, fov: 100, cameraMode: 'inside', colorMode: 5, colorShift: 0.6 },

  // BLOOM - "Floral Unfurling": Organic growth with flower-like opening motion
  { name: 'BLOOM', renderMode: 'standard', bloomOrganic: 0.9, tendrils: 0.6, tendrilsSpeed: 0.5, warmGlow: 0.5, softPastel: 0.4, organicPulse: 0.5, spectrumFlow: 0.4, gooch: 0.5, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, saturation: 1.2, motionMode: 15, speed: 0.002, camZ: 2.5, fov: 45, cameraMode: 'macro', colorMode: 5, colorShift: 0.75 },

  // KINTSUKI - "Golden Repair": Japanese art of mending with gold, beauty in imperfection
  { name: 'KINTSUKI', renderMode: 'low_poly', warmGlow: 0.9, shimmer: 0.7, shimmerSpeed: 0.5, edgeGlow: 1.0, paperTexture: 0.4, fresnel: 0.6, fresnelPower: 2.0, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, vignette: 0.3, motionMode: 6, speed: 0.001, camZ: 2.5, fov: 50, cameraMode: 'macro', colorMode: 4, colorShift: 0.8 },

  // NACRE - "Mother of Pearl": Layered iridescent shell interiors, pearlescent depth
  { name: 'NACRE', renderMode: 'translucent', iridescence: 1.0, liquidChrome: 0.7, fresnel: 0.9, fresnelPower: 2.0, spectrumFlow: 0.6, shimmer: 0.5, shimmerSpeed: 0.6, organicPulse: 0.3, bloom: 0.5, wireframeGlow: 0.8, saturation: 1.3, motionMode: 12, speed: 0.002, camZ: 2.0, fov: 50, cameraMode: 'inside', colorMode: 5, colorShift: 0.6 },

  // CORONA - "Eclipse Halo": Ring of fire around darkness, edge-lit void
  { name: 'CORONA', renderMode: 'torus', bloom: 1.2, bloomThreshold: 0.15, edgeGlow: 1.0, vignette: 0.8, aura: 0.7, auraSize: 1.8, godRays: 0.6, godRaysIntensity: 0.8, plasmaGlow: 0.5, wireframeGlow: 0.8, motionMode: 24, speed: 0.002, camZ: 4.0, fov: 50, cameraMode: 'observer', colorMode: 4, colorShift: 0.9 },

  // EFFLORESCE - "Crystal Bloom": Minerals growing outward, salt flowers forming on surfaces
  { name: 'EFFLORESCE', renderMode: 'low_poly', crystallization: 1.0, shimmer: 0.6, shimmerSpeed: 0.4, bloomOrganic: 0.5, fresnel: 0.7, fresnelPower: 2.5, edgeGlow: 0.6, wireframeGlow: 0.8, bloom: 0.5, bloomThreshold: 0.3, motionMode: 14, speed: 0.002, camZ: 2.5, fov: 45, cameraMode: 'macro', colorMode: 2, colorShift: 0.3 },

  // FROND - "Fractal Unfurling": Fern fiddlehead spiral, mathematical organic growth
  { name: 'FROND', renderMode: 'standard', tendrils: 1.0, tendrilsSpeed: 0.6, cellular: 0.5, organicPulse: 0.6, bloomOrganic: 0.4, spectrumFlow: 0.4, gooch: 0.5, wireframeGlow: 0.8, bloom: 0.5, bloomThreshold: 0.3, saturation: 1.1, motionMode: 20, speed: 0.002, camZ: 3.0, fov: 50, cameraMode: 'macro', colorMode: 4, colorShift: 0.4 },

  // AETHER - "Virtual Wind": Upper atmosphere wind in digital space
  { name: 'AETHER', renderMode: 'plane', mistDrift: 0.8, haze: 0.7, softFocus: 0.6, turbulence: 0.5, bloom: 0.4, wireframeGlow: 0.8, motionMode: 19, speed: 0.002, camZ: 6.0, cameraMode: 'aerial_survey', colorMode: 2, colorShift: 0.2 },

  // SOURCE - "Sea of Possibility": Infinite potential flowing like water
  { name: 'SOURCE', renderMode: 'plane', liquidChrome: 0.8, underwaterCaustics: 0.7, depthFog: 0.6, ripple: 0.5, bloom: 0.4, wireframeGlow: 0.8, motionMode: 1, speed: 0.0001, camZ: 2.5, cameraMode: 'underwater', colorMode: 2, colorShift: 0.1 },

  // ORBITAL - "Electron Cloud": Atomic electron visualization
  { name: 'ORBITAL', renderMode: 'plane', orbitalPhase: 1.0, bloom: 0.5, wireframeGlow: 0.8, motionMode: 19, speed: 0.004, camZ: 2.0, cameraMode: 'molecular', colorMode: 5, colorShift: 0.7 },

  // FORGE - "The Hammer": Shaping reality with raw energy
  { name: 'FORGE', renderMode: 'low_poly', impact: 0.8, edgeGlow: 0.9, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, motionMode: 2, speed: 0.008, camZ: 1.2, cameraMode: 'macro', colorMode: 1, colorShift: 0.5 },

  // SURGE - "High Energy": Electrical spikes and intensity
  { name: 'SURGE', renderMode: 'plane', lightning: 0.7, spike: 0.6, glitch: 0.5, aberration: 0.4, bloom: 0.8, wireframeGlow: 0.8, motionMode: 17, speed: 0.015, camZ: 1.5, cameraMode: 'inside_storm', colorMode: 1, colorShift: 0.4 },

  // BATTERY - "Acidic Energy": Flowing battery acid power
  { name: 'BATTERY', renderMode: 'standard', toon: 0.7, outline: 0.6, energyField: 0.8, bloom: 0.5, wireframeGlow: 0.8, motionMode: 23, speed: 0.006, camZ: 3.5, cameraMode: 'standard', colorMode: 5, colorShift: 0.7 },

  // DUALITY - "Already Here": Come back / Already here duality
  { name: 'DUALITY', renderMode: 'plane', mirror: 1.0, invert: 1.0, contrast: 1.2, hatching: 0.5, bloom: 0.4, wireframeGlow: 0.8, motionMode: 11, speed: 0.0005, camZ: 3.5, cameraMode: 'split_view', colorMode: 1, colorShift: 0.2 },

  // REACTION - "Explosive Contact": Sodium meeting water
  { name: 'REACTION', renderMode: 'particles_only', nova: 0.9, turbulence: 0.7, bloom: 1.0, wireframeGlow: 0.8, energyField: 0.6, motionMode: 24, speed: 0.002, camZ: 1.0, cameraMode: 'core', colorMode: 5, colorShift: 0.9 },

  // NERVE - "Synaptic Fire": Delicate nervous system firing
  { name: 'NERVE', renderMode: 'standard', neuralNetwork: 0.8, bioElectric: 0.7, glitch: 0.3, bloom: 0.6, wireframeGlow: 0.8, motionMode: 21, speed: 0.005, camZ: 1.5, cameraMode: 'microscope', colorMode: 5, colorShift: 0.8 },

  // VOLATILE - "Unstable Flame": Muse that may spook and bolt
  { name: 'VOLATILE', renderMode: 'standard', plasmaGlow: 0.9, turbulence: 0.5, twist: 0.5, bloom: 0.7, wireframeGlow: 0.8, motionMode: 26, speed: 0.001, camZ: 1.0, cameraMode: 'core', colorMode: 4, colorShift: 0.6 },

  // ISOTOPE - "Radioactive Decay": Unstable atomic clusters
  { name: 'ISOTOPE', renderMode: 'metaballs', isotope: 0.8, pixelate: 0.4, bloom: 0.5, wireframeGlow: 0.8, organicPulse: 0.5, motionMode: 0, speed: 0.003, camZ: 1.5, cameraMode: 'molecular', colorMode: 4, colorShift: 0.3 },

  // OPTICS - "Laser Cooling": Optical traps and red spectrum light
  { name: 'OPTICS', renderMode: 'low_poly', laser: 0.9, spectrumFlow: 0.8, lensDistortion: 0.5, bloom: 0.9, bloomThreshold: 0.3, wireframeGlow: 0.8, beatPulse: 0.5, spectrumRipple: 0.4, brightness: 1.2, motionMode: 6, speed: 0.001, camZ: 2.5, cameraMode: 'macro', colorMode: 4, colorShift: 0.8 },

  // MONARCH - "Butterfly Dream": Dreamed I'm a butterfly
  { name: 'MONARCH', renderMode: 'standard', kaleidoscope: 0.7, watercolor: 0.6, softPastel: 0.5, bloom: 0.5, wireframeGlow: 0.8, motionMode: 22, speed: 0.002, camZ: 3.0, cameraMode: 'standard', colorMode: 5, colorShift: 0.7 },

  // SECOND - "Atomic Time": The definition of a second, precision
  { name: 'SECOND', renderMode: 'standard', subpixelGrid: 0.8, technicalPen: 0.7, temporalEcho: 0.6, bloom: 0.4, wireframeGlow: 0.8, motionMode: 13, speed: 0.002, camZ: 4.0, cameraMode: 'monument', colorMode: 1, colorShift: 0.1 },

  // FLOW - "Liquid Metal": Room temperature liquid metal
  { name: 'FLOW', renderMode: 'standard', liquidChrome: 0.9, surfaceTension: 0.8, bloom: 0.5, wireframeGlow: 0.8, speed: 0.004, motionMode: 25, camZ: 0.8, cameraMode: 'macro', colorMode: 5, colorShift: 0.5 },

  // JOYRIDE - "FPV Racer": First-person tunnel racing through geometry
  { name: 'JOYRIDE', renderMode: 'standard', toon: 1.0, outline: 1.0, outlineWidth: 2.0, edgeGlow: 0.8, bloom: 0.4, wireframeGlow: 0.8, aberration: 0.3, motionMode: 0, speed: 0.0, camZ: 0.0, fov: 100, cameraMode: 'knot_racer', colorMode: 2, colorShift: 0.5 },

  // DRONE - "Surface Flyover": Skimming across the surface
  { name: 'DRONE', renderMode: 'standard', scanlines: 0.5, scanlinesFreq: 3.0, edgeGlow: 1.0, vignette: 0.6, bloom: 0.4, wireframeGlow: 0.8, motionMode: 0, speed: 0.001, camZ: 0.0, fov: 90, cameraMode: 'drone_flyover', colorMode: 3, colorShift: 0.2 },

  // MONOLITH - "Brutalist Architecture": Heavy concrete presence
  { name: 'MONOLITH', renderMode: 'brutalist_knot', outline: 1.0, outlineWidth: 10.0, organicPulse: 0.8, beatPulse: 0.4, filmGrain: 0.8, vignette: 0.6, contrast: 1.2, bloom: 0.3, wireframeGlow: 0.8, motionMode: 5, speed: 0.005, camZ: 1.0, cameraMode: 'construction_view', colorMode: 4, colorShift: 0.0 },

  // TOPOLOGY - "Pure Form": Authenticity in mathematical form
  { name: 'TOPOLOGY', renderMode: 'edges_only', wireframeGlow: 1.2, bloom: 0.7, field: 0.4, beatPulse: 0.5, spectrumRipple: 0.4, audioDisplacement: 0.3, energyField: 0.4, motionMode: 7, speed: 0.003, camZ: 1.5, cameraMode: 'latent_drift', colorMode: 1, colorShift: 0.5 },

  // DECAY - "Oxidation": Authenticity is invaluable, entropy
  { name: 'DECAY', renderMode: 'low_poly', rust: 0.8, hatching: 0.7, bloom: 0.4, wireframeGlow: 0.8, motionMode: 14, speed: 0.002, camZ: 2.5, cameraMode: 'macro', colorMode: 1, colorShift: 0.3 },

  // FISSION - "Nuclear Split": Big box shatters into smaller cubes, then reforms
  { name: 'FISSION', renderMode: 'shatter_box', fissionPhase: 1.0, bloom: 0.6, bloomThreshold: 0.3, wireframeGlow: 0.8, edgeGlow: 0.7, energyField: 0.5, beatPulse: 0.4, motionMode: 0, speed: 0.003, camZ: 5.0, fov: 60, cameraMode: 'observer', colorMode: 1, colorShift: 0.5 },

  // PULSAR - "Cosmic Pulse": High-energy neutron star emission
  { name: 'PULSAR', renderMode: 'particles_only', particleFormation: 'fusion', lightning: 0.7, godRays: 0.8, godRaysIntensity: 1.5, aberration: 0.5, bloom: 1.0, wireframeGlow: 0.9, motionMode: 24, speed: 0.002, camZ: 1.5, cameraMode: 'standard', colorMode: 4, colorShift: 0.9 },

  // SUMI - "Ink Wash": Calligraphic artistic brushstrokes
  { name: 'SUMI', renderMode: 'plane', inkWash: 1.0, hatching: 0.7, paperTexture: 0.6, sketch: 0.5, contrast: 1.4, vignette: 0.6, bloom: 0.3, wireframeGlow: 0.8, motionMode: 1, speed: 0.002, camZ: 3.0, cameraMode: 'macro', colorMode: 1, colorShift: 0.1 },

  // KINETIC - "Mechanical Motion": Heavy pendulum-like movements
  { name: 'KINETIC', renderMode: 'low_poly', impact: 0.8, shatter: 0.6, vector: 0.7, edgeGlow: 0.9, contrast: 1.3, bloom: 0.4, wireframeGlow: 0.8, motionMode: 13, speed: 0.003, camZ: 2.5, cameraMode: 'monument', colorMode: 1, colorShift: 0.5 },

  // QUARTZ - "Optical Crystal": Internal refraction and pearlescent light
  { name: 'QUARTZ', renderMode: 'low_poly', refract: 0.9, iridescence: 1.0, caustic: 0.7, fresnel: 0.8, bloom: 0.6, wireframeGlow: 0.8, motionMode: 18, speed: 0.001, camZ: 1.5, cameraMode: 'molecular', colorMode: 4, colorShift: 0.3 },

  // FERRO - "Magnetic Fluid": Ferrofluid spikes and liquid metal flow
  { name: 'FERRO', renderMode: 'metaballs', liquidChrome: 0.9, spike: 0.8, magneticDistortion: 0.7, surfaceTension: 0.6, bloom: 0.4, wireframeGlow: 0.8, motionMode: 25, speed: 0.004, camZ: 2.0, cameraMode: 'macro', colorMode: 5, colorShift: 0.5 },

  // MIRAGE - "Heat Distortion": Atmospheric shimmer and desert mirage
  { name: 'MIRAGE', renderMode: 'plane', lensDistortion: 0.6, haze: 0.9, aberration: 0.7, mistDrift: 0.5, bloom: 0.5, wireframeGlow: 0.8, softFocus: 0.6, motionMode: 19, speed: 0.002, camZ: 6.0, cameraMode: 'aerial_survey', colorMode: 2, colorShift: 0.4 },

  // NOIR - "Cyberpunk Mystery": High-contrast digital detective aesthetic
  { name: 'NOIR', renderMode: 'plane', inkWash: 0.8, vignette: 1.0, ascii: 0.7, bloom: 0.4, wireframeGlow: 0.8, bloomThreshold: 0.85, contrast: 1.6, brightness: 0.8, scanlines: 0.3, motionMode: 22, speed: 0.002, camZ: 3.5, cameraMode: 'static', colorMode: 1, colorShift: 0.0 },

  // KINETO - "Early Cinema": Flickering black and white stop-motion
  { name: 'KINETO', renderMode: 'standard', filmGrain: 0.9, brightness: 1.1, vignette: 0.7, sepia: 0.5, ascii: 0.4, contrast: 1.2, bloom: 0.2, wireframeGlow: 0.8, motionMode: 6, speed: 0.004, camZ: 3.5, cameraMode: 'standard', colorMode: 1, colorShift: 0.1 },

  // ATTRACTOR - "Chaos Attractor": Strange attractors and mathematical chaos
  { name: 'ATTRACTOR', renderMode: 'standard', neuralNetwork: 0.9, plasmaGlow: 0.8, vector: 0.7, bioElectric: 0.5, bloom: 0.6, wireframeGlow: 0.8, motionMode: 8, speed: 0.005, camZ: 2.0, cameraMode: 'core', colorMode: 4, colorShift: 0.7 },

  // OBSIDIAN - "Volcanic Mirror": Deep black glass with sharp reflections
  { name: 'OBSIDIAN', renderMode: 'low_poly', chrome: 1.0, fresnel: 0.9, iridescence: 0.6, edgeGlow: 0.7, bloom: 0.4, wireframeGlow: 0.8, motionMode: 18, speed: 0.002, camZ: 2.0, cameraMode: 'macro', colorMode: 1, colorShift: 0.0 },

  // TICKER - "Information Stream": Horizontal data flow and horizontal matrix
  { name: 'TICKER', renderMode: 'matrix', tickerPhase: 1.0, subpixelGrid: 0.8, technicalPen: 0.7, uplink: 0.6, bloom: 0.4, wireframeGlow: 0.8, scanlines: 0.3, motionMode: 16, speed: 0.008, camZ: 3.0, cameraMode: 'split_view', colorMode: 3, colorShift: 0.5 },

  // VOID - "Mathematical Emptiness": Emptiness as a positive space
  { name: 'VOID', renderMode: 'particles_only', voidPhase: 1.0, pointCloud: 1.0, vignette: 1.0, dustMotes: 0.8, bloom: 0.2, wireframeGlow: 0.8, camZ: 10.0, fov: 110, cameraMode: 'observer', colorMode: 1, colorShift: 0.0 },

  // PROTO - "Geometric Birth": Simple primitives forming from noise
  { name: 'PROTO', renderMode: 'low_poly', protoPhase: 1.0, crystallization: 0.5, organicPulse: 0.7, bloom: 0.4, technicalPen: 0.6, wireframeGlow: 0.8, camZ: 3.0, cameraMode: 'macro', colorMode: 5, colorShift: 0.8 },

  // FLUX - "Magnetic Lines": Glowing vector field pathways
  { name: 'FLUX', renderMode: 'edges_only', fluxPhase: 1.0, vector: 1.0, uplink: 0.9, wireframeGlow: 1.2, bloom: 0.5, motionMode: 7, speed: 0.004, camZ: 4.5, cameraMode: 'standard', colorMode: 1, colorShift: 0.4 },

  // IMPULSE - "Momentum Spark": Sharp geometric shifts on the beat
  { name: 'IMPULSE', renderMode: 'standard', impulsePhase: 1.0, impact: 1.0, beatPulse: 1.0, glitch: 0.5, aberration: 0.6, wireframeGlow: 0.8, bloom: 0.6, speed: 0.008, camZ: 2.0, cameraMode: 'standard', colorMode: 2, colorShift: 0.5 },

  // HALITE - "Cubic Lattice": Nested refractive salt geometry
  { name: 'HALITE', renderMode: 'low_poly', halitePhase: 1.0, crystallization: 1.0, refract: 0.8, edgeGlow: 0.9, mosaic: 0.5, bloom: 0.4, wireframeGlow: 0.8, camZ: 1.8, cameraMode: 'macro', colorMode: 4, colorShift: 0.3 },

  // BRINE - "Liquid Conductivity": Viscous fluid chrome with caustics
  { name: 'BRINE', renderMode: 'metaballs', brinePhase: 1.0, liquidChrome: 0.8, caustic: 0.9, surfaceTension: 0.7, underwaterCaustics: 0.6, bloom: 0.5, wireframeGlow: 0.8, speed: 0.002, camZ: 2.5, cameraMode: 'underwater', colorMode: 2, colorShift: 0.6 },

  // SYNAPSE - "Neural Branching": L-system bio-electric connections
  { name: 'SYNAPSE', renderMode: 'chains', synapsePhase: 1.0, neuralNetwork: 0.9, bioElectric: 0.8, synapse: 1.0, organicPulse: 0.6, bloom: 0.6, wireframeGlow: 0.8, speed: 0.006, camZ: 1.5, cameraMode: 'microscope', colorMode: 5, colorShift: 0.8 },

  // BREATH - "Topological Expansion": Rhythmic expansion and contraction
  { name: 'BREATH', renderMode: 'standard', breathPhase: 1.0, breathing: 1.0, breathingRate: 0.5, softFocus: 0.7, aura: 0.6, bloom: 0.4, wireframeGlow: 0.8, speed: 0.003, camZ: 3.5, cameraMode: 'latent_drift', colorMode: 5, colorShift: 0.7 },

  // DIFFRACT - "Spectral Dispersion": Light split through low-poly glass
  { name: 'DIFFRACT', renderMode: 'standard', diffractPhase: 1.0, refract: 1.0, iridescence: 1.0, spectrumFlow: 0.9, aberration: 0.8, bloom: 0.7, wireframeGlow: 0.8, speed: 0.002, camZ: 2.0, cameraMode: 'macro', colorMode: 5, colorShift: 0.6 },

  // MOIRE - "Interference Pattern": Overlapping grids creating resonance
  { name: 'MOIRE', renderMode: 'plane', moirePhase: 1.0, kaleidoscope: 24.0, subpixelGrid: 0.9, scanlines: 0.5, wireframeGlow: 0.8, bloom: 0.4, speed: 0.001, camZ: 5.0, cameraMode: 'topdown', colorMode: 1, colorShift: 0.2 },

  // CHRONOS - "Temporal Precision": High-precision atomic time artifacts
  { name: 'CHRONOS', renderMode: 'standard', chronosPhase: 1.0, temporalEcho: 1.0, subpixelGrid: 0.7, technicalPen: 0.8, scanlines: 0.4, bloom: 0.3, wireframeGlow: 0.8, motionMode: 13, speed: 0.002, camZ: 4.0, cameraMode: 'monument', colorMode: 1, colorShift: 0.1 },

  // MERCURY - "Liquid Mirror": morphing liquid metal surface
  { name: 'MERCURY', renderMode: 'standard', mercuryPhase: 1.0, liquidChrome: 1.0, mirror: 0.9, surfaceTension: 0.8, chrome: 0.7, bloom: 0.5, wireframeGlow: 0.8, speed: 0.004, camZ: 0.8, cameraMode: 'macro', colorMode: 5, colorShift: 0.5 },

  // ISLAND - "Stable Core": Geometric island in a chaotic void
  { name: 'ISLAND', renderMode: 'standard', islandPhase: 1.0, vignette: 1.0, softFocus: 0.6, field: 0.7, paperTexture: 0.3, bloom: 0.4, wireframeGlow: 0.8, camZ: 8.0, fov: 60, cameraMode: 'observer', colorMode: 2, colorShift: 0.1 },

  // NUCLEUS - "Radiation Center": Concentrated energy and plasma
  { name: 'NUCLEUS', renderMode: 'standard', nucleusPhase: 1.0, nova: 0.8, plasmaGlow: 0.9, energyField: 1.0, volumetricLaser: 0.7, bloom: 1.2, wireframeGlow: 0.8, speed: 0.005, camZ: 1.2, cameraMode: 'core', colorMode: 4, colorShift: 0.9 }
];

// Motion Mode Compatibility Groups
// Modes in the same group blend smoothly; cross-group transitions need settling period
export const MOTION_COMPATIBILITY = {
  rotational: [0, 7, 12],           // SPIN, TUMBLE, TESSERACT - continuous rotation
  orbital: [3, 8, 9, 25],           // ORBIT, SPIRAL, VORTEX, TIDAL - camera/path based
  stationary: [1, 4, 6, 15, 21],    // DRIFT, PULSE, QUANTIZED, MEDITATION, NETWORK - minimal movement
  chaotic: [2, 13, 17, 24, 26],     // SHAKE, CHRONOS, STORM, COLLAPSE, PORTAL - unpredictable
  ascending: [14, 19, 20],          // EMERGENCE, FLOAT, ASCEND - upward/ethereal
  scanning: [5, 16, 22, 23],        // DOLLY_ZOOM, SCANNER, IMPRESSIONIST, ACTION - systematic
  geometric: [10, 11, 18]           // CRANE, GIMBAL, CRYSTALLIZE - mechanical precision
};

// Build reverse lookup: mode -> group name
export const MOTION_GROUP_MAP = {};
for (const [groupName, modes] of Object.entries(MOTION_COMPATIBILITY)) {
  for (const mode of modes) {
    MOTION_GROUP_MAP[mode] = groupName;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PHASE POOLS: Shared phases (all tracks) vs Track-specific phases
// ═══════════════════════════════════════════════════════════════════════════

// Phases available to ALL tracks
export const SHARED_PHASES = [
  // Original shared phases
  'CRYSTALLIZE',
  'HOLODECK', 'FUSION', 'FLUID',
  'CHASM',
  'AURORA',
  'METROPOLIS',
  // Organic phases
  'CANVAS', 'VEIL',
  // Nature-inspired phases
  'TIDE', 'VESSEL', 'BLOOM',
  // Research-inspired phases
  'KINTSUKI', 'FROND',
  // Global FPV phase
  'JOYRIDE',
  // MISSING LINKS
  'OBSIDIAN'
];

// Phases exclusive to specific tracks
export const TRACK_PHASES = {
  hydrogen: ['AETHER', 'SOURCE', 'ORBITAL', 'BIOLUME', 'WISP', 'CYMATICS', 'PULSAR', 'QUARTZ', 'VOID', 'PROTO'],
  lithium: ['FORGE', 'SURGE', 'BATTERY', 'QUANTUM', 'LATTICE', 'FRACTAL', 'ATTRACTOR', 'FLUX', 'IMPULSE'],
  sodium: ['DUALITY', 'REACTION', 'FISSION', 'POLYMER', 'COCOON', 'GILDED', 'NOIR', 'MATRIX', 'HALITE', 'BRINE'],
  potassium: ['NERVE', 'VOLATILE', 'ISOTOPE', 'PETAL', 'ABYSS','SUMI', 'TICKER', 'SYNAPSE', 'BREATH'],
  rubidium: ['OPTICS', 'MONARCH', 'EFFLORESCE', 'NACRE', 'WAVE', 'KINETO', 'DIFFRACT', 'MOIRE'],
  caesium: ['SECOND', 'FLOW', 'MEMBRANE', 'GLACIER', 'SIGIL', 'BOREALIS', 'KINETIC', 'FERRO', 'CORONA', 'CHRONOS', 'MERCURY'],
  francium: ['SPLICE', 'DRONE', 'MONOLITH', 'TOPOLOGY', 'DECAY', 'TESSELLATE', 'MIRAGE', 'ISLAND', 'NUCLEUS']
};

// Helper: Get phase indices for a specific track
export function getPhaseIndicesForTrack(trackId) {
  const trackPhases = TRACK_PHASES[trackId] || [];
  const allPhases = [...SHARED_PHASES, ...trackPhases];
  return allPhases.map(name => PHASE_NAMES.indexOf(name)).filter(idx => idx !== -1);
}
