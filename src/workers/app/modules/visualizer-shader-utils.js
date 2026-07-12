// ==========================================
// EVZ - Shader Utilities
// Version: 3.0 | Runtime index resolution and shader caching logic
// ==========================================

import { EFFECT_KEYS, EFFECT_INDEX } from './visualizer-config-effects.js';

// Helper to get index for an effect key safely
export function getIdx(key) {
  const idx = EFFECT_INDEX[key];
  if (idx === undefined) {
    console.warn(`Shader compilation warning: Effect key '${key}' not found in constants.`);
    return 0; // Fallback to avoid crash
  }
  return idx;
}

// LRU Shader Cache - avoids recompilation for identical effect sets
const SHADER_CACHE_MAX_SIZE = 50;
const shaderCache = new Map();

export function getShaderCacheKey(activeEffects) {
  return [...activeEffects].sort().join(',');
}

export function getCachedShader(key) {
  if (shaderCache.has(key)) {
    const value = shaderCache.get(key);
    shaderCache.delete(key);
    shaderCache.set(key, value);
    return value;
  }
  return null;
}

export function setCachedShader(key, shaders) {
  if (shaderCache.size >= SHADER_CACHE_MAX_SIZE) {
    const oldestKey = shaderCache.keys().next().value;
    shaderCache.delete(oldestKey);
  }
  shaderCache.set(key, shaders);
}

export function clearShaderCache() {
  shaderCache.clear();
}

// Slot-based shader registry — chunks self-register on import
const VERTEX_SLOTS = ['pre-noise', 'noise', 'post-noise', 'phase-transform'];
const FRAGMENT_SLOTS = ['pre-base', 'base', 'effects', 'transition', 'post'];

export const shaderRegistry = {
  _vertex: {},       // slot -> [{key, glsl, alwaysOn}]
  _fragment: {},     // slot -> [{key, glsl, alwaysOn}]
  _phases: [],       // [{key, main, functions?, defines?}]
  _structural: {},   // {vertex: {header,mainStart,mainEnd}, fragment: {header,mainStart,postFinal}}

  registerVertex(key, glsl, { slot = 'post-noise', alwaysOn = false } = {}) {
    (this._vertex[slot] ??= []).push({ key, glsl, alwaysOn });
  },
  registerFragment(key, glsl, { slot = 'effects', alwaysOn = false } = {}) {
    (this._fragment[slot] ??= []).push({ key, glsl, alwaysOn });
  },
  registerPhase(key, { main, functions, defines = [], vertexTransform } = {}) {
    this._phases.push({ key, main, functions, defines });
    if (vertexTransform) this.registerVertex(key, vertexTransform, { slot: 'phase-transform' });
  },
  registerStructural(type, name, glsl) {
    (this._structural[type] ??= {})[name] = glsl;
  },
  getVertexSlots() { return VERTEX_SLOTS; },
  getFragmentSlots() { return FRAGMENT_SLOTS; },
};
