// ==========================================
// EVZ - State
// Version: 3.0 | Phase bag management
// ==========================================

import { PHASE_NAMES, getPhaseIndicesForTrack } from './visualizer-config-phases.js';
import { EFFECT_KEYS_SET, ALWAYS_RESET_EFFECTS_SET, EFFECT_COMPATIBILITY_GROUPS } from './visualizer-config-effects.js';

// PHASE BAG SYSTEM - Track-aware shuffle deck
// Uses SHARED_PHASES + track-specific phases from TRACK_PHASES
export class PhaseBagManager {
  constructor(trackId = null) {
    this.trackId = trackId;
    this.bag = [];
    this.currentIndex = -1;
    this.availableIndices = this.buildAvailableIndices();
    this.refillBag();
  }

  // Build the list of phase indices available for this track
  buildAvailableIndices() {
    if (this.trackId) {
      // Track-specific: shared phases + this track's exclusive phases
      return getPhaseIndicesForTrack(this.trackId);
    }
    // Fallback: all phases (for debug mode or unknown tracks)
    return PHASE_NAMES.map((_, index) => index);
  }

  refillBag() {
    // Create array of available phase indices for this track
    this.bag = [...this.availableIndices];
    this.shuffle(this.bag);

    // Ensure we don't repeat the last phase when refilling
    if (this.currentIndex !== -1 && this.bag[this.bag.length - 1] === this.currentIndex) {
      // Move current phase to front so it's drawn last
      this.bag.unshift(this.bag.pop());
    }
  }

  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getNext() {
    // Refill when empty
    if (this.bag.length === 0) {
      this.refillBag();
    }

    this.currentIndex = this.bag.pop();
    return this.currentIndex;
  }

  // Get available phase count for this track
  getPhaseCount() {
    return this.availableIndices.length;
  }
}

// TRANSITION BAG SYSTEM - Randomized shuffle deck for transitions
export class TransitionBagManager {
  constructor(transitionCount) {
    this.count = transitionCount;
    this.bag = [];
    this.lastMode = -1;
    this.refillBag();
  }

  refillBag() {
    this.bag = Array.from({ length: this.count }, (_, i) => i);
    this.shuffle(this.bag);

    // Prevent immediate repeat of the last transition mode when refilling
    if (this.lastMode !== -1 && this.bag[this.bag.length - 1] === this.lastMode) {
      if (this.bag.length > 1) {
        // Swap last item with the first one
        [this.bag[this.bag.length - 1], this.bag[0]] = [this.bag[0], this.bag[this.bag.length - 1]];
      }
    }
  }

  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getNext() {
    if (this.bag.length === 0) {
      this.refillBag();
    }
    this.lastMode = this.bag.pop();
    return this.lastMode;
  }
}

// EFFECT INHERITANCE SYSTEM
export function getCompatibleEffects(currentPhaseConfig, nextPhaseConfig) {
  const compatible = new Set();
  const currentEffects = Object.keys(currentPhaseConfig).filter(key =>
    EFFECT_KEYS_SET.has(key) && !ALWAYS_RESET_EFFECTS_SET.has(key)
  );
  const nextEffects = Object.keys(nextPhaseConfig).filter(key =>
    EFFECT_KEYS_SET.has(key) && !ALWAYS_RESET_EFFECTS_SET.has(key)
  );

  for (const cE of currentEffects) {
    for (const nE of nextEffects) {
      for (const group of Object.values(EFFECT_COMPATIBILITY_GROUPS)) {
        if (group.includes(cE) && group.includes(nE)) {
          compatible.add(cE);
          break;
        }
      }
    }
  }
  return compatible;
}
