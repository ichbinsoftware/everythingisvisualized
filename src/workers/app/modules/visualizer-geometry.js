// ==========================================
// EVZ - Geometry
// Version: 3.0 | Factory for creating 3D geometries
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// Geometry pool — caches geometries across phase transitions for reuse
const geometryPool = new Map();
const geometryRefCounts = new Map();

/**
 * Creates low-detail geometry for a track's shape style.
 * Used by instanced render modes (holodeck, chasm, matrix, chains).
 * @param {number} shapeStyle - Track shape index (0-8)
 * @param {number} scale - Size multiplier
 * @returns {THREE.BufferGeometry}
 */
function getTrackShape(shapeStyle, scale) {
  const s = shapeStyle;
  if (s === 0) return new THREE.ConeGeometry(1.0 * scale, 2.0 * scale, 8, 4);
  if (s === 1) return new THREE.TorusKnotGeometry(0.8 * scale, 0.3 * scale, 32, 8);
  if (s === 2) return new THREE.PlaneGeometry(2.0 * scale, 2.0 * scale, 2, 2);
  if (s === 3) return new THREE.OctahedronGeometry(1.0 * scale, 0);
  if (s === 4) return new THREE.BoxGeometry(1.4 * scale, 1.4 * scale, 1.4 * scale);
  if (s === 5) return new THREE.TorusGeometry(0.8 * scale, 0.3 * scale, 8, 16);
  if (s === 6) return new THREE.CylinderGeometry(0.8 * scale, 0.8 * scale, 2.0 * scale, 8, 2);
  if (s === 8) return new THREE.IcosahedronGeometry(1.0 * scale, 0);
  return new THREE.SphereGeometry(1.0 * scale, 8, 8);
}

/**
 * Creates geometry based on the render mode and configuration.
 * @param {string} renderMode - The current render mode.
 * @param {object} detailConfig - Object containing detail, tubeDetail, radialDetail.
 * @param {object} config - General config object containing shapeStyle.
 * @returns {THREE.BufferGeometry} The created geometry.
 */
export function createGeometry(renderMode, detailConfig, config) {
  const { detail, tubeDetail, radialDetail } = detailConfig;
  const poolKey = `${renderMode}:${config.shapeStyle}:${detail}:${tubeDetail}:${radialDetail}`;
  
  let geo;
  const cached = geometryPool.get(poolKey);
  
  if (cached) {
    geo = cached;
  } else {
    if (renderMode === 'plane' || renderMode === 'infinite_grid') {
      // Large plane for grid effects
      geo = new THREE.PlaneGeometry(20, 20, detail * 4, detail * 4);
    } else if (renderMode === 'disc') {
      // Circular disc - authentic for cymatics/Chladni plates
      geo = new THREE.CircleGeometry(2.5, 64);
    } else if (renderMode === 'dome') {
      // Hemisphere dome - for aurora/sky effects
      geo = new THREE.SphereGeometry(4, detail * 3, detail * 2, 0, Math.PI * 2, 0, Math.PI / 2);
    } else if (renderMode === 'cylinder_inside') {
      // Cylinder viewed from inside - immersive surrounding effect
      geo = new THREE.CylinderGeometry(5, 5, 8, 64, 24, true);
      // Flip UVs and normals to render inside surface correctly
      const pos = geo.attributes.position;
      const norm = geo.attributes.normal;
      for (let i = 0; i < norm.count; i++) {
        norm.setXYZ(i, -norm.getX(i), -norm.getY(i), -norm.getZ(i));
      }
      norm.needsUpdate = true;
    } else if (renderMode === 'low_poly') {
      // Low detail geometry
      geo = new THREE.DodecahedronGeometry(1.5, 0);
    } else if (renderMode === 'voxel' || renderMode === 'voxel_decay') {
      // Box geometry for voxel effects
      geo = new THREE.BoxGeometry(2, 2, 2, 8, 8, 8);
    } else if (renderMode === 'edges_only' || renderMode === 'lines_only') {
      // Use edges geometry based on track's shape
      let tempGeo;
      const s = config.shapeStyle;
      if(s === 0) tempGeo = new THREE.ConeGeometry(1.2, 2.5, 24, 8);
      else if(s === 1) tempGeo = new THREE.TorusKnotGeometry(1, 0.3, 64, 16);
      else if(s === 2) tempGeo = new THREE.PlaneGeometry(3, 3, 8, 8);
      else if(s === 3) tempGeo = new THREE.OctahedronGeometry(1.5, 1);
      else if(s === 4) tempGeo = new THREE.BoxGeometry(2, 2, 2);
      else if(s === 5) tempGeo = new THREE.TorusGeometry(1.2, 0.4, 16, 32);
      else if(s === 6) tempGeo = new THREE.CylinderGeometry(1, 1, 3, 24, 8);
      else if(s === 8) tempGeo = new THREE.IcosahedronGeometry(1.5, 1);
      else tempGeo = new THREE.SphereGeometry(1.5, 16, 16);
      geo = new THREE.EdgesGeometry(tempGeo);
      tempGeo.dispose();
    } else if (renderMode === 'network') {
      // Create network node geometry
      geo = new THREE.IcosahedronGeometry(0.05, 0);
    } else if (renderMode === 'brutalist') {
      // Hard-edged geometry
      geo = new THREE.BoxGeometry(2, 3, 1, 1, 1, 1);
    } else if (renderMode === 'torus') {
      // Torus ring — used by CORONA ("Eclipse Halo")
      geo = new THREE.TorusGeometry(1.5, 0.5, radialDetail, radialDetail * 3);
    } else if (renderMode === 'terrain_mesh') {
      // Terrain mesh - heightmap plane for climate data
      geo = new THREE.PlaneGeometry(15, 15, detail * 6, detail * 6);
    } else if (renderMode === 'quantum_cube') {
      // Quantum superposition - perfect cube
      geo = new THREE.BoxGeometry(2, 2, 2, 1, 1, 1);
    } else if (renderMode === 'dna_helix') {
      // DNA double helix using torus knot as base
      geo = new THREE.TorusKnotGeometry(1.2, 0.15, tubeDetail * 2, 24, 2, 3);
    } else if (renderMode === 'planet_sphere') {
      // Perfect sphere for planetary visualization
      geo = new THREE.SphereGeometry(2, detail * 4, detail * 4);
    } else if (renderMode === 'volumetric_grid') {
      // HOLODECK: 8x8x8 = 512 instances of track's shape in construction grid
      const gridSize = 8;
      const instanceCount = gridSize * gridSize * gridSize;

      geo = getTrackShape(config.shapeStyle, 0.25);

      // xyz attribute stores grid position (-3.5 to +3.5)
      const xyz = new Float32Array(instanceCount * 3);
      let idx = 0;
      const half = (gridSize - 1) / 2;
      for (let x = 0; x < gridSize; x++) {
        for (let y = 0; y < gridSize; y++) {
          for (let z = 0; z < gridSize; z++) {
            xyz[idx++] = x - half;
            xyz[idx++] = y - half;
            xyz[idx++] = z - half;
          }
        }
      }
      geo.setAttribute('xyz', new THREE.InstancedBufferAttribute(xyz, 3));
      geo._holodeckInstanceCount = instanceCount;
    } else if (renderMode === 'network_growth') {
      // Similar to network but larger nodes
      geo = new THREE.IcosahedronGeometry(0.1, 1);
    } else if (renderMode === 'pure_geometry') {
      // Minimalist rectangular monolith
      geo = new THREE.BoxGeometry(1, 4, 0.5, 1, 1, 1);
    } else if (renderMode === 'bio_architecture') {
      // Bio-architectural fusion - box with organic subdivisions
      geo = new THREE.BoxGeometry(2.5, 3.5, 1.5, 8, 12, 6);
    } else if (renderMode === 'quantum_pairs') {
      // Quantum entangled pairs - two cubes
      geo = new THREE.BoxGeometry(1.5, 1.5, 1.5, 2, 2, 2);
    } else if (renderMode === 'latent_morph') {
      // AI latent space - morphing icosahedron for smooth transitions
      geo = new THREE.IcosahedronGeometry(1.8, 2);
    } else if (renderMode === 'chasm') {
      // CHASM: Instanced geometry using track's shape style
      // Use lower detail since we have 2560 instances
      geo = getTrackShape(config.shapeStyle, 0.5);

      // Configuration - optimized for performance (640 instances)
      const rowCount = 20;
      const columnCount = 32;
      const layerCount = 1;
      const instanceCount = rowCount * columnCount * layerCount;

      // Create rcl (row, column, layer) attribute for each instance
      const rcl = new Float32Array(instanceCount * 3);
      let idx = 0;
      for (let i = 0; i < rowCount; i++) {
        for (let j = 0; j < layerCount; j++) {
          for (let k = 0; k < columnCount; k++) {
            rcl[idx++] = i;  // row
            rcl[idx++] = k;  // column
            rcl[idx++] = j;  // layer
          }
        }
      }

      geo.setAttribute('rcl', new THREE.InstancedBufferAttribute(rcl, 3));
      geo._chasmInstanceCount = instanceCount;  // Store for mesh creation
    } else if (renderMode === 'matrix') {
      // MATRIX: 7x7x7 = 343 instances in 3D grid using track's shape
      const gridSize = 7;
      const instanceCount = gridSize * gridSize * gridSize;

      geo = getTrackShape(config.shapeStyle, 0.3);

      // xyz attribute stores grid position (-3 to +3)
      const xyz = new Float32Array(instanceCount * 3);
      let idx = 0;
      const half = Math.floor(gridSize / 2);
      for (let x = 0; x < gridSize; x++) {
        for (let y = 0; y < gridSize; y++) {
          for (let z = 0; z < gridSize; z++) {
            xyz[idx++] = x - half;
            xyz[idx++] = y - half;
            xyz[idx++] = z - half;
          }
        }
      }
      geo.setAttribute('xyz', new THREE.InstancedBufferAttribute(xyz, 3));
      geo._matrixInstanceCount = instanceCount;


    } else if (renderMode === 'metropolis') {
      // METROPOLIS: 15x15 = 225 building instances using track's shape
      const gridSize = 15;
      const instanceCount = gridSize * gridSize;

      // Use track's shape style for building geometry
      const s = config.shapeStyle;
      if (s === 0) geo = new THREE.ConeGeometry(0.4, 1.0, 8, 4);
      else if (s === 1) geo = new THREE.TorusKnotGeometry(0.3, 0.1, 32, 8);
      else if (s === 2) geo = new THREE.PlaneGeometry(0.8, 0.8, 2, 2);
      else if (s === 3) geo = new THREE.OctahedronGeometry(0.4, 0);
      else if (s === 4) geo = new THREE.BoxGeometry(0.8, 1.0, 0.8);  // Box for buildings
      else if (s === 5) geo = new THREE.TorusGeometry(0.3, 0.12, 8, 16);
      else if (s === 6) geo = new THREE.CylinderGeometry(0.35, 0.35, 1.0, 8, 2);
      else if (s === 8) geo = new THREE.IcosahedronGeometry(0.4, 0);
      else geo = new THREE.BoxGeometry(0.8, 1.0, 0.8);  // Default to box for city buildings

      // xyz attribute stores grid position
      const xyz = new Float32Array(instanceCount * 3);
      let idx = 0;
      const half = Math.floor(gridSize / 2);
      for (let x = 0; x < gridSize; x++) {
        for (let z = 0; z < gridSize; z++) {
          xyz[idx++] = x - half;
          xyz[idx++] = 0;  // Y will be calculated in shader
          xyz[idx++] = z - half;
        }
      }
      geo.setAttribute('xyz', new THREE.InstancedBufferAttribute(xyz, 3));
      geo._metropolisInstanceCount = instanceCount;
    } else if (renderMode === 'chains') {
      // CHAINS: Linked geometry instances
      const linkCount = 40;

      geo = getTrackShape(config.shapeStyle, 0.5);

      const xyz = new Float32Array(linkCount * 3);

      const dummy = new THREE.Object3D();

      let idx = 0;

      for (let i = 0; i < linkCount; i++) {
          // Simple vertical chain
          const y = (i - linkCount / 2) * 0.8;

          xyz[idx++] = (Math.random() - 0.5) * 5.0; // Random X spread
          xyz[idx++] = y;
          xyz[idx++] = (Math.random() - 0.5) * 5.0; // Random Z spread

          // Rotate every other link 90 degrees
          dummy.rotation.set(0, i % 2 === 0 ? Math.PI / 2 : 0, 0);
          dummy.updateMatrix();

          // We can't easily pass full matrix in attributes without modifying shader significantly
          // So we will just rely on standard shader rotation or just position here
          // For simplicity in this engine, we'll just position them
      }

      geo.setAttribute('xyz', new THREE.InstancedBufferAttribute(xyz, 3));
      geo._chainsInstanceCount = linkCount;

    } else if (renderMode === 'shatter_box') {
      // FISSION: 6x6x6 = 216 cubes that form a big box and shatter apart
      const gridSize = 6;
      const instanceCount = gridSize * gridSize * gridSize;

      // Small cube geometry for each fragment
      geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);

      // xyz attribute stores grid position (-2.5 to +2.5)
      const xyz = new Float32Array(instanceCount * 3);
      // Random offset for each cube's explosion direction
      const rnd = new Float32Array(instanceCount * 3);
      let idx = 0;
      let rndIdx = 0;
      const half = (gridSize - 1) / 2;

      for (let x = 0; x < gridSize; x++) {
        for (let y = 0; y < gridSize; y++) {
          for (let z = 0; z < gridSize; z++) {
            xyz[idx++] = x - half;
            xyz[idx++] = y - half;
            xyz[idx++] = z - half;
            // Random explosion direction (normalized-ish)
            rnd[rndIdx++] = (Math.random() - 0.5) * 2.0;
            rnd[rndIdx++] = (Math.random() - 0.5) * 2.0;
            rnd[rndIdx++] = (Math.random() - 0.5) * 2.0;
          }
        }
      }
      geo.setAttribute('xyz', new THREE.InstancedBufferAttribute(xyz, 3));
      geo.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 3));
      geo._fissionInstanceCount = instanceCount;

    } else if (renderMode === 'brutalist_knot') {
      // BRUTALIST_KNOT: 200 Heavy concrete slabs along the knot path
      const slabCount = 200;
      geo = new THREE.BoxGeometry(0.5, 0.8, 0.2); // Tall, thin slabs
      
      // We need to pass position AND rotation (orientation) to the instances
      // Since we don't have a full matrix attribute in the standard shader, 
      // we will rely on createMeshes to set the static matrix positions.
      // So we just need to flag this geometry to be handled there.
      
      geo._brutalistInstanceCount = slabCount;

    } else {
      // Standard geometry selection
      const s = config.shapeStyle;
      if(s === 0) geo = new THREE.ConeGeometry(1.2, 2.5, detail * 2.5, Math.floor(detail / 1.5));
      else if(s === 1) geo = new THREE.TorusKnotGeometry(1, 0.3, tubeDetail, radialDetail);
      else if(s === 2) geo = new THREE.PlaneGeometry(3, 3, detail * 2.5, detail * 2.5);
      else if(s === 3) geo = new THREE.OctahedronGeometry(1.5, Math.floor(detail / 2));
      else if(s === 4) geo = new THREE.BoxGeometry(2, 2, 2, detail, detail, detail);
      else if(s === 5) geo = new THREE.TorusGeometry(1.2, 0.4, radialDetail, radialDetail * 2.5);
      else if(s === 6) geo = new THREE.CylinderGeometry(1, 1, 3, detail * 2.5, Math.floor(detail / 1.5), true);
      else if(s === 8) geo = new THREE.IcosahedronGeometry(1.5, Math.floor(detail / 2));
      else geo = new THREE.SphereGeometry(1.5, detail * 2.5, detail * 2.5);
    }
    
    // Tag geometry with pool key for tracking
    geo.userData.poolKey = poolKey;
    geometryPool.set(poolKey, geo);

    // Cap pool size — evict unreferenced entries to bound GPU memory
    if (geometryPool.size > 20) {
      for (const [key, g] of geometryPool) {
        if ((geometryRefCounts.get(key) || 0) <= 0 && key !== poolKey) {
          g.dispose();
          geometryPool.delete(key);
          geometryRefCounts.delete(key);
          break; // Evict one at a time
        }
      }
    }
  }
  
  // Update reference count
  const count = (geometryRefCounts.get(poolKey) || 0) + 1;
  geometryRefCounts.set(poolKey, count);
  
  return geo;
}

/**
 * Releases a geometry reference back to the pool.
 * If reference count reaches zero, the geometry is disposed and removed from pool.
 * @param {THREE.BufferGeometry} geo - The geometry to release.
 */
export function releaseGeometry(geo) {
  if (!geo || !geo.userData.poolKey) return;
  
  const poolKey = geo.userData.poolKey;
  const count = (geometryRefCounts.get(poolKey) || 0) - 1;
  
  if (count <= 0) {
    // No more references, dispose GPU resources and remove from cache
    geo.dispose();
    geometryPool.delete(poolKey);
    geometryRefCounts.delete(poolKey);
    console.log(`[EVZ] Disposed geometry: ${poolKey}`);
  } else {
    geometryRefCounts.set(poolKey, count);
  }
}

/**
 * Disposes all cached geometries and clears the pool.
 */
export function disposeGeometryPool() {
  for (const geo of geometryPool.values()) geo.dispose();
  geometryPool.clear();
}

/**
 * Creates an InstancedMesh with identity matrices for all instances.
 * @param {THREE.BufferGeometry} geo - Geometry (must have instance count stored).
 * @param {THREE.Material} mat - Material.
 * @param {number} instanceCount - Number of instances.
 * @returns {THREE.InstancedMesh}
 */
function createInstancedMesh(geo, mat, instanceCount) {
  const mesh = new THREE.InstancedMesh(geo, mat, instanceCount);
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < instanceCount; i++) {
    mesh.setMatrixAt(i, identity);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/**
 * Creates the main mesh and optional wireframe mesh.
 * @param {THREE.BufferGeometry} geo - The geometry to use.
 * @param {THREE.Material} mat - The material to use.
 * @param {string} renderMode - The current render mode.
 * @param {string} color - The base color.
 * @param {object} phaseConfig - The configuration for the current phase.
 * @returns {object} An object containing { mesh, wireMesh }.
 */
export function createMeshes(geo, mat, renderMode, color, phaseConfig) {
  let mesh, wireMesh = null;

  // Create mesh with appropriate material
  if (renderMode === 'edges_only' || renderMode === 'lines_only') {
    mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: color, linewidth: 2 }));
  } else if (renderMode === 'chasm') {
    // CHASM uses InstancedMesh for performance
    mesh = createInstancedMesh(geo, mat, geo._chasmInstanceCount || 640);
  } else if (renderMode === 'matrix') {
    // MATRIX uses InstancedMesh for 3D grid
    mesh = createInstancedMesh(geo, mat, geo._matrixInstanceCount || 343);
  } else if (renderMode === 'metropolis') {
    // METROPOLIS uses InstancedMesh for procedural city
    mesh = createInstancedMesh(geo, mat, geo._metropolisInstanceCount || 225);
  } else if (renderMode === 'chains') {
    // CHAINS uses InstancedMesh
    const instanceCount = geo._chainsInstanceCount || 40;
    mesh = createInstancedMesh(geo, mat, instanceCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < instanceCount; i++) {
        const y = (i - instanceCount / 2) * 0.8;
        // Spiral chain
        const angle = i * 0.2;
        const r = 2.0;
        
        dummy.position.set(
            Math.cos(angle) * r, 
            y, 
            Math.sin(angle) * r
        );
        
        // Rotate every other link
        dummy.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, 0, 0);
        dummy.lookAt(0, y, 0); // Face center
        
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  } else if (renderMode === 'brutalist_knot') {
    // BRUTALIST KNOT uses InstancedMesh
    const instanceCount = geo._brutalistInstanceCount || 200;
    mesh = createInstancedMesh(geo, mat, instanceCount);
    const dummy = new THREE.Object3D();
    
    // Torus Knot Parameters (p=2, q=3)
    const p = 2; const q = 3; 
    const radius = 1.2; // Scale
    
    for (let i = 0; i < instanceCount; i++) {
        const t = (i / instanceCount) * Math.PI * 2 * 10; 
        const angle = (i / instanceCount) * Math.PI * 2;
        
        // Position
        const x = (radius + Math.cos(q * angle) * 0.4) * Math.cos(p * angle);
        const y = (radius + Math.cos(q * angle) * 0.4) * Math.sin(p * angle);
        const z = Math.sin(q * angle) * 0.4;
        
        dummy.position.set(x, y, z);
        
        // Abstract Orientation: Random Rotation instead of smooth curve
        dummy.rotation.set(
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2,
            Math.random() * Math.PI * 2
        );
        
        // Abstract Scale: Long shards and varied blocks
        const scaleX = 0.5 + Math.random() * 1.5;
        const scaleY = 0.2 + Math.random() * 3.0; // Long shards
        const scaleZ = 0.5 + Math.random() * 1.5;
        dummy.scale.set(scaleX, scaleY, scaleZ);
        
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  } else if (renderMode === 'volumetric_grid') {
    // HOLODECK uses InstancedMesh for 3D construction grid
    mesh = createInstancedMesh(geo, mat, geo._holodeckInstanceCount || 512);
  } else if (renderMode === 'shatter_box') {
    // FISSION uses InstancedMesh for shatter/reform cubes
    mesh = createInstancedMesh(geo, mat, geo._fissionInstanceCount || 216);
  } else {
    mesh = new THREE.Mesh(geo, mat);
  }

  mesh.visible = true;

  // Apply special transformations for certain render modes
  if (renderMode === 'terrain_mesh') {
    mesh.rotation.x = -Math.PI / 2; // Horizontal plane
  }

  if (renderMode === 'dome') {
    mesh.rotation.x = Math.PI; // Flip dome so curved part is above viewer
    mesh.position.y = 2; // Position above viewer
  }

  if (renderMode === 'disc') {
    mesh.rotation.x = -Math.PI / 2; // Make disc horizontal
  }
  
  if (renderMode === 'transparent' || renderMode === 'translucent') {
     mat.transparent = true;
     mat.opacity = 0.3;
  }
  
  // Handle wireframe based on render mode
  if (renderMode === 'edges_only' || renderMode === 'lines_only' || renderMode === 'chasm' || renderMode === 'matrix' || renderMode === 'metropolis' || renderMode === 'volumetric_grid' || renderMode === 'shatter_box') {
    // No secondary wireframe needed for edge modes or instanced meshes as the main mesh handles it
    wireMesh = null;
  } else {
    // Standard secondary wireframe for extra glow
    const wireMat = new THREE.MeshBasicMaterial({ color: color, wireframe: true, transparent: true, opacity: 0.1 });
    wireMesh = new THREE.Mesh(geo, wireMat);
    wireMesh.scale.setScalar(1.05);
  }
  
  return { mesh, wireMesh };
}
