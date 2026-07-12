// ==========================================
// EVZ - Particle Formations
// Version: 3.0 | Particle distribution algorithms
// ==========================================

// Object pool to avoid GC pressure - pre-allocate position objects
// We export this so it can be used/reset if needed, but primarily used internally
const FORMATION_POOL_SIZE = 1200;
const _formationPool = [];
for (let i = 0; i < FORMATION_POOL_SIZE; i++) {
  _formationPool.push({ x: 0, y: 0, z: 0 });
}

// Reusable position object for single calculations
const _tempPosition = { x: 0, y: 0, z: 0 };

/**
 * Calculates the target position for a particle based on the active formation.
 * @param {number} index - Particle index (0 to count-1)
 * @param {string} formationType - Name of the formation pattern
 * @param {number} particleCount - Total number of particles
 * @param {number} [particleIndex=0] - Optional specific index/ID from particle attributes
 * @returns {object} Position object {x, y, z} (reused, do not store reference)
 */
export function calculateFormationPosition(index, formationType, particleCount, particleIndex = 0) {
    // Use pooled object or temp object to avoid allocation
    const position = index < FORMATION_POOL_SIZE ? _formationPool[index] : _tempPosition;
    position.x = 0;
    position.y = 0;
    position.z = 0;

    switch (formationType) {
        case 'binary': {
            // Form binary patterns (0s and 1s)
            const row = Math.floor(index / 40);
            const col = index % 40;
            position.x = (col - 20) * 0.3;
            position.y = (row - 15) * 0.3;
            position.z = particleIndex === 1 ? 0 : -0.5;
            break;
        }

        case 'flow': {
            // Flowing streams
            const stream = Math.floor(index / 100);
            const along = (index % 100) * 0.01;
            position.x = Math.sin(stream) * 5 + along * 2;
            position.y = stream - 6;
            position.z = Math.cos(stream) * 5;
            break;
        }

        case 'electric': {
            // Point cloud for electric connections
            const ratio = index / particleCount;
            const radius = 3 + ratio * 3;
            const theta = ratio * 6.283185;
            const phi = ((index % 100) * 0.01) * 3.141593;
            const sinPhi = Math.sin(phi);
            position.x = radius * sinPhi * Math.cos(theta);
            position.y = radius * sinPhi * Math.sin(theta);
            position.z = radius * Math.cos(phi);
            break;
        }

        case 'ascending': {
            // Rising particles in columns
            const ascCol = index % 30;
            const ascRow = Math.floor(index / 30);
            position.x = (ascCol - 15) * 0.6;
            position.y = -6 + (ascRow % 40) * 0.3;
            position.z = (ascRow - 20) * 0.3;
            break;
        }

        case 'fusion': {
            // Core fusion pattern
            const ratio = index / particleCount;
            const fusionAngle = ratio * 6.283185;
            const fusionRadius = Math.sqrt(ratio) * 0.5;
            position.x = Math.cos(fusionAngle) * fusionRadius;
            position.y = Math.sin(fusionAngle) * fusionRadius;
            position.z = ((index % 20) - 10) * 0.02;
            break;
        }

        case 'internal': {
            // Inside the mesh - spherical distribution
            const ratio = index / particleCount;
            const internalRadius = Math.pow(ratio, 0.33);
            const internalTheta = (index * 2.4) % 6.283185;
            const internalPhi = Math.acos(2 * ratio - 1);
            const sinPhi = Math.sin(internalPhi);
            position.x = internalRadius * sinPhi * Math.cos(internalTheta);
            position.y = internalRadius * sinPhi * Math.sin(internalTheta);
            position.z = internalRadius * Math.cos(internalPhi);
            break;
        }

        case 'matrix_rain': {
            // Matrix-style vertical streams
            const matrixCol = index % 50;
            const matrixRow = Math.floor(index / 50);
            position.x = (matrixCol - 25) * 0.3;
            position.y = (matrixRow % 24 - 12) * 0.5;
            position.z = (matrixRow / 24 - 1) * 2;
            break;
        }

        default: {
            // 'standard' - Random sphere distribution
            const ratio = index / particleCount;
            const stdTheta = ratio * 6.283185;
            const stdPhi = Math.acos(2 * ((index % particleCount) / particleCount) - 1);
            const sinPhi = Math.sin(stdPhi);
            position.x = 5.0 * sinPhi * Math.cos(stdTheta);
            position.y = 5.0 * sinPhi * Math.sin(stdTheta);
            position.z = 5.0 * Math.cos(stdPhi);
            break;
        }
    }

    return position;
}
