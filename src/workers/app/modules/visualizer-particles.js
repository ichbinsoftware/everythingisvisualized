// ==========================================
// EVZ - Particle System
// Version: 3.0 | CPU physics and flocking for dynamic starfields
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { PERF_CONFIG, POINTER_FORCE } from './visualizer-config-system.js';
import { PHASE_CONFIG } from './visualizer-config-phases.js';
import { getEasedValue, createParticleAtlas, lerp } from './visualizer-utils.js';
import { particleVertexShader, particleFragmentShader } from './visualizer-shaders.js';
import { calculateFormationPosition } from './visualizer-formations.js';

// ========== SPATIAL GRID FOR O(n) NEIGHBOR LOOKUPS ==========
// Grid-based spatial partitioning for efficient flocking
// Optimized: Uses flat Int32Arrays (Linked List) for zero-allocation updates
class SpatialGrid {
    constructor(cellSize, gridExtent, maxParticles) {
        this.cellSize = cellSize;
        this.gridExtent = gridExtent;
        
        // Calculate grid dimensions
        this.cellsPerAxis = Math.ceil((gridExtent * 2) / cellSize);
        this.totalCells = this.cellsPerAxis * this.cellsPerAxis * this.cellsPerAxis;
        
        // Linked list structure
        // head: stores the first particle index for each cell (-1 if empty)
        // next: stores the next particle index for each particle (-1 if end of list)
        this.head = new Int32Array(this.totalCells);
        this.next = new Int32Array(maxParticles);
        
        this._nearby = []; // Reusable result array
    }

    clear() {
        this.head.fill(-1);
        this._nearby.length = 0;
    }

    _getCellIndex(x, y, z) {
        const cx = Math.floor((x + this.gridExtent) / this.cellSize);
        const cy = Math.floor((y + this.gridExtent) / this.cellSize);
        const cz = Math.floor((z + this.gridExtent) / this.cellSize);
        
        // Clamp to grid bounds to prevent out-of-bounds access
        if (cx < 0 || cx >= this.cellsPerAxis || 
            cy < 0 || cy >= this.cellsPerAxis || 
            cz < 0 || cz >= this.cellsPerAxis) {
            return -1;
        }
        
        return cx + cy * this.cellsPerAxis + cz * this.cellsPerAxis * this.cellsPerAxis;
    }

    insert(particleIndex, x, y, z) {
        const cellIndex = this._getCellIndex(x, y, z);
        if (cellIndex === -1) return;

        // Linked list insertion:
        // 1. Point current particle to what was previously at the head
        this.next[particleIndex] = this.head[cellIndex];
        // 2. Set current particle as the new head
        this.head[cellIndex] = particleIndex;
    }

    getNearbyParticles(x, y, z) {
        const result = this._nearby;
        result.length = 0;
        
        const cx = Math.floor((x + this.gridExtent) / this.cellSize);
        const cy = Math.floor((y + this.gridExtent) / this.cellSize);
        const cz = Math.floor((z + this.gridExtent) / this.cellSize);
        const limit = this.cellsPerAxis;

        // Check 3x3x3 neighborhood
        for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= limit) continue;
            
            for (let dy = -1; dy <= 1; dy++) {
                const ny = cy + dy;
                if (ny < 0 || ny >= limit) continue;
                
                for (let dz = -1; dz <= 1; dz++) {
                    const nz = cz + dz;
                    if (nz < 0 || nz >= limit) continue;

                    // Calculate flat index manually to avoid function call overhead in inner loop
                    const cellIndex = nx + ny * limit + nz * limit * limit;
                    
                    // Traverse linked list for this cell
                    let pIndex = this.head[cellIndex];
                    while (pIndex !== -1) {
                        result.push(pIndex);
                        pIndex = this.next[pIndex];
                    }
                }
            }
        }
        return result;
    }
}

// Pre-allocate spatial grid
// cell size: 3.0 (matches perception radius)
// extent: 20.0 (generous margin for particles drifting beyond formations via flocking/motion)
// max particles: High tier count (buffer size)
const _spatialGrid = new SpatialGrid(3.0, 20.0, PERF_CONFIG.PARTICLE_COUNT_HIGH);

// ========== PARTICLE MEMORY POOL ==========
// Reuses Float32Arrays across transitions to prevent GC spikes
const _attributePool = [];

function acquireAttributeBuffers(count) {
    // Try to find a buffer set with matching size
    const existing = _attributePool.find(b => b.count === count);
    if (existing) {
        const index = _attributePool.indexOf(existing);
        _attributePool.splice(index, 1);
        return existing;
    }
    
    // Allocate new if not found
    return {
        count: count,
        position: new Float32Array(count * 3),
        velocity: new Float32Array(count * 3),
        target: new Float32Array(count * 3),
        pIndex: new Float32Array(count),
        properties: new Float32Array(count * 4)
    };
}

function releaseAttributeBuffers(buffers) {
    if (buffers && buffers.count > 0) {
        // Limit pool size to 4 sets (enough for 2 overlapping scenes + spares)
        if (_attributePool.length < 4) {
            _attributePool.push(buffers);
        }
    }
}

export class ParticleSystem {
    constructor(visualizerScene, config, deviceTier, initialColor = '#ffffff') {
        this.scene = visualizerScene.scene || visualizerScene;
        this.config = config;
        this.deviceTier = deviceTier;
        this.color = new THREE.Color(initialColor);
        
        this.particles = null;
        this.geometry = null;
        this.material = null;
        this.buffers = null; // Hold reference to pool object
        
        // State tracking
        this.previousFormation = 'standard';
        this.currentFormation = 'standard';
        this.transitionProgress = 1.0;
        this.isTransitioning = false;

        // Bridge particle system for pre/post transitions
        this.bridgeMode = false;
        this.bridgeProgress = 0;
        this.bridgeState = null;
        this.bridgeColorStart = new THREE.Color(1, 1, 1);
        this.bridgeColorEnd = new THREE.Color(1, 1, 1);
        
        this.init();
    }

    init() {
        // Adaptive particle count based on device tier
        let pCount;
        if (this.deviceTier === 'high') pCount = PERF_CONFIG.PARTICLE_COUNT_HIGH;
        else if (this.deviceTier === 'medium') pCount = PERF_CONFIG.PARTICLE_COUNT_MEDIUM;
        else pCount = PERF_CONFIG.PARTICLE_COUNT_LOW;

        this.count = pCount;

        // SHADER CONSTANT INJECTION (Optimization: Constant Folding)
        const particleDefines = `#define PARTICLE_COUNT ${pCount}.0\n`;
        const enrichedParticleVertexShader = particleDefines + particleVertexShader;

        // Generate Particle Atlas
        const particleAtlas = createParticleAtlas(pCount);

        // ACQUIRE BUFFERS FROM POOL
        this.buffers = acquireAttributeBuffers(pCount);
        const pPos = this.buffers.position;
        const pIndices = this.buffers.pIndex;
        const pVelocity = this.buffers.velocity;
        const pTarget = this.buffers.target;
        const pProperties = this.buffers.properties;

        // Initial distribution
        for(let i=0; i<pCount; i++) {
            // Standard random distribution initial state
            pPos[i*3] = (Math.random()-0.5) * 12;
            pPos[i*3+1] = (Math.random()-0.5) * 12;
            pPos[i*3+2] = (Math.random()-0.5) * 12;

            pIndices[i] = i;

            // Initial velocities
            pVelocity[i*3] = (Math.random()-0.5) * 0.1;
            pVelocity[i*3+1] = (Math.random()-0.5) * 0.1;
            pVelocity[i*3+2] = (Math.random()-0.5) * 0.1;

            // Initial targets (same as position)
            pTarget[i*3] = pPos[i*3];
            pTarget[i*3+1] = pPos[i*3+1];
            pTarget[i*3+2] = pPos[i*3+2];

            // Particle properties
            pProperties[i*4] = 0.5 + Math.random() * 0.5; // mass
            pProperties[i*4+1] = 0.8 + Math.random() * 0.4; // maxSpeed
            pProperties[i*4+2] = 1.5 + Math.random() * 1.5; // perception radius
            pProperties[i*4+3] = 0.5 + Math.random() * 0.5; // influence factor
        }

        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
        this.geometry.setAttribute('velocity', new THREE.BufferAttribute(pVelocity, 3));
        this.geometry.setAttribute('target', new THREE.BufferAttribute(pTarget, 3));

        // Static attributes — never modified after init, hint GPU for optimal placement
        const pIndexAttr = new THREE.BufferAttribute(pIndices, 1);
        pIndexAttr.setUsage(THREE.StaticDrawUsage);
        this.geometry.setAttribute('pIndex', pIndexAttr);
        const propsAttr = new THREE.BufferAttribute(pProperties, 4);
        propsAttr.setUsage(THREE.StaticDrawUsage);
        this.geometry.setAttribute('properties', propsAttr);
        
        // DYNAMIC PARTICLE SHADER
        const particleUniforms = {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uTreble: { value: 0 },
            uColor: { value: this.color },
            uMode: { value: this.config.particleMode !== undefined ? this.config.particleMode : (this.config.shapeStyle || 0) },
            uParticleAtlas: { value: particleAtlas },
            // Intelligent behavior uniforms
            uMeshPosition: { value: new THREE.Vector3(0, 0, 0) },
            uMeshRotation: { value: new THREE.Vector3(0, 0, 0) },
            uMeshScale: { value: 1.0 },
            uFlockingStrength: { value: 1.0 },
            uAttractionStrength: { value: 0.5 },
            uSeparationRadius: { value: 0.5 },
            uAlignmentRadius: { value: 1.0 },
            uCohesionRadius: { value: 2.0 },
            uAudioReactivity: { value: 1.0 },
            uParticleIntelligence: { value: 0.0 },
            // Mouse interaction
            uMouse: { value: new THREE.Vector2(0, 0) },
            uMouseInfluence: { value: 0.0 },
            // Bridge mode for transitions
            uBridgeMode: { value: 0.0 },
            uBridgeProgress: { value: 0.0 },
            uBridgeColorStart: { value: new THREE.Vector3(1, 1, 1) },
            uBridgeColorEnd: { value: new THREE.Vector3(1, 1, 1) }
        };

        this.material = new THREE.ShaderMaterial({
            uniforms: particleUniforms,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: enrichedParticleVertexShader,
            fragmentShader: particleFragmentShader
        });

        this.particles = new THREE.Points(this.geometry, this.material);
        this.scene.add(this.particles);
        
        // Apply initial formation (if config suggests one, otherwise standard)
        // We'll let the first update cycle handle any formation transitions if needed
    }

    setTransition(isTransitioning, progress, formation) {
        this.isTransitioning = isTransitioning;
        this.transitionProgress = progress;
        // If we are starting a transition (progress near 0), update formation target
        if (isTransitioning && progress < 0.1 && formation !== this.currentFormation) {
            this.previousFormation = this.currentFormation;
            this.currentFormation = formation;
        }
    }

    setBridgeMode(enabled, progress, state) {
        this.bridgeMode = enabled;
        this.bridgeProgress = progress;
        this.bridgeState = state;
    }

    setBridgeColors(startColor, endColor) {
        this.bridgeColorStart.copy(startColor);
        this.bridgeColorEnd.copy(endColor);
    }

    update(dt, uniforms, audioData, currentState, phaseIndex, mesh, isPlaying, isLoading) {
        if (!this.particles || !this.material) return;

        // Resolve phase config once per frame
        const phaseConfig = PHASE_CONFIG[phaseIndex] || {};
        const phaseName = phaseConfig.name;

        // Update Uniforms
        this.material.uniforms.uTime.value = uniforms.uTime.value;
        this.material.uniforms.uBass.value = audioData.bass;
        this.material.uniforms.uTreble.value = audioData.treble;

        // Update mesh information for particle attraction
        if(mesh) {
            this.material.uniforms.uMeshPosition.value.copy(mesh.position);
            this.material.uniforms.uMeshRotation.value.set(mesh.rotation.x, mesh.rotation.y, mesh.rotation.z);
            this.material.uniforms.uMeshScale.value = mesh.scale.x;
        }

        // Update mouse interaction
        this.material.uniforms.uMouse.value.copy(uniforms.uMouse.value);

        // Update bridge mode uniforms for color blending
        if (this.material.uniforms.uBridgeMode) {
            this.material.uniforms.uBridgeMode.value = this.bridgeMode ? 1.0 : 0.0;
            this.material.uniforms.uBridgeProgress.value = this.bridgeProgress;
            if (this.bridgeMode) {
                this.material.uniforms.uBridgeColorStart.value.set(this.bridgeColorStart.r, this.bridgeColorStart.g, this.bridgeColorStart.b);
                this.material.uniforms.uBridgeColorEnd.value.set(this.bridgeColorEnd.r, this.bridgeColorEnd.g, this.bridgeColorEnd.b);
            }
        }

        // Calculate mouse influence based on phase and state
        let mouseInfluence = 0;
        if (!isLoading) {
            // Enhanced mouse influence for certain phases
            if (phaseName === 'QUANTUM') {
                mouseInfluence = 0.8;
            } else if (phaseName === 'FLUID' || phaseName === 'BIOLUME') {
                mouseInfluence = 0.6;
            } else if (!isPlaying) {
                // Idle state has subtle mouse influence
                mouseInfluence = 0.3;
            } else {
                mouseInfluence = 0.4;
            }
            // Tier 1: ensure the pointer is felt in EVERY phase, not just a few.
            if (POINTER_FORCE.ENABLED) mouseInfluence = Math.max(mouseInfluence, POINTER_FORCE.PARTICLE_MIN_INFLUENCE);
        }
        
        this.material.uniforms.uMouseInfluence.value = lerp(
            this.material.uniforms.uMouseInfluence.value,
            mouseInfluence,
            0.1
        );

        // Update intelligent behavior parameters based on current phase
        const intelligenceFactor = currentState.particleIntelligence || 0.0;
        this.material.uniforms.uParticleIntelligence.value = intelligenceFactor;

        // Audio-reactive behavior strengths
        this.material.uniforms.uFlockingStrength.value = 1.0 + audioData.treble * 0.5;
        this.material.uniforms.uAttractionStrength.value = 0.5 + audioData.bass * 0.3;
        this.material.uniforms.uAudioReactivity.value = currentState.audioReactive2 || 1.0;

        // Phase-specific behavior adjustments (Uniforms)
        if (phaseName === 'HOLODECK') {
            this.material.uniforms.uAttractionStrength.value = -0.5; // Particles ascend away
        } else if (phaseName === 'FUSION') {
            this.material.uniforms.uFlockingStrength.value = 2.0;
            this.material.uniforms.uCohesionRadius.value = 3.0;
        }

        // IDLE MODE: Only animate physics when playing
        if (isPlaying) {
            const timeScale = dt * 60.0;
            this.particles.rotation.y += 0.001 * timeScale;
            this.particles.rotation.z += ((currentState.glitch * 0.01) + (audioData.bass * 0.005)) * timeScale;

            // Run physics simulation on CPU
            this._updatePhysics(dt, uniforms, audioData, currentState, phaseConfig, mesh);
        }
    }

    _updatePhysics(dt, uniforms, audioData, currentState, phaseConfig, mesh) {
        if (!this.geometry.attributes.position) return;

        const positions = this.geometry.attributes.position.array;
        const velocities = this.geometry.attributes.velocity.array;
        const properties = this.geometry.attributes.properties.array;
        const pIndices = this.geometry.attributes.pIndex.array;
        const count = this.count;

        // Frame-rate independent time scaling (1.0 at 60fps, 2.0 at 30fps)
        const timeScale = dt * 60.0;

        const intelligence = currentState.particleIntelligence || 0;
        const phaseName = phaseConfig.name;
        // Use the tracked formation state instead of re-reading config every frame
        const particleFormation = this.currentFormation;

        // Resolve phase identity once per frame — avoids ~8 string compares per particle
        // (×1200 particles = thousands of redundant comparisons in the hot loop).
        const isQuantum = phaseName === 'QUANTUM';
        const isHolodeck = phaseName === 'HOLODECK';
        const isFusion = phaseName === 'FUSION';
        const isFluid = phaseName === 'FLUID';
        const isBiolumeOrganic = phaseName === 'BIOLUME' || phaseName === 'ORGANIC';
        const isCrystallize = phaseName === 'CRYSTALLIZE';
        const isStrobe = phaseName === 'SPLICE' || phaseName === 'LASER';

        // BUILD SPATIAL GRID (only if flocking is active)
        const useFlocking = intelligence > 0.3;
        if (useFlocking) {
            _spatialGrid.clear();
            for (let i = 0; i < count; i++) {
                const i3 = i * 3;
                _spatialGrid.insert(i, positions[i3], positions[i3 + 1], positions[i3 + 2]);
            }
        }

        // Hoist per-frame easing outside particle loop (same value for all particles)
        const isFormationTransitioning = this.isTransitioning && this.transitionProgress < 1.0;
        const transitionStrength = isFormationTransitioning
            ? 0.1 * getEasedValue('easeInOutCubic', this.transitionProgress)
            : 0;
        // Hoist per-frame constant factor
        const trebleFactor = 1 + audioData.treble;
        // Hoist pointer-force gain + tap-pulse (Tier 1) — constant for all particles this frame
        const pGain = POINTER_FORCE.ENABLED ? POINTER_FORCE.PARTICLE_GAIN : 1;
        const tapPulse = (POINTER_FORCE.ENABLED && uniforms.uMousePulse) ? uniforms.uMousePulse.value : 0;
        const pBurst = POINTER_FORCE.TAP_BURST;

        for(let i = 0; i < count; i++) {
            const i3 = i * 3;
            const i4 = i * 4;
            const mass = properties[i4];
            const maxSpeed = properties[i4 + 1] * trebleFactor;
            const perception = properties[i4 + 2] * (1 + intelligence);
            // const influence = properties[i4 + 3];

            // Current particle position
            const px = positions[i3];
            const py = positions[i3 + 1];
            const pz = positions[i3 + 2];

            // Force accumulator
            let fx = 0, fy = 0, fz = 0;

            // FORMATION TRANSITION INTERPOLATION
            if (isFormationTransitioning) {
                // Calculate target position for current formation
                const targetPos = calculateFormationPosition(i, this.currentFormation, count, pIndices[i]);

                fx += (targetPos.x - px) * transitionStrength;
                fy += (targetPos.y - py) * transitionStrength;
                fz += (targetPos.z - pz) * transitionStrength;
            }

            // BRIDGE PARTICLE BEHAVIOR for pre/post transitions
            if (this.bridgeMode && this.bridgeProgress > 0) {
                // Create a "tunnel" or "bridge" effect during transitions
                const tunnelRadius = 2.0 + Math.sin(this.bridgeProgress * Math.PI) * 1.0;
                const tunnelLength = 5.0;

                // Calculate position along tunnel
                const t = i / count;
                const angle = t * Math.PI * 2 * 3; // 3 spirals
                const tunnelZ = (t - 0.5) * tunnelLength;

                // Spiral tunnel formation
                const time = uniforms.uTime.value;
                const targetX = Math.cos(angle + time * 0.5) * tunnelRadius;
                const targetY = Math.sin(angle + time * 0.5) * tunnelRadius;
                const targetZ = tunnelZ + Math.sin(time * 2 + t * 10) * 0.2;

                // Strength based on transition progress
                let bridgeStrength = 0;
                if (this.bridgeProgress < 0.3) {
                    // Form tunnel during pre-transition
                    bridgeStrength = this.bridgeProgress / 0.3;
                } else if (this.bridgeProgress > 0.7) {
                    // Disperse tunnel during post-transition
                    bridgeStrength = 1.0 - (this.bridgeProgress - 0.7) / 0.3;
                } else {
                    // Full strength during crossing
                    bridgeStrength = 1.0;
                }

                bridgeStrength *= 0.15; // Overall strength multiplier

                fx += (targetX - px) * bridgeStrength;
                fy += (targetY - py) * bridgeStrength;
                fz += (targetZ - pz) * bridgeStrength;

                // Note: Particle colors are handled by shader uniforms, not per-vertex colors
                // The bridge color blending is achieved through material uniforms
            }

            // MOUSE INTERACTION (micro-interactions)
            const mouseInfluence = this.material.uniforms.uMouseInfluence.value;
            if (mouseInfluence > 0 && uniforms.uMouse) {
                // Convert mouse to 3D space (approximate)
                const mouseX = uniforms.uMouse.value.x * 5;
                const mouseY = -uniforms.uMouse.value.y * 5;
                const mouseZ = 0;

                const mouseDx = mouseX - px;
                const mouseDy = mouseY - py;
                const mouseDz = mouseZ - pz;
                const mouseDistSq = mouseDx*mouseDx + mouseDy*mouseDy + mouseDz*mouseDz;
                const mouseRadius = 3.0;

                if (mouseDistSq < mouseRadius * mouseRadius && mouseDistSq > 0.01) {
                    const mouseDist = Math.sqrt(mouseDistSq);

                    if (isQuantum) {
                        // Repulsion from mouse for quantum phases
                        const repel = (1 - mouseDist / mouseRadius) * mouseInfluence * 0.2 * pGain;
                        fx -= (mouseDx / mouseDist) * repel;
                        fy -= (mouseDy / mouseDist) * repel;
                        fz -= (mouseDz / mouseDist) * repel;
                    } else {
                        // Swirl around mouse for other phases
                        const swirl = (1 - mouseDist / mouseRadius) * mouseInfluence * 0.05 * pGain;
                        fx += (-mouseDy / mouseDist) * swirl;
                        fy += (mouseDx / mouseDist) * swirl;
                    }

                    // Tier 1: tap-to-pulse shoves particles radially outward from the tap point.
                    if (tapPulse > 0.001) {
                        const burst = (1 - mouseDist / mouseRadius) * tapPulse * pBurst;
                        fx -= (mouseDx / mouseDist) * burst;
                        fy -= (mouseDy / mouseDist) * burst;
                        fz -= (mouseDz / mouseDist) * burst;
                    }
                }
            }

            // FLOCKING BEHAVIORS (when intelligence > 0.3) - using spatial grid O(n)
            if (useFlocking) {
                let separationX = 0, separationY = 0, separationZ = 0;
                let alignmentX = 0, alignmentY = 0, alignmentZ = 0;
                let cohesionX = 0, cohesionY = 0, cohesionZ = 0;
                let neighbors = 0;

                // Use spatial grid for O(1) neighbor lookup instead of O(n) scan
                const nearbyParticles = _spatialGrid.getNearbyParticles(px, py, pz);
                const perceptionSq = perception * perception;
                const separationDistSq = perception * perception * 0.25; // (perception * 0.5)²

                for (let n = 0; n < nearbyParticles.length; n++) {
                    const j = nearbyParticles[n];
                    if (i === j) continue;

                    const j3 = j * 3;
                    const dx = positions[j3] - px;
                    const dy = positions[j3 + 1] - py;
                    const dz = positions[j3 + 2] - pz;
                    const distSq = dx*dx + dy*dy + dz*dz;

                    if (distSq < perceptionSq && distSq > 0.01) {
                        // Separation (avoid crowding) - no sqrt needed for threshold check
                        if (distSq < separationDistSq) {
                            const dist = Math.sqrt(distSq);
                            const force = (perception * 0.5 - dist) / dist;
                            separationX -= dx * force;
                            separationY -= dy * force;
                            separationZ -= dz * force;
                        }

                        // Alignment & Cohesion
                        alignmentX += velocities[j3];
                        alignmentY += velocities[j3 + 1];
                        alignmentZ += velocities[j3 + 2];

                        cohesionX += positions[j3];
                        cohesionY += positions[j3 + 1];
                        cohesionZ += positions[j3 + 2];

                        neighbors++;
                    }
                }

                if (neighbors > 0) {
                    // Apply flocking forces
                    fx += separationX * 0.15 * intelligence;
                    fy += separationY * 0.15 * intelligence;
                    fz += separationZ * 0.15 * intelligence;

                    fx += (alignmentX / neighbors - velocities[i3]) * 0.05 * intelligence;
                    fy += (alignmentY / neighbors - velocities[i3 + 1]) * 0.05 * intelligence;
                    fz += (alignmentZ / neighbors - velocities[i3 + 2]) * 0.05 * intelligence;

                    fx += ((cohesionX / neighbors) - px) * 0.02 * intelligence;
                    fy += ((cohesionY / neighbors) - py) * 0.02 * intelligence;
                    fz += ((cohesionZ / neighbors) - pz) * 0.02 * intelligence;
                }
            }

            // MESH ATTRACTION/REPULSION
            if (mesh && intelligence > 0.2) {
                const meshDist = Math.sqrt(px*px + py*py + pz*pz);
                const attractionForce = 0.03 * intelligence;

                if (isHolodeck) {
                    // Repel from mesh (ascension/tear effect)
                    if (meshDist < 4) {
                        fx += (px / meshDist) * attractionForce * 2;
                        fy += (py / meshDist) * attractionForce * 2;
                        fz += (pz / meshDist) * attractionForce * 2;
                    }
                } else if (isFusion) {
                    // Attract to mesh surface
                    const targetDist = 2.5;
                    if (meshDist > 1) {
                        const factor = (targetDist - meshDist) / meshDist;
                        fx += px * factor * attractionForce;
                        fy += py * factor * attractionForce;
                        fz += pz * factor * attractionForce;
                    }
                }
            }

            // PHASE-SPECIFIC BEHAVIORS
            if (isFluid && audioData.treble > 0.4) {
                // Treble spirals
                const angle = uniforms.uTime.value * 2 + i * 0.1;
                const spiral = audioData.treble * 0.2;
                fx += Math.cos(angle) * spiral;
                fz += Math.sin(angle) * spiral;
                fy += Math.sin(uniforms.uTime.value * 3 + i * 0.05) * spiral * 0.5;
            } else if (isQuantum) {
                // Quantum jitter/glitch
                const glitch = currentState.glitch + currentState.quantumBlur;
                fx += (Math.random() - 0.5) * glitch * 0.1;
                fy += (Math.random() - 0.5) * glitch * 0.1;
                fz += (Math.random() - 0.5) * glitch * 0.1;
            } else if (isBiolumeOrganic) {
                // Organic floating movement
                const float = Math.sin(uniforms.uTime.value * 0.5 + i * 0.3);
                fy += float * 0.03 * (1 + currentState.organicPulse);
                fx += Math.cos(uniforms.uTime.value * 0.3 + i * 0.2) * 0.02;
            } else if (isCrystallize) {
                // Snap to grid positions
                if (intelligence > 0.5) {
                    const gridSize = 0.5;
                    const targetX = Math.round(px / gridSize) * gridSize;
                    const targetY = Math.round(py / gridSize) * gridSize;
                    const targetZ = Math.round(pz / gridSize) * gridSize;
                    fx += (targetX - px) * 0.05;
                    fy += (targetY - py) * 0.05;
                    fz += (targetZ - pz) * 0.05;
                }
            }

            // AUDIO-REACTIVE ENHANCEMENTS
            if (audioData.bass > 0.7) {
                // Bass pulse with phase-specific response
                const pulse = (audioData.bass - 0.7) * 0.3;
                if (isStrobe) {
                    // Strobe effect
                    fx += (Math.random() - 0.5) * pulse * 2;
                    fy += Math.random() * pulse * 2;
                    fz += (Math.random() - 0.5) * pulse * 2;
                } else {
                    // Standard radial expansion
                    fx += (px / 10) * pulse;
                    fy += (py / 10) * pulse;
                    fz += (pz / 10) * pulse;
                }
            }

            if (audioData.treble > 0.6 && intelligence > 0.2) {
                // Treble shimmer
                const shimmer = (audioData.treble - 0.6) * 0.5;
                fx += Math.sin(uniforms.uTime.value * 20 + i) * shimmer;
                fy += Math.cos(uniforms.uTime.value * 15 + i * 1.5) * shimmer;
                fz += Math.sin(uniforms.uTime.value * 18 + i * 0.8) * shimmer;
            }

            // Apply forces to velocity (frame-rate independent)
            velocities[i3] += (fx / mass) * timeScale;
            velocities[i3 + 1] += (fy / mass) * timeScale;
            velocities[i3 + 2] += (fz / mass) * timeScale;

            // Velocity damping — frame-rate independent via pow()
            const baseDamping = 0.96 - intelligence * 0.02;
            const damping = Math.pow(baseDamping, timeScale);
            velocities[i3] *= damping;
            velocities[i3 + 1] *= damping;
            velocities[i3 + 2] *= damping;

            // Speed limiting
            const speedSq = velocities[i3]*velocities[i3] + velocities[i3+1]*velocities[i3+1] + velocities[i3+2]*velocities[i3+2];
            const maxSpeedSq = maxSpeed * maxSpeed;
            if (speedSq > maxSpeedSq) {
                const scale = Math.sqrt(maxSpeedSq / speedSq);
                velocities[i3] *= scale;
                velocities[i3 + 1] *= scale;
                velocities[i3 + 2] *= scale;
            }

            // Update positions (frame-rate independent)
            positions[i3] += velocities[i3] * timeScale;
            positions[i3 + 1] += velocities[i3 + 1] * timeScale;
            positions[i3 + 2] += velocities[i3 + 2] * timeScale;

            // BOUNDS MANAGEMENT: Wrap positions to keep particles visible
            const boundary = 8;
            positions[i3] = ((positions[i3] + boundary) % (boundary * 2)) - boundary;
            positions[i3 + 1] = ((positions[i3 + 1] + boundary) % (boundary * 2)) - boundary;
            positions[i3 + 2] = ((positions[i3 + 2] + boundary) % (boundary * 2)) - boundary;
        }

        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.velocity.needsUpdate = true;
    }

    dispose() {
        if (this.particles) {
            this.scene.remove(this.particles);
            this.particles = null;
        }
        if (this.geometry) {
            this.geometry.dispose();
            this.geometry = null;
        }
        if (this.material) {
            if (this.material.uniforms.uParticleAtlas && this.material.uniforms.uParticleAtlas.value) {
                this.material.uniforms.uParticleAtlas.value.dispose();
            }
            this.material.dispose();
            this.material = null;
        }
        
        // Return buffers to pool
        if (this.buffers) {
            releaseAttributeBuffers(this.buffers);
            this.buffers = null;
        }
    }
}
