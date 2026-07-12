// ==========================================
// EVZ - Phase Shaders
// Version: 3.0 | Specialized GLSL for complex visual environments
// ==========================================

import { getIdx, shaderRegistry } from './visualizer-shader-utils.js';

shaderRegistry.registerPhase('gPhase', {
  functions: `
    #define PI 3.14159265359
    mat2 rot(float a) {
        float s = sin(a);
        float c = cos(a);
        return mat2(c, -s, s, c);
    }
    float wave(vec2 p, float phase, float freq) {
        return sin(p.x * freq + phase) * 0.3;
    }
    float glowLine(float dist, float thickness, float intensity) {
        return intensity * thickness / (abs(dist) + thickness * 0.5);
    }
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
    float gPhaseSnoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i = floor(v + dot(v, C.yy));
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1;
        i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
        vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
        m = m*m;
        m = m*m;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= (1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h));
        vec3 g;
        g.x = a0.x * x0.x + h.x * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
    }
    float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    float starfield(vec2 uv, float time) {
        vec2 grid = floor(uv * 150.0);
        vec2 frac = fract(uv * 150.0) - 0.5;
        float star = hash(grid);
        if (star < 0.985) return 0.0;
        float twinkle = sin(time * 2.0 + grid.x + grid.y) * 0.5 + 0.5;
        float dist = length(frac);
        float sparkle = smoothstep(0.08, 0.0, dist) * twinkle;
        return sparkle * (star - 0.985) * 100.0;
    }
  `,
  main: `
    if (uEffects[${getIdx('gPhase')}] > 0.01) {
        vec2 r = uResolution;
        float t = uTime;
        vec2 mouse = vec2(0.5);

        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= r.x / r.y;
        vec2 uv0 = uv;

        vec3 col = uAltColor * 0.15;
        float time = t * 0.4;
        float noise = (gPhaseSnoise(uv * 0.5 + time * 0.02) + 1.0) * 0.5;
        col += noise * uAltColor * 0.3;

        uv *= rot(time * 0.05);

        // Spectral History: Each wave line represents a frequency range
        float xPos = (uv.x + 1.0) * 0.5; // Normalize -1..1 to 0..1
        float bassSpectral = sampleAudioHistory(xPos * 0.3, 0.0).r; // Low freq
        float midSpectral = sampleAudioHistory(0.3 + xPos * 0.4, 0.0).r; // Mid freq
        float trebleSpectral = sampleAudioHistory(0.7 + xPos * 0.3, 0.0).r; // High freq

        float amp = 1.0 + uBass * 0.5;
        float glow = 1.0 + uTreble * 0.5;

        float waveNoise = gPhaseSnoise(uv * 2.0 + time * 0.2) * 0.02;
        float c1 = sin(time * 0.3 + 0.0) * 0.5 + 0.5;
        float c2 = sin(time * 0.3 + 2.0) * 0.5 + 0.5;
        float c3 = sin(time * 0.3 + 4.0) * 0.5 + 0.5;

        // Bass waveform (bottom line) - driven by bass spectral data
        float y1 = uv.y - wave(uv, time * 1.5, 2.0) * amp + waveNoise;
        y1 += bassSpectral * 0.4; // Spectral modulation
        float line1 = glowLine(y1, 0.03 * glow, 0.8 * amp * (1.0 + bassSpectral));
        vec3 color1_alt = uAltColor * (0.7 + c1 * 0.6);
        col += color1_alt * line1;

        // Mid waveform (middle line) - driven by mid spectral data
        float y2 = uv.y + 0.4 - wave(uv + vec2(1.0, 0.5), time * 1.2, 2.5) * amp + waveNoise * 0.8;
        y2 += midSpectral * 0.3; // Spectral modulation
        float line2 = glowLine(y2, 0.03 * glow, 0.8 * amp * (1.0 + midSpectral));
        vec3 color2_track = uColor * (0.8 + c2 * 0.4);
        col += color2_track * line2;

        // Treble waveform (top line) - driven by treble spectral data
        float y3 = uv.y - 0.4 - wave(uv + vec2(-0.5, 1.0), time * 1.8, 1.8) * amp + waveNoise * 1.2;
        y3 += trebleSpectral * 0.25; // Spectral modulation
        float line3 = glowLine(y3, 0.03 * glow, 0.8 * amp * (1.0 + trebleSpectral));
        vec3 color3_var = uColor * (0.5 + c3 * 0.8) + uAltColor * 0.1;
        col += color3_var * line3;

        float dist = length(uv0);
        float circle = abs(sin(dist * 4.0 - time * 2.0)) * exp(-dist * 0.5);
        col += uAltColor * circle * 0.5 * amp;

        col += starfield(uv0 * 2.0 + time * 0.01, t) * vec3(1.0, 0.9, 0.8) * 0.7;
        float centerGlow = exp(-dist * 1.0) * 0.3;
        col += centerGlow * uColor * 0.5 * glow;

        float vignette = 1.0 - dist * 0.5;
        vignette = smoothstep(0.0, 1.0, vignette);
        col *= vignette;
        col = pow(col, vec3(0.95));

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('fractalPhase', {
  functions: `
    mat2 fRot(float a) {
        float s = sin(a);
        float c = cos(a);
        return mat2(c, -s, s, c);
    }
  `,
  main: `
    if (uEffects[${getIdx('fractalPhase')}] > 0.01) {
        vec2 r = uResolution;
        float t = uTime;

        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= r.x / r.y;
        vec3 col = vec3(0.0);

        float time = t * 0.1 + uBass * 0.2;

        // Spectral: bass band drives zoom breathing
        float spectralBass = sampleAudioHistory(0.05, 0.0).r;
        float spectralMid = sampleAudioHistory(0.4, 0.0).r;
        float spectralTreble = sampleAudioHistory(0.8, 0.0).r;

        float zoom = 1.0 + uBass * 0.15 + spectralBass * 0.1;
        uv /= zoom;

        float glowPulse = 1.0 + uTreble * 0.5 + spectralTreble * 0.3;

        for (int i = 0; i < 5; i++) {
            uv = abs(uv);
            uv = uv / dot(uv, uv);
            uv -= 0.7;
            uv *= fRot(time * 0.3 + float(i) * 0.5);
        }

        float d = length(uv);

        // Spectral: UV distance maps to frequency bin for position-based reactivity
        float freqBin = clamp(d * 0.3, 0.0, 1.0);
        float spectralLocal = sampleAudioHistory(freqBin, 0.0).r;

        vec3 c1 = uColor * (0.5 + 0.5 * sin(d * 3.0 - time * 2.0));

        vec3 c2 = uAltColor * (0.5 + 0.5 * sin(d * 3.5 - time * 1.5));

        // Spectral: mid frequencies shift color mix
        float mixFactor = sin(d * 4.0 - time * 3.0) * 0.5 + 0.5;
        mixFactor = clamp(mixFactor + uTreble * 0.2 + spectralMid * 0.2, 0.0, 1.0);

        col = mix(c1, c2, mixFactor);

        col *= 1.5 * glowPulse;
        col += uColor * spectralLocal * 0.2;

        col /= (d * 0.8 + 1.0);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('chasmPhase', {
  main: `
    if (uEffects[${getIdx('chasmPhase')}] > 0.01) {
      vec2 borderUV = vUv;
      float borderWidth = 0.08;

      float inBorderX = step(borderUV.x, borderWidth) + step(1.0 - borderWidth, borderUV.x);
      float inBorderY = step(borderUV.y, borderWidth) + step(1.0 - borderWidth, borderUV.y);
      float isBorder = clamp(inBorderX + inBorderY, 0.0, 1.0);

      // Spectral: horizontal position maps to frequency bin for per-frequency edge glow
      float chasmFreqBin = clamp(borderUV.x, 0.0, 1.0);
      float chasmSpectral = sampleAudioHistory(chasmFreqBin, 0.0).r;
      float chasmSpectralTrail = sampleAudioHistory(chasmFreqBin, 0.3).r;

      vec3 borderColor = uColor * 1.2;
      borderColor += uAltColor * chasmSpectral * 0.3 * isBorder;
      vec3 centerColor = uColor * 0.1;

      float depthGlow = 1.0 - smoothstep(0.0, 15.0, abs(vPos.z));
      borderColor += uAltColor * depthGlow * 0.5;

      borderColor *= 1.0 + uBass * 0.3;

      vec3 chasmColor = mix(centerColor, borderColor, isBorder);

      // Spectral: depth fog shifts color with spectral history for aurora-like layers
      float depthFreq = clamp(abs(vPos.z) / 20.0, 0.0, 1.0);
      float depthSpectral = sampleAudioHistory(depthFreq, 0.2).r;

      float fog = smoothstep(20.0, 5.0, abs(vPos.z));
      chasmColor += uAltColor * depthSpectral * 0.25 * fog;
      chasmColor = mix(vec3(0.0), chasmColor, fog);

      finalColor = mix(finalColor, chasmColor, uEffects[${getIdx('chasmPhase')}]);

      alpha = mix(alpha, 0.8 + isBorder * 0.2, uEffects[${getIdx('chasmPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING', 'HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('auroraPhase', {
  functions: `
    vec3 auroraEffect(vec2 uv, float time, float bass, float treble, vec3 col1, vec3 col2) {
      vec3 color = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        float fi = float(i);

        // Spectral History: Each curtain represents a frequency range
        float freqBin = fi / 5.0; // Map curtain index to frequency range
        float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
        float spectralHistory = sampleAudioHistory(freqBin, 0.3).r;

        // Curtain position modulated by spectral data
        float curtainX = sin(uv.y * 3.0 + time * (0.3 + fi * 0.1) + fi * 1.5) * 0.25;
        curtainX += spectralNow * 0.15; // Spectral amplitude shifts curtain position

        float curtain = smoothstep(0.04, 0.0, abs(uv.x - curtainX + fi * 0.12 - 0.3));
        curtain *= smoothstep(-0.2, 0.6, uv.y);
        curtain *= (1.0 + bass * 0.4);

        // Spectral brightness and color variation
        float spectralIntensity = (spectralNow + spectralHistory * 0.5) * 1.2;

        vec3 auroraCol = mix(col1, col2, sin(uv.y * 4.0 + time + fi) * 0.5 + 0.5);
        auroraCol *= 0.8 + 0.4 * sin(uv.y * 8.0 + time * 2.0 + fi * 0.7);

        // Add spectral glow trails
        auroraCol += col1 * spectralHistory * 0.3;

        color += auroraCol * curtain * (0.6 + treble * 0.3) * (0.8 + spectralIntensity * 0.7);
      }
      return color;
    }
  `,
  main: `
    if (uEffects[${getIdx('auroraPhase')}] > 0.01) {
      vec2 uv = (vUv - 0.5) * 2.0;
      uv.x *= uResolution.x / uResolution.y;
      vec3 col = vec3(0.0);
      col += auroraEffect(uv, uTime, uBass, uTreble, uColor, uAltColor);

      float stars = fract(sin(dot(uv * 50.0, vec2(12.9898, 78.233))) * 43758.5453);
      stars = pow(stars, 20.0) * uTreble;
      col += stars * 0.3;

      float vignette = 1.0 - length(uv) * 0.4;
      col *= smoothstep(0.0, 1.0, vignette);

      finalColor = col;
      alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('membranePhase', {
  functions: `
    float membraneVoronoi(vec2 p) {
      vec2 n = floor(p);
      vec2 f = fract(p);
      float md = 1.0;
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = fract(sin(vec2(dot(n + g, vec2(127.1, 311.7)), dot(n + g, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 r = g + o - f;
          float d = dot(r, r);
          md = min(md, d);
        }
      }
      return sqrt(md);
    }

    vec3 membraneIridescence(float t) {
      return vec3(
        sin(t * 6.28 + 0.0) * 0.5 + 0.5,
        sin(t * 6.28 + 2.09) * 0.5 + 0.5,
        sin(t * 6.28 + 4.18) * 0.5 + 0.5
      );
    }
  `,
  main: `
    if (uEffects[${getIdx('membranePhase')}] > 0.01) {
      vec2 uv = (vUv - 0.5) * 2.0;
      uv.x *= uResolution.x / uResolution.y;

      float breathing = 1.0 + uBass * 0.15;
      vec2 cellUV = uv * 6.0 * breathing + uTime * 0.1;
      float cell = membraneVoronoi(cellUV);
      float cellEdge = smoothstep(0.02, 0.12, cell);

      // Spectral: cell grid position maps to frequency bin
      float cellFreq = clamp(fract(cellUV.x / 6.0), 0.0, 1.0);
      float cellSpectral = sampleAudioHistory(cellFreq, 0.0).r;
      float cellSpectralHistory = sampleAudioHistory(cellFreq, 0.25).r;

      float thickness = cell * 2.0 + sin(uTime * 0.5 + uv.x * 2.0) * 0.5;
      thickness += uTreble * 0.3;
      // Spectral: history modulates iridescence thickness for time-varying color
      thickness += cellSpectralHistory * 0.4;
      vec3 iri = membraneIridescence(thickness);

      vec3 membraneColor = mix(uColor, iri, 0.5);
      membraneColor *= (0.7 + cellEdge * 0.5);
      // Spectral: each cell pulses independently based on its frequency bin
      membraneColor += uAltColor * (1.0 - cellEdge) * 0.3 * (1.0 + cellSpectral * 0.5);
      membraneColor *= 1.0 + uBass * 0.2;

      float vignette = 1.0 - length(uv) * 0.3;
      membraneColor *= smoothstep(0.0, 1.0, vignette);

      finalColor = membraneColor;
      alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('matrixPhase', {
  main: `
    if (uEffects[${getIdx('matrixPhase')}] > 0.01) {
      float dist = length(vPos);
      float wave = sin(dist * 0.8 - uTime * 3.0);
      float brightness = 0.4 + wave * 0.3 + uBass * 0.3;

      // Spectral History: Vertical columns = frequency bins
      float numColumns = 16.0;
      float columnIndex = floor((vUv.x) * numColumns) / numColumns;
      float freqBin = columnIndex; // Map column to frequency (0-1)
      float timeDepth = vUv.y; // Vertical = time history (0=newest, 1=oldest)

      // Sample spectral history for this frequency bin over time
      float spectralValue = sampleAudioHistory(freqBin, timeDepth).r;

      // Create column effect - brighter when frequency is active
      float columnMask = step(0.94, fract((vUv.x) * numColumns));
      float spectralBrightness = spectralValue * 2.5;

      vec3 matrixColor = uColor * brightness;

      // Add spectral column visualization
      matrixColor += uAltColor * columnMask * spectralBrightness;
      matrixColor += uColor * spectralValue * 0.5; // Base tint from spectral data

      float edge = step(0.85, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0);
      matrixColor = mix(matrixColor * 0.2, matrixColor * 1.5, edge);
      matrixColor += uAltColor * edge * 0.3 * uTreble;

      float fog = 1.0 - smoothstep(8.0, 20.0, dist);
      matrixColor *= fog;

      finalColor = mix(finalColor, matrixColor, uEffects[${getIdx('matrixPhase')}]);
      alpha = mix(alpha, 0.7 + edge * 0.3, uEffects[${getIdx('matrixPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING', 'HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('sigilPhase', {
  functions: `
    vec2 sigilPolar(vec2 uv) {
      return vec2(length(uv), atan(uv.y, uv.x));
    }

    float sigilFold(float angle, float n) {
      float a = mod(angle + 3.14159 / n, 6.28318 / n) - 3.14159 / n;
      return abs(a);
    }

    float sigilGlow(float dist, float thickness) {
      return thickness / (abs(dist) + thickness * 0.3);
    }
  `,
  main: `
    if (uEffects[${getIdx('sigilPhase')}] > 0.01) {
      vec2 uv = (vUv - 0.5) * 2.0;
      uv.x *= uResolution.x / uResolution.y;

      vec3 col = vec3(0.0);
      float time = uTime * 0.3;

      // Spectral History: Symbol forms from spectral patterns
      // Different frequency bins control different symbol elements
      float bassFreq = sampleAudioHistory(0.15, 0.0).r;
      float lowMidFreq = sampleAudioHistory(0.35, 0.0).r;
      float midFreq = sampleAudioHistory(0.55, 0.0).r;
      float highMidFreq = sampleAudioHistory(0.75, 0.0).r;
      float trebleFreq = sampleAudioHistory(0.9, 0.0).r;

      float rotSpeed = 1.0 + uBass * 0.15;
      float glowIntensity = 1.0 + uTreble * 0.2;

      vec2 polar = sigilPolar(uv);
      float r = polar.x;
      float a = polar.y;

      float a6 = sigilFold(a + time * rotSpeed * 0.2, 6.0);

      // Inner ring - controlled by bass frequencies
      float ring1Offset = bassFreq * 0.15;
      float ring1 = abs(r - 0.4 - ring1Offset - sin(a6 * 6.0 + time) * 0.05);
      float ring1Intensity = glowIntensity * (1.0 + bassFreq);
      col += uColor * sigilGlow(ring1, 0.015 * (1.0 + bassFreq * 0.5)) * ring1Intensity;

      // Outer ring - controlled by low-mid frequencies
      float ring2Offset = lowMidFreq * 0.2;
      float ring2 = abs(r - 0.7 - ring2Offset - sin(a6 * 6.0 - time * 1.5) * 0.08);
      float ring2Intensity = glowIntensity * (1.0 + lowMidFreq);
      col += uAltColor * sigilGlow(ring2, 0.012 * (1.0 + lowMidFreq * 0.5)) * ring2Intensity;

      // Rays - controlled by mid frequencies
      float a12 = sigilFold(a - time * rotSpeed * 0.3, 12.0);
      float rays = abs(a12) * r;
      float rayIntensity = midFreq * 1.5;
      col += uColor * 0.7 * sigilGlow(rays - 0.02 - midFreq * 0.03, 0.008) * smoothstep(0.6, 0.2, r) * glowIntensity * (1.0 + rayIntensity);

      // Central hex - controlled by high-mid frequencies
      float hexPulse = sin(a * 6.0 + time * 2.0 + highMidFreq * 3.14) * (0.03 + highMidFreq * 0.05);
      float hex = abs(r - 0.15) + abs(hexPulse);
      float hexIntensity = (1.0 + highMidFreq * 2.0);
      col += mix(uColor, uAltColor, 0.5) * sigilGlow(hex, 0.02) * glowIntensity * hexIntensity;

      // Outer arcs - each arc driven by its own frequency bin
      for (int i = 0; i < 6; i++) {
        float fi = float(i) / 6.0;
        float ia = float(i) * 1.0472;

        // Each arc samples a different frequency bin
        float arcFreqBin = fract(fi + 0.1);
        float arcSpectral = sampleAudioHistory(arcFreqBin, 0.0).r;
        float arcHistory = sampleAudioHistory(arcFreqBin, 0.3).r;

        float arcAngle = a - ia - time * 0.1;
        float arcDist = abs(r - 0.85 - arcSpectral * 0.1) + abs(sin(arcAngle * 3.0)) * 0.15;

        // Arc intensity based on spectral energy
        float arcIntensity = (arcSpectral + arcHistory * 0.5) * 1.5;

        // Color varies per arc based on frequency
        vec3 arcColor = mix(uAltColor, vec3(0.7, 0.9, 1.0), arcSpectral * 0.5);

        col += arcColor * 0.4 * sigilGlow(arcDist, 0.01) * smoothstep(0.5, 0.0, abs(mod(arcAngle + 0.5, 1.0472) - 0.5236)) * (0.8 + arcIntensity);
      }

      col *= 1.0 - r * 0.3;

      finalColor = col;
      alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('borealisPhase', {
  functions: `
    float borealisNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);

      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);

      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float borealisFBM(vec2 p, float time) {
      float value = 0.0;
      float amplitude = 0.5;
      vec2 shift = vec2(100.0);

      for (int i = 0; i < 5; i++) {
        value += amplitude * borealisNoise(p + time * 0.1);
        p = p * 2.0 + shift;
        amplitude *= 0.5;
      }
      return value;
    }
  `,
  main: `
    if (uEffects[${getIdx('borealisPhase')}] > 0.01) {
      vec2 uv = (vUv - 0.5) * 2.0;
      uv.x *= uResolution.x / uResolution.y;

      vec3 col = vec3(0.0);
      float time = uTime * 0.2;

      float swayAmp = 0.25 + uBass * 0.1;
      float shimmer = 1.0 + uTreble * 0.15;

      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float offset = fi * 0.4 - 0.6;

        // Spectral: each curtain maps to a frequency band
        float borealisFreq = fi / 4.0;
        float borealisSpectral = sampleAudioHistory(borealisFreq, 0.0).r;
        float borealisTrail = sampleAudioHistory(borealisFreq, 0.3).r;

        float warp = borealisFBM(vec2(uv.y * 2.0 + fi, time + fi * 0.5), time) * swayAmp;
        // Spectral: amplitude shifts curtain position
        warp += borealisSpectral * 0.1;
        float curtainX = uv.x - offset - warp;

        float curtain = exp(-curtainX * curtainX * 8.0);

        curtain *= smoothstep(-0.8, 0.8, uv.y);
        curtain *= 1.0 - smoothstep(0.6, 1.0, uv.y) * 0.5;

        float colorVar = borealisFBM(vec2(uv.y * 3.0 + time, fi), time);
        vec3 curtainColor = mix(uColor, uAltColor, colorVar);

        float vertShimmer = sin(uv.y * 20.0 + time * 3.0 + fi * 2.0) * 0.2 + 0.8;
        curtainColor *= vertShimmer * shimmer;

        curtainColor *= 0.6 + fi * 0.15;
        // Spectral: brightness driven by spectral intensity + trailing glow
        float borealisIntensity = (borealisSpectral + borealisTrail * 0.5) * 0.4;
        curtainColor *= (1.0 + borealisIntensity);
        curtainColor += uColor * borealisTrail * 0.15;

        col += curtainColor * curtain;
      }

      float stars = fract(sin(dot(floor(uv * 80.0), vec2(12.9898, 78.233))) * 43758.5453);
      stars = pow(stars, 25.0) * 0.5;
      col += stars;

      float vignette = 1.0 - length(uv) * 0.25;
      col *= smoothstep(0.0, 1.0, vignette);

      finalColor = col;
      alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('cymaticsPhase', {
  functions: `
    float cymaGlow(float d, float width) {
      return smoothstep(width, 0.0, abs(d));
    }
  `,
  main: `
    if (uEffects[${getIdx('cymaticsPhase')}] > 0.01) {
      vec2 uv = (vUv - 0.5) * 2.0;
      uv.x *= uResolution.x / uResolution.y;

      vec3 col = vec3(0.0);
      float time = uTime * 0.3;

      float brightness = 1.0 + uBass * 0.3;
      float glowWidth = 0.08 + uTreble * 0.02;

      float r = length(uv);
      float angle = atan(uv.y, uv.x);

      // Spectral History: Sample different frequency ranges for harmonic patterns
      float bassFreq = sampleAudioHistory(0.1, 0.0).r; // Low frequencies
      float midFreq = sampleAudioHistory(0.5, 0.0).r;  // Mid frequencies
      float trebleFreq = sampleAudioHistory(0.9, 0.0).r; // High frequencies

      // Use spectral data to modulate ring frequencies and intensities
      float ring1 = sin(r * (8.0 + bassFreq * 4.0) - time * 2.0);
      float glow1 = cymaGlow(ring1, glowWidth) * (1.0 + bassFreq);

      float ring2 = sin(r * (6.0 + midFreq * 3.0) + time * 1.5 + 1.0);
      float glow2 = cymaGlow(ring2, glowWidth) * (1.0 + midFreq);

      float ring3 = sin(r * (4.0 + trebleFreq * 2.0) - time * 0.8 + 2.0);
      float glow3 = cymaGlow(ring3, glowWidth) * (1.0 + trebleFreq);

      // Spectral spokes: Each spoke represents a frequency bin
      float numSpokes = 12.0;
      float spokeAngle = mod(angle + 3.14159, 6.28318) / 6.28318; // Normalize to 0-1
      float spokeBin = floor(spokeAngle * numSpokes) / numSpokes;
      float spokeSpectral = sampleAudioHistory(spokeBin, 0.0).r;

      float spokes = sin(angle * 6.0 + time * 0.5);
      float spokeGlow = cymaGlow(spokes, glowWidth * 1.5) * smoothstep(0.1, 0.5, r);
      spokeGlow *= (1.0 + spokeSpectral * 1.5); // Modulate by spectral data

      col += uColor * glow1 * 0.6;
      col += uAltColor * glow2 * 0.5;
      col += mix(uColor, uAltColor, 0.5) * glow3 * 0.4;
      col += uColor * spokeGlow * 0.3;

      float centerGlow = smoothstep(0.5, 0.0, r) * 0.4;
      col += uAltColor * centerGlow;

      col *= brightness;

      col *= smoothstep(1.5, 0.3, r);

      finalColor = col;
      alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('metropolisPhase', {
  main: `
    if (uEffects[${getIdx('metropolisPhase')}] > 0.01) {
      vec2 windowUV = vUv * vec2(4.0, 12.0);
      vec2 windowCell = floor(windowUV);
      vec2 windowFrac = fract(windowUV);

      // Spectral History: Each horizontal column = frequency bin
      float freqBin = vUv.x; // Map horizontal position to frequency
      float spectralNow = sampleAudioHistory(freqBin, 0.0).r;
      float spectralPeak = sampleAudioHistory(freqBin, 0.15).r;

      float windowHash = fract(sin(dot(windowCell + vPos.xz * 0.1, vec2(127.1, 311.7))) * 43758.5453);

      // Windows light up based on spectral intensity
      // More windows on when frequency is active
      float spectralThreshold = 0.4 - spectralNow * 0.3; // Lower threshold = more windows
      float windowOn = step(spectralThreshold, windowHash);

      // Peak floors glow brighter
      float floorIntensity = 1.0 + spectralPeak * 2.0 * step(0.9, vUv.y);

      float windowShape = step(0.15, windowFrac.x) * step(windowFrac.x, 0.85) *
                          step(0.1, windowFrac.y) * step(windowFrac.y, 0.9);

      vec3 windowColor = mix(uColor, uAltColor, windowHash);
      windowColor *= windowOn * windowShape * floorIntensity;

      // Add spectral glow to windows
      windowColor += uColor * spectralNow * windowShape * 0.5;

      float edgeX = min(vUv.x, 1.0 - vUv.x);
      float edgeY = min(vUv.y, 1.0 - vUv.y);
      float edge = smoothstep(0.02, 0.08, min(edgeX, edgeY));
      vec3 edgeColor = uColor * (1.0 - edge) * 0.8;

      vec3 buildingColor = windowColor * 0.8 + edgeColor;

      buildingColor *= 1.0 + uTreble * 0.3 * sin(windowHash * 100.0 + uTime * 5.0);

      buildingColor *= 1.0 + uBass * 0.2;

      float dist = length(vPos.xz);
      float fog = 1.0 - smoothstep(15.0, 40.0, dist);
      buildingColor *= fog;

      buildingColor += uAltColor * 0.1 * smoothstep(2.0, 10.0, vPos.y);

      finalColor = mix(finalColor, buildingColor, uEffects[${getIdx('metropolisPhase')}]);
      alpha = mix(alpha, 0.95, uEffects[${getIdx('metropolisPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING', 'HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('holodeckPhase', {
  main: `
    if (uEffects[${getIdx('holodeckPhase')}] > 0.01) {
      float buildHeight = mod(uTime * 0.5, 8.0) - 4.0;
      float materialize = smoothstep(buildHeight - 1.0, buildHeight, vPos.y);

      vec3 holoColor = uColor;

      float scanline = sin(vPos.y * 20.0 - uTime * 5.0);
      scanline = smoothstep(0.8, 1.0, scanline);
      holoColor += uAltColor * scanline * 0.5;

      float edgeX = min(vUv.x, 1.0 - vUv.x);
      float edgeY = min(vUv.y, 1.0 - vUv.y);
      float edge = 1.0 - smoothstep(0.0, 0.15, min(edgeX, edgeY));
      holoColor += uAltColor * edge * 0.8;

      // Spectral History: Grid lines react to frequency bins
      // Each grid line represents a frequency bin
      float gridSpacing = 5.0;
      float xGridIndex = floor(vPos.x * gridSpacing);
      float yGridIndex = floor(vPos.y * gridSpacing);
      float zGridIndex = floor(vPos.z * gridSpacing);

      // Map grid indices to frequency bins
      float xFreqBin = fract(xGridIndex * 0.1);
      float yFreqBin = fract(yGridIndex * 0.1 + 0.3);
      float zFreqBin = fract(zGridIndex * 0.1 + 0.6);

      // Sample spectral data for each grid axis
      float xSpectral = sampleAudioHistory(xFreqBin, 0.0).r;
      float ySpectral = sampleAudioHistory(yFreqBin, 0.0).r;
      float zSpectral = sampleAudioHistory(zFreqBin, 0.0).r;

      // Grid lines glow based on their frequency bin
      float gridX = step(0.95, fract(vPos.x * gridSpacing)) * (1.0 + xSpectral * 2.0);
      float gridY = step(0.95, fract(vPos.y * gridSpacing)) * (1.0 + ySpectral * 2.0);
      float gridZ = step(0.95, fract(vPos.z * gridSpacing)) * (1.0 + zSpectral * 2.0);

      float grid = max(gridX, max(gridY, gridZ));

      // Color shifts based on spectral intensity
      vec3 gridColor = mix(uAltColor, vec3(0.5, 0.9, 1.0), (xSpectral + ySpectral + zSpectral) * 0.3);
      holoColor = mix(holoColor, gridColor, grid * 0.3);

      float constructGlow = smoothstep(buildHeight - 0.5, buildHeight, vPos.y) *
                            smoothstep(buildHeight + 0.5, buildHeight, vPos.y);
      holoColor += vec3(1.0) * constructGlow * 2.0;

      holoColor *= 1.0 + uBass * 0.3;
      holoColor += uTreble * 0.2 * sin(vPos.y * 10.0 + uTime * 3.0);

      holoColor *= materialize;

      float dist = length(vPos);
      float fog = 1.0 - smoothstep(5.0, 15.0, dist);
      holoColor *= fog;

      finalColor = mix(finalColor, holoColor, uEffects[${getIdx('holodeckPhase')}]);
      alpha = mix(alpha, 0.85 * materialize, uEffects[${getIdx('holodeckPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING', 'HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('orbitalPhase', {
  functions: `
    float orbitalAtom(vec3 p, float r) {
      return length(p) - r;
    }

    float orbitalOrbit(vec3 p, float r, float thickness) {
      float d = length(p) - r;
      return abs(d) - thickness;
    }

    float orbitalElectron(vec3 p, float time, float r, float offset) {
      float t = time + offset;
      vec3 pos = vec3(cos(t) * r, sin(t * 1.3) * r * 0.3, sin(t) * r);
      return length(p - pos) - 0.05;
    }
  `,
  main: `
    if (uEffects[${getIdx('orbitalPhase')}] > 0.01) {
      vec3 pos = vPos;

      // Rotate whole system
      float rotSpeed = uTime * 0.2;
      float c = cos(rotSpeed);
      float s = sin(rotSpeed);
      pos.xz *= mat2(c, -s, s, c);

      // Central nucleus
      float nucleusDist = orbitalAtom(pos, 0.3);
      float nucleusGlow = 0.2 / (abs(nucleusDist) + 0.01);

      vec3 col = uColor * nucleusGlow;

      // Spectral History: Orbital paths driven by harmonics
      // Each orbit represents a harmonic overtone
      for(int i = 0; i < 3; i++) {
        float fi = float(i);

        // Map orbit to harmonic frequency (fundamental, 2nd, 3rd harmonic)
        float harmonicRatio = 1.0 + fi;
        float freqBin = fract(0.2 * harmonicRatio); // Bass harmonics

        // Sample spectral data for this harmonic
        float harmonicNow = sampleAudioHistory(freqBin, 0.0).r;
        float harmonicPast = sampleAudioHistory(freqBin, 0.25).r;

        // Orbital radius modulated by harmonic amplitude
        float baseRadius = 1.0 + fi * 0.8;
        float radius = baseRadius * (0.9 + harmonicNow * 0.3);

        // Orbital speed driven by harmonic energy
        float speed = (2.0 - fi * 0.5) * (1.0 + harmonicNow * 0.5);
        float time = uTime * speed;

        // Tilt orbit
        vec3 orbitPos = pos;
        float tilt = fi * 1.0;
        float ct = cos(tilt);
        float st = sin(tilt);
        orbitPos.xy *= mat2(ct, -st, st, ct);

        // Orbit ring - brightness based on harmonic intensity
        float orbitDist = orbitalOrbit(orbitPos, radius, 0.02);
        float orbitGlow = (0.02 / (abs(orbitDist) + 0.005)) * (1.0 + harmonicNow);

        // Color shifts based on harmonic
        vec3 orbitColor = mix(uAltColor, vec3(0.5, 0.8, 1.0), harmonicNow * 0.5);
        col += orbitColor * orbitGlow * 0.5;

        // Electron - multiple electrons for higher harmonics
        int numElectrons = 1 + int(fi);
        for (int e = 0; e < 3; e++) {
          if (e >= numElectrons) break;
          float electronOffset = fi * 2.0 + float(e) * 2.0;

          float electronDist = orbitalElectron(orbitPos, time, radius, electronOffset);
          float electronGlow = 0.1 / (abs(electronDist) + 0.01);

          // Electrons glow with harmonic intensity
          vec3 electronColor = mix(vec3(1.0), orbitColor, 0.3);
          col += electronColor * electronGlow * (1.0 + uTreble + harmonicPast * 0.5);
        }
      }

      // Background nebula/cloud
      float cloudNoise = sin(pos.x * 2.0 + uTime) * sin(pos.y * 2.0 - uTime) * sin(pos.z * 2.0 + uTime * 0.5);
      col += uColor * 0.1 * smoothstep(0.0, 1.0, cloudNoise + 0.5);

      // Audio reactivity
      col *= 1.0 + uBass * 0.5;

      finalColor = mix(finalColor, col, uEffects[${getIdx('orbitalPhase')}]);
      alpha = mix(alpha, 1.0, uEffects[${getIdx('orbitalPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('fissionPhase', {
  main: `
    if (uEffects[${getIdx('fissionPhase')}] > 0.01) {
      // Calculate cycle phase for coloring
      float cycleTime = 8.0;
      float t = mod(uTime, cycleTime);

      // Base cube color with edge highlighting
      vec2 cubeUV = vUv;
      float edgeX = min(cubeUV.x, 1.0 - cubeUV.x);
      float edgeY = min(cubeUV.y, 1.0 - cubeUV.y);
      float edge = 1.0 - smoothstep(0.0, 0.12, min(edgeX, edgeY));

      // Color intensity based on phase
      float intensity = 1.0;
      if (t >= 1.5 && t < 3.0) {
        // Shattering - energetic glow
        float shatterT = (t - 1.5) / 1.5;
        intensity = 1.0 + shatterT * 0.8;
      } else if (t >= 5.0 && t < 7.5) {
        // Reforming - pulse glow
        float reformT = (t - 5.0) / 2.5;
        intensity = 1.0 + sin(reformT * 6.28) * 0.4;
      }

      // Core color
      vec3 fissionColor = uColor * (0.6 + edge * 0.6);

      // Add energy glow during shatter/reform
      float energyGlow = 0.0;
      if (t >= 1.5 && t < 3.0) {
        energyGlow = smoothstep(1.5, 2.5, t) * (1.0 - smoothstep(2.5, 3.0, t));
      } else if (t >= 5.0 && t < 7.5) {
        energyGlow = smoothstep(5.0, 6.0, t) * (1.0 - smoothstep(6.5, 7.5, t));
      }
      fissionColor += uAltColor * energyGlow * 0.8;

      // Spectral: UV position maps to frequency bin for edge color variation
      float fissionFreq = clamp(cubeUV.x, 0.0, 1.0);
      float fissionSpectral = sampleAudioHistory(fissionFreq, 0.0).r;
      float fissionSpectralPeak = sampleAudioHistory(0.15, 0.0).r;

      // Edge glow with spectral variation
      fissionColor += uAltColor * edge * 0.5 * (1.0 + fissionSpectral * 0.4);

      // Audio reactivity + spectral peak modulates energy glow
      fissionColor *= intensity * (1.0 + uBass * 0.4);
      fissionColor += uTreble * 0.15 * edge;
      fissionColor += uAltColor * energyGlow * fissionSpectralPeak * 0.3;

      // Distance fade for depth
      float dist = length(vPos);
      float fog = 1.0 - smoothstep(3.0, 8.0, dist);
      fissionColor *= fog;

      finalColor = mix(finalColor, fissionColor, uEffects[${getIdx('fissionPhase')}]);
      alpha = mix(alpha, 0.95, uEffects[${getIdx('fissionPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING', 'HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('chainsPhase', {
  main: `
    if (uEffects[${getIdx('chainsPhase')}] > 0.01) {
      // Spectral: horizontal position maps to frequency bin
      float chainFreq = clamp(vUv.x, 0.0, 1.0);
      float chainSpectral = sampleAudioHistory(chainFreq, 0.0).r;
      float chainSpectralTrail = sampleAudioHistory(chainFreq, 0.2).r;

      float chainPattern = step(0.8, sin(vPos.y * 5.0 + uTime * 2.0)) * step(0.8, sin(vPos.x * 5.0));
      // Spectral: chains glow where frequency is active
      float chainGlow = chainSpectral * 0.4 + chainSpectralTrail * 0.2;
      vec3 chainCol = mix(finalColor, uAltColor * (1.0 + chainGlow), chainPattern);
      chainCol *= 1.0 + uBass * 0.3;
      finalColor = mix(finalColor, chainCol, uEffects[${getIdx('chainsPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('debrisPhase', {
  main: `
    if (uEffects[${getIdx('debrisPhase')}] > 0.01) {
      // Spectral: UV position maps to frequency bin for per-debris reactivity
      float debrisFreq = clamp(vUv.x, 0.0, 1.0);
      float debrisSpectral = sampleAudioHistory(debrisFreq, 0.0).r;

      float debris = step(0.95 - debrisSpectral * 0.03, rand(vUv + floor(uTime * 10.0)));
      // Spectral: peaks trigger brighter particle flashes
      float debrisBright = 1.0 + debrisSpectral * 0.5;
      vec3 debrisCol = mix(finalColor, vec3(debrisBright), debris);
      debrisCol *= 1.0 + uBass * 0.2;
      finalColor = mix(finalColor, debrisCol, uEffects[${getIdx('debrisPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('tickerPhase', {
  main: `
    if (uEffects[${getIdx('tickerPhase')}] > 0.01) {
      vec2 tickerUV = vUv;
      float row = floor(vPos.y * 5.0);
      float speed = fract(sin(row * 12.9898) * 43758.5453) * 2.0 + 1.0;
      float scroll = tickerUV.x - uTime * speed * 0.5;

      // Horizontal data line pattern
      float dataLine = step(0.9, fract(scroll * 10.0)) * step(0.1, fract(tickerUV.y * 20.0));

      // Frequency-based band intensity
      float freqBin = fract(row * 0.1);
      float spectralVal = sampleAudioHistory(freqBin, 0.0).r;

      vec3 tickerColor = mix(uColor, uAltColor, dataLine);
      tickerColor *= (0.5 + spectralVal * 2.0);

      // Horizontal scanline overlay
      float scanline = sin(tickerUV.y * 400.0) * 0.1;
      tickerColor += scanline;

      finalColor = mix(finalColor, tickerColor, uEffects[${getIdx('tickerPhase')}]);
      alpha = mix(alpha, 0.9, uEffects[${getIdx('tickerPhase')}]);
    }
  `,
  defines: ['USE_INSTANCING']
});

shaderRegistry.registerPhase('abyssPhase', {
  main: `
    if (uEffects[${getIdx('abyssPhase')}] > 0.01) {
      float depth = vPos.z * 0.2 + uTime * 0.1;
      float freqBin = fract(vUv.y * 0.5 + depth);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 abyssCol = mix(uColor * 0.2, uAltColor, spectral);
      float pulse = sin(depth * 10.0 - uTime * 2.0) * 0.5 + 0.5;
      abyssCol += uAltColor * pulse * spectral * 0.5;

      finalColor = mix(finalColor, abyssCol, uEffects[${getIdx('abyssPhase')}]);
      alpha = mix(alpha, 0.4 + spectral * 0.6, uEffects[${getIdx('abyssPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('canvasPhase', {
  main: `
    if (uEffects[${getIdx('canvasPhase')}] > 0.01) {
      vec2 uv = vUv * 2.0 - 1.0;
      float stroke = sin(uv.x * 20.0 + sin(uv.y * 30.0)) * 0.5 + 0.5;
      float freqBin = fract(vUv.x * 0.8);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 paintCol = mix(uColor, uAltColor, stroke * spectral);
      paintCol *= 1.0 + spectral * 0.5;

      finalColor = mix(finalColor, paintCol, uEffects[${getIdx('canvasPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('gildedPhase', {
  main: `
    if (uEffects[${getIdx('gildedPhase')}] > 0.01) {
      float spec = pow(max(0.0, dot(vNormal, vec3(0,0,1))), 10.0);
      float freqBin = fract(dot(vNormal.xy, vec2(1.0)));
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 gold = vec3(1.0, 0.8, 0.3) * (spec + 0.5);
      gold += uAltColor * spectral * 2.0;

      finalColor = mix(finalColor, gold, uEffects[${getIdx('gildedPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('wispPhase', {
  main: `
    if (uEffects[${getIdx('wispPhase')}] > 0.01) {
      // THE "SPIKY HOLOGRAPHIC" LOOK
      vec3 pos = vPos;
      float noise = sin(pos.x * 10.0 + uTime) * sin(pos.y * 10.0 - uTime) * sin(pos.z * 10.0 + uTime * 0.5);
      float freqBin = fract(noise * 0.5 + 0.5);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      // Dynamic spiky displacement simulation in fragment (visual only)
      float wisp = smoothstep(0.4, 0.5, noise + spectral * 0.5);
      vec3 wispCol = mix(uColor * 0.5, vec3(1.0, 1.0, 1.0), wisp);
      wispCol += uAltColor * pow(spectral, 2.0) * 3.0;

      finalColor = mix(finalColor, wispCol, uEffects[${getIdx('wispPhase')}]);
      alpha = mix(alpha, wisp * 0.8, uEffects[${getIdx('wispPhase')}]);
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

shaderRegistry.registerPhase('cocoonPhase', {
  main: `
    if (uEffects[${getIdx('cocoonPhase')}] > 0.01) {
      float wrap = sin(vPos.y * 20.0 + uTime * 2.0);
      float freqBin = fract(vPos.y * 0.1);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 cocoonCol = mix(uColor * 0.3, uAltColor, smoothstep(0.0, 1.0, wrap + spectral));
      finalColor = mix(finalColor, cocoonCol, uEffects[${getIdx('cocoonPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('petalPhase', {
  main: `
    if (uEffects[${getIdx('petalPhase')}] > 0.01) {
      float angle = atan(vPos.y, vPos.x);
      float petal = sin(angle * 5.0 + uTime) * 0.5 + 0.5;
      float freqBin = fract(angle / 6.28 + 0.5);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 petalCol = mix(uColor, uAltColor, petal * (0.5 + spectral));
      finalColor = mix(finalColor, petalCol, uEffects[${getIdx('petalPhase')}]);
    }
  `,
  defines: []
});

shaderRegistry.registerPhase('veilPhase', {
  main: `
    if (uEffects[${getIdx('veilPhase')}] > 0.01) {
      float wave = sin(vPos.x * 5.0 + uTime) * cos(vPos.y * 5.0 - uTime);
      float freqBin = fract(wave * 0.5 + 0.5);
      float spectral = sampleAudioHistory(freqBin, 0.0).r;

      vec3 veilCol = mix(uColor * 0.1, uAltColor * 0.8, spectral);
      alpha = mix(alpha, spectral * 0.5, uEffects[${getIdx('veilPhase')}]);
      finalColor = mix(finalColor, veilCol, uEffects[${getIdx('veilPhase')}]);
    }
  `,
  defines: []
});

// ==========================================
// BESPOKE TRACK PHASES (14)
// ==========================================

// --- HYDROGEN ---

// VOID — "Mathematical Emptiness": Negative space as presence.
// A cosmic void region where potential energy flickers at boundaries.
shaderRegistry.registerPhase('voidPhase', {
  functions: `
    float voidSDF(vec2 p, float time) {
      float d = length(p);
      // Warped void boundary
      float angle = atan(p.y, p.x);
      d += sin(angle * 3.0 + time * 0.3) * 0.15;
      d += sin(angle * 7.0 - time * 0.7) * 0.05;
      return d;
    }
  `,
  main: `
    if (uEffects[${getIdx('voidPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.4;

        // Spectral bands
        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float bassTrail = sampleAudioHistory(0.1, 0.4).r;

        vec3 col = vec3(0.0);

        // The void — warped SDF boundary
        float voidDist = voidSDF(uv, time);
        float voidEdge = smoothstep(0.6, 0.55, voidDist) - smoothstep(0.55, 0.45, voidDist);

        // Void interior — near-black with faint structure
        float interior = smoothstep(0.5, 0.0, voidDist);
        col += uColor * 0.03 * interior;

        // Boundary glow — spectral-reactive edge of nothingness
        float edgeGlow = 0.02 / (abs(voidDist - 0.5) + 0.01);
        edgeGlow *= (1.0 + bassSpec * 2.0);
        col += uAltColor * edgeGlow * 0.3;

        // Potential energy flickers at the boundary
        float flickerHash = fract(sin(dot(floor(uv * 40.0), vec2(127.1, 311.7))) * 43758.5453);
        float flicker = step(0.97, flickerHash) * step(0.4, voidDist) * step(voidDist, 0.7);
        float flickerPulse = sin(time * 10.0 + flickerHash * 100.0) * 0.5 + 0.5;
        col += uAltColor * flicker * flickerPulse * trebleSpec * 2.0;

        // Dust motes drifting at void boundary
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec2 moteUV = uv * (8.0 + fi * 4.0);
          vec2 moteCell = floor(moteUV);
          vec2 moteFrac = fract(moteUV) - 0.5;
          float moteHash = fract(sin(dot(moteCell, vec2(12.9898, 78.233) + fi)) * 43758.5453);
          float moteDist = length(moteFrac - vec2(sin(time + moteHash * 6.28) * 0.3, cos(time * 0.7 + moteHash * 6.28) * 0.3));
          float mote = smoothstep(0.08, 0.0, moteDist) * step(0.85, moteHash);
          float moteDepth = sampleAudioHistory(fract(moteHash * 3.0), fi * 0.15).r;
          col += mix(uColor, uAltColor, moteHash) * mote * (0.5 + moteDepth) * 0.6;
        }

        // Radial spectral trails from void center
        float angle = atan(uv.y, uv.x);
        float trailBin = fract((angle + 3.14159) / 6.28318);
        float trailSpec = sampleAudioHistory(trailBin, 0.3).r;
        float trail = smoothstep(0.5, 0.55, voidDist) * trailSpec * 0.3;
        col += uColor * trail;

        // Vignette
        float vig = 1.0 - length(uv) * 0.35;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// PROTO — "Geometric Birth": Platonic forms crystallizing from noise.
shaderRegistry.registerPhase('protoPhase', {
  functions: `
    float protoBoxSDF(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }
  `,
  main: `
    if (uEffects[${getIdx('protoPhase')}] > 0.01) {
        vec3 pos = vPos * 2.0;
        float time = uTime * 0.3;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.8, 0.0).r;
        float midTrail = sampleAudioHistory(0.4, 0.3).r;

        vec3 col = vec3(0.0);

        // Noise field — the primordial soup
        float noiseVal = sin(pos.x * 3.0 + time) * sin(pos.y * 3.0 - time * 0.7) * sin(pos.z * 3.0 + time * 0.5);
        noiseVal += sin(pos.x * 7.0 - time * 1.3) * sin(pos.y * 5.0 + time) * 0.3;

        // Spectral threshold — geometry emerges when noise crosses audio-driven threshold
        float threshold = 0.3 - bassSpec * 0.4;
        float emergence = smoothstep(threshold, threshold + 0.1, noiseVal);

        // Cube SDF wireframe — visible at crystal edges
        float c = cos(time * 0.5); float s = sin(time * 0.5);
        vec3 rp = vec3(pos.x * c - pos.z * s, pos.y, pos.x * s + pos.z * c);
        float box = protoBoxSDF(rp, vec3(0.8 + midSpec * 0.3));
        float boxEdge = smoothstep(0.05, 0.0, abs(box));

        // Sphere SDF — competing primitive
        float sphere = length(pos) - (1.0 + bassSpec * 0.3);
        float sphereEdge = smoothstep(0.06, 0.0, abs(sphere));

        // Morphing between primitives based on spectral history
        float morphFactor = sin(time * 0.2) * 0.5 + 0.5 + midTrail * 0.3;
        float edges = mix(boxEdge, sphereEdge, clamp(morphFactor, 0.0, 1.0));

        // Grid scaffold showing during formation
        float grid = step(0.92, fract(pos.x * 3.0)) + step(0.92, fract(pos.y * 3.0)) + step(0.92, fract(pos.z * 3.0));
        grid = min(grid, 1.0);

        // Compose: noise field + emerging geometry + grid scaffold
        col += uColor * 0.15 * (noiseVal * 0.5 + 0.5);
        col += uAltColor * edges * (1.5 + trebleSpec);
        col += uColor * grid * 0.2 * emergence;
        col += mix(uColor, uAltColor, 0.5) * emergence * 0.4;

        // Per-position spectral reactivity
        float freqBin = fract(length(pos) * 0.2);
        float localSpec = sampleAudioHistory(freqBin, 0.0).r;
        col += uAltColor * localSpec * emergence * 0.3;

        finalColor = mix(finalColor, col, uEffects[${getIdx('protoPhase')}]);
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- LITHIUM ---

// FLUX — "Magnetic Lines": Vector field visualization with convergent flow lines.
shaderRegistry.registerPhase('fluxPhase', {
  functions: `
    vec2 fluxField(vec2 p, float time) {
      // Two magnetic poles — dipole field
      vec2 pole1 = vec2(sin(time * 0.3) * 0.8, cos(time * 0.2) * 0.5);
      vec2 pole2 = -pole1;
      vec2 d1 = p - pole1;
      vec2 d2 = p - pole2;
      float r1 = length(d1) + 0.01;
      float r2 = length(d2) + 0.01;
      // Field direction: attracted to one pole, repelled by other
      vec2 field = d1 / (r1 * r1) - d2 / (r2 * r2);
      return normalize(field + 0.001);
    }
    float fluxGlow(float d, float w) {
      return w / (abs(d) + w * 0.5);
    }
  `,
  main: `
    if (uEffects[${getIdx('fluxPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.4;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.8, 0.0).r;

        vec3 col = vec3(0.0);

        // Trace multiple field lines
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          // Starting positions distributed radially
          float startAngle = fi * 0.785 + time * 0.1;
          vec2 linePos = vec2(cos(startAngle), sin(startAngle)) * 0.15;

          // March along field for this line
          float lineDist = 10.0;
          for (int step = 0; step < 12; step++) {
            vec2 dir = fluxField(linePos, time);
            // Spectral modulation of field strength
            float stepSpec = sampleAudioHistory(fract(fi * 0.12 + float(step) * 0.08), 0.0).r;
            linePos += dir * (0.08 + stepSpec * 0.04);
            float d = length(uv - linePos);
            lineDist = min(lineDist, d);
          }

          // Glow along field line
          float lineGlow = fluxGlow(lineDist, 0.015 + midSpec * 0.008);
          vec3 lineCol = mix(uColor, uAltColor, fi / 8.0 + sin(time + fi) * 0.3);
          col += lineCol * lineGlow * (0.4 + bassSpec * 0.3);
        }

        // Pole glow
        vec2 pole1 = vec2(sin(time * 0.3) * 0.8, cos(time * 0.2) * 0.5);
        float poleGlow1 = 0.08 / (length(uv - pole1) + 0.02);
        float poleGlow2 = 0.08 / (length(uv + pole1) + 0.02);
        col += uColor * poleGlow1 * (1.0 + bassSpec);
        col += uAltColor * poleGlow2 * (1.0 + bassSpec);

        // Spectral field noise background
        float fieldNoise = sin(uv.x * 15.0 + time) * sin(uv.y * 15.0 - time * 0.7) * 0.5 + 0.5;
        col += mix(uColor, uAltColor, 0.5) * fieldNoise * trebleSpec * 0.1;

        float vig = 1.0 - length(uv) * 0.3;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// IMPULSE — "Momentum Spark": Radial shockwaves and geometric fracture on beat.
shaderRegistry.registerPhase('impulsePhase', {
  functions: `
    float impulseRing(vec2 uv, float radius, float width) {
      float d = abs(length(uv) - radius);
      return smoothstep(width, 0.0, d);
    }
  `,
  main: `
    if (uEffects[${getIdx('impulsePhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime;

        float bassSpec = sampleAudioHistory(0.05, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float bassPast = sampleAudioHistory(0.05, 0.2).r;

        vec3 col = uColor * 0.05;

        // Shockwave rings — bass hits spawn expanding rings
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float ringTime = fract(time * 0.8 - fi * 0.25);
          float ringRadius = ringTime * 1.5;
          float ringFade = 1.0 - ringTime;
          float ringWidth = 0.03 + bassSpec * 0.02;

          float ring = impulseRing(uv, ringRadius, ringWidth);
          ring *= ringFade * ringFade;

          // Each ring samples different spectral band
          float ringSpec = sampleAudioHistory(fi * 0.2 + 0.1, ringTime * 0.3).r;
          vec3 ringCol = mix(uColor, uAltColor, fi * 0.25);
          col += ringCol * ring * (1.0 + ringSpec) * 0.8;
        }

        // Central impact flash — treble-reactive
        float impact = exp(-length(uv) * 4.0) * trebleSpec * 3.0;
        col += vec3(1.0) * impact;

        // Geometric fracture lines radiating from center
        float angle = atan(uv.y, uv.x);
        float dist = length(uv);
        float fractures = 8.0;
        float fractureAngle = mod(angle + 3.14159, 6.28318 / fractures) - 3.14159 / fractures;
        float fractureLine = smoothstep(0.02, 0.0, abs(fractureAngle) * dist);
        fractureLine *= smoothstep(0.0, 0.3, dist) * smoothstep(1.5, 0.5, dist);
        col += uAltColor * fractureLine * midSpec * 1.5;

        // Glitch displacement on strong beats
        float glitchStrength = step(0.7, bassSpec);
        float glitchBand = step(0.95, fract(uv.y * 20.0 + time * 5.0));
        col = mix(col, col.grb * 1.5, glitchBand * glitchStrength * 0.6);

        // Bass pulse vignette
        float vig = 1.0 - dist * (0.4 - bassSpec * 0.15);
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- SODIUM ---

// HALITE — "Cubic Lattice": Nested salt crystal geometry with internal refraction planes.
shaderRegistry.registerPhase('halitePhase', {
  functions: `
    float haliteCubeSDF(vec3 p, float size) {
      vec3 q = abs(p) - vec3(size);
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }
    float halitePlane(float coord, float spacing) {
      return smoothstep(0.02, 0.0, abs(fract(coord / spacing + 0.5) - 0.5) * spacing);
    }
  `,
  main: `
    if (uEffects[${getIdx('halitePhase')}] > 0.01) {
        vec3 pos = vPos * 2.0;
        float time = uTime * 0.3;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.45, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float bassTrail = sampleAudioHistory(0.1, 0.3).r;

        vec3 col = vec3(0.0);

        // Nested cubic shells — three scales
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float size = 0.4 + fi * 0.35 + bassSpec * 0.1;

          // Rotate each shell differently
          float a = time * (0.3 - fi * 0.1);
          float ca = cos(a); float sa = sin(a);
          vec3 rp = vec3(pos.x * ca - pos.z * sa, pos.y, pos.x * sa + pos.z * ca);

          float cube = haliteCubeSDF(rp, size);
          float cubeEdge = smoothstep(0.04, 0.0, abs(cube));

          // Each shell driven by different spectral band
          float shellSpec = sampleAudioHistory(fi * 0.3 + 0.1, 0.0).r;
          vec3 shellCol = mix(uColor, uAltColor, fi / 3.0);
          col += shellCol * cubeEdge * (0.8 + shellSpec);
        }

        // Internal lattice refraction planes
        float planeX = halitePlane(pos.x + sin(time * 0.5) * 0.1, 0.4);
        float planeY = halitePlane(pos.y + cos(time * 0.4) * 0.1, 0.4);
        float planeZ = halitePlane(pos.z + sin(time * 0.3) * 0.1, 0.4);
        float lattice = max(planeX, max(planeY, planeZ));

        // Lattice color shifts with spectral data
        vec3 latticeCol = mix(uColor, uAltColor, midSpec) * 0.5;
        col += latticeCol * lattice * (0.5 + trebleSpec);

        // Crystal growth points — bright nodes at lattice intersections
        float nodeX = step(0.85, fract(pos.x / 0.4 + 0.5));
        float nodeY = step(0.85, fract(pos.y / 0.4 + 0.5));
        float nodeZ = step(0.85, fract(pos.z / 0.4 + 0.5));
        float nodes = nodeX * nodeY + nodeY * nodeZ + nodeX * nodeZ;
        float nodeSpec = sampleAudioHistory(fract(length(pos) * 0.3), 0.0).r;
        col += uAltColor * nodes * nodeSpec * 0.8;

        // Internal glow — spectral history creates depth
        float interiorGlow = exp(-length(pos) * 0.8) * bassTrail;
        col += uColor * interiorGlow * 0.4;

        finalColor = mix(finalColor, col, uEffects[${getIdx('halitePhase')}]);
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// BRINE — "Liquid Conductivity": Caustic networks with conductive pathways.
shaderRegistry.registerPhase('brinePhase', {
  functions: `
    float brineCaustic(vec2 p, float time) {
      float c = 0.0;
      // Layered caustic interference
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec2 wp = p * (2.0 + fi);
        wp += vec2(sin(time * 0.3 + fi), cos(time * 0.4 - fi)) * 0.5;
        float wave1 = sin(wp.x + sin(wp.y + time));
        float wave2 = sin(wp.y + sin(wp.x - time * 0.7));
        c += abs(wave1 + wave2) * 0.3;
      }
      return c;
    }
  `,
  main: `
    if (uEffects[${getIdx('brinePhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.5;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float midTrail = sampleAudioHistory(0.5, 0.25).r;

        // Caustic network
        float caustic = brineCaustic(uv * 2.0, time);
        float causticBright = smoothstep(0.3, 1.2, caustic);

        // Conductive pathways — brighter caustic lines where energy flows
        float conductivity = brineCaustic(uv * 3.0 + 0.5, time * 1.3);
        float pathway = smoothstep(0.8, 1.5, conductivity) * midSpec * 2.0;

        // Base viscous liquid color
        vec3 col = uColor * 0.15;

        // Caustic light patterns
        col += mix(uColor, uAltColor, causticBright) * causticBright * 0.6;

        // Conductive glow
        col += uAltColor * pathway * (1.0 + bassSpec);

        // Surface tension ripples from spectral data
        float rippleBin = fract((atan(uv.y, uv.x) + 3.14159) / 6.28318);
        float rippleSpec = sampleAudioHistory(rippleBin, 0.0).r;
        float ripple = sin(length(uv) * 15.0 - time * 3.0) * rippleSpec;
        col += uColor * smoothstep(0.5, 1.0, ripple) * 0.4;

        // Deep layer — spectral trail creates depth
        float deepCaustic = brineCaustic(uv * 1.5 - 0.3, time * 0.5);
        col += uColor * deepCaustic * midTrail * 0.2;

        // Ionic shimmer on treble
        float shimmer = fract(sin(dot(uv * 30.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += vec3(1.0) * step(0.98, shimmer) * trebleSpec * 0.5;

        float vig = 1.0 - length(uv) * 0.3;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- POTASSIUM ---

// SYNAPSE — "Neural Branching": Propagating signal flashes along branching pathways.
shaderRegistry.registerPhase('synapsePhase', {
  functions: `
    float synapseHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float synapseDendrite(vec2 uv, vec2 origin, float angle, float time, float len) {
      // Line segment SDF from origin along angle
      vec2 dir = vec2(cos(angle), sin(angle));
      vec2 d = uv - origin;
      float t = clamp(dot(d, dir), 0.0, len);
      float dist = length(d - dir * t);
      return dist;
    }
  `,
  main: `
    if (uEffects[${getIdx('synapsePhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.45, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;

        vec3 col = uColor * 0.04;

        // Neural nodes — soma positions
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float nodeHash = synapseHash(vec2(fi, fi * 2.3));
          vec2 nodePos = vec2(
            sin(time * 0.2 + fi * 1.5) * 0.7,
            cos(time * 0.15 + fi * 2.1) * 0.6
          );

          // Soma glow
          float somaDist = length(uv - nodePos);
          float somaGlow = 0.03 / (somaDist + 0.01);
          float nodeSpec = sampleAudioHistory(fi / 6.0, 0.0).r;
          col += uAltColor * somaGlow * (0.3 + nodeSpec);

          // Dendrite branches from each node
          for (int j = 0; j < 4; j++) {
            float fj = float(j);
            float branchAngle = fj * 1.57 + fi * 0.8 + sin(time * 0.3 + fi) * 0.3;
            float branchLen = 0.4 + nodeSpec * 0.3;
            float dend = synapseDendrite(uv, nodePos, branchAngle, time, branchLen);
            float dendGlow = 0.008 / (dend + 0.003);

            // Signal propagation — travelling pulse along dendrite
            float signalPhase = fract(time * 1.5 + fi * 0.3 + fj * 0.15);
            float signalPos = signalPhase * branchLen;
            vec2 signalPoint = nodePos + vec2(cos(branchAngle), sin(branchAngle)) * signalPos;
            float signalDist = length(uv - signalPoint);
            float signal = 0.02 / (signalDist + 0.005);
            signal *= trebleSpec * 2.0;

            vec3 dendCol = mix(uColor, uAltColor, fj / 4.0);
            col += dendCol * dendGlow * 0.3;
            col += vec3(1.0, 0.9, 0.8) * signal * 0.5;
          }
        }

        // Background synaptic noise — low-level activity
        float noiseGrid = fract(sin(dot(floor(uv * 20.0), vec2(12.9898, 78.233))) * 43758.5453);
        float bgFire = step(0.985, noiseGrid) * midSpec;
        col += uAltColor * bgFire * 0.8;

        float vig = 1.0 - length(uv) * 0.25;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// BREATH — "Topological Expansion": Surface that inhales and exhales,
// normals shift creating an inside-out iridescent pulsation.
shaderRegistry.registerPhase('breathPhase', {
  main: `
    if (uEffects[${getIdx('breathPhase')}] > 0.01) {
        vec3 pos = vPos;
        vec3 n = normalize(vNormal);
        float time = uTime;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.8, 0.0).r;
        float bassTrail = sampleAudioHistory(0.1, 0.4).r;

        // Breathing cycle — compound rhythm
        float breath1 = sin(time * 1.2) * 0.5 + 0.5;
        float breath2 = sin(time * 0.7 + 1.0) * 0.3 + 0.5;
        float breath = breath1 * breath2;
        breath = breath * (0.7 + bassSpec * 0.6);

        // Normal-based iridescence — shifts with breathing phase
        float nDotV = dot(n, vec3(0.0, 0.0, 1.0));
        float fresnel = pow(1.0 - abs(nDotV), 2.0 + breath * 2.0);

        // Spectral dispersion on the surface
        float phase = nDotV * 6.28 + time * 0.5 + breath * 3.14;
        vec3 iri = vec3(
          sin(phase) * 0.5 + 0.5,
          sin(phase + 2.09) * 0.5 + 0.5,
          sin(phase + 4.18) * 0.5 + 0.5
        );

        // Base color modulated by breathing
        vec3 col = mix(uColor * 0.3, uAltColor, breath);

        // Iridescent surface tension
        col = mix(col, iri, fresnel * 0.6);

        // Subsurface glow — visible during inhale (surface stretches thin)
        float subsurface = exp(-length(pos) * 1.5) * (1.0 - breath) * 1.5;
        col += uAltColor * subsurface;

        // Spectral veins across surface — visible during expansion
        float veinAngle = atan(pos.y, pos.x);
        float veinPattern = sin(veinAngle * 8.0 + pos.z * 5.0 + time) * sin(length(pos.xy) * 10.0 - time * 2.0);
        float veins = smoothstep(0.7, 1.0, veinPattern) * breath;
        float veinSpec = sampleAudioHistory(fract(veinAngle / 6.28 + 0.5), 0.0).r;
        col += uAltColor * veins * veinSpec * 0.8;

        // Exhale particles — treble sparkle at surface
        float sparkle = fract(sin(dot(vUv * 50.0, vec2(12.9898, 78.233))) * 43758.5453);
        sparkle = step(0.97, sparkle) * (1.0 - breath) * trebleSpec;
        col += vec3(1.0) * sparkle * 0.6;

        // Depth glow from spectral trail
        col += uColor * bassTrail * 0.2 * exp(-length(pos) * 2.0);

        finalColor = mix(finalColor, col, uEffects[${getIdx('breathPhase')}]);
        alpha = mix(alpha, 0.7 + breath * 0.3, uEffects[${getIdx('breathPhase')}]);
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- RUBIDIUM ---

// DIFFRACT — "Spectral Dispersion": Light enters, splits into components that
// separate spatially with angle-dependent dispersion.
shaderRegistry.registerPhase('diffractPhase', {
  functions: `
    float prismGlow(float d, float w) {
      return w / (abs(d) + w * 0.4);
    }
  `,
  main: `
    if (uEffects[${getIdx('diffractPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.4;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;

        vec3 col = vec3(0.0);

        // Incident beam from upper-left
        vec2 beamDir = normalize(vec2(1.0, -0.5));
        float beamDist = abs(dot(uv - vec2(-0.8, 0.5), vec2(-beamDir.y, beamDir.x)));
        float beam = smoothstep(0.04, 0.0, beamDist) * smoothstep(0.0, -0.2, dot(uv, beamDir) - 0.3);
        col += vec3(0.9, 0.9, 1.0) * beam * (0.8 + midSpec);

        // Prism triangle
        vec2 prismCenter = vec2(-0.1, 0.0);
        vec2 pp = uv - prismCenter;
        float triSide = 0.4 + bassSpec * 0.1;
        float tri = max(abs(pp.x) - triSide * 0.58, pp.y * 0.5 + pp.x * 0.866 - triSide * 0.5);
        tri = max(tri, -pp.y - triSide * 0.4);
        float triEdge = smoothstep(0.03, 0.0, abs(tri));
        float triFill = smoothstep(0.03, -0.02, tri);
        col += uColor * triEdge * 1.5;
        col += uColor * triFill * 0.08;

        // Dispersed spectral rays — 7 rainbow components
        for (int i = 0; i < 7; i++) {
          float fi = float(i);
          float hue = fi / 7.0;
          float dispAngle = -0.35 + fi * 0.1 + sin(time + fi) * 0.02;
          vec2 rayDir = vec2(cos(dispAngle), sin(dispAngle));
          vec2 rayOrigin = prismCenter + vec2(0.3, 0.0);

          // Ray distance
          vec2 toP = uv - rayOrigin;
          float alongRay = dot(toP, rayDir);
          float perpDist = abs(dot(toP, vec2(-rayDir.y, rayDir.x)));

          float ray = smoothstep(0.025 + trebleSpec * 0.01, 0.0, perpDist);
          ray *= smoothstep(0.0, 0.15, alongRay); // Start at prism exit
          ray *= smoothstep(2.0, 0.5, alongRay); // Fade at distance

          // Spectral audio per wavelength
          float raySpec = sampleAudioHistory(hue, 0.0).r;
          ray *= (0.6 + raySpec * 1.5);

          // Rainbow color
          vec3 rayCol = vec3(
            sin(hue * 6.28 + 0.0) * 0.5 + 0.5,
            sin(hue * 6.28 + 2.09) * 0.5 + 0.5,
            sin(hue * 6.28 + 4.18) * 0.5 + 0.5
          );
          col += rayCol * ray * 0.7;
        }

        // Internal reflections — faint secondary dispersion
        float reflect = sin(uv.y * 30.0 + time * 2.0) * triFill * trebleSpec;
        col += uAltColor * smoothstep(0.5, 1.0, reflect) * 0.2;

        float vig = 1.0 - length(uv) * 0.25;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// MOIRE — "Interference Pattern": Multiple rotated grids creating true
// moiré beat patterns that shift with audio.
shaderRegistry.registerPhase('moirePhase', {
  main: `
    if (uEffects[${getIdx('moirePhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.2;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;

        vec3 col = vec3(0.0);
        float freq = 40.0 + midSpec * 15.0;

        // Layer 1: Base grid
        float grid1 = sin(uv.x * freq) * sin(uv.y * freq);

        // Layer 2: Slightly rotated grid — rotation driven by bass
        float angle2 = 0.05 + bassSpec * 0.08 + time * 0.1;
        float c2 = cos(angle2); float s2 = sin(angle2);
        vec2 ruv2 = vec2(uv.x * c2 - uv.y * s2, uv.x * s2 + uv.y * c2);
        float grid2 = sin(ruv2.x * freq) * sin(ruv2.y * freq);

        // Layer 3: Different rotation — treble modulated
        float angle3 = -0.07 - trebleSpec * 0.06 + time * 0.15;
        float c3 = cos(angle3); float s3 = sin(angle3);
        vec2 ruv3 = vec2(uv.x * c3 - uv.y * s3, uv.x * s3 + uv.y * c3);
        float grid3 = sin(ruv3.x * freq * 1.1) * sin(ruv3.y * freq * 1.1);

        // Interference — multiply grids to get moiré
        float moire12 = grid1 * grid2;
        float moire13 = grid1 * grid3;
        float moire23 = grid2 * grid3;

        // Color each interference pattern
        col += uColor * smoothstep(-0.3, 0.3, moire12) * 0.5;
        col += uAltColor * smoothstep(-0.3, 0.3, moire13) * 0.4;
        col += mix(uColor, uAltColor, 0.5) * smoothstep(-0.3, 0.3, moire23) * 0.3;

        // Concentric moiré — radial version
        float r = length(uv);
        float radial1 = sin(r * freq * 0.5);
        float radial2 = sin(r * freq * 0.5 + bassSpec * 2.0);
        float radialMoire = radial1 * radial2;
        col += uAltColor * smoothstep(-0.2, 0.2, radialMoire) * 0.25;

        // Spectral shimmer at interference nodes
        float nodeIntensity = abs(moire12) * abs(moire13);
        float nodeSpec = sampleAudioHistory(fract(r * 0.5), 0.0).r;
        col += vec3(1.0) * smoothstep(0.4, 0.8, nodeIntensity) * nodeSpec * 0.3;

        float vig = 1.0 - length(uv) * 0.3;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- CAESIUM ---

// CHRONOS — "Temporal Precision": Concentric precision rings like an atomic clock,
// with temporal echoes and time-slice artifacts.
shaderRegistry.registerPhase('chronosPhase', {
  functions: `
    float chronosRing(float r, float target, float width) {
      return smoothstep(width, 0.0, abs(r - target));
    }
  `,
  main: `
    if (uEffects[${getIdx('chronosPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.9, 0.0).r;

        float r = length(uv);
        float angle = atan(uv.y, uv.x);

        vec3 col = uColor * 0.03;

        // Precision rings — like clock indices
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float ringRadius = 0.15 + fi * 0.2;
          float ringWidth = 0.012 + trebleSpec * 0.005;

          float ring = chronosRing(r, ringRadius, ringWidth);

          // Each ring ticks at different speed — frequency harmonics
          float tickSpeed = 1.0 + fi * 0.5;
          float tickAngle = mod(angle + time * tickSpeed, 6.28318);

          // Tick marks on each ring
          float ticks = 12.0 + fi * 12.0;
          float tickMark = smoothstep(0.03, 0.0, abs(mod(tickAngle, 6.28318 / ticks) - 3.14159 / ticks));

          float ringSpec = sampleAudioHistory(fi * 0.18 + 0.1, 0.0).r;
          vec3 ringCol = mix(uColor, uAltColor, fi / 5.0);
          col += ringCol * ring * (0.6 + ringSpec);
          col += uAltColor * ring * tickMark * (0.5 + ringSpec * 0.5);
        }

        // Sweep hand — angular marker
        float sweepAngle = time * 2.0;
        float sweep = smoothstep(0.015, 0.0, abs(mod(angle - sweepAngle + 3.14159, 6.28318) - 3.14159));
        sweep *= smoothstep(0.0, 0.1, r) * smoothstep(1.0, 0.3, r);
        col += uAltColor * sweep * 1.5 * (1.0 + bassSpec);

        // Temporal echoes — ghost images of past sweep positions
        for (int e = 1; e <= 3; e++) {
          float fe = float(e);
          float echoAngle = time * 2.0 - fe * 0.3;
          float echo = smoothstep(0.02, 0.0, abs(mod(angle - echoAngle + 3.14159, 6.28318) - 3.14159));
          echo *= smoothstep(0.0, 0.1, r) * smoothstep(1.0, 0.3, r);
          float echoSpec = sampleAudioHistory(0.5, fe * 0.15).r;
          col += uColor * echo * (0.4 - fe * 0.1) * (0.5 + echoSpec);
        }

        // Central oscillator dot
        float center = 0.015 / (r + 0.005);
        col += mix(uColor, uAltColor, sin(time * 5.0) * 0.5 + 0.5) * center * 0.3;

        // Sub-second pulse — entire field breathes
        float subSecond = fract(time);
        float pulse = exp(-subSecond * 5.0) * midSpec;
        col += uAltColor * pulse * 0.15;

        float vig = 1.0 - r * 0.4;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// MERCURY — "Liquid Mirror": Simulated environment-mapped liquid metal
// with distorted reflections and surface tension pooling.
shaderRegistry.registerPhase('mercuryPhase', {
  functions: `
    float mercuryNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
  `,
  main: `
    if (uEffects[${getIdx('mercuryPhase')}] > 0.01) {
        vec3 pos = vPos;
        vec3 n = normalize(vNormal);
        float time = uTime * 0.5;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float bassTrail = sampleAudioHistory(0.1, 0.3).r;

        // Distorted reflection vector
        vec3 viewDir = normalize(vec3(0.0, 0.0, 1.0));
        float perturbAmt = 0.3 + bassSpec * 0.2;
        vec3 perturbedN = normalize(n + vec3(
          sin(pos.x * 5.0 + time * 2.0) * perturbAmt,
          sin(pos.y * 5.0 - time * 1.5) * perturbAmt,
          cos(pos.z * 5.0 + time) * perturbAmt * 0.5
        ));
        vec3 refl = reflect(-viewDir, perturbedN);

        // Fake environment map — layered gradient bands
        float envAngle = atan(refl.y, refl.x);
        float envDist = length(refl.xy);
        float env1 = sin(envAngle * 3.0 + time) * 0.5 + 0.5;
        float env2 = sin(envDist * 8.0 - time * 2.0) * 0.5 + 0.5;
        float env3 = mercuryNoise(refl.xy * 3.0 + time * 0.3);

        // Chrome-like reflection color
        vec3 reflCol = mix(vec3(0.7, 0.7, 0.75), vec3(0.95, 0.95, 1.0), env1);
        reflCol = mix(reflCol, uColor, env2 * 0.3);
        reflCol += uAltColor * env3 * 0.2;

        // Fresnel — stronger reflection at glancing angles
        float nDotV = max(0.0, dot(n, viewDir));
        float fresnel = pow(1.0 - nDotV, 4.0);

        vec3 col = mix(uColor * 0.1, reflCol, 0.7 + fresnel * 0.3);

        // Surface tension — pooling effect at concavities
        float concavity = 1.0 - abs(nDotV);
        float pool = smoothstep(0.6, 0.9, concavity);
        col = mix(col, uAltColor * 1.2, pool * 0.4 * midSpec);

        // Spectral-reactive highlights — different frequencies create different highlights
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float specBin = fi * 0.3 + 0.1;
          float spec = sampleAudioHistory(specBin, 0.0).r;
          float highlight = pow(max(0.0, dot(perturbedN, normalize(vec3(sin(fi * 2.0), cos(fi * 2.0), 1.0)))), 20.0);
          col += mix(uColor, uAltColor, fi / 3.0) * highlight * spec * 0.8;
        }

        // Mercury drip — vertical streaks
        float drip = sin(pos.x * 10.0 + time) * 0.5 + 0.5;
        drip *= smoothstep(0.0, -1.0, pos.y);
        col += vec3(0.9) * drip * bassTrail * 0.15;

        finalColor = mix(finalColor, col, uEffects[${getIdx('mercuryPhase')}]);
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// --- FRANCIUM ---

// ISLAND — "Stability Island": Nuclear physics concept — ordered region
// surrounded by chaotic decay, with sharp boundary between structure and noise.
shaderRegistry.registerPhase('islandPhase', {
  functions: `
    float islandNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
  `,
  main: `
    if (uEffects[${getIdx('islandPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime * 0.3;

        float bassSpec = sampleAudioHistory(0.1, 0.0).r;
        float midSpec = sampleAudioHistory(0.5, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;

        float r = length(uv);
        float angle = atan(uv.y, uv.x);

        // Stability boundary — warped circle
        float boundary = 0.5 + sin(angle * 5.0 + time) * 0.05 + bassSpec * 0.1;
        float isStable = smoothstep(boundary + 0.05, boundary - 0.05, r);

        vec3 col = vec3(0.0);

        // STABLE INTERIOR — ordered geometric lattice
        if (isStable > 0.01) {
          // Hexagonal grid
          vec2 hexUV = uv * 8.0;
          vec2 hexCell = floor(hexUV);
          vec2 hexFrac = fract(hexUV) - 0.5;
          float hexDist = length(hexFrac);
          float hex = smoothstep(0.35, 0.3, hexDist);

          float cellSpec = sampleAudioHistory(fract(dot(hexCell, vec2(0.1, 0.15))), 0.0).r;
          vec3 stableCol = uColor * (0.4 + hex * 0.6);
          stableCol += uAltColor * cellSpec * hex * 0.4;

          // Ordered rings inside
          float innerRing = sin(r * 30.0 - time * 2.0) * 0.5 + 0.5;
          stableCol += uColor * smoothstep(0.7, 1.0, innerRing) * 0.2;

          col += stableCol * isStable;
        }

        // CHAOTIC EXTERIOR — nuclear decay noise
        float chaos = 1.0 - isStable;
        if (chaos > 0.01) {
          float n1 = islandNoise(uv * 10.0 + time * 2.0);
          float n2 = islandNoise(uv * 20.0 - time * 3.0);
          float n3 = islandNoise(uv * 5.0 + time);
          float decayNoise = n1 * n2 + n3 * 0.3;

          vec3 chaosCol = uAltColor * 0.1 * decayNoise;

          // Decay sparks
          float spark = step(0.97, n1) * trebleSpec;
          chaosCol += vec3(1.0, 0.6, 0.2) * spark * 1.5;

          // Alpha particle trails
          float trailAngle = mod(angle + time * 0.5, 0.5) - 0.25;
          float trail = smoothstep(0.02, 0.0, abs(trailAngle)) * smoothstep(boundary, boundary + 0.8, r);
          chaosCol += uColor * trail * midSpec * 0.5;

          col += chaosCol * chaos;
        }

        // Boundary glow — the edge of stability
        float edgeGlow = 0.02 / (abs(r - boundary) + 0.005);
        float edgeSpec = sampleAudioHistory(fract(angle / 6.28), 0.0).r;
        col += mix(uColor, uAltColor, 0.5) * edgeGlow * 0.15 * (1.0 + edgeSpec);

        float vig = 1.0 - r * 0.3;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});

// NUCLEUS — "Radiation Center": Dense core with alpha trails,
// Cherenkov rings, exponential falloff, and random decay events.
shaderRegistry.registerPhase('nucleusPhase', {
  functions: `
    float nucleusHash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
  `,
  main: `
    if (uEffects[${getIdx('nucleusPhase')}] > 0.01) {
        vec2 uv = (vUv - 0.5) * 2.0;
        uv.x *= uResolution.x / uResolution.y;
        float time = uTime;

        float bassSpec = sampleAudioHistory(0.08, 0.0).r;
        float midSpec = sampleAudioHistory(0.4, 0.0).r;
        float trebleSpec = sampleAudioHistory(0.85, 0.0).r;
        float bassTrail = sampleAudioHistory(0.08, 0.4).r;

        float r = length(uv);
        float angle = atan(uv.y, uv.x);

        vec3 col = vec3(0.0);

        // Dense core — exponential glow
        float core = exp(-r * 6.0);
        float coreSpec = bassSpec + midSpec * 0.5;
        col += uAltColor * core * 2.5 * (0.5 + coreSpec);

        // Core internal structure — overlapping density shells
        float shell1 = sin(r * 40.0 - time * 4.0) * exp(-r * 3.0);
        float shell2 = sin(r * 25.0 + time * 3.0) * exp(-r * 2.0);
        col += uColor * smoothstep(0.3, 1.0, shell1) * 0.5;
        col += uAltColor * smoothstep(0.3, 1.0, shell2) * 0.3;

        // Cherenkov radiation rings — blue-shifted expanding rings
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float ringTime = fract(time * 0.6 - fi * 0.33);
          float ringR = ringTime * 1.2;
          float ringFade = (1.0 - ringTime) * (1.0 - ringTime);
          float ring = smoothstep(0.03, 0.0, abs(r - ringR));
          float cherenkovSpec = sampleAudioHistory(0.3 + fi * 0.2, ringTime * 0.2).r;
          // Cherenkov blue with spectral variation
          vec3 cherenkov = vec3(0.3, 0.5, 1.0) * (1.0 + cherenkovSpec);
          col += cherenkov * ring * ringFade * 0.8;
        }

        // Alpha particle trails — radial streaks from random decay events
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float decayTime = fract(time * 0.4 + fi * 0.2);
          float decayAngle = nucleusHash(vec2(fi, floor(time * 0.4 + fi * 0.2))) * 6.28318;
          float angleDiff = mod(angle - decayAngle + 3.14159, 6.28318) - 3.14159;
          float trail = smoothstep(0.04, 0.0, abs(angleDiff));
          trail *= smoothstep(0.0, 0.1, r) * smoothstep(decayTime * 1.5, 0.1, r);
          trail *= (1.0 - decayTime);
          float trailSpec = sampleAudioHistory(fract(fi * 0.2), decayTime * 0.3).r;
          col += mix(uAltColor, vec3(1.0, 0.8, 0.3), 0.5) * trail * (0.5 + trailSpec) * 0.6;
        }

        // Neutron sparkle — random high-energy events
        float sparkleGrid = nucleusHash(floor(uv * 30.0 + time * 5.0));
        float sparkle = step(0.992, sparkleGrid) * exp(-r * 2.0) * trebleSpec * 3.0;
        col += vec3(1.0) * sparkle;

        // Bass reactive core pulse
        float bassPulse = exp(-r * 8.0) * bassTrail * 1.5;
        col += uAltColor * bassPulse;

        float vig = 1.0 - r * 0.35;
        col *= smoothstep(0.0, 1.0, vig);

        finalColor = col;
        alpha = 1.0;
    }
  `,
  defines: ['HAS_CUSTOM_PHASE']
});
