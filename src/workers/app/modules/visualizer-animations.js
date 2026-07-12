// ==========================================
// EVZ - Animations
// Version: 3.0 | Idle state and ambient animation handlers
// ==========================================

// Animation state handlers for idle state

export function updateIdleAnimation(phaseConfig, updateTargetState, mesh, time, dt) {
  // Explicitly reset loading-specific effects to prevent lingering artifacts
  updateTargetState('quantumBlur', 0.0);
  updateTargetState('neuralNetwork', 0.0);
  updateTargetState('energyField', 0.0);
  updateTargetState('dimensionalTear', 0.0);

  // Apply Phase Visuals (Identity) - preserve phase look but with calm motion
  if (phaseConfig) {
    for (const key in phaseConfig) {
      if (key !== 'name') {
        // Apply visuals, but EXCLUDE motion parameters to preserve calm "Idle" behavior
        if (key !== 'speed' && key !== 'motionMode' && key !== 'cameraMode' &&
            key !== 'camZ' && key !== 'roll' && key !== 'fov') {
          updateTargetState(key, phaseConfig[key]);
        }
      }
    }
  }

  // Drifting Lumina: Override parameters for a serene, floating experience
  updateTargetState('speed', 0.005); // Very slow drift

  // Atmosphere: Soften the visuals without forcing incompatible effects
  updateTargetState('bloom', 0.4);
  updateTargetState('bloomThreshold', 0.6); // Higher threshold = fewer, softer blooms
  updateTargetState('particleIntelligence', 0.1); // Low activity

  // PREVENT VIBRATION: Only breathe/echo if the phase intends it, and drastically dampen it
  updateTargetState('organicPulse', phaseConfig.organicPulse ? phaseConfig.organicPulse * 0.2 : 0.0);
  updateTargetState('temporalEcho', phaseConfig.temporalEcho ? phaseConfig.temporalEcho * 0.2 : 0.0);
  updateTargetState('nova', phaseConfig.nova ? phaseConfig.nova * 0.1 : 0.0);
  updateTargetState('nebula', phaseConfig.nebula ? phaseConfig.nebula * 0.1 : 0.0);
  updateTargetState('glitch', 0.0); // Ensure no glitching in idle

  // Subtle motion hints (Drifting)
  if (mesh) {
    // Complex but very slow rotation for "floating" feel
    mesh.rotation.y += dt * 0.02;
    mesh.rotation.x = Math.sin(time * 0.1) * 0.03;
    mesh.rotation.z = Math.cos(time * 0.15) * 0.02;
  }
}
