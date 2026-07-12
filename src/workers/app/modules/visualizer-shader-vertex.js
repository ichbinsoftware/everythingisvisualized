// ==========================================
// EVZ - Vertex Shaders
// Version: 4.0 | Self-registering GLSL chunks for geometry deformation and displacement
// ==========================================

import { EFFECT_KEYS } from './visualizer-config-effects.js';
import { getIdx, shaderRegistry } from './visualizer-shader-utils.js';

// Structural sections
shaderRegistry.registerStructural('vertex', 'header', `
    uniform float uEffects[${EFFECT_KEYS.length}];
    uniform float uTime; uniform float uBass; uniform float uTreble;
    uniform float uBpm;
    uniform vec2 uMouse;
    uniform sampler2D uNoiseTex;
    uniform sampler2D uAudioHistory;
    uniform float uHistoryOffset;

    attribute vec3 rcl;
    attribute vec3 xyz;
    attribute vec3 stp;
    attribute vec3 rnd;

    varying vec2 vUv; varying vec3 vPos; varying float vNoise; varying vec3 vNormal;

    float snoise(vec3 v) {
      vec2 uv = (v.xy + vec2(v.z * 0.7, v.z * 0.3)) * 0.05;
      return texture2D(uNoiseTex, uv).r * 2.0 - 1.0;
    }

    vec4 sampleAudioHistory(float freq, float time) {
      float row = mod(time + uHistoryOffset, 1.0);
      return texture2D(uAudioHistory, vec2(freq, row));
    }
`);

shaderRegistry.registerStructural('vertex', 'mainStart', `
    void main() {
      vUv = uv;
      vNormal = normal;
      vec3 pos = position;
`);

shaderRegistry.registerStructural('vertex', 'mainEnd', `
      #ifdef USE_INSTANCING
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        vPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      #else
        vPos = pos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      #endif
    }
`);

// Pre-noise slot
shaderRegistry.registerVertex('mirror', `
      float mirrorMix = step(0.1, uEffects[${getIdx('mirror')}]);
      pos.x = mix(pos.x, abs(pos.x), mirrorMix);
      pos.z = mix(pos.z, abs(pos.z), mirrorMix);
`, { slot: 'pre-noise' });

shaderRegistry.registerVertex('mosaic', `
      float snap = 0.5;
      pos = mix(pos, floor(pos / snap) * snap, step(0.1, uEffects[${getIdx('mosaic')}]));
`, { slot: 'pre-noise' });

// Noise slot (always-on)
shaderRegistry.registerVertex('noise', `
      float noiseVal = snoise(pos * 1.5 + uTime * 0.4);
      vNoise = noiseVal;

      float dist = distance(uMouse, uv * 2.0 - 1.0);
      float mouseForce = smoothstep(0.5, 0.0, dist) * 0.3;

      float beatsPerSecond = uBpm / 60.0;
      float pulse = sin(uTime * beatsPerSecond * 6.283185) * 0.03;

      float bassForce = uBass * 0.6;
      float trebleForce = uTreble * 0.15;

      float force = uEffects[${getIdx('warp')}] + bassForce + mouseForce + pulse;
      float jitter = snoise(pos * 10.0 + uTime * 5.0) * trebleForce;

      // Base Warp - Bypass when a custom phase shader is active (compile-time check)
      #ifndef HAS_CUSTOM_PHASE
        pos += normal * (noiseVal * force + jitter);
      #endif
`, { slot: 'noise', alwaysOn: true });

// Post-noise slot (conditional effects)
shaderRegistry.registerVertex('singularity', `
      float implde = sin(uTime * 2.0) * 0.5 + 0.5;
      pos -= normal * implde * 0.3 * uEffects[${getIdx('singularity')}];
`);

shaderRegistry.registerVertex('laser', `
      float angle = atan(pos.y, pos.x);
      float beams = sin(angle * 5.0 + uTime * 10.0);
      float spike = smoothstep(0.0, 1.0, beams);
      pos += normal * spike * 0.5 * uEffects[${getIdx('laser')}] * (1.0 + uBass);
`);

shaderRegistry.registerVertex('shatter', `
      vec3 snapPos = floor(pos * 4.0) / 4.0;
      float shardNoise = snoise(snapPos + uTime * 0.2);
      float jagged = abs(shardNoise);
      pos += normal * (jagged * uEffects[${getIdx('shatter')}] * 0.6);
`);

shaderRegistry.registerVertex('tachyon', `
      float smear = snoise(vec3(pos.x * 10.0, pos.y, uTime * 20.0));
      pos.x += smear * 0.1 * uEffects[${getIdx('tachyon')}];
      pos.z += snoise(pos * 50.0) * 0.05 * uEffects[${getIdx('tachyon')}];
`);

shaderRegistry.registerVertex('zenith', `
      pos.y += (noiseVal + 0.5) * uBass * 3.0 * uEffects[${getIdx('zenith')}];
      pos.x *= 1.0 - (pos.y * 0.1 * uEffects[${getIdx('zenith')}]);
`);

shaderRegistry.registerVertex('lcd', `
      float pressure = sin(pos.x * 3.0 + uTime) * sin(pos.y * 3.0 + uTime);
      pos += normal * pressure * 0.1 * uEffects[${getIdx('lcd')}] * (1.0 + uBass * 2.0);
`);

shaderRegistry.registerVertex('isotope', `
      float decay = snoise(pos * 20.0 + uTime * 20.0);
      pos += normal * decay * 0.05 * uEffects[${getIdx('isotope')}];
`);

shaderRegistry.registerVertex('vector', `
      float gridRes = 3.0 + floor(uBass * 5.0);
      pos = mix(pos, floor(pos * gridRes) / gridRes, uEffects[${getIdx('vector')}]);
`);

shaderRegistry.registerVertex('uplink', `
      pos.y *= 1.0 + (uBass * 0.5 * uEffects[${getIdx('uplink')}]);
      pos.x += snoise(vec3(pos.y * 20.0, uTime * 50.0, 0.0)) * 0.05 * uEffects[${getIdx('uplink')}];
`);

shaderRegistry.registerVertex('synapse', `
      float writhe = snoise(pos * 3.0 + uTime * 0.8);
      pos += normal * writhe * 0.2 * uEffects[${getIdx('synapse')}];
      pos += normal * snoise(pos * 10.0 + uTime * 20.0) * uBass * 0.1 * uEffects[${getIdx('synapse')}];
`);

shaderRegistry.registerVertex('softBody', `
      if (uEffects[${getIdx('softBody')}] > 0.01) {
        float jiggle = sin(pos.y * 5.0 + uTime * 10.0) * cos(pos.x * 5.0 + uTime * 8.0);
        pos += normal * jiggle * uEffects[${getIdx('softBody')}] * (0.1 + uBass * 0.3);
      }
`);

shaderRegistry.registerVertex('spectralSculpt', `
      if (uEffects[${getIdx('spectralSculpt')}] > 0.01) {
        float freqBin = fract(uv.x + uv.y + uTime * 0.1);
        float spectralForce = sampleAudioHistory(freqBin, 0.0).r;
        pos += normal * spectralForce * uEffects[${getIdx('spectralSculpt')}] * 0.5;
      }
`);

shaderRegistry.registerVertex('nova', `
      float novaDist = length(pos);
      float expansion = sin(novaDist * 5.0 - uTime * 2.0) * uEffects[${getIdx('nova')}];
      pos += normal * expansion * (1.0 + uBass * 0.5);
`);

shaderRegistry.registerVertex('refract', `
      float facet = step(0.95, abs(dot(normal, vec3(0,1,0))));
      pos += normal * facet * 0.1 * uEffects[${getIdx('refract')}];
`);

shaderRegistry.registerVertex('quantum', `
      vec3 echo1 = pos + vec3(sin(uTime), 0.0, cos(uTime)) * 0.3 * uEffects[${getIdx('quantum')}];
      vec3 echo2 = pos - vec3(0.0, sin(uTime * 1.3), 0.0) * 0.3 * uEffects[${getIdx('quantum')}];
      pos = mix(pos, (echo1 + echo2) * 0.5, uEffects[${getIdx('quantum')}] * 0.7);
`);

shaderRegistry.registerVertex('nebula', `
      float swirl = noiseVal * 2.0 - 1.0;
      pos.x += sin(pos.y * 3.0 + swirl + uTime) * 0.2 * uEffects[${getIdx('nebula')}];
      pos.z += cos(pos.y * 3.0 + swirl + uTime) * 0.2 * uEffects[${getIdx('nebula')}];
`);

shaderRegistry.registerVertex('shards', `
      vec3 cellPos = floor(pos * 4.0) / 4.0;
      vec3 offset = (pos - cellPos) * uEffects[${getIdx('shards')}] * (1.0 + uBass);
      pos += offset;
`);

shaderRegistry.registerVertex('caustic', `
      float wave1 = sin(pos.x * 4.0 + uTime * 2.0) * 0.1;
      float wave2 = sin(pos.z * 4.0 - uTime * 1.5) * 0.1;
      pos.y += (wave1 + wave2) * uEffects[${getIdx('caustic')}];
`);

shaderRegistry.registerVertex('wormhole', `
      float twist = atan(pos.y, pos.x) + (length(pos.xy) * 5.0 - uTime * 3.0) * uEffects[${getIdx('wormhole')}];
      pos.xy = mix(pos.xy, vec2(cos(twist), sin(twist)) * length(pos.xy), step(0.01, uEffects[${getIdx('wormhole')}]));
      pos.z *= 1.0 - (length(pos.xy) * 0.3 * uEffects[${getIdx('wormhole')}]);
`);

shaderRegistry.registerVertex('turbulence', `
      float turbActive = step(0.01, uEffects[${getIdx('turbulence')}]);
      float turbAmount = 0.0;
      float turbOctaves = max(1.0, uEffects[${getIdx('turbulenceOctaves')}]);
      turbAmount += snoise(pos * 1.0 + uTime * 0.5) * 0.5 * step(0.5, turbOctaves);
      turbAmount += snoise(pos * 2.0 + uTime * 0.5) * 0.25 * step(1.5, turbOctaves);
      turbAmount += snoise(pos * 4.0 + uTime * 0.5) * 0.125 * step(2.5, turbOctaves);
      turbAmount += snoise(pos * 8.0 + uTime * 0.5) * 0.0625 * step(3.5, turbOctaves);
      pos += normal * turbAmount * uEffects[${getIdx('turbulence')}] * 0.5 * turbActive;
`);

shaderRegistry.registerVertex('twist', `
      float twistAmount = uEffects[${getIdx('twist')}] * step(0.01, uEffects[${getIdx('twist')}]);
      float twistAngle = pos.y * 2.0 * twistAmount + uTime * 0.5;
      float twistC = cos(twistAngle);
      float twistS = sin(twistAngle);
      vec2 twistedPos = vec2(pos.x * twistC - pos.z * twistS, pos.x * twistS + pos.z * twistC);
      pos.x = mix(pos.x, twistedPos.x, twistAmount);
      pos.z = mix(pos.z, twistedPos.y, twistAmount);
`);

shaderRegistry.registerVertex('bend', `
      float bendActive = step(0.01, uEffects[${getIdx('bend')}]);
      float bendAngle = pos.y * uEffects[${getIdx('bend')}] * 0.5 * bendActive;
      pos.x += sin(bendAngle) * length(pos.xz) * uEffects[${getIdx('bend')}] * bendActive;
      pos.y = mix(pos.y, cos(bendAngle) * pos.y, bendActive);
`);

shaderRegistry.registerVertex('kaleidoscope', `
      float kActive = step(3.0, uEffects[${getIdx('kaleidoscope')}]);
      float kSegments = max(3.0, floor(uEffects[${getIdx('kaleidoscope')}]));
      float kOrigAngle = atan(pos.z, pos.x);
      float kSegAngle = 6.283185 / kSegments;
      float kAngle = mod(kOrigAngle, kSegAngle);
      float kMirror = step(0.5, mod(floor(kOrigAngle / kSegAngle), 2.0));
      kAngle = mix(kAngle, kSegAngle - kAngle, kMirror);
      float kRadius = length(pos.xz);
      pos.x = mix(pos.x, cos(kAngle) * kRadius, kActive);
      pos.z = mix(pos.z, sin(kAngle) * kRadius, kActive);
`);

shaderRegistry.registerVertex('audioDisplacement', `
      float audioDispActive = step(0.01, uEffects[${getIdx('audioDisplacement')}]);
      float audioDispStrength = mix(uBass, uTreble, uEffects[${getIdx('audioDisplacementFreq')}]);
      pos += normal * audioDispStrength * uEffects[${getIdx('audioDisplacement')}] * 0.3 * audioDispActive;
`);

shaderRegistry.registerVertex('spectrumRipple', `
      float rippleActive = step(0.01, uEffects[${getIdx('spectrumRipple')}]);
      float rippleDist = length(pos.xz);
      float rippleWave = sin(rippleDist * 8.0 - uTime * 3.0 + uBass * 6.283185);
      pos += normal * rippleWave * uEffects[${getIdx('spectrumRipple')}] * 0.15 * rippleActive;
`);

shaderRegistry.registerVertex('shear', `
      float shearActive = step(0.01, uEffects[${getIdx('shear')}]);
      pos.x += pos.y * uEffects[${getIdx('shear')}] * 0.5 * shearActive;
      pos.z += pos.y * uEffects[${getIdx('shear')}] * 0.3 * shearActive;
`);

shaderRegistry.registerVertex('beatPulse', `
      float beatPulseActive = step(0.01, uEffects[${getIdx('beatPulse')}]);
      float beatPulseFactor = 1.0 + uBass * uEffects[${getIdx('beatPulse')}] * 0.2 * beatPulseActive;
      pos *= beatPulseFactor;
`);

shaderRegistry.registerVertex('impact', `
      float impactActive = step(0.01, uEffects[${getIdx('impact')}]);
      float impactWave = sin(length(pos) * 10.0 - uTime * 20.0) * uBass * 0.5;
      pos += normal * impactWave * uEffects[${getIdx('impact')}] * impactActive;
`);

shaderRegistry.registerVertex('pulseAmount', `
      float pulseActive = step(0.01, uEffects[${getIdx('pulseAmount')}]);
      float pulseTime = uTime * uEffects[${getIdx('pulseFreq')}] * 10.0;
      float pulseSine = sin(pulseTime) * 0.5 + 0.5;
      float pulseScale = 1.0 + (pulseSine - 0.5) * uEffects[${getIdx('pulseAmount')}] * 0.3 * pulseActive;
      pos *= pulseScale;
`);

shaderRegistry.registerVertex('spike', `
      pos += normal * (abs(noiseVal) * force * uEffects[${getIdx('spike')}]);
`);

shaderRegistry.registerVertex('flatten', `
      pos.z *= mix(1.0, 0.05, uEffects[${getIdx('flatten')}]);
`);

// Phase transforms (phase-transform slot — registered via registerPhase in visualizer-shader-phases.js)
// wispTransform is registered here since wisp phase is in phases file but its vertex transform is defined here
shaderRegistry.registerVertex('wispPhase', `
      if (uEffects[${getIdx('wispPhase')}] > 0.01) {
        float noise = snoise(pos * 2.0 + uTime * 0.5);
        float spikes = pow(max(0.0, noise), 3.0) * 2.0;

        // Spectral integration for spiky audio reactivity
        float freqBin = fract(pos.y * 0.1 + uTime * 0.1);
        float spectral = sampleAudioHistory(freqBin, 0.0).r;

        pos += normal * (spikes + spectral * 1.5) * uEffects[${getIdx('wispPhase')}];
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('chasmPhase', `
      if (uEffects[${getIdx('chasmPhase')}] > 0.01) {
        float columnCount = 32.0;
        float arc = 2.0 * 3.14159265359 / columnCount;
        float row = rcl.x; float col = rcl.y; float layer = rcl.z;
        float timeFlow = uTime * 0.3;
        float shift = 2.5 + sin(timeFlow * 0.5) * 0.5;
        float radius = shift * pow(1.0 + arc, row);
        float zShift = shift * (pow(1.0 + arc, row) - 1.0);
        float faceRadius = radius;
        if (pos.z > 0.0) faceRadius = radius * (1.0 + arc);
        pos.xz *= faceRadius * arc;
        pos.z += zShift + shift;
        float wave = sin(col / 5.3) * 1.1 + sin(col / 1.3) * 1.5 + cos(col / 1.7) * 2.5;
        float t = 2.0 - row + abs(wave) + sin(timeFlow) * 0.5 + 0.5;
        t = max(t, 0.0);
        pos.y -= t * t * t;
        float angle = col * arc + timeFlow * 0.1;
        float sn = sin(angle); float cs = cos(angle);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
        pos.y -= uBass * 0.3 * row * 0.1;
        pos.z += uBass * 0.2;
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('matrixPhase', `
      if (uEffects[${getIdx('matrixPhase')}] > 0.01) {
        float spacing = 2.5;
        vec3 gridPos = xyz * spacing;
        float dist = length(gridPos);
        float wave = sin(dist * 0.8 - uTime * 3.0) * 0.8;
        gridPos.y += wave * (0.5 + uBass * 0.5);
        float pulse = sin(xyz.x * 1.3 + xyz.y * 1.7 + xyz.z * 2.1 + uTime * 2.0);
        pos *= 1.0 + pulse * 0.15 * uTreble;
        pos += gridPos;
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('metropolisPhase', `
      if (uEffects[${getIdx('metropolisPhase')}] > 0.01) {
        float spacing = 3.0;
        vec3 gridPos = xyz * spacing;
        float hash = fract(sin(dot(xyz.xz, vec2(127.1, 311.7))) * 43758.5453);
        float height = hash * 8.0 + 1.0;
        float distFromCenter = length(xyz.xz);
        height *= 1.0 + smoothstep(8.0, 0.0, distFromCenter) * 2.0;
        pos.y *= height;
        pos.y += height * 0.5;
        gridPos.z -= uTime * 8.0;
        gridPos.z = mod(gridPos.z + 30.0, 60.0) - 30.0;
        pos.y *= 1.0 + uBass * 0.2 * sin(hash * 6.28 + uTime * 2.0);
        pos *= 1.0 + uTreble * 0.1;
        pos += gridPos;
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('holodeckPhase', `
      if (uEffects[${getIdx('holodeckPhase')}] > 0.01) {
        float spacing = 1.2;
        vec3 gridPos = xyz * spacing;
        float buildHeight = mod(uTime * 0.5, 8.0) - 4.0;
        float materialize = smoothstep(buildHeight - 1.0, buildHeight, xyz.y);
        pos *= mix(0.0, 1.0, materialize);
        float rotAngle = (xyz.x + xyz.z) * 0.3 + uTime * 0.2;
        float sn = sin(rotAngle); float cs = cos(rotAngle);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
        float pulse = sin(xyz.x * 2.0 + xyz.y * 2.0 + xyz.z * 2.0 + uTime * 3.0);
        pos *= 1.0 + pulse * 0.1 * uBass * materialize;
        pos += normal * uTreble * 0.05 * sin(uTime * 5.0 + xyz.y * 3.0) * materialize;
        pos += gridPos;
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('fissionPhase', `
      if (uEffects[${getIdx('fissionPhase')}] > 0.01) {
        // Cube spacing when formed
        float spacing = 0.5;
        vec3 gridPos = xyz * spacing;

        // Cycle: 0-1 form, 1-2 hold, 2-3 shatter, 3-4 scatter, 4-5 reform
        float cycleTime = 8.0;
        float t = mod(uTime, cycleTime);

        // Calculate shatter amount (0 = formed, 1 = fully shattered)
        float shatterAmount = 0.0;
        if (t < 1.5) {
          // Formed/holding
          shatterAmount = 0.0;
        } else if (t < 3.0) {
          // Shattering outward
          shatterAmount = smoothstep(1.5, 3.0, t);
        } else if (t < 5.0) {
          // Scattered/floating
          shatterAmount = 1.0;
        } else {
          // Reforming
          shatterAmount = 1.0 - smoothstep(5.0, 7.5, t);
        }

        // Audio reactivity - bass triggers faster shatter
        shatterAmount = clamp(shatterAmount + uBass * 0.15, 0.0, 1.0);

        // Explosion direction from random attribute
        vec3 explodeDir = normalize(rnd + gridPos * 0.5);
        float explodeDist = 3.0 + length(rnd) * 2.0;

        // Apply shatter displacement
        vec3 shatterOffset = explodeDir * explodeDist * shatterAmount;

        // Add rotation when shattered
        float rotSpeed = shatterAmount * 2.0;
        float rotAngle = uTime * rotSpeed * (rnd.x + 0.5);
        float sn = sin(rotAngle); float cs = cos(rotAngle);
        pos.xy = mat2(cs, -sn, sn, cs) * pos.xy;

        // Secondary rotation axis
        float rotAngle2 = uTime * rotSpeed * (rnd.y + 0.5) * 0.7;
        float sn2 = sin(rotAngle2); float cs2 = cos(rotAngle2);
        pos.yz = mat2(cs2, -sn2, sn2, cs2) * pos.yz;

        // Subtle floating motion when scattered
        float floatOffset = sin(uTime * 2.0 + rnd.x * 6.28) * 0.2 * shatterAmount;
        shatterOffset.y += floatOffset;

        // Scale cubes slightly when reforming for "snap" effect
        float reformPulse = 1.0;
        if (t > 5.0 && t < 7.5) {
          float reformT = (t - 5.0) / 2.5;
          reformPulse = 1.0 + sin(reformT * 3.14159) * 0.15;
        }
        pos *= reformPulse;

        // Treble adds jitter to scattered cubes
        pos += rnd * uTreble * 0.1 * shatterAmount;

        // Final position
        pos += gridPos + shatterOffset;
      }
`, { slot: 'phase-transform' });

shaderRegistry.registerVertex('tickerPhase', `
      if (uEffects[${getIdx('tickerPhase')}] > 0.01) {
        float spacing = 2.0;
        vec3 gridPos = xyz * spacing;

        // Row-based scrolling speed
        float rowHash = fract(sin(xyz.y * 12.9898) * 43758.5453);
        float scrollSpeed = (0.5 + rowHash * 2.0) * uTime * 5.0;
        gridPos.x = mod(gridPos.x - scrollSpeed + 30.0, 60.0) - 30.0;

        // Spectral height modulation (EQ bars)
        float freqBin = fract(abs(xyz.y) * 0.1 + 0.5);
        float spectralHeight = sampleAudioHistory(freqBin, 0.0).r;
        pos.y *= 1.0 + spectralHeight * 10.0 * uEffects[${getIdx('tickerPhase')}];

        pos += gridPos;
      }
`, { slot: 'phase-transform' });
