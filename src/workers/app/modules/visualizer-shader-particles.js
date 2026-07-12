// ==========================================
// EVZ - Particle Shaders
// Version: 3.0 | GLSL for point sprite rendering and behaviors
// ==========================================

export const particleVertexShader = `
        uniform float uTime; uniform float uBass; uniform float uTreble; uniform float uMode;
        uniform sampler2D uParticleAtlas;
        uniform vec3 uMeshPosition; uniform vec3 uMeshRotation; uniform float uMeshScale;
        uniform float uFlockingStrength; uniform float uAttractionStrength;
        uniform float uSeparationRadius; uniform float uAlignmentRadius; uniform float uCohesionRadius;
        uniform float uAudioReactivity; uniform float uParticleIntelligence;

        attribute float pIndex;
        attribute vec3 velocity;
        attribute vec3 target;
        attribute vec4 properties;

        varying float vAlpha;

        void main() {
          vec2 atlasUV = vec2((pIndex + 0.5) / PARTICLE_COUNT, (uMode + 0.5) / 28.0);
          vec4 shapeData = texture2D(uParticleAtlas, atlasUV);
          vec3 basePos = shapeData.xyz;
          float rnd = shapeData.w;
          vec3 pos = position;

          if (uParticleIntelligence > 0.01) {
            vec3 steer = vec3(0.0);
            vec3 separation = vec3(0.0); int sCount = 0;
            for(float i = 0.0; i < 20.0; i++) {
              if (i == pIndex) continue;
              vec3 oPos = texture2D(uParticleAtlas, vec2((i+0.5)/PARTICLE_COUNT, (uMode+0.5)/28.0)).xyz;
              float d = distance(pos, oPos);
              if (d < uSeparationRadius && d > 0.001) { separation += normalize(pos - oPos) / d; sCount++; }
            }
            if (sCount > 0) steer += (separation / float(sCount)) * 2.0;
            vec3 toMesh = uMeshPosition - pos;
            if (length(toMesh) > 0.1) steer += normalize(toMesh) * uAttractionStrength * (1.0 + uBass * uAudioReactivity);
            pos += (velocity + (steer / properties.x) * 0.02) * uFlockingStrength * uParticleIntelligence;
            pos = mod(pos + 6.0, 12.0) - 6.0;
          }

          float t = uTime * 0.5;
          if(uMode < 0.5) { float a = t*0.2 + length(pos.xy)*0.2; pos.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * pos.xy; pos.z += sin(t + pos.x)*0.5; }
          else if(uMode < 1.5) { pos.z = mod(pos.z + t*8.0 + 6.0, 12.0)-6.0; pos.xy *= 1.0 + (pos.z * 0.05); }
          else if(uMode < 2.5) { pos.y = mod(pos.y - t*4.0 + 6.0, 12.0)-6.0; pos.x += sin(t*5.0 + pos.y)*0.1; }
          else if(uMode < 3.5) { pos = normalize(pos) * (length(pos) + sin(t*3.0 + length(pos))*0.5 + uBass*0.5); }

          pos = mod(pos + 6.0, 12.0) - 6.0;
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = (40.0 + uBass * 30.0) * (1.0 / -mvPos.z);
          vAlpha = smoothstep(6.5, 3.5, abs(pos.z));
        }
      `;

export const particleFragmentShader = `
        uniform vec3 uColor; uniform float uMode; varying float vAlpha;
        void main() {
          vec2 coord = gl_PointCoord - vec2(0.5);
          float dist = length(coord);
          if (dist > 0.5) discard;
          gl_FragColor = vec4(uColor, vAlpha * pow(1.0 - dist * 2.0, 2.0));
        }
      `;
