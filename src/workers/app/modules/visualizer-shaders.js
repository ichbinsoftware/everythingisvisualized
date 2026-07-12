// ==========================================
// EVZ - Shader Orchestrator
// Version: 4.0 | Generic assembly via self-registering shader chunks
// ==========================================

// Import registry + cache utilities
import { shaderRegistry, getShaderCacheKey, getCachedShader, setCachedShader, clearShaderCache } from './visualizer-shader-utils.js';

// Trigger self-registration of all shader modules
import './visualizer-shader-vertex.js';
import './visualizer-shader-fragment-core.js';
import './visualizer-shader-phases.js';

// Particle shaders are a separate system — pass through
import { particleVertexShader, particleFragmentShader } from './visualizer-shader-particles.js';

export { clearShaderCache, particleVertexShader, particleFragmentShader };

// Main shader generation function — zero effect names, fully generic
export function generateMainShaders(activeEffects) {
  const cacheKey = getShaderCacheKey(activeEffects);
  const cached = getCachedShader(cacheKey);
  if (cached) return cached;

  const reg = shaderRegistry;
  const vs = reg._structural.vertex;
  const fs = reg._structural.fragment;

  // Collect #defines from active phases
  const defines = new Set();
  for (const phase of reg._phases) {
    if (activeEffects.has(phase.key)) {
      for (const d of phase.defines) defines.add(d);
    }
  }

  // Assemble vertex chunks by slot order
  const vE = [];
  for (const slot of reg.getVertexSlots()) {
    for (const entry of (reg._vertex[slot] || [])) {
      if (entry.alwaysOn || activeEffects.has(entry.key)) vE.push(entry.glsl);
    }
  }

  // Assemble fragment chunks by slot order
  const fE = [];
  for (const slot of reg.getFragmentSlots()) {
    for (const entry of (reg._fragment[slot] || [])) {
      if (entry.alwaysOn || activeEffects.has(entry.key)) fE.push(entry.glsl);
    }
  }

  // Phase functions → prepend to header, phase mains → append to effects
  let fHeader = fs.header;
  for (const phase of reg._phases) {
    if (activeEffects.has(phase.key)) {
      if (phase.functions) fHeader += '\n' + phase.functions + '\n';
      fE.push(phase.main);
    }
  }

  const result = {
    vertexShader: [
      ...[...defines].map(d => `#define ${d}\n`),
      vs.header, vs.mainStart, ...vE, vs.mainEnd
    ].join('\n'),
    fragmentShader: [fHeader, fs.mainStart, ...fE, fs.postFinal].join('\n')
  };

  setCachedShader(cacheKey, result);
  return result;
}
