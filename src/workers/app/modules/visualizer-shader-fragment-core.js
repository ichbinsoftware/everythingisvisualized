// ==========================================
// EVZ - Fragment Shader Core
// Version: 4.0 | Self-registering GLSL chunks for visual effects and lighting
// ==========================================

import { EFFECT_KEYS } from './visualizer-config-effects.js';
import { getIdx, shaderRegistry } from './visualizer-shader-utils.js';

// Structural sections
shaderRegistry.registerStructural('fragment', 'header', `
    uniform float uEffects[${EFFECT_KEYS.length}];
    uniform sampler2D uTex1; uniform sampler2D uTex2; uniform sampler2D uNoiseTex;

    // Spectral History Texture (128 freq bins × 64 time frames)
    // Usage: sampleAudioHistory(frequency, time)
    //   frequency: 0.0-1.0 (low to high freq)
    //   time: 0.0-1.0 (newest to oldest)
    //   Returns: vec4 representing normalized amplitude in .r
    uniform sampler2D uAudioHistory;
    uniform float uHistoryOffset;

    uniform vec3 uColor; uniform vec3 uAltColor; uniform float uTime; uniform float uBass; uniform float uTreble;
    uniform vec2 uResolution;
    uniform vec2 uMouse;
    uniform int uColorMode; uniform float uColorShift;
    uniform int uPrevColorMode; uniform float uColorTransition;

    uniform float uDissolveProgress;
    uniform float uDissolveNoiseScale;
    uniform float uDissolveEdgeWidth;
    uniform vec3 uDissolveEdgeColor;

    uniform int uTransitionPhase;
    uniform vec3 uTransitionColor;
    uniform float uTransitionProgress;
    uniform float uPreMorphFactor;

    varying vec2 vUv; varying vec3 vPos; varying float vNoise; varying vec3 vNormal;

    float rand(vec2 co){
        return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
    }

    float dissolveNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z) + f.xy;
        vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).xy;
        return mix(rg.x, rg.y, f.z) * 2.0 - 1.0;
    }

    vec3 palette( float t ) {
        vec3 a = vec3(0.5, 0.5, 0.5);
        vec3 b = vec3(0.5, 0.5, 0.5);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.263,0.416,0.557);
        return a + b*cos( 6.28318*(c*t+d) );
    }

    vec4 sampleAudioHistory(float freq, float time) {
      float row = mod(time + uHistoryOffset, 1.0);
      return texture2D(uAudioHistory, vec2(freq, row));
    }
`);

shaderRegistry.registerStructural('fragment', 'mainStart', `
    void main() {
      vec2 effectiveUV = vUv;
`);

shaderRegistry.registerStructural('fragment', 'postFinal', `
      vec3 finalOutputColor = finalColor;
      float glitchVal = uEffects[${getIdx('glitch')}];
      float invertVal = uEffects[${getIdx('invert')}];
      if (glitchVal > 0.01 || invertVal > 0.01) {
        float scanline = sin(gl_FragCoord.y * 0.5 + uTime * 10.0);
        vec3 glitched = finalColor + scanline * (glitchVal * 0.2);
        finalOutputColor = mix(glitched, 1.0 - glitched, step(0.1, invertVal));
      }
      gl_FragColor = vec4(finalOutputColor, alpha);
    }
`);

// ═══════════════════════════════════════════════════════════════════════════
// PRE-BASE SLOT
// ═══════════════════════════════════════════════════════════════════════════

shaderRegistry.registerFragment('lensDistortion', `
      if (abs(uEffects[${getIdx('lensDistortion')}]) > 0.01) {
        vec2 center = effectiveUV - 0.5;
        float r2 = dot(center, center);
        float distortion = 1.0 + uEffects[${getIdx('lensDistortion')}] * r2;
        effectiveUV = center * distortion + 0.5;
        effectiveUV = clamp(effectiveUV, 0.0, 1.0);
      }
`, { slot: 'pre-base' });

shaderRegistry.registerFragment('pixelate', `
      float pixelActive = step(0.1, uEffects[${getIdx('pixelate')}]);
      float pixelSize = max(0.001, uEffects[${getIdx('pixelate')}] * 0.01);
      vec2 pixelatedUV = floor(effectiveUV / pixelSize) * pixelSize;
      effectiveUV = mix(effectiveUV, pixelatedUV, pixelActive);
`, { slot: 'pre-base' });

// ═══════════════════════════════════════════════════════════════════════════
// BASE SLOT (always-on)
// ═══════════════════════════════════════════════════════════════════════════

shaderRegistry.registerFragment('colorTransition', `
      vec3 prevPhaseColor = uColor;
      if (uPrevColorMode == 1) { prevPhaseColor = mix(prevPhaseColor, 1.0 - prevPhaseColor, uColorShift); }
      else if (uPrevColorMode == 2) { prevPhaseColor = mix(prevPhaseColor, uAltColor, uColorShift); }
      else if (uPrevColorMode == 3) {
          vec3 k = vec3(0.57735); float angle = uColorShift * 3.14159; float cosA = cos(angle);
          prevPhaseColor = vec3(prevPhaseColor * cosA + cross(k, prevPhaseColor) * sin(angle) + k * dot(k, prevPhaseColor) * (1.0 - cosA));
      } else if (uPrevColorMode == 4) { prevPhaseColor = mix(prevPhaseColor, vec3(dot(prevPhaseColor, vec3(0.299, 0.587, 0.114))), uColorShift); }
      else if (uPrevColorMode == 5) { prevPhaseColor = mix(prevPhaseColor, prevPhaseColor * 1.5, uColorShift); }

      vec3 currPhaseColor = uColor;
      if (uColorMode == 1) { currPhaseColor = mix(currPhaseColor, 1.0 - currPhaseColor, uColorShift); }
      else if (uColorMode == 2) { currPhaseColor = mix(currPhaseColor, uAltColor, uColorShift); }
      else if (uColorMode == 3) {
          vec3 k = vec3(0.57735); float angle = uColorShift * 3.14159; float cosA = cos(angle);
          currPhaseColor = vec3(currPhaseColor * cosA + cross(k, currPhaseColor) * sin(angle) + k * dot(k, currPhaseColor) * (1.0 - cosA));
      } else if (uColorMode == 4) { currPhaseColor = mix(currPhaseColor, vec3(dot(currPhaseColor, vec3(0.299, 0.587, 0.114))), uColorShift); }
      else if (uColorMode == 5) { currPhaseColor = mix(currPhaseColor, currPhaseColor * 1.5, uColorShift); }

      float colorEased = uColorTransition < 0.5 ? 2.0 * uColorTransition * uColorTransition : 1.0 - pow(-2.0 * uColorTransition + 2.0, 2.0) / 2.0;
      vec3 finalPhaseColor = mix(prevPhaseColor, currPhaseColor, colorEased);
`, { slot: 'base', alwaysOn: true });

shaderRegistry.registerFragment('baseTexture', `
      float glitchActive = smoothstep(0.0, 1.0, uEffects[${getIdx('glitch')}]);
      float g = sin(uTime * 20.0 + vPos.y * 10.0);
      float glitchPulse = step(0.9, g) * glitchActive;
      vec2 glitchOffset = vec2(glitchPulse * 0.05 * uTreble, 0.0);

      vec2 texUV = vec2(1.0 - effectiveUV.x, effectiveUV.y);
      texUV = mix(texUV, gl_FragCoord.xy / uResolution.xy, step(0.1, uEffects[${getIdx('lcd')}]));

      vec4 t1 = texture2D(uTex1, texUV + glitchOffset + vec2(0.0, uTime * 0.02));
      vec4 t2 = texture2D(uTex2, texUV - glitchOffset + vec2(sin(uTime)*0.05, 0.0));

      float flow = sin(uTime * 0.5 + vPos.y * 2.0 + vNoise * 3.0);
      float mixer = smoothstep(-0.2, 0.2, flow);
      vec3 baseColor = mix(t1.rgb, t2.rgb, mixer);
`, { slot: 'base', alwaysOn: true });

shaderRegistry.registerFragment('lighting', `
      vec3 N = normalize(vNormal);
      vec3 V = normalize(vec3(0.0, 0.0, 5.0) - vPos);
      vec3 L = normalize(vec3(1.0, 1.0, 1.0));
      vec3 H = normalize(L + V);
      float spec = pow(max(0.0, dot(N, H)), 32.0) * (0.5 + uTreble);
      float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.0);
      vec3 iridescent = palette(fresnel + uTime * 0.2);

      float chromeActive = smoothstep(0.0, 1.0, uEffects[${getIdx('chrome')}]);
      float baseLum = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 chromeColor = vec3(baseLum) * vec3(0.8, 0.9, 1.0) + (spec * 2.0) + (iridescent * 0.3 * uEffects[${getIdx('chrome')}]);
      baseColor = mix(baseColor, chromeColor, chromeActive);

      vec3 reflectionColor = mix(finalPhaseColor, vec3(0.9, 0.95, 1.0), chromeActive);
      vec3 glow = reflectionColor * (fresnel * (1.0 + uTreble * 2.0));

      float rimActive = smoothstep(0.0, 1.0, uEffects[${getIdx('rim')}]);
      glow = mix(glow, glow * 3.0, rimActive);
      baseColor = mix(baseColor, vec3(0.0), rimActive);

      vec3 finalColor = baseColor * 0.95 + glow;
      float alpha = 1.0;
`, { slot: 'base', alwaysOn: true });

shaderRegistry.registerFragment('commonVars', `
      float baseBrightness = dot(finalColor, vec3(0.299, 0.587, 0.114));
      float NdotV = dot(N, V); float absNdotV = abs(NdotV);
`, { slot: 'base', alwaysOn: true });

// ═══════════════════════════════════════════════════════════════════════════
// EFFECTS SLOT (conditional)
// ═══════════════════════════════════════════════════════════════════════════

shaderRegistry.registerFragment('singularity', `
      float singActive = smoothstep(0.0, 1.0, uEffects[${getIdx('singularity')}]);
      vec3 singCol = finalPhaseColor * pow(fresnel, 4.0) * 5.0;
      finalColor = mix(finalColor, singCol, singActive);
`);

shaderRegistry.registerFragment('holo', `
      float holoActive = smoothstep(0.0, 1.0, uEffects[${getIdx('holo')}]);
      float gridX = step(0.95, fract(vPos.x * 10.0 + uTime));
      float gridY = step(0.95, fract(vPos.y * 10.0));
      float grid = max(gridX, gridY);
      vec3 holoColor = mix(mix(finalPhaseColor, vec3(1.0), grid), uAltColor, chromeActive);
      finalColor = mix(finalColor, holoColor, uEffects[${getIdx('holo')}] * holoActive);
      alpha = mix(alpha, 0.2 + grid * 0.8, uEffects[${getIdx('holo')}] * holoActive);
      finalColor += vec3(0.5) * grid * (step(0.6, uTreble) * holoActive);
`);

shaderRegistry.registerFragment('laser', `
      float laserActive = smoothstep(0.0, 1.0, uEffects[${getIdx('laser')}]);
      float beamAngle = atan(vPos.y, vPos.x);
      float beamWave = sin(beamAngle * 5.0 + uTime * 10.0);
      float beamCore = smoothstep(0.9, 1.0, beamWave);
      float beamGlow = smoothstep(0.0, 1.0, beamWave);
      vec3 laserVisual = mix(finalPhaseColor * 0.1, vec3(1.0), beamCore) + finalPhaseColor * beamGlow * 0.8;
      finalColor = mix(finalColor, laserVisual, laserActive);
`);

shaderRegistry.registerFragment('shatter', `
      float shatterActive = smoothstep(0.0, 1.0, uEffects[${getIdx('shatter')}]);
      float hard = fwidth(vPos.x) + fwidth(vPos.y) + fwidth(vPos.z);
      float edge = step(0.05, hard * 10.0);
      vec3 shatterDark = mix(finalColor, vec3(0.0), 0.3 * uEffects[${getIdx('shatter')}]);
      shatterDark += finalPhaseColor * edge * uEffects[${getIdx('shatter')}];
      finalColor = mix(finalColor, shatterDark, shatterActive);
`);

shaderRegistry.registerFragment('tachyon', `
      float tachyonActive = smoothstep(0.0, 1.0, uEffects[${getIdx('tachyon')}]);
      vec3 tachyonBase = finalColor;
      float doppler = dot(V, N);
      tachyonBase.r += smoothstep(0.0, 0.5, doppler) * 0.5;
      tachyonBase.b += smoothstep(0.5, 1.0, doppler) * 0.5;
      vec3 cherenkov = uAltColor * pow(fresnel, 2.0);
      finalColor = mix(finalColor, tachyonBase + cherenkov, tachyonActive);
`);

shaderRegistry.registerFragment('zenith', `
      float zenithActive = smoothstep(0.0, 1.0, uEffects[${getIdx('zenith')}]);
      float fade = 1.0 - smoothstep(1.0, 4.0, vPos.y);
      alpha = mix(alpha, alpha * fade, zenithActive);
`);

shaderRegistry.registerFragment('lcd', `
      float lcdActive = smoothstep(0.0, 1.0, uEffects[${getIdx('lcd')}]);
      vec2 gridUV = vUv * 150.0;
      float px = max(step(0.8, fract(gridUV.x)), step(0.8, fract(gridUV.y)));
      float polarize = step(0.4, dot(N, V));
      vec3 lcdBase = mix(1.0 - finalPhaseColor, finalPhaseColor, polarize);
      float deadPixel = step(0.98, rand(floor(gridUV) + floor(uTime)));
      vec3 lcdFinal = lcdBase * (1.0 - px * 0.8) * (1.0 - deadPixel);
      finalColor = mix(finalColor, lcdFinal, lcdActive);
`);

shaderRegistry.registerFragment('lattice', `
      if (uEffects[${getIdx('lattice')}] > 0.01) {
        // Spectral History: Grid nodes pulse with spectral data
        float gridSpacing = 4.0;
        vec3 gridPos = vPos * gridSpacing;

        // Find nearest grid node
        vec3 nearestNode = round(gridPos);
        float distToNode = length(gridPos - nearestNode);

        // Map node position to frequency bin
        float nodeHash = fract(sin(dot(nearestNode, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
        float freqBin = nodeHash;

        // Sample spectral data for this node
        float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
        float spectralPast = sampleAudioHistory(freqBin, 0.2).r;

        // Node pulses with spectral intensity
        float nodePulse = (spectralNow + spectralPast * 0.5) * 1.5;
        float nodeGlow = smoothstep(0.3, 0.0, distToNode - nodePulse * 0.2);

        // Grid lines
        float lx = step(0.9, fract(vPos.x * gridSpacing));
        float ly = step(0.9, fract(vPos.y * gridSpacing));
        float lz = step(0.9, fract(vPos.z * gridSpacing));
        float isGrid = step(0.5, lx+ly+lz);

        // Combine grid lines and pulsing nodes
        float latticePattern = max(isGrid, nodeGlow);

        // Color varies with spectral intensity
        vec3 latticeColor = mix(finalPhaseColor, vec3(0.7, 0.9, 1.0), nodePulse * 0.5);

        alpha *= mix(1.0 - uEffects[${getIdx('lattice')}], 1.0, latticePattern);
        finalColor = mix(finalColor, latticeColor, uEffects[${getIdx('lattice')}] * latticePattern * (0.5 + nodePulse * 0.5));
      }
`);

shaderRegistry.registerFragment('field', `
      float fieldActive = smoothstep(0.0, 1.0, uEffects[${getIdx('field')}]);
      float field = sin(vPos.y * 10.0 + uTime * 5.0) + sin(vPos.x * 10.0);
      vec3 fieldColor = mix(finalPhaseColor, vec3(1.0), 0.5);
      finalColor = mix(finalColor, fieldColor * (field*0.5+0.5), fieldActive);
`);

shaderRegistry.registerFragment('vector', `
      float vectorActive = smoothstep(0.0, 1.0, uEffects[${getIdx('vector')}]);
      float vGrid = step(0.9, fract(vPos.x * 8.0)) + step(0.9, fract(vPos.y * 8.0)) + step(0.9, fract(vPos.z * 8.0));
      float chevron = step(0.7, fract(vPos.y * 4.0 + abs(vPos.x) * 4.0 - uTime * 2.0));
      vec3 vectorCol = vec3(0.1, 0.12, 0.15);
      vectorCol += finalPhaseColor * 4.0 * min(1.0, vGrid);
      vectorCol += finalPhaseColor * chevron * 0.5;
      finalColor = mix(finalColor, vectorCol, vectorActive);
`);

shaderRegistry.registerFragment('uplink', `
      float uplinkActive = smoothstep(0.0, 1.0, uEffects[${getIdx('uplink')}]);
      float stream = step(0.8, sin(vPos.x * 30.0) * sin(vPos.y * 2.0 + uTime * 15.0));
      vec3 uplinkCol = mix(finalPhaseColor * 0.2, vec3(1.0), stream);
      finalColor = mix(finalColor, uplinkCol, uplinkActive);
`);

shaderRegistry.registerFragment('synapse', `
      float synapseActive = smoothstep(0.0, 1.0, uEffects[${getIdx('synapse')}]);
      float vein = pow(1.0 - abs(vNoise), 3.0);
      float synapseFiring = smoothstep(0.8, 1.0, sin(vPos.y * 10.0 - uTime * 12.0 + vNoise * 5.0)) * (1.0 + uTreble * 2.0);
      vec3 synapseVisual = mix(vec3(0.01, 0.0, 0.02), finalPhaseColor * 0.5, vein) + vec3(1.0) * synapseFiring * vein;
      finalColor = mix(finalColor, synapseVisual, synapseActive);
`);

shaderRegistry.registerFragment('nova', `
      float novaActive = smoothstep(0.0, 1.0, uEffects[${getIdx('nova')}]);
      float heat = 1.0 - smoothstep(0.0, 2.0, length(vPos));
      vec3 novaColor = mix(finalPhaseColor, vec3(1.0), heat);
      novaColor += vec3(heat * (1.0 + uBass * 2.0));
      finalColor = mix(finalColor, novaColor, novaActive);
`);

shaderRegistry.registerFragment('refract', `
      float refractActive = smoothstep(0.0, 1.0, uEffects[${getIdx('refract')}]);
      vec3 refracted = finalColor;
      refracted.r += fresnel * 0.4 * uEffects[${getIdx('refract')}];
      refracted.b -= fresnel * 0.4 * uEffects[${getIdx('refract')}];
      refracted.g += (1.0 - fresnel) * 0.2 * uEffects[${getIdx('refract')}];
      finalColor = mix(finalColor, refracted, refractActive);
`);

shaderRegistry.registerFragment('quantum', `
      float quantumActive = smoothstep(0.0, 1.0, uEffects[${getIdx('quantum')}]);
      float qProbability = smoothstep(-0.5, 0.5, sin(vPos.x * 20.0 + uTime * 5.0) * sin(vPos.y * 20.0 - uTime * 3.0));
      alpha = mix(alpha, alpha * qProbability, quantumActive);
      vec3 quantumGlow = uAltColor * (1.0 - qProbability) * 0.5;
      finalColor = mix(finalColor, finalColor + quantumGlow, quantumActive);
`);

shaderRegistry.registerFragment('nebula', `
      float nebulaActive = smoothstep(0.0, 1.0, uEffects[${getIdx('nebula')}]);
      vec3 noise1 = texture2D(uNoiseTex, vUv + vec2(uTime * 0.1, 0.0)).rgb;
      vec3 noise2 = texture2D(uNoiseTex, vUv * 2.0 - vec2(0.0, uTime * 0.05)).rgb;
      float nDensity = (noise1.r + noise2.g) * 0.5;
      vec3 nebulaColor = mix(finalPhaseColor * 0.2, finalPhaseColor * 2.0, nDensity);
      alpha = mix(alpha, alpha * nDensity, nebulaActive);
      finalColor = mix(finalColor, nebulaColor, nebulaActive);
`);

shaderRegistry.registerFragment('shards', `
      float shardsActive = smoothstep(0.0, 1.0, uEffects[${getIdx('shards')}]);
      vec2 shardFrac = fract(vPos.xy * 8.0);
      float shardEdge = min(min(shardFrac.x, 1.0 - shardFrac.x), min(shardFrac.y, 1.0 - shardFrac.y));
      float crack = smoothstep(0.0, 0.1, shardEdge);
      vec3 shardColor = mix(vec3(1.0), finalPhaseColor * 0.3, crack);
      finalColor = mix(finalColor, shardColor, shardsActive);
`);

shaderRegistry.registerFragment('caustic', `
      float causticActive = smoothstep(0.0, 1.0, uEffects[${getIdx('caustic')}]);

      // Spectral History: Fluid caustics driven by frequency bins
      vec2 fluidPos = vPos.xy * 0.5;
      float freqBin = fract(fluidPos.x + fluidPos.y);

      // Sample spectral data for fluid velocity
      float spectralBass = sampleAudioHistory(0.2, 0.0).r;
      float spectralMid = sampleAudioHistory(0.5, 0.0).r;
      float spectralTreble = sampleAudioHistory(0.8, 0.0).r;

      // Create caustic pattern with spectral modulation
      float timeFlow = uTime * (2.0 + spectralBass * 1.0);
      float c1 = sin(vPos.x * (10.0 + spectralMid * 5.0) + timeFlow) * sin(vPos.y * 10.0 - uTime * 2.0);
      float c2 = sin(vPos.z * (8.0 + spectralTreble * 4.0) + uTime * 2.5) * sin(vPos.x * 8.0 + timeFlow);

      // Add spectral injection points - frequency bins create disturbances
      float injection = sampleAudioHistory(freqBin, 0.0).r;
      float injectionPattern = smoothstep(0.5, 1.0, injection) * sin(length(vPos.xy) * 5.0 - uTime * 4.0);

      float caustic = pow((c1 + c2 + injectionPattern * 0.5) * 0.5 + 0.5, 3.0);
      caustic *= (1.0 + (spectralBass + spectralMid + spectralTreble) * 0.3); // Boost on high spectral energy

      vec3 causticColor = finalPhaseColor + vec3(caustic * 2.0);
      finalColor = mix(finalColor, causticColor, causticActive);
`);

shaderRegistry.registerFragment('wormhole', `
      float wormholeActive = smoothstep(0.0, 1.0, uEffects[${getIdx('wormhole')}]);
      float wRings = sin(atan(vPos.y, vPos.x) * 8.0 + length(vPos.xy) * 20.0 - uTime * 10.0);
      float vortex = smoothstep(0.7, 1.0, wRings);
      float horizon = smoothstep(1.5, 2.0, length(vPos));
      vec3 wormholeColor = mix(vec3(0.0), finalPhaseColor, vortex);
      wormholeColor += uAltColor * horizon * 2.0;
      finalColor = mix(finalColor, wormholeColor, wormholeActive);
`);

shaderRegistry.registerFragment('saturation', `
      if (abs(uEffects[${getIdx('saturation')}] - 1.0) > 0.01) {
        finalColor = mix(vec3(baseBrightness), finalColor, uEffects[${getIdx('saturation')}]);
      }
`);

shaderRegistry.registerFragment('hueShift', `
      if (step(0.01, uEffects[${getIdx('hueShift')}]) > 0.5) {
        float hueRotAngle = uEffects[${getIdx('hueShift')}] / 360.0 * 6.283185; vec3 k = vec3(0.57735); float cosA = cos(hueRotAngle);
        finalColor = finalColor * cosA + cross(k, finalColor) * sin(hueRotAngle) + k * dot(k, finalColor) * (1.0 - cosA);
      }
`);

shaderRegistry.registerFragment('fresnel', `
      if (uEffects[${getIdx('fresnel')}] > 0.01) {
        float fTerm = pow(1.0 - absNdotV, uEffects[${getIdx('fresnelPower')}]);

        // Spectral History: Translucent layers showing time depth
        // Map viewing angle to frequency bin
        float freqBin = fract(absNdotV + vUv.x * 0.3);

        // Sample multiple time depths for layered translucency
        float layer0 = sampleAudioHistory(freqBin, 0.0).r;   // Surface
        float layer1 = sampleAudioHistory(freqBin, 0.25).r;  // Near depth
        float layer2 = sampleAudioHistory(freqBin, 0.5).r;   // Mid depth
        float layer3 = sampleAudioHistory(freqBin, 0.75).r;  // Far depth

        // Create depth-stacked translucent layers
        vec3 layeredColor = finalPhaseColor * 2.0 * fTerm;

        // Each layer contributes based on its spectral intensity and depth
        layeredColor += finalPhaseColor * layer0 * fTerm * 1.0;         // Brightest, most recent
        layeredColor += finalPhaseColor * layer1 * fTerm * 0.7;         // Slightly deeper
        layeredColor += finalPhaseColor * layer2 * fTerm * 0.4;         // Mid-depth ghost
        layeredColor += finalPhaseColor * layer3 * fTerm * 0.2;         // Deepest, faintest

        // Color shifts through time layers (WISP/VEIL ethereal effect)
        vec3 depthTint = mix(uColor, uAltColor, (layer1 + layer2 + layer3) * 0.3);
        layeredColor = mix(layeredColor, layeredColor * depthTint, 0.3);

        finalColor = mix(finalColor, finalColor + layeredColor * uEffects[${getIdx('fresnel')}], step(0.01, uEffects[${getIdx('fresnel')}]));

        // Alpha varies with spectral depth
        float spectralAlpha = (layer0 + layer1 * 0.7 + layer2 * 0.4) * 0.4;
        alpha = mix(alpha, alpha + fTerm * (0.5 + spectralAlpha) * uEffects[${getIdx('fresnel')}], step(0.01, uEffects[${getIdx('fresnel')}]));
      }
`);

shaderRegistry.registerFragment('iridescence', `
      if (step(0.01, uEffects[${getIdx('iridescence')}]) > 0.5) {
        float iAngle = NdotV + uTime * 0.5;
        finalColor = mix(finalColor, finalColor * vec3(sin(iAngle*3.0)*0.5+0.5, sin(iAngle*3.0+2.094)*0.5+0.5, sin(iAngle*3.0+4.189)*0.5+0.5) * 2.0, uEffects[${getIdx('iridescence')}]);
      }
`);

shaderRegistry.registerFragment('toon', `
      if (step(0.01, uEffects[${getIdx('toon')}]) > 0.5) {
        finalColor = mix(finalColor, finalPhaseColor * (0.5 + smoothstep(0.0, 1.0, floor(NdotV * max(2.0, uEffects[${getIdx('toonLevels')}]) + 0.5) / max(2.0, uEffects[${getIdx('toonLevels')}])) * 0.5), uEffects[${getIdx('toon')}]);
      }
`);

shaderRegistry.registerFragment('gooch', `
      finalColor = mix(finalColor, mix(finalPhaseColor * vec3(0.2, 0.3, 0.8), finalPhaseColor * vec3(1.0, 0.6, 0.2), NdotV * 0.5 + 0.5), uEffects[${getIdx('gooch')}] * step(0.01, uEffects[${getIdx('gooch')}]));
`);

shaderRegistry.registerFragment('xray', `
      if (step(0.01, uEffects[${getIdx('xray')}]) > 0.5) {
        float xEdge = pow(1.0 - absNdotV, uEffects[${getIdx('xrayFalloff')}]);
        alpha = mix(alpha, xEdge * 0.8, uEffects[${getIdx('xray')}]);
        finalColor = mix(finalColor, finalPhaseColor * 0.3 + vec3(xEdge), uEffects[${getIdx('xray')}]);
      }
`);

shaderRegistry.registerFragment('outline', `
      float outlineThickness = uEffects[${getIdx('outlineWidth')}] * 0.02;
      float outlineActive = uEffects[${getIdx('outline')}];
      float edgeMask = smoothstep(1.0 - outlineThickness, 1.0, 1.0 - absNdotV);

      // Audio reactive outline color (Bass drives brightness and subtle hue shift)
      vec3 outlineColor = finalPhaseColor * (1.5 + uBass * 3.0);
      finalColor = mix(finalColor, outlineColor, edgeMask * outlineActive * step(0.01, outlineActive));
`);

shaderRegistry.registerFragment('bloom', `
      finalColor = mix(finalColor, finalColor + finalColor * smoothstep(uEffects[${getIdx('bloomThreshold')}], 1.0, baseBrightness) * 2.0 * uEffects[${getIdx('bloom')}], step(0.01, uEffects[${getIdx('bloom')}]));
`);

shaderRegistry.registerFragment('edgeGlow', `
      if (uEffects[${getIdx('edgeGlow')}] > 0.01) {
        float edgeFactor = pow(1.0 - absNdotV, 2.0);

        // Spectral History: Gold seams trace spectral peaks over time (Kintsugi)
        // Map edge position to frequency bin
        vec2 edgePos = vUv + vNormal.xy * 0.1;
        float freqBin = fract(edgePos.x + edgePos.y * 0.5);

        // Sample spectral history to find peaks
        float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
        float spectralPast1 = sampleAudioHistory(freqBin, 0.15).r;
        float spectralPast2 = sampleAudioHistory(freqBin, 0.3).r;
        float spectralPast3 = sampleAudioHistory(freqBin, 0.5).r;

        // Detect peaks (current value higher than past values)
        float peakDetection = smoothstep(0.0, 0.3, spectralNow - spectralPast1) +
                             smoothstep(0.0, 0.2, spectralNow - spectralPast2) * 0.5 +
                             smoothstep(0.0, 0.1, spectralNow - spectralPast3) * 0.3;

        // Create golden seam pattern on spectral peaks
        float seamPattern = step(0.5, peakDetection);
        vec3 goldColor = vec3(1.0, 0.84, 0.0); // Pure gold

        // Shimmer effect on gold seams
        float shimmer = sin(uTime * 3.0 + freqBin * 10.0) * 0.5 + 0.5;
        goldColor *= (0.8 + shimmer * 0.4);

        // Apply spectral-traced gold seams
        vec3 edgeColor = mix(finalPhaseColor, goldColor, seamPattern * 0.7);
        finalColor += edgeColor * edgeFactor * uEffects[${getIdx('edgeGlow')}] * 1.5;
      }
`);

shaderRegistry.registerFragment('vignette', `
      finalColor *= mix(1.0, smoothstep(1.0, 0.3, length(vUv * 2.0 - 1.0)), uEffects[${getIdx('vignette')}] * step(0.01, uEffects[${getIdx('vignette')}]));
`);

shaderRegistry.registerFragment('sketch', `
      vec2 sUV = vUv + vec2(texture2D(uNoiseTex, vUv*5.0+vec2(uTime*0.1,0.0)).r-0.5, texture2D(uNoiseTex, vUv*5.0+vec2(0.0,uTime*0.1)).r-0.5) * uEffects[${getIdx('sketchJitter')}] * 0.02;
      vec3 sketchColor = finalColor * (1.0 - step(baseBrightness, texture2D(uNoiseTex, sUV*10.0).r) * 0.3);
      finalColor = mix(finalColor, sketchColor, uEffects[${getIdx('sketch')}] * step(0.01, uEffects[${getIdx('sketch')}]));
`);

shaderRegistry.registerFragment('hatching', `
      float hatchScale = max(1.0, uEffects[${getIdx('hatchingDensity')}]);
      vec2 hatchUV = gl_FragCoord.xy / hatchScale; float hB = dot(finalColor, vec3(0.299, 0.587, 0.114));
      float hP = mix(1.0, step(0.5, fract(hatchUV.x+hatchUV.y)), step(hB, 0.75));
      hP *= mix(1.0, step(0.5, fract(hatchUV.x-hatchUV.y)), step(hB, 0.5));
      hP *= mix(1.0, step(0.5, fract(hatchUV.x)), step(hB, 0.25));
      finalColor = mix(finalColor, finalColor * hP, uEffects[${getIdx('hatching')}] * step(0.01, uEffects[${getIdx('hatching')}]));
`);

shaderRegistry.registerFragment('halftone', `
      float htScale = max(1.0, uEffects[${getIdx('halftoneSize')}]);
      vec3 halftoneColor = mix(vec3(1.0), finalColor, step(length(fract(gl_FragCoord.xy/htScale)-0.5), (1.0-baseBrightness)*0.5));
      finalColor = mix(finalColor, halftoneColor, uEffects[${getIdx('halftone')}] * step(0.01, uEffects[${getIdx('halftone')}]));
`);

shaderRegistry.registerFragment('scanlines', `
      finalColor *= mix(1.0, 0.7 + (sin(gl_FragCoord.y * 3.14159 * 2.0 / uEffects[${getIdx('scanlinesFreq')}] * 100.0)*0.5+0.5) * 0.3, uEffects[${getIdx('scanlines')}] * step(0.01, uEffects[${getIdx('scanlines')}]));
`);

shaderRegistry.registerFragment('static', `
      vec3 staticNoise = mix(finalColor, vec3(rand(vUv * uTime)), uEffects[${getIdx('static')}] * 0.5) * mix(1.0, 0.5, step(0.5, sin(gl_FragCoord.y * 0.5 + uTime * 10.0)));
      finalColor = mix(finalColor, staticNoise, step(0.01, uEffects[${getIdx('static')}]));
`);

shaderRegistry.registerFragment('neuralGrowth', `
      finalColor += vec3(0.2, 0.5, 0.8) * smoothstep(-1.0, 1.0, sin(vPos.x*10.0+uTime)*sin(vPos.y*10.0+uTime*1.1)*sin(vPos.z*10.0+uTime*0.9)) * uEffects[${getIdx('neuralGrowth')}] * step(0.01, uEffects[${getIdx('neuralGrowth')}]);
`);

shaderRegistry.registerFragment('organicPulse', `
      float organicPulseFactor = 1.0 + pow(sin(uTime * 2.0) * 0.5 + 0.5, 2.0) * uEffects[${getIdx('organicPulse')}] * 0.2 * step(0.01, uEffects[${getIdx('organicPulse')}]);
      finalColor *= organicPulseFactor;
`);

shaderRegistry.registerFragment('bioluminescence', `
      finalColor = mix(finalColor, finalColor + vec3(0.3, 1.0, 0.8) * pow(max(0.0, dot(vNormal, normalize(vPos))), 3.0) * uEffects[${getIdx('bioluminescence')}], step(0.01, uEffects[${getIdx('bioluminescence')}]));
`);

shaderRegistry.registerFragment('energyField', `
      if (uEffects[${getIdx('energyField')}] > 0.01) {
        // Spectral History: Energy field shows spectral buildup over time
        float dist = length(vPos);
        vec2 gridPos = vPos.xy * 3.0;
        float gridHash = fract(sin(dot(floor(gridPos), vec2(12.9898, 78.233))) * 43758.5453);

        // Map grid position to frequency bin
        float freqBin = fract(gridHash + vPos.x * 0.3 + 0.5);

        // Sample spectral history - show energy buildup
        float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
        float spectralHistory = sampleAudioHistory(freqBin, 0.5).r;
        float energyBuildup = (spectralNow + spectralHistory) * 0.7;

        // Create pulsing energy field pattern
        float fieldPattern = (sin(length(vPos)*10.0-uTime*3.0)*0.5+0.5) * (sin(vPos.y*5.0+uTime*2.0)*0.5+0.5);

        // Modulate by spectral energy
        fieldPattern *= (0.5 + energyBuildup * 1.5);

        // Color varies by spectral intensity
        vec3 energyColor = mix(
          vec3(0.1, 0.5, 1.0),    // Low energy - blue
          vec3(1.0, 0.3, 0.7),    // High energy - magenta
          energyBuildup
        );

        // Add spectral peaks as bright spots
        float peakGlow = smoothstep(0.7, 1.0, spectralNow) * 2.0;
        energyColor += vec3(1.0, 0.9, 0.5) * peakGlow;

        finalColor += energyColor * fieldPattern * 0.5 * uEffects[${getIdx('energyField')}];
      }
`);

shaderRegistry.registerFragment('plasmaGlow', `
      finalColor += mix(vec3(1.0, 0.0, 0.5), vec3(0.0, 0.5, 1.0), smoothstep(-2.0, 2.0, sin(vPos.x*5.0+uTime)+sin(vPos.y*7.0-uTime*1.5)+sin(vPos.z*3.0+uTime*0.7))) * 0.7 * uEffects[${getIdx('plasmaGlow')}] * step(0.01, uEffects[${getIdx('plasmaGlow')}]);
`);

shaderRegistry.registerFragment('liquidChrome', `
      float chromFactor = pow(1.0 - abs(dot(vNormal, normalize(vPos - vec3(0.0,0.0,5.0)))), 2.0);
      float chromActive = step(0.01, uEffects[${getIdx('liquidChrome')}]);
      vec3 chromBase = mix(finalColor, finalColor * 2.0 + 0.5, chromFactor * uEffects[${getIdx('liquidChrome')}] * chromActive);
      finalColor = mix(chromBase, vec3(1.0), chromFactor * 0.3 * uEffects[${getIdx('liquidChrome')}] * chromActive);
`);

shaderRegistry.registerFragment('spectrumFlow', `
      if (uEffects[${getIdx('spectrumFlow')}] > 0.01) {
        // Spectral History: Create flowing spectrum visualization
        float freqBin = vUv.x; // Horizontal = frequency
        float timeDepth = fract(vUv.y + uTime * 0.2); // Vertical = time, scrolling upward

        // Sample spectral history
        float spectralValue = sampleAudioHistory(freqBin, timeDepth).r;

        // Create spectrum color gradient (bass=red, mid=green, treble=blue)
        vec3 spectrumColor = vec3(
          smoothstep(0.7, 0.0, freqBin),  // Red for low frequencies
          smoothstep(0.3, 0.7, freqBin) * smoothstep(0.7, 0.3, freqBin), // Green for mids
          smoothstep(0.3, 1.0, freqBin)   // Blue for high frequencies
        );

        // Intensity from spectral data
        spectrumColor *= spectralValue * 2.5;

        // Add original flow effect as overlay
        float sfTime = uTime * 0.5 + length(vPos) * 2.0;
        vec3 flowColor = (0.5 + 0.5 * vec3(sin(sfTime), sin(sfTime+2.094), sin(sfTime+4.189))) * 2.0;

        // Blend spectral visualization with flow effect
        vec3 spectrumMult = mix(vec3(1.0), mix(flowColor, spectrumColor, 0.7), uEffects[${getIdx('spectrumFlow')}]);
        finalColor *= spectrumMult;
      }
`);

shaderRegistry.registerFragment('dataCorruption', `
      vec3 corruptedColor = vec3(floor(finalColor.r * 8.0) / 8.0, floor(finalColor.g * 4.0) / 4.0, floor(finalColor.b * 8.0) / 8.0);
      float corruptMask = step(0.01, uEffects[${getIdx('dataCorruption')}]) * step(0.9, rand(floor(vUv * 20.0) + floor(uTime * 10.0)));
      finalColor = mix(finalColor, corruptedColor, corruptMask * uEffects[${getIdx('dataCorruption')}]);
`);

shaderRegistry.registerFragment('pixelSort', `
      if (uEffects[${getIdx('pixelSort')}] > 0.01) {
        float sortThreshold = 1.0 - uEffects[${getIdx('pixelSort')}] * 0.5;
        float sortMask = step(sortThreshold, rand(vec2(vUv.x, 0.0)));
        vec2 sortUV = vUv;
        if (sortMask > 0.5) {
          sortUV.y = fract(vUv.y + uTime * 0.2 * uEffects[${getIdx('pixelSort')}]);
        }
        finalColor = mix(finalColor, texture2D(uTex1, sortUV).rgb, uEffects[${getIdx('pixelSort')}] * sortMask);
      }
`);

shaderRegistry.registerFragment('technicalPen', `
      vec3 techPenColor = mix(finalColor * 0.1, vec3(0.0, 0.1, 0.3), smoothstep(0.4, 0.6, 1.0 - abs(dot(vNormal, normalize(vec3(0.0,0.0,5.0)-vPos)))));
      finalColor = mix(finalColor, techPenColor, uEffects[${getIdx('technicalPen')}] * step(0.01, uEffects[${getIdx('technicalPen')}]));
`);

shaderRegistry.registerFragment('ascii', `
      if (uEffects[${getIdx('ascii')}] > 0.01) {
        vec2 asciiUV = floor(gl_FragCoord.xy / 8.0) * 8.0;
        float luma = dot(texture2D(uTex1, asciiUV / uResolution.xy).rgb, vec3(0.299, 0.587, 0.114));
        float char = floor(luma * 5.0);
        vec2 charUV = fract(gl_FragCoord.xy / 8.0);
        float p = 0.0;
        if (char == 0.0) p = step(length(charUV-0.5), 0.1);
        else if (char == 1.0) p = step(abs(charUV.x-0.5), 0.05) + step(abs(charUV.y-0.5), 0.05);
        else if (char == 2.0) p = step(abs(length(charUV-0.5)-0.3), 0.05);
        else if (char == 3.0) p = step(charUV.x, 0.1) + step(charUV.y, 0.1) + step(0.9, charUV.x) + step(0.9, charUV.y);
        else p = 1.0;
        vec3 asciiCol = mix(vec3(0.0), vec3(0.0, 1.0, 0.3) * luma * 2.0, p);
        finalColor = mix(finalColor, asciiCol, uEffects[${getIdx('ascii')}]);
      }
`);

shaderRegistry.registerFragment('annotationGlow', `
      finalColor += finalPhaseColor * step(0.98, rand(vUv + floor(uTime * 5.0))) * 2.0 * uEffects[${getIdx('annotationGlow')}] * step(0.01, uEffects[${getIdx('annotationGlow')}]);
`);

shaderRegistry.registerFragment('edgeDetection', `
      if (uEffects[${getIdx('edgeDetection')}] > 0.01) {
        float edge = fwidth(baseBrightness);
        finalColor = mix(finalColor, vec3(edge * 10.0), uEffects[${getIdx('edgeDetection')}]);
      }
`);

shaderRegistry.registerFragment('ssaoLite', `
      if (uEffects[${getIdx('ssaoLite')}] > 0.01) {
        float occ = clamp(1.0 - absNdotV, 0.0, 1.0);
        finalColor *= mix(1.0, occ, uEffects[${getIdx('ssaoLite')}] * 0.5);
      }
`);

shaderRegistry.registerFragment('crtBurn', `
      vec3 crtBurnColor = finalColor * 0.7 + vec3(0.8, 0.3, 0.1) * smoothstep(0.8, 1.0, sin((vUv.x*2.0-1.0)*100.0)*sin((vUv.y*2.0-1.0)*100.0));
      finalColor = mix(finalColor, crtBurnColor, uEffects[${getIdx('crtBurn')}] * step(0.01, uEffects[${getIdx('crtBurn')}]));
`);

shaderRegistry.registerFragment('magneticDistortion', `
      float magDistort = abs(sin(length(vPos)*5.0-uTime*2.0)*cos(atan(vPos.y,vPos.x)*3.0+uTime));
      finalColor = mix(finalColor, finalColor.gbr, magDistort * uEffects[${getIdx('magneticDistortion')}] * step(0.01, uEffects[${getIdx('magneticDistortion')}]));
`);

shaderRegistry.registerFragment('volumetricLaser', `
      float vL1 = pow(max(0.0, 1.0 - distance(vPos, vec3(cos(uTime*0.5), sin(uTime*0.35), sin(uTime*0.65)) * 2.0) * 3.0), 3.0);
      float vL2 = pow(max(0.0, 1.0 - distance(vPos, vec3(cos(uTime*0.5+2.094), sin(uTime*0.35+2.094), sin(uTime*0.65+2.094)) * 2.0) * 3.0), 3.0);
      float vLTotal = vL1 + vL2;
      finalColor += mix(vec3(1.0, 0.0, 0.5), vec3(0.0, 1.0, 1.0), vLTotal) * vLTotal * uEffects[${getIdx('volumetricLaser')}] * step(0.01, uEffects[${getIdx('volumetricLaser')}]);
`);

shaderRegistry.registerFragment('bioElectric', `
      if (uEffects[${getIdx('bioElectric')}] > 0.01) {
        // Spectral History: Chain reactions driven by frequency transitions
        vec3 bioElecPos = vPos + sin(uTime * 5.0) * 0.1;

        // Sample multiple frequency bins to detect transitions
        float numChains = 8.0;
        vec3 chainGlow = vec3(0.0);

        for (int i = 0; i < 8; i++) {
          float fi = float(i) / numChains;

          // Detect frequency transition (rising edge = chain reaction trigger)
          float spectralNow = sampleAudioHistory(fi, 0.0).r;
          float spectralPast = sampleAudioHistory(fi, 0.15).r;
          float transition = max(0.0, spectralNow - spectralPast) * 3.0;

          // Create propagating chain at this frequency
          float chainPos = fi * 2.0 - 1.0; // Map to -1 to 1
          float chainDist = abs(bioElecPos.x - chainPos);
          float chainPropagation = smoothstep(0.5, 0.0, chainDist - transition * 0.5);

          // Chain pulse pattern
          float chainPattern = abs(sin(bioElecPos.x*20.0+uTime*10.0+fi*5.0)*sin(bioElecPos.y*20.0));
          chainPattern *= step(0.6, sin(length(bioElecPos)*50.0-uTime*20.0+fi*10.0));

          // Color varies by frequency
          vec3 chainColor = mix(uColor, uAltColor, fi);
          chainGlow += chainColor * chainPattern * chainPropagation * (transition + 0.2) * 3.0;
        }

        // Add base bioelectric pattern
        float bioElecVal = abs(sin(bioElecPos.x*20.0+uTime*10.0)*sin(bioElecPos.y*20.0)) * step(0.8, sin(length(bioElecPos)*50.0-uTime*20.0)) * 3.0;
        finalColor += vec3(0.5, 0.8, 1.0) * bioElecVal * uEffects[${getIdx('bioElectric')}] * 0.3;

        // Add spectral chains
        finalColor += chainGlow * uEffects[${getIdx('bioElectric')}];
      }
`);

shaderRegistry.registerFragment('quantumBlur', `
      if (uEffects[${getIdx('quantumBlur')}] > 0.01) {
        vec3 qBlurGray = vec3(dot(finalColor, vec3(0.299, 0.587, 0.114)));
        finalColor = mix(finalColor, qBlurGray, uEffects[${getIdx('quantumBlur')}] * 0.5);
      }
`);

shaderRegistry.registerFragment('crystallization', `
      float crysVal = pow(abs(sin(vPos.x*10.0)*sin(vPos.y*10.0)*sin(vPos.z*10.0)), 0.5);
      vec3 crysColor = mix(finalColor*2.0, vec3(0.8,0.9,1.0), crysVal*0.3);
      finalColor = mix(finalColor, crysColor, crysVal * uEffects[${getIdx('crystallization')}] * step(0.01, uEffects[${getIdx('crystallization')}]));
`);

shaderRegistry.registerFragment('sketchAnimation', `
      float sketchJitter = 1.0 + (rand(vUv * uTime) - 0.5) * 0.2 * uEffects[${getIdx('sketchAnimation')}] * step(0.01, uEffects[${getIdx('sketchAnimation')}]);
      finalColor *= sketchJitter;
`);

shaderRegistry.registerFragment('subpixelGrid', `
      float subpixelX = mod(gl_FragCoord.x, 3.0);
      vec3 subpixelMask = vec3(step(subpixelX, 0.99), step(0.99, subpixelX)*step(subpixelX, 1.99), step(1.99, subpixelX));
      finalColor *= mix(vec3(1.0), subpixelMask, uEffects[${getIdx('subpixelGrid')}] * 0.5 * step(0.01, uEffects[${getIdx('subpixelGrid')}]));
`);

shaderRegistry.registerFragment('neuralNetwork', `
      float nN = 0.0;
      nN += exp(-distance(vPos, vec3(sin(0.0*1.618+uTime*0.3), cos(0.0*2.718+uTime*0.2), sin(0.0*3.14+uTime*0.1))*2.0)*2.0);
      nN += exp(-distance(vPos, vec3(sin(1.0*1.618+uTime*0.3), cos(1.0*2.718+uTime*0.2), sin(1.0*3.14+uTime*0.1))*2.0)*2.0);
      nN += exp(-distance(vPos, vec3(sin(2.0*1.618+uTime*0.3), cos(2.0*2.718+uTime*0.2), sin(2.0*3.14+uTime*0.1))*2.0)*2.0);
      nN += exp(-distance(vPos, vec3(sin(3.0*1.618+uTime*0.3), cos(3.0*2.718+uTime*0.2), sin(3.0*3.14+uTime*0.1))*2.0)*2.0);
      nN += exp(-distance(vPos, vec3(sin(4.0*1.618+uTime*0.3), cos(4.0*2.718+uTime*0.2), sin(4.0*3.14+uTime*0.1))*2.0)*2.0);
      finalColor += vec3(0.2, 0.8, 1.0) * nN * uEffects[${getIdx('neuralNetwork')}] * step(0.01, uEffects[${getIdx('neuralNetwork')}]);
`);

shaderRegistry.registerFragment('pointCloud', `
      float pointCloudMask = step(0.9, rand(vUv * 100.0 + floor(uTime * 10.0))) + (1.0 - uEffects[${getIdx('pointCloud')}]);
      alpha *= mix(1.0, pointCloudMask, step(0.01, uEffects[${getIdx('pointCloud')}]));
`);

shaderRegistry.registerFragment('dimensionalTear', `
      float tearMask = step(0.01, uEffects[${getIdx('dimensionalTear')}]) * step(0.98, sin(vPos.x*20.0)*sin(vPos.y*20.0)*sin(uTime*2.0));
      vec3 tearColor = 1.0 - finalColor + vec3(rand(vUv+uTime), rand(vUv-uTime), rand(vUv*uTime));
      finalColor = mix(finalColor, tearColor, tearMask * uEffects[${getIdx('dimensionalTear')}]);
`);

shaderRegistry.registerFragment('temporalEcho', `
      if (uEffects[${getIdx('temporalEcho')}] > 0.01) {
        // Spectral History: Show time-depth echoes across frequency spectrum
        float dist = length(vPos);

        // Map position to frequency bin
        float freqBin = fract((vUv.x + vUv.y) * 0.5 + sin(dist * 2.0) * 0.1);

        // Sample multiple time depths to create echo layers
        float echo0 = sampleAudioHistory(freqBin, 0.0).r;   // Now
        float echo1 = sampleAudioHistory(freqBin, 0.2).r;   // 0.2s ago
        float echo2 = sampleAudioHistory(freqBin, 0.4).r;   // 0.4s ago
        float echo3 = sampleAudioHistory(freqBin, 0.6).r;   // 0.6s ago
        float echo4 = sampleAudioHistory(freqBin, 0.8).r;   // 0.8s ago

        // Create layered echoes with decreasing intensity
        float echoPattern = sin(uTime*10.0-dist*5.0)*0.5+0.5;
        vec3 echoColor = finalColor;

        // Layer echoes at different depths
        echoColor += finalColor * echo0 * echoPattern * 0.4;
        echoColor += finalColor * echo1 * (1.0 - echoPattern) * 0.3;
        echoColor += finalColor * echo2 * echoPattern * 0.2;
        echoColor += finalColor * echo3 * (1.0 - echoPattern) * 0.15;
        echoColor += finalColor * echo4 * echoPattern * 0.1;

        // Create ghostly trailing effect
        float trailIntensity = (echo0 + echo1 + echo2 + echo3 + echo4) * 0.15;
        echoColor = mix(echoColor, echoColor * (1.0 + trailIntensity), 0.6);

        finalColor = mix(finalColor, echoColor, uEffects[${getIdx('temporalEcho')}]);
      }
`);

shaderRegistry.registerFragment('fakeFluid', `
      if (uEffects[${getIdx('fakeFluid')}] > 0.01) {
        vec2 fluidOffset = vec2(
          sin(vUv.y * 10.0 + uTime * 2.0 + uBass * 5.0),
          cos(vUv.x * 10.0 + uTime * 1.5 + uTreble * 5.0)
        ) * 0.05 * uEffects[${getIdx('fakeFluid')}];
        finalColor = mix(finalColor, texture2D(uTex1, vUv + fluidOffset).rgb, uEffects[${getIdx('fakeFluid')}] * 0.5);
      }
`);

shaderRegistry.registerFragment('sssLite', `
      if (uEffects[${getIdx('sssLite')}] > 0.01) {
        float backLight = pow(clamp(dot(-normalize(vec3(0,5,5)-vPos), vNormal), 0.0, 1.0), 3.0);
        vec3 sssCol = uAltColor * backLight * 0.8;
        finalColor += sssCol * uEffects[${getIdx('sssLite')}];
      }
`);

shaderRegistry.registerFragment('audioReactive2', `
      finalColor += finalPhaseColor * uBass * uEffects[${getIdx('audioReactive2')}] * 0.5 * step(0.01, uEffects[${getIdx('audioReactive2')}]);
`);

shaderRegistry.registerFragment('aberration', `
      float aberrationOff = uEffects[${getIdx('aberration')}] * 0.02 * step(0.01, uEffects[${getIdx('aberration')}]);
      finalColor = vec3(finalColor.r + aberrationOff * sin(vUv.x*50.0+uTime), finalColor.g, finalColor.b - aberrationOff * cos(vUv.y*50.0+uTime));
`);

shaderRegistry.registerFragment('contrast', `
      if (abs(uEffects[${getIdx('contrast')}] - 1.0) > 0.01) {
        finalColor = clamp((finalColor - 0.5) * uEffects[${getIdx('contrast')}] + 0.5, 0.0, 1.0);
      }
`);

shaderRegistry.registerFragment('brightness', `
      if (abs(uEffects[${getIdx('brightness')}] - 1.0) > 0.01) {
        finalColor = clamp(finalColor * uEffects[${getIdx('brightness')}], 0.0, 1.0);
      }
`);

shaderRegistry.registerFragment('sepia', `
      if (uEffects[${getIdx('sepia')}] > 0.01) {
        vec3 sepiaCol = vec3(
          (finalColor.r * 0.393) + (finalColor.g * 0.769) + (finalColor.b * 0.189),
          (finalColor.r * 0.349) + (finalColor.g * 0.686) + (finalColor.b * 0.168),
          (finalColor.r * 0.272) + (finalColor.g * 0.534) + (finalColor.b * 0.131)
        );
        finalColor = mix(finalColor, sepiaCol, uEffects[${getIdx('sepia')}]);
      }
`);

shaderRegistry.registerFragment('posterize', `
      float posterizeLev = max(2.0, floor(uEffects[${getIdx('posterize')}]));
      vec3 posterizedColor = floor(finalColor * posterizeLev) / posterizeLev;
      finalColor = mix(finalColor, posterizedColor, step(2.0, uEffects[${getIdx('posterize')}]));
`);

shaderRegistry.registerFragment('filmGrain', `
      float filmGrainNoise = (rand(vUv * uTime * 1000.0) - 0.5) * uEffects[${getIdx('filmGrain')}] * 0.15 * step(0.01, uEffects[${getIdx('filmGrain')}]);
      finalColor = clamp(finalColor + vec3(filmGrainNoise), 0.0, 1.0);
`);

shaderRegistry.registerFragment('depthOfField', `
      float dofDist = length(vPos);
      float dofFocal = max(0.01, uEffects[${getIdx('dofFocus')}]);
      float dofBlur = clamp(abs(dofDist - dofFocal) / dofFocal * uEffects[${getIdx('depthOfField')}], 0.0, 1.0) * step(0.01, uEffects[${getIdx('depthOfField')}]);
      vec3 dofGray = vec3(dot(finalColor, vec3(0.299, 0.587, 0.114))) * 0.7;
      finalColor = mix(finalColor, dofGray, dofBlur);
`);

shaderRegistry.registerFragment('beatPulse', `
      vec3 beatFlashColor = clamp(finalColor + vec3(uBass * uEffects[${getIdx('beatPulse')}] * 0.3), 0.0, 1.0);
      finalColor = mix(finalColor, beatFlashColor, step(0.01, uEffects[${getIdx('beatPulse')}]));
`);

shaderRegistry.registerFragment('glitch', `
      float glitchStrength = smoothstep(0.0, 1.0, uEffects[${getIdx('glitch')}]) * step(0.01, uEffects[${getIdx('glitch')}]);
      finalColor.r += 0.1 * sin(uTime * 10.0) * glitchStrength;
      finalColor.b += 0.1 * cos(uTime * 10.0) * glitchStrength;
`);

// Water/Ocean effects
shaderRegistry.registerFragment('ripple', `
      if (uEffects[${getIdx('ripple')}] > 0.01) {
        float rippleStr = uEffects[${getIdx('ripple')}];
        float rippleFreq = uEffects[${getIdx('rippleFreq')}];
        vec2 center = vUv - 0.5;
        float dist = length(center);

        // Spectral History: Concentric rings driven by frequency bins
        // Map distance to frequency (center=bass, edge=treble)
        float freqBin = clamp(dist * 2.0, 0.0, 1.0);
        float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
        float spectralHistory = sampleAudioHistory(freqBin, 0.2).r;

        // Create multiple rings with spectral modulation
        float wave = sin(dist * rippleFreq * 20.0 - uTime * 3.0) * 0.5 + 0.5;
        wave *= exp(-dist * 2.0); // Fade with distance

        // Modulate wave intensity by spectral data
        float spectralIntensity = (spectralNow + spectralHistory * 0.5) * 1.5;
        float rippleLight = wave * rippleStr * (1.0 + uBass * 0.5) * (0.7 + spectralIntensity);

        // Add spectral rings - each ring represents a frequency band
        float ring = smoothstep(0.02, 0.0, abs(fract(dist * 8.0 - uTime * 0.5) - 0.5));
        ring *= spectralNow * 2.0; // Ring brightness from current spectral data

        finalColor += finalColor * rippleLight * 0.5;
        finalColor = mix(finalColor, finalColor + uColor * 0.2, wave * rippleStr * 0.3);
        finalColor += uAltColor * ring * rippleStr * 0.6; // Add spectral rings
      }
`);

shaderRegistry.registerFragment('underwaterCaustics', `
      if (uEffects[${getIdx('underwaterCaustics')}] > 0.01) {
        float causticStr = uEffects[${getIdx('underwaterCaustics')}];
        vec2 uv = vUv * 5.0;
        float t = uTime * 0.5;
        float c1 = sin(uv.x * 3.0 + t) * cos(uv.y * 2.0 + t * 0.7);
        float c2 = sin(uv.x * 2.5 - t * 0.8) * cos(uv.y * 3.5 + t * 0.5);
        float c3 = sin((uv.x + uv.y) * 2.0 + t * 0.6);
        float caustic = (c1 + c2 + c3) / 3.0;
        caustic = pow(abs(caustic), 2.0) * 2.0;
        vec3 causticColor = mix(uColor, uAltColor, caustic) * caustic;
        finalColor += causticColor * causticStr * 0.4;
      }
`);

shaderRegistry.registerFragment('depthFog', `
      if (uEffects[${getIdx('depthFog')}] > 0.01) {
        float fogStr = uEffects[${getIdx('depthFog')}];
        float fogDensity = uEffects[${getIdx('depthFogDensity')}];
        float depth = length(vPos) * fogDensity * 0.3;
        float fog = 1.0 - exp(-depth * depth * fogStr);
        fog = clamp(fog, 0.0, 1.0);
        vec3 fogColor = uAltColor * 0.3;
        finalColor = mix(finalColor, fogColor, fog * 0.7);
      }
`);

shaderRegistry.registerFragment('surfaceTension', `
      if (uEffects[${getIdx('surfaceTension')}] > 0.01) {
        float tensionStr = uEffects[${getIdx('surfaceTension')}];
        float wobble = sin(vUv.x * 30.0 + uTime * 2.0) * sin(vUv.y * 30.0 + uTime * 1.7);
        wobble += sin(length(vUv - 0.5) * 20.0 - uTime * 3.0) * 0.5;
        wobble *= tensionStr * 0.1;
        float membrane = smoothstep(0.0, 0.1, abs(wobble)) * (1.0 - smoothstep(0.1, 0.15, abs(wobble)));
        finalColor += uColor * membrane * tensionStr * 0.5;
        alpha = mix(alpha, alpha * (0.8 + wobble * 2.0), tensionStr * 0.3);
      }
`);

// Natural Light effects
shaderRegistry.registerFragment('godRays', `
      if (uEffects[${getIdx('godRays')}] > 0.01) {
        float rayStr = uEffects[${getIdx('godRays')}];
        float rayIntensity = uEffects[${getIdx('godRaysIntensity')}];
        vec2 lightPos = vec2(0.5, 0.0); // Light from top center
        vec2 delta = vUv - lightPos;
        float dist = length(delta);
        float angle = atan(delta.y, delta.x);
        float rays = sin(angle * 12.0 + uTime * 0.5) * 0.5 + 0.5;
        rays *= exp(-dist * 1.5);
        rays *= smoothstep(1.0, 0.0, dist);
        vec3 rayColor = mix(uColor, vec3(1.0, 0.95, 0.8), 0.5) * rayIntensity;
        finalColor += rayColor * rays * rayStr * 0.6 * (1.0 + uBass * 0.3);
      }
`);

shaderRegistry.registerFragment('warmGlow', `
      if (uEffects[${getIdx('warmGlow')}] > 0.01) {
        float warmStr = uEffects[${getIdx('warmGlow')}];

        // Spectral History: Warm glow intensity modulated by spectral energy
        float dist = length(vUv - 0.5);
        float freqBin = fract(dist * 3.0 + sin(vUv.x * 10.0) * 0.1);

        // Sample spectral data for warmth intensity
        float spectralBass = sampleAudioHistory(0.2, 0.0).r;
        float spectralMid = sampleAudioHistory(freqBin, 0.0).r;
        float spectralHistory = sampleAudioHistory(freqBin, 0.3).r;

        // Create golden warmth that builds with spectral history
        vec3 warmColor = mix(
          vec3(1.0, 0.7, 0.4),  // Cooler gold
          vec3(1.0, 0.9, 0.6),  // Warmer gold
          spectralMid + spectralHistory * 0.5
        );

        float glow = 1.0 - dist * 1.5;
        glow = max(0.0, glow);
        glow = pow(glow, 2.0);

        // Modulate glow by spectral energy
        glow *= (0.7 + (spectralMid + spectralBass) * 0.6);

        // Add pulsing warmth on spectral peaks
        float pulse = smoothstep(0.6, 1.0, spectralMid) * sin(uTime * 2.0) * 0.3 + 0.7;

        finalColor = mix(finalColor, finalColor + warmColor * glow * pulse, warmStr * 0.5);
        finalColor = mix(finalColor, finalColor * warmColor, warmStr * 0.2);
      }
`);

shaderRegistry.registerFragment('shimmer', `
      if (uEffects[${getIdx('shimmer')}] > 0.01) {
        float shimmerStr = uEffects[${getIdx('shimmer')}];
        float shimmerSpd = uEffects[${getIdx('shimmerSpeed')}];

        // Spectral History: Delicate threads following frequency patterns
        // Create gossamer-like threads that trace spectral data
        vec3 threadGlow = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          float fi = float(i) / 6.0;

          // Each thread follows a frequency bin
          float freqBin = fi;
          float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
          float spectralPast = sampleAudioHistory(freqBin, 0.3).r;

          // Thread position modulated by spectral data
          float threadPhase = fi * 6.28 + uTime * shimmerSpd * 0.5;
          vec2 threadPos = vec2(
            sin(threadPhase) * 0.3 + spectralNow * 0.2,
            cos(threadPhase * 0.7) * 0.3 + spectralPast * 0.15
          );

          // Distance to thread creates glow
          float threadDist = length(vUv - 0.5 - threadPos);
          float threadGlowVal = smoothstep(0.1, 0.0, threadDist) * (spectralNow + spectralPast * 0.5);

          threadGlow += vec3(1.0) * threadGlowVal * 0.3;
        }

        // Original sparkle effect (enhanced by spectral)
        float sparkle = rand(floor(vUv * 100.0) + floor(uTime * shimmerSpd * 10.0));
        sparkle = step(0.97, sparkle);
        float twinkle = sin(uTime * shimmerSpd * 20.0 + vUv.x * 50.0) * 0.5 + 0.5;
        sparkle *= twinkle;

        // Combine threads and sparkles
        finalColor += (vec3(1.0) * sparkle * (1.0 + uTreble * 0.5) + threadGlow) * shimmerStr;
      }
`);

shaderRegistry.registerFragment('softFocus', `
      if (uEffects[${getIdx('softFocus')}] > 0.01) {
        float softStr = uEffects[${getIdx('softFocus')}];
        // Simulate blur by blending with slightly offset samples
        vec3 blurred = finalColor;
        float offset = softStr * 0.01;
        blurred = (blurred + finalColor * 0.8) / 1.8; // Normalized center-weighted average
        // Create dreamy glow
        float glow = 1.0 + softStr * 0.3;
        finalColor = blurred * glow;
        // Add slight bloom to highlights
        float luma = dot(finalColor, vec3(0.299, 0.587, 0.114));
        finalColor += finalColor * smoothstep(0.5, 1.0, luma) * softStr * 0.3;
      }
`);

// Growth effects
shaderRegistry.registerFragment('tendrils', `
      if (uEffects[${getIdx('tendrils')}] > 0.01) {
        float tendrilStr = uEffects[${getIdx('tendrils')}];
        float tendrilSpd = uEffects[${getIdx('tendrilsSpeed')}];
        vec2 uv = vUv * 3.0;
        float t = uTime * tendrilSpd * 0.5;
        // Multiple vine-like curves
        float v1 = sin(uv.y * 5.0 + t + sin(uv.x * 3.0)) * 0.5;
        float v2 = sin(uv.y * 4.0 - t * 0.7 + cos(uv.x * 4.0 + t)) * 0.5;
        float tendril = smoothstep(0.1, 0.0, abs(uv.x - 0.5 - v1));
        tendril += smoothstep(0.1, 0.0, abs(uv.x - 1.5 - v2));
        tendril = min(tendril, 1.0);
        vec3 vineColor = mix(uColor, uAltColor, 0.5) * 1.2;
        finalColor = mix(finalColor, vineColor, tendril * tendrilStr * 0.4);
      }
`);

shaderRegistry.registerFragment('cellular', `
      if (uEffects[${getIdx('cellular')}] > 0.01) {
        float cellStr = uEffects[${getIdx('cellular')}];
        vec2 uv = vUv * 8.0;
        vec2 cell = fract(uv) - 0.5;
        vec2 cellId = floor(uv);
        float d = length(cell);
        // Cell membrane effect
        float membrane = smoothstep(0.4, 0.35, d) - smoothstep(0.35, 0.3, d);
        // Nucleus
        float nucleus = smoothstep(0.15, 0.1, d);
        // Animation - cells pulsing
        float pulse = sin(uTime * 2.0 + cellId.x * 3.0 + cellId.y * 5.0) * 0.1 + 0.9;
        membrane *= pulse;
        vec3 cellColor = uColor * membrane + uAltColor * nucleus * 0.5;
        finalColor = mix(finalColor, cellColor, cellStr * 0.5);
      }
`);

shaderRegistry.registerFragment('breathing', `
      if (uEffects[${getIdx('breathing')}] > 0.01) {
        float breathStr = uEffects[${getIdx('breathing')}];
        float breathRate = uEffects[${getIdx('breathingRate')}];
        float breath = sin(uTime * breathRate * 0.5) * 0.5 + 0.5;
        breath = pow(breath, 1.5); // Ease in-out feel
        // Subtle expansion/contraction feel via brightness
        float expansion = 1.0 + breath * breathStr * 0.2;
        finalColor *= expansion;
        // Gentle color shift with breath
        finalColor = mix(finalColor, finalColor * uColor, breath * breathStr * 0.1);
      }
`);

shaderRegistry.registerFragment('bloomOrganic', `
      if (uEffects[${getIdx('bloomOrganic')}] > 0.01) {
        float bloomStr = uEffects[${getIdx('bloomOrganic')}];
        float t = uTime * 0.3;
        vec2 center = vUv - 0.5;
        float angle = atan(center.y, center.x);
        float dist = length(center);
        // Petal shapes
        float petals = sin(angle * 5.0 + t) * 0.5 + 0.5;
        petals *= smoothstep(0.5, 0.2, dist);
        // Opening animation
        float opening = sin(t) * 0.5 + 0.5;
        petals *= opening;
        vec3 flowerColor = mix(uColor, uAltColor, petals);
        finalColor = mix(finalColor, flowerColor, petals * bloomStr * 0.5);
      }
`);

// Artistic Texture effects
shaderRegistry.registerFragment('watercolor', `
      if (uEffects[${getIdx('watercolor')}] > 0.01) {
        float wcStr = uEffects[${getIdx('watercolor')}];
        float bleed = uEffects[${getIdx('watercolorBleed')}];
        // Simulate paint bleeding
        vec2 uv = vUv;
        float noise1 = rand(floor(uv * 30.0));
        float noise2 = rand(floor(uv * 50.0 + 10.0));
        vec2 offset = vec2(noise1 - 0.5, noise2 - 0.5) * bleed * 0.05;
        // Color bleeding effect
        vec3 bled = finalColor;
        float bleedMix = rand(floor(vUv * 20.0) + uTime * 0.1);
        bled = mix(bled, uColor, bleedMix * wcStr * 0.2);
        bled = mix(bled, uAltColor, (1.0 - bleedMix) * wcStr * 0.1);
        // Soft edges
        float edge = length(fract(vUv * 10.0) - 0.5);
        bled = mix(bled, bled * 0.9, smoothstep(0.3, 0.5, edge) * wcStr * 0.3);
        finalColor = mix(finalColor, bled, wcStr * 0.7);
      }
`);

shaderRegistry.registerFragment('inkWash', `
      if (uEffects[${getIdx('inkWash')}] > 0.01) {
        float inkStr = uEffects[${getIdx('inkWash')}];
        vec2 uv = vUv;
        // Flowing ink effect
        float flow = sin(uv.y * 10.0 + uTime * 0.5 + sin(uv.x * 5.0)) * 0.5 + 0.5;
        float spread = sin(uv.x * 8.0 - uTime * 0.3 + cos(uv.y * 6.0)) * 0.5 + 0.5;
        float ink = flow * spread;
        ink = pow(ink, 2.0);
        // Ink pools darker
        vec3 inkColor = finalColor * (1.0 - ink * inkStr * 0.5);
        // Feathered edges
        float feather = rand(floor(uv * 100.0)) * 0.1;
        inkColor = mix(inkColor, inkColor * 0.8, feather * inkStr);
        finalColor = mix(finalColor, inkColor, inkStr * 0.6);
      }
`);

shaderRegistry.registerFragment('softPastel', `
      if (uEffects[${getIdx('softPastel')}] > 0.01) {
        float pastelStr = uEffects[${getIdx('softPastel')}];
        // Desaturate slightly and lighten
        float luma = dot(finalColor, vec3(0.299, 0.587, 0.114));
        vec3 pastel = mix(vec3(luma), finalColor, 0.6); // Reduce saturation
        pastel = mix(pastel, vec3(1.0), 0.2); // Lighten
        // Add chalky texture
        float chalk = rand(floor(vUv * 200.0)) * 0.1;
        pastel += chalk * pastelStr * 0.2;
        pastel = clamp(pastel, 0.0, 1.0);
        finalColor = mix(finalColor, pastel, pastelStr * 0.7);
      }
`);

shaderRegistry.registerFragment('paperTexture', `
      if (uEffects[${getIdx('paperTexture')}] > 0.01) {
        float paperStr = uEffects[${getIdx('paperTexture')}];
        // Paper grain
        float grain1 = rand(floor(vUv * 500.0));
        float grain2 = rand(floor(vUv * 300.0 + 50.0));
        float grain = (grain1 + grain2) * 0.5;
        grain = grain * 0.15 + 0.925; // Subtle variation
        // Paper fiber texture
        float fiber = sin(vUv.x * 200.0) * sin(vUv.y * 200.0) * 0.02;
        finalColor *= grain;
        finalColor += fiber * paperStr * 0.5;
        // Slight warmth of paper
        finalColor = mix(finalColor, finalColor * vec3(1.02, 1.0, 0.98), paperStr * 0.3);
      }
`);

// Atmospheric effects
shaderRegistry.registerFragment('mistDrift', `
      if (uEffects[${getIdx('mistDrift')}] > 0.01) {
        float mistStr = uEffects[${getIdx('mistDrift')}];
        float mistDens = uEffects[${getIdx('mistDensity')}];
        vec2 uv = vUv;
        // Drifting mist layers
        float t = uTime * 0.2;
        float mist1 = sin(uv.x * 3.0 + t) * cos(uv.y * 2.0 + t * 0.7);
        float mist2 = sin(uv.x * 5.0 - t * 0.5) * cos(uv.y * 4.0 + t * 0.3);
        float mist = (mist1 + mist2 + 2.0) * 0.25;
        mist = pow(mist, 1.5) * mistDens;
        vec3 mistColor = mix(uAltColor, vec3(1.0), 0.7);
        finalColor = mix(finalColor, mistColor, mist * mistStr * 0.4);
      }
`);

shaderRegistry.registerFragment('dustMotes', `
      if (uEffects[${getIdx('dustMotes')}] > 0.01) {
        float dustStr = uEffects[${getIdx('dustMotes')}];
        float dustDens = uEffects[${getIdx('dustMotesDensity')}];
        // Floating dust particles
        vec2 uv = vUv * 50.0;
        float t = uTime * 0.5;
        // Multiple dust layers at different speeds
        vec2 drift1 = vec2(t * 0.3, t * 0.1);
        vec2 drift2 = vec2(-t * 0.2, t * 0.15);
        float dust1 = rand(floor(uv + drift1));
        float dust2 = rand(floor(uv * 0.7 + drift2 + 100.0));
        float dust = step(1.0 - dustDens * 0.02, dust1) + step(1.0 - dustDens * 0.015, dust2);
        dust = min(dust, 1.0);
        // Dust catches light
        float light = sin(uTime * 3.0 + vUv.x * 20.0) * 0.5 + 0.5;
        vec3 dustColor = vec3(1.0, 0.98, 0.9) * (0.5 + light * 0.5);
        finalColor += dustColor * dust * dustStr * 0.4;
      }
`);

shaderRegistry.registerFragment('aura', `
      if (uEffects[${getIdx('aura')}] > 0.01) {
        float auraStr = uEffects[${getIdx('aura')}];
        float auraSize = uEffects[${getIdx('auraSize')}];
        vec2 center = vUv - 0.5;
        float dist = length(center);
        // Soft halo
        float halo = smoothstep(auraSize * 0.5, auraSize * 0.2, dist);
        halo -= smoothstep(auraSize * 0.2, 0.0, dist) * 0.5; // Hollow center
        halo = max(0.0, halo);
        // Gentle pulsing
        float pulse = sin(uTime * 1.5) * 0.1 + 0.9;
        halo *= pulse;
        vec3 auraColor = mix(uColor, uAltColor, dist / auraSize) * 1.5;
        finalColor += auraColor * halo * auraStr * 0.5;
      }
`);

shaderRegistry.registerFragment('haze', `
      if (uEffects[${getIdx('haze')}] > 0.01) {
        float hazeStr = uEffects[${getIdx('haze')}];
        // Distance-based atmospheric haze
        float depth = length(vPos) * 0.15;
        float haze = 1.0 - exp(-depth * hazeStr);
        haze = clamp(haze, 0.0, 0.8);
        // Haze color (slightly tinted)
        vec3 hazeColor = mix(vec3(0.7, 0.75, 0.85), uAltColor, 0.3);
        finalColor = mix(finalColor, hazeColor, haze * 0.6);
        // Reduce contrast in haze
        float luma = dot(finalColor, vec3(0.299, 0.587, 0.114));
        finalColor = mix(finalColor, vec3(luma), haze * 0.3);
      }
`);

shaderRegistry.registerFragment('lightning', `
      if (uEffects[${getIdx('lightning')}] > 0.01) {
        float lStr = uEffects[${getIdx('lightning')}];

        // Spectral History: Lightning strikes on frequency peaks
        vec3 lColor = vec3(0.0);
        for (int i = 0; i < 8; i++) {
          float fi = float(i) / 8.0;
          float freqBin = fi;

          // Sample spectral peak detection (current vs history)
          float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
          float spectralPast = sampleAudioHistory(freqBin, 0.1).r;
          float peak = max(0.0, spectralNow - spectralPast) * 3.0; // Detect rising edge

          // Create lightning bolt at this frequency position
          float boltX = fi * 2.0 - 1.0; // Map 0-1 to -1 to 1
          float bolt = step(0.6, peak); // Trigger on significant peaks

          float lPath = smoothstep(0.02, 0.0, abs((vUv.x * 2.0 - 1.0) - boltX + sin(vUv.y * 10.0 + uTime * 20.0 + fi * 10.0) * 0.2));
          vec3 boltColor = mix(uColor, uAltColor, fi) * bolt * lPath * (10.0 + peak * 20.0);
          lColor += boltColor;
        }

        // Add random flash for energy
        float randomBolt = step(0.98, rand(vec2(uTime * 10.0, 0.0)));
        float rPath = smoothstep(0.01, 0.0, abs(vUv.x - 0.5 + sin(vUv.y * 10.0 + uTime * 20.0) * 0.2));
        lColor += vec3(0.8, 0.9, 1.0) * randomBolt * rPath * 10.0;

        finalColor += lColor * lStr;
      }
`);

shaderRegistry.registerFragment('cutout', `
      if (uEffects[${getIdx('cutout')}] > 0.01) {
        float cStr = uEffects[${getIdx('cutout')}];
        float luma = dot(finalColor, vec3(0.299, 0.587, 0.114));
        float mask = step(0.5, luma);
        finalColor = mix(finalColor, mix(vec3(0.0), finalPhaseColor * 1.5, mask), cStr);
      }
`);

shaderRegistry.registerFragment('rust', `
      if (uEffects[${getIdx('rust')}] > 0.01) {
        float rStr = uEffects[${getIdx('rust')}];
        float noise = texture2D(uNoiseTex, vUv * 2.0).r;
        float noise2 = texture2D(uNoiseTex, vUv * 5.0).g;
        float rustPattern = smoothstep(0.4, 0.6, noise * noise2);
        vec3 rustCol = vec3(0.4, 0.2, 0.1) * (0.5 + noise * 0.5);
        finalColor = mix(finalColor, rustCol, rustPattern * rStr * 0.8);
      }
`);

// ═══════════════════════════════════════════════════════════════════════════
// TRANSITION SLOT (always-on)
// ═══════════════════════════════════════════════════════════════════════════

shaderRegistry.registerFragment('dissolve', `
      if (uDissolveProgress > 0.001 && uDissolveProgress < 0.999) {
        float noise1 = dissolveNoise(vPos * uDissolveNoiseScale + uTime * 0.3);
        float noise2 = dissolveNoise(vPos * uDissolveNoiseScale * 2.0 - uTime * 0.2) * 0.5;
        float noise3 = dissolveNoise(vPos * uDissolveNoiseScale * 4.0 + uTime * 0.1) * 0.25;
        float combinedNoise = (noise1 + noise2 + noise3) * 0.5 + 0.5;

        float dissolveThreshold = uDissolveProgress;
        float edgeLow = dissolveThreshold - uDissolveEdgeWidth;
        float edgeHigh = dissolveThreshold + uDissolveEdgeWidth * 0.5;

        float dissolveMask = smoothstep(edgeLow, dissolveThreshold, combinedNoise);

        float edgeGlow = smoothstep(edgeLow, dissolveThreshold, combinedNoise)
                       - smoothstep(dissolveThreshold, edgeHigh, combinedNoise);
        edgeGlow = pow(edgeGlow, 0.5) * 2.0;

        finalColor = mix(finalColor, finalColor + uDissolveEdgeColor * edgeGlow, edgeGlow);

        float dissolveAlpha = smoothstep(dissolveThreshold - uDissolveEdgeWidth * 0.5, dissolveThreshold, combinedNoise);
        alpha *= dissolveAlpha;
      }
`, { slot: 'transition', alwaysOn: true });

shaderRegistry.registerFragment('transitionField', `
      if (uTransitionProgress > 0.001 && uTransitionProgress < 0.999) {
        float transitionField = sin(length(vPos) * 10.0 - uTime * 5.0) * (1.0 - abs(uTransitionProgress - 0.5) * 2.0);
        vec3 fieldColor = mix(finalColor, uTransitionColor, transitionField * 0.2);

        if (uTransitionPhase == 2) {
          vec3 dispersion = vec3(
            sin(vUv.x * 50.0 + uTime * 2.0 + 0.0) * 0.02,
            sin(vUv.x * 50.0 + uTime * 2.0 + 2.0) * 0.02,
            sin(vUv.x * 50.0 + uTime * 2.0 + 4.0) * 0.02
          );
          fieldColor += dispersion * (1.0 - abs(uTransitionProgress - 0.5) * 2.0);
        }

        finalColor = mix(finalColor, fieldColor, 0.3);
      }
`, { slot: 'transition', alwaysOn: true });

// ═══════════════════════════════════════════════════════════════════════════
// POST SLOT (always-on)
// ═══════════════════════════════════════════════════════════════════════════

shaderRegistry.registerFragment('depthFogAlways', `
      float wireDepth = length(vPos);
      float wireFog = smoothstep(1.0, 10.0, wireDepth);
      finalColor = mix(finalColor, finalColor * 0.2, wireFog * 0.6);
`, { slot: 'post', alwaysOn: true });

shaderRegistry.registerFragment('neonGlow', `
      float neonIntensity = uEffects[${getIdx('wireframeGlow')}] * 1.5;
      if (neonIntensity > 0.01) {
        float neonBrightness = 1.0 + neonIntensity * (0.6 + uBass * 0.6);
        finalColor *= neonBrightness;

        // Self-glow: additive color bleed from track color
        float selfGlow = neonIntensity * 0.5;
        finalColor += uColor * selfGlow;

        // Fresnel edge bloom: wireframe edges facing away glow more intensely
        float neonFresnel = pow(1.0 - absNdotV, 3.0) * neonIntensity;
        finalColor += uColor * neonFresnel * (0.4 + uBass * 0.3);
      }
`, { slot: 'post', alwaysOn: true });

shaderRegistry.registerFragment('audioReactiveBrightness', `
      float bassBoost = 1.0 + uBass * 0.6 * uEffects[${getIdx('wireframeGlow')}];
      float trebleShimmer = 1.0 + uTreble * 0.35 * sin(vPos.x * 10.0 + uTime * 5.0) * step(0.01, uEffects[${getIdx('wireframeGlow')}]);
      finalColor *= bassBoost * trebleShimmer;
`, { slot: 'post', alwaysOn: true });
