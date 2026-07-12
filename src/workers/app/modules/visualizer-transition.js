// ==========================================
// EVZ - Transition
// Version: 3.0 | Double-buffered compositor for smooth phase blending
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { detectDeviceTier } from './visualizer-utils.js';

export class TransitionManager {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    
    // Performance Optimization: Use reduced-resolution buffers on the weakest devices
    // only. This reduces fill-rate during the 5s transition overlap, but it also makes
    // the buffered (transition) path render at a different resolution than the direct
    // path — thin bright lines get upscaled and bloom, then snap crisp when rendering
    // returns to direct-to-canvas. That snap was visible on all mobile/tablets because
    // they detect as 'medium'. Keep full native resolution everywhere except 'low' tier
    // (and even there use a mild 0.85 to minimise the resolution mismatch).
    this.deviceTier = detectDeviceTier();
    this.bufferScale = (this.deviceTier === 'low') ? 0.85 : 1.0;
    
    const bufferWidth = Math.floor(width * this.bufferScale);
    const bufferHeight = Math.floor(height * this.bufferScale);

    // Create two buffers for double-buffering
    // Use FloatType if HDR is needed, but UnsignedByte is faster for mobile
    const params = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      stencilBuffer: false,
      depthBuffer: true,
      samples: 0 // No MSAA on targets for performance, relying on internal antialias or post-AA if needed
    };

    this.bufferA = new THREE.WebGLRenderTarget(bufferWidth, bufferHeight, params);
    this.bufferB = new THREE.WebGLRenderTarget(bufferWidth, bufferHeight, params);

    // Match the canvas output color space so the scene→RT→quad round-trip is
    // brightness-neutral. Without this, rendering to the default (linear) target
    // and blitting via the quad does not encode/decode the same way as rendering
    // straight to the sRGB canvas — making the buffered (transition) path appear
    // brighter/bloomed than the direct path, then snap back when it returns to direct.
    this.bufferA.texture.colorSpace = THREE.SRGBColorSpace;
    this.bufferB.texture.colorSpace = THREE.SRGBColorSpace;
    
    // Full screen quad for mixing
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.geometry = new THREE.PlaneGeometry(2, 2);
    
    this.uniforms = {
      tDiffuse1: { value: null },
      tDiffuse2: { value: null },
      mixRatio: { value: 0.0 },
      mode: { value: 0 }, // 0: Crossfade, 1: Luminous Wipe, 2: Noise Dissolve
      uTime: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(width, height) }
    };
    
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: this.getFragmentShader(),
      depthTest: false,
      depthWrite: false
    });
    
    this.quad = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(this.quad);
  }
  
  getFragmentShader() {
    return `
      uniform sampler2D tDiffuse1;
      uniform sampler2D tDiffuse2;
      uniform float mixRatio;
      uniform int mode;
      uniform float uTime;
      uniform vec2 uResolution;
      
      varying vec2 vUv;
      
      // Simplex Noise (simplified)
      float rand(vec2 co){
        return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
      }

      // Voronoi helper
      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float voronoi(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float m = 8.0;
        for(int j=-1; j<=1; j++)
        for(int i=-1; i<=1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash2(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if(d < m) m = d;
        }
        return sqrt(m);
      }

      void main() {
        vec4 tex1 = texture2D(tDiffuse1, vUv);
        vec4 tex2 = texture2D(tDiffuse2, vUv);

        vec4 finalColor;

        if (mode == 0) {
          // Standard Crossfade
          finalColor = mix(tex1, tex2, mixRatio);
        } 
        else if (mode == 1) {
          // Luminous Wipe
          float gradient = vUv.x + vUv.y * 0.2;
          float prog = mixRatio * 1.5 - 0.25;
          finalColor = mix(tex2, tex1, step(prog, gradient));
        }
        else if (mode == 2) {
          // Noise Dissolve
          float noiseVal = rand(vUv * 10.0 + uTime * 0.1);
          float threshold = mixRatio * 1.2 - 0.1; // Expand range
          
          float mask = smoothstep(threshold - 0.1, threshold + 0.1, noiseVal);
          finalColor = mix(tex2, tex1, mask);
        }
        else if (mode == 3) {
          // Chromatic Spectral Melt
          float brightness = (tex2.r + tex2.g + tex2.b) / 3.0;
          float displace = brightness * mixRatio * 0.2;
          
          vec4 r1 = texture2D(tDiffuse1, vUv + vec2(displace, 0.0));
          vec4 g1 = texture2D(tDiffuse1, vUv);
          vec4 b1 = texture2D(tDiffuse1, vUv - vec2(displace, 0.0));
          
          vec4 r2 = texture2D(tDiffuse2, vUv - vec2(displace * (1.0-mixRatio), 0.0));
          vec4 g2 = texture2D(tDiffuse2, vUv);
          vec4 b2 = texture2D(tDiffuse2, vUv + vec2(displace * (1.0-mixRatio), 0.0));
          
          finalColor = mix(vec4(r1.r, g1.g, b1.b, 1.0), vec4(r2.r, g2.g, b2.b, 1.0), smoothstep(0.0, 1.0, mixRatio));
        }
        else if (mode == 4) {
          // Organic Reaction-Diffusion (Fake)
          float n1 = voronoi(vUv * 5.0);
          float n2 = voronoi(vUv * 10.0 + 1.234);
          float organic = smoothstep(0.2, 0.8, n1 * n2);
          
          float threshold = mixRatio * 1.4 - 0.2;
          float mask = smoothstep(threshold - 0.1, threshold + 0.1, organic);
          finalColor = mix(tex2, tex1, mask);
        }
        else if (mode == 5) {
          // Voronoi Shatter-Flip
          vec2 vUvScaled = vUv * 6.0;
          vec2 grid = floor(vUvScaled);
          float cellID = rand(grid);
          
          // Stagger the progress per cell
          float cellProgress = clamp((mixRatio - cellID * 0.4) / 0.6, 0.0, 1.0);
          
          // Flip effect
          vec2 uvOffset = vUv;
          if (cellProgress > 0.0 && cellProgress < 1.0) {
            uvOffset.x += sin(cellProgress * 3.14159) * 0.05 * (cellID - 0.5);
          }
          
          // Smooth transition within the cell
          float cellMask = smoothstep(0.4, 0.6, cellProgress);
          finalColor = mix(texture2D(tDiffuse1, uvOffset), texture2D(tDiffuse2, uvOffset), cellMask);
          
          // Cell borders
          float v = voronoi(vUvScaled);
          float border = smoothstep(0.0, 0.05, v);
          finalColor *= (0.9 + 0.1 * border);
        }
        else if (mode == 6) {
          // Radial Zoom Blur Reveal
          vec2 center = vec2(0.5);
          vec2 dir = vUv - center;
          float dist = length(dir);

          // Blur peaks at mid-transition then relaxes
          float blurStrength = sin(mixRatio * 3.14159) * 0.06;

          vec4 fromAccum = vec4(0.0);
          vec4 toAccum = vec4(0.0);

          const int SAMPLES = 8;
          for (int i = 0; i < SAMPLES; i++) {
            float t = float(i) / float(SAMPLES);
            float scale = 1.0 - blurStrength * t * dist * 2.0;
            vec2 sampleUV = clamp(dir * scale + center, 0.0, 1.0);
            fromAccum += texture2D(tDiffuse1, sampleUV);
            toAccum += texture2D(tDiffuse2, sampleUV);
          }
          fromAccum /= float(SAMPLES);
          toAccum /= float(SAMPLES);

          finalColor = mix(fromAccum, toAccum, smoothstep(0.25, 0.75, mixRatio));
        }
        else if (mode == 7) {
          // Swirl Distortion
          vec2 center = vec2(0.5);
          vec2 offset = vUv - center;
          float dist = length(offset);

          // Rotation peaks at midpoint, relaxes at ends
          float rotCurve = sin(mixRatio * 3.14159);

          // Stronger near center, falls off with distance
          float falloff = max(0.0, 1.0 - dist * 1.5);
          float theta = falloff * falloff * rotCurve * 4.0;

          float s = sin(theta);
          float c = cos(theta);
          vec2 rotated = vec2(
            dot(offset, vec2(c, -s)),
            dot(offset, vec2(s, c))
          );

          vec2 sampleUV = clamp(rotated + center, 0.0, 1.0);
          vec4 fromColor = texture2D(tDiffuse1, sampleUV);
          vec4 toColor = texture2D(tDiffuse2, sampleUV);

          finalColor = mix(fromColor, toColor, smoothstep(0.2, 0.8, mixRatio));
        }
        else if (mode == 8) {
          // Ripple Wave
          vec2 center = vec2(0.5);
          float dist = length(vUv - center);

          // Wave propagates outward as transition progresses
          float waveFront = mixRatio * 1.8;
          float waveIntensity = sin(mixRatio * 3.14159) * 0.03;

          // Concentric sine ripples behind the wave front
          float ripple = sin(dist * 30.0 - mixRatio * 12.0) * waveIntensity;
          ripple *= smoothstep(waveFront, waveFront - 0.3, dist); // Only behind wave front
          ripple *= smoothstep(0.0, 0.05, dist); // Calm at center

          vec2 rippleDir = normalize(vUv - center + 0.001);
          vec2 uvFrom = clamp(vUv + rippleDir * ripple, 0.0, 1.0);
          vec2 uvTo = clamp(vUv - rippleDir * ripple * 0.5, 0.0, 1.0);

          vec4 fromColor = texture2D(tDiffuse1, uvFrom);
          vec4 toColor = texture2D(tDiffuse2, uvTo);

          // Reveal follows the wave front radially
          float reveal = smoothstep(waveFront - 0.15, waveFront + 0.05, dist);
          finalColor = mix(toColor, fromColor, reveal);
        }
        else if (mode == 9) {
          // Cascade — Horizontal bands waterfall downward
          float numBands = 24.0;
          float bandIndex = floor(vUv.y * numBands);
          float bandNorm = bandIndex / numBands;

          // Each band transitions with a staggered delay (top first)
          float delay = (1.0 - bandNorm) * 0.5;
          float bandProgress = clamp((mixRatio - delay) / 0.5, 0.0, 1.0);
          bandProgress = smoothstep(0.0, 1.0, bandProgress);

          // Slide effect — band slides down slightly during transition
          float slide = sin(bandProgress * 3.14159) * 0.02;
          vec2 uvFrom = vec2(vUv.x, clamp(vUv.y + slide, 0.0, 1.0));
          vec2 uvTo = vec2(vUv.x, clamp(vUv.y - slide * 0.5, 0.0, 1.0));

          vec4 fromColor = texture2D(tDiffuse1, uvFrom);
          vec4 toColor = texture2D(tDiffuse2, uvTo);

          finalColor = mix(fromColor, toColor, bandProgress);
        }
        else if (mode == 10) {
          // Erode — Bright pixels dissolve first
          float luma1 = dot(tex1.rgb, vec3(0.299, 0.587, 0.114));

          // Bright areas transition earliest, dark areas last
          float threshold = mixRatio * 1.4 - 0.2;
          float mask = smoothstep(threshold - 0.12, threshold + 0.12, luma1);

          finalColor = mix(tex2, tex1, mask);
        }
        else if (mode == 11) {
          // Glitch — Digital slice displacement
          float sliceCount = 20.0;
          float sliceIndex = floor(vUv.y * sliceCount);
          float sliceHash = rand(vec2(sliceIndex, 1.0));

          // Glitch intensity peaks at mid-transition
          float intensity = sin(mixRatio * 3.14159);
          intensity *= intensity; // Sharper peak

          // Random horizontal displacement per slice
          float displaceAmount = (sliceHash - 0.5) * 0.15 * intensity;

          // Only some slices glitch (stochastic)
          float glitchActive = step(0.6, rand(vec2(sliceIndex, floor(uTime * 8.0))));
          displaceAmount *= glitchActive;

          vec2 uvDisplaced = vec2(clamp(vUv.x + displaceAmount, 0.0, 1.0), vUv.y);

          // RGB channel offset
          float rgbOffset = displaceAmount * 0.3;
          float r = texture2D(tDiffuse1, uvDisplaced + vec2(rgbOffset, 0.0)).r;
          float g = texture2D(tDiffuse1, uvDisplaced).g;
          float b = texture2D(tDiffuse1, uvDisplaced - vec2(rgbOffset, 0.0)).b;
          vec4 glitchedFrom = vec4(r, g, b, 1.0);

          float r2 = texture2D(tDiffuse2, uvDisplaced - vec2(rgbOffset, 0.0)).r;
          float g2 = texture2D(tDiffuse2, uvDisplaced).g;
          float b2 = texture2D(tDiffuse2, uvDisplaced + vec2(rgbOffset, 0.0)).b;
          vec4 glitchedTo = vec4(r2, g2, b2, 1.0);

          // Mix between glitched scenes
          finalColor = mix(glitchedFrom, glitchedTo, smoothstep(0.3, 0.7, mixRatio));
        }
        else if (mode == 12) {
          // Polychrome Glitch - Spectral color splitting + stochastic quantization
          float prog = smoothstep(0.0, 1.0, mixRatio);
          float intensity = sin(prog * 3.14159);
          
          float sliceCount = 30.0;
          float sliceIdx = floor(vUv.y * sliceCount);
          float sliceSeed = rand(vec2(sliceIdx, floor(uTime * 12.0)));
          
          float displace = (sliceSeed - 0.5) * 0.2 * intensity * step(0.7, sliceSeed);
          vec2 uvD = clamp(vUv + vec2(displace, 0.0), 0.0, 1.0);
          
          // Quantize UVs at peak
          if (intensity > 0.8 && rand(vec2(sliceIdx, floor(uTime * 5.0))) > 0.9) {
             uvD = floor(uvD * 20.0) / 20.0;
          }
          
          float chroma = intensity * 0.05;
          vec4 c1r = texture2D(tDiffuse1, clamp(uvD + vec2(chroma, 0.0), 0.0, 1.0));
          vec4 c1g = texture2D(tDiffuse1, uvD);
          vec4 c1b = texture2D(tDiffuse1, clamp(uvD - vec2(chroma, 0.0), 0.0, 1.0));
          
          vec4 c2r = texture2D(tDiffuse2, clamp(uvD - vec2(chroma * (1.0-prog), 0.0), 0.0, 1.0));
          vec4 c2g = texture2D(tDiffuse2, uvD);
          vec4 c2b = texture2D(tDiffuse2, clamp(uvD + vec2(chroma * (1.0-prog), 0.0), 0.0, 1.0));
          
          finalColor = mix(vec4(c1r.r, c1g.g, c1b.b, 1.0), vec4(c2r.r, c2g.g, c2b.b, 1.0), prog);
        }
        else if (mode == 13) {
          // Pixel Sort Melt - Columns melting into new scene
          float seed = rand(vec2(floor(vUv.x * 80.0), 1.0));
          float meltProg = clamp((mixRatio * 1.5) - (seed * 0.5), 0.0, 1.0);
          
          vec2 uvD = vUv;
          if (meltProg > 0.0) {
            float meltDist = pow(meltProg, 2.0) * 0.5;
            uvD.y = clamp(vUv.y - meltDist, 0.0, 1.0);
          }
          
          finalColor = mix(texture2D(tDiffuse1, uvD), texture2D(tDiffuse2, vUv), smoothstep(0.1, 0.9, meltProg));
        }
        else if (mode == 14) {
          // Quantum Disintegration - Dissolving into drifting pixels
          float n = rand(vUv * 500.0);
          float prog = mixRatio;
          
          vec2 drift = vec2(n - 0.5, rand(vUv) - 0.5) * prog * 0.1;
          float mask = smoothstep(prog - 0.1, prog + 0.1, n);
          
          vec4 c1 = texture2D(tDiffuse1, clamp(vUv + drift, 0.0, 1.0));
          vec4 c2 = texture2D(tDiffuse2, clamp(vUv - drift * (1.0-prog), 0.0, 1.0));
          
          finalColor = mix(c2, c1, mask);
        }
        else if (mode == 15) {
          // Shockwave — single blast ring with radial UV push
          vec2  aspect   = vec2(uResolution.x / uResolution.y, 1.0);
          float dist     = length((vUv - vec2(0.5)) * aspect);
          float ringR    = mixRatio * 1.4;
          float ringW    = 0.12;

          float proximity = max(0.0, 1.0 - abs(dist - ringR) / ringW);
          float push      = proximity * proximity * 0.07;
          vec2  pushDir   = normalize(vUv - vec2(0.5) + 0.001);

          vec4 c1 = texture2D(tDiffuse1, clamp(vUv + pushDir * push,       0.0, 1.0));
          vec4 c2 = texture2D(tDiffuse2, clamp(vUv - pushDir * push * 0.5, 0.0, 1.0));

          float reveal = smoothstep(ringR - ringW, ringR + ringW * 0.3, dist);
          finalColor   = mix(c1, c2, reveal);
        }
        else if (mode == 16) {
          // Datamosh — Sobel gradient of tex1 as motion vector to displace tex2
          vec2 texel = 1.0 / uResolution;
          float gx = texture2D(tDiffuse1, vUv + vec2(texel.x, 0.0)).r
                   - texture2D(tDiffuse1, vUv - vec2(texel.x, 0.0)).r;
          float gy = texture2D(tDiffuse1, vUv + vec2(0.0, texel.y)).r
                   - texture2D(tDiffuse1, vUv - vec2(0.0, texel.y)).r;

          float moshAmt = sin(mixRatio * 3.14159) * 0.14;
          vec2  uvMoshed = clamp(vUv + vec2(gx, gy) * moshAmt, 0.0, 1.0);

          finalColor = mix(tex1, texture2D(tDiffuse2, uvMoshed), smoothstep(0.15, 0.85, mixRatio));
        }
        else if (mode == 17) {
          // Interlace — CRT two-field scanline interleave with phosphor bleed
          float scanY = floor(vUv.y * uResolution.y);
          float field = mod(scanY, 2.0);

          float delay    = field * 0.2;
          float lineProg = smoothstep(0.0, 1.0,
                           clamp((mixRatio - delay) / (1.0 - delay), 0.0, 1.0));

          finalColor = mix(tex1, tex2, lineProg);

          // Phosphor bleed to adjacent line
          float bleedDir = (field > 0.5) ? -1.0 : 1.0;
          vec2  bleedUV  = clamp(vec2(vUv.x, vUv.y + bleedDir / uResolution.y), 0.0, 1.0);
          vec4  nBleed1  = texture2D(tDiffuse1, bleedUV);
          vec4  nBleed2  = texture2D(tDiffuse2, bleedUV);
          vec4  neighbor = mix(nBleed1, nBleed2, step(0.5, field));
          finalColor     = mix(finalColor, neighbor, 0.07);

          // CRT scanline dimming on odd field
          finalColor.rgb *= (field > 0.5 ? 0.88 : 1.0);
        }
        else if (mode == 18) {
          // Spiral — Archimedean spiral polar threshold
          vec2  d = vUv - vec2(0.5);
          float a = atan(d.y, d.x) / (2.0 * 3.14159) + 0.5;
          float r = length(d);

          float spiral    = mod(a + r * 1.5, 1.0);
          float threshold = mixRatio;
          float reveal    = smoothstep(threshold - 0.05, threshold + 0.05, spiral);
          finalColor      = mix(tex2, tex1, reveal);
        }
        else if (mode == 19) {
          // Scan — Gaussian scan-head sweeps top to bottom
          float scanPos  = mixRatio;
          float lineNorm = vUv.y;

          float reveal = step(scanPos, lineNorm);
          finalColor   = mix(tex1, tex2, reveal);
        }
        else {
           finalColor = mix(tex1, tex2, mixRatio);
        }

        gl_FragColor = finalColor;
      }
    `;
  }
  
  resize(width, height) {
    this.width = width;
    this.height = height;
    
    const bufferWidth = Math.floor(width * this.bufferScale);
    const bufferHeight = Math.floor(height * this.bufferScale);
    
    this.bufferA.setSize(bufferWidth, bufferHeight);
    this.bufferB.setSize(bufferWidth, bufferHeight);
    this.uniforms.uResolution.value.set(width, height);
  }
  
  // Render Scene A and Scene B to buffers, then blend to screen
  render(sceneA, sceneB, progress, mode = 0, time = 0) {
    // Optimization: If not transitioning, render Scene A directly to the screen
    // This bypasses the buffer system, restoring full native resolution 
    // and avoiding the fill-rate bottleneck of the composite quad.
    if (progress <= 0.001) {
      if (sceneA && sceneA.isReady) {
        this.renderer.setRenderTarget(null); // Direct to screen
        this.renderer.clear(true, true, true); // Prevent depth/stencil contamination from prior frames
        this.renderer.render(sceneA.scene, sceneA.camera);
      }
      return;
    }

    // 1. Render Scene A to Buffer A
    if (sceneA && sceneA.isReady) {
      sceneA.render(this.bufferA);
    }
    
    // 2. Render Scene B to Buffer B (only if transitioning)
    if (progress > 0 && sceneB && sceneB.isReady) {
      sceneB.render(this.bufferB);
    }
    
    // 3. Mix
    this.uniforms.tDiffuse1.value = this.bufferA.texture;
    // When sceneB is unavailable (post-transition fade), use bufferA for both
    // inputs so the blend is a self-blend — no stale frame artifacts, and
    // transition glow accents still fire against the current scene.
    this.uniforms.tDiffuse2.value = (sceneB && sceneB.isReady) ? this.bufferB.texture : this.bufferA.texture;
    this.uniforms.mixRatio.value = progress;
    this.uniforms.mode.value = mode;
    this.uniforms.uTime.value = time;
    
    this.renderer.setRenderTarget(null); // Back to screen
    this.renderer.render(this.scene, this.camera);
  }
  
  dispose() {
    if (this.quad) this.scene.remove(this.quad);
    this.bufferA.dispose();
    this.bufferB.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.renderer = null;
  }
}
