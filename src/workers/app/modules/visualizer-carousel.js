// ==========================================
// EVZ - Orbital Carousel
// Version: 3.0 | 3D track selection system for home page
// ==========================================

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const RING_RADIUS = 4;
const ANGLE_STEP = (Math.PI * 2) / 7;
const DRAG_SENSITIVITY = 0.005;
const FRICTION = 0.92;
const SNAP_THRESHOLD = 0.003;
const SNAP_LERP = 0.08;
const CLICK_THRESHOLD = 5;
const ENTRY_DURATION = 1500;
const ENTRY_STAGGER = 50;
const SELECT_DURATION = 800;

// Easing functions
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInCubic(t) { return t * t * t; }
function lerp(a, b, t) { return a + (b - a) * t; }

// Geometry constructors by track ID
const GEOMETRY_MAP = {
	hydrogen:  () => new THREE.OctahedronGeometry(0.7, 1),
	lithium:   () => new THREE.PlaneGeometry(1.2, 1.2, 4, 4),
	sodium:    () => new THREE.BoxGeometry(0.9, 0.9, 0.9, 2, 2, 2),
	potassium: () => new THREE.ConeGeometry(0.6, 1.2, 16, 4),
	rubidium:  () => new THREE.CylinderGeometry(0.5, 0.5, 1.3, 16, 4, true),
	caesium:   () => new THREE.TorusGeometry(0.6, 0.2, 12, 24),
	francium:  () => new THREE.TorusKnotGeometry(0.55, 0.18, 64, 12),
};

// Per-track self-rotation speeds
const ROTATION_SPEEDS = {
	hydrogen:  { rx:  0.003, ry:  0.005 },
	lithium:   { rx: -0.002, ry:  0.004 },
	sodium:    { rx:  0.004, ry: -0.003 },
	potassium: { rx: -0.005, ry:  0.002 },
	rubidium:  { rx:  0.003, ry: -0.006 },
	caesium:   { rx: -0.004, ry:  0.005 },
	francium:  { rx:  0.006, ry: -0.004 },
};

class OrbitalCarousel {
	constructor(canvas, tracks, theme, startTrackId) {
		this.canvas = canvas;
		this.tracks = tracks;
		this.trackIds = Object.keys(tracks);
		this.theme = theme || 'dark';
		this.disposed = false;

		// Ring state — rotate so startTrackId is at front (max z = angle 0)
		const startIdx = startTrackId ? this.trackIds.indexOf(startTrackId) : -1;
		this.ringAngle = startIdx > 0 ? -startIdx * ANGLE_STEP : 0;
		this.velocity = 0;

		// Drag state
		this.isDragging = false;
		this.dragStartX = 0;
		this.totalDragX = 0;
		this.lastDeltas = [];

		// Animation state
		this.entryProgress = -1; // -1 = not started, 0..1 = animating, 2 = done
		this.entryStartTime = 0;
		this.entryStartPositions = [];

		this.selectProgress = -1;
		this.selectStartTime = 0;
		this.selectedIndex = -1;
		this.selectStartPositions = [];
		this.navigated = false;

		// Scene objects
		this.groups = [];
		this.raycaster = new THREE.Raycaster();
		this.pointer = new THREE.Vector2();

		// Info panel elements (set externally)
		this.infoPanel = null;
		this.infoPanelElements = null;
		this.lastActiveIndex = -1;
		this.infoFadeTimeout = null;

		// Callbacks
		this.onAccentChange = null;
		this.onNavigate = null;

		// Frame timing for frame-rate independent animation
		this.lastFrameTime = 0;

		this._boundAnimate = this._animate.bind(this);

		this._initScene();
		this._initLighting();
		this._initGeometries();
		this._bindEvents();
		this._startEntryAnimation();
		this._animate();
	}

	_initScene() {
		this.renderer = new THREE.WebGLRenderer({
			canvas: this.canvas,
			alpha: true,
			antialias: true,
		});
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this._updateSize();

		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(50, this.canvas.clientWidth / this.canvas.clientHeight, 0.1, 100);
		this.camera.position.set(0, -0.5, 8);
		this.camera.lookAt(0, 0, 0);
	}

	_initLighting() {
		this.ambientLight = new THREE.AmbientLight(0x333333, 0.5);
		this.scene.add(this.ambientLight);

		this.pointLight = new THREE.PointLight(0xffffff, 1.0);
		this.pointLight.position.set(0, 3, 8);
		this.scene.add(this.pointLight);

		this._applyTheme();
	}

	_applyTheme() {
		const isDark = this.theme === 'dark';
		this.ambientLight.intensity = isDark ? 0.5 : 1.2;
		this.pointLight.intensity = isDark ? 1.0 : 0.6;
	}

	_initGeometries() {
		for (let i = 0; i < this.trackIds.length; i++) {
			const id = this.trackIds[i];
			const track = this.tracks[id];
			const color = new THREE.Color(track.color);

			const geometry = GEOMETRY_MAP[id]();

			const mat = new THREE.MeshBasicMaterial({
				wireframe: true,
				color: color,
				transparent: true,
				opacity: 1.0,
			});
			const mesh = new THREE.Mesh(geometry, mat);

			const group = new THREE.Group();
			group.add(mesh);

			group.userData = {
				trackId: id,
				trackIndex: i,
				mesh: mesh,
				rotSpeeds: ROTATION_SPEEDS[id],
			};

			this.scene.add(group);
			this.groups.push(group);
		}
	}

	_bindEvents() {
		// Pointer
		this._onPointerDown = this._handlePointerDown.bind(this);
		this._onPointerMove = this._handlePointerMove.bind(this);
		this._onPointerUp = this._handlePointerUp.bind(this);
		this.canvas.addEventListener('pointerdown', this._onPointerDown);
		window.addEventListener('pointermove', this._onPointerMove);
		window.addEventListener('pointerup', this._onPointerUp);

		// Keyboard
		this._onKeyDown = this._handleKeyDown.bind(this);
		window.addEventListener('keydown', this._onKeyDown);

		// Resize
		this._onResize = this._handleResize.bind(this);
		window.addEventListener('resize', this._onResize);

		// Theme observer
		this._themeObserver = new MutationObserver((mutations) => {
			for (const m of mutations) {
				if (m.attributeName === 'data-theme') {
					this.theme = document.documentElement.getAttribute('data-theme') || 'dark';
					this._applyTheme();
				}
			}
		});
		this._themeObserver.observe(document.documentElement, { attributes: true });
	}

	_handlePointerDown(e) {
		if (this.entryProgress < 1 || this.selectProgress >= 0) return;
		this.isDragging = true;
		this.dragStartX = e.clientX;
		this.totalDragX = 0;
		this.lastDeltas = [];
		this.velocity = 0;
	}

	_handlePointerMove(e) {
		if (!this.isDragging) return;
		const dx = e.clientX - this.dragStartX;
		const delta = dx - this.totalDragX;
		this.totalDragX = dx;

		this.ringAngle += delta * DRAG_SENSITIVITY;

		this.lastDeltas.push(delta * DRAG_SENSITIVITY);
		if (this.lastDeltas.length > 5) this.lastDeltas.shift();
	}

	_handlePointerUp(e) {
		if (!this.isDragging) return;
		this.isDragging = false;

		// Click vs drag
		if (Math.abs(this.totalDragX) < CLICK_THRESHOLD) {
			this._handleClick(e);
			return;
		}

		// Momentum from last deltas
		if (this.lastDeltas.length > 0) {
			let sum = 0;
			for (let i = 0; i < this.lastDeltas.length; i++) sum += this.lastDeltas[i];
			this.velocity = sum / this.lastDeltas.length;
		}
	}

	_handleClick(e) {
		if (this.selectProgress >= 0) return;
		const activeIdx = this.getActiveTrackIndex();
		const rect = this.canvas.getBoundingClientRect();
		this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
		this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

		this.raycaster.setFromCamera(this.pointer, this.camera);
		const group = this.groups[activeIdx];
		const intersects = this.raycaster.intersectObjects(group.children, false);

		if (intersects.length > 0) {
			this._selectTrack(activeIdx);
		}
	}

	_handleKeyDown(e) {
		if (this.entryProgress < 1 || this.selectProgress >= 0) return;
		if (e.key === 'ArrowLeft') {
			this.velocity = 0;
			this.ringAngle -= ANGLE_STEP;
		} else if (e.key === 'ArrowRight') {
			this.velocity = 0;
			this.ringAngle += ANGLE_STEP;
		} else if (e.key === 'Enter') {
			this._selectTrack(this.getActiveTrackIndex());
		}
	}

	_handleResize() {
		this._updateSize();
	}

	_updateSize() {
		const w = this.canvas.clientWidth;
		const h = this.canvas.clientHeight;
		this.renderer.setSize(w, h, false);
		if (this.camera) {
			this.camera.aspect = w / h;
			this.camera.updateProjectionMatrix();
		}
	}

	// --- Entry Animation ---

	_startEntryAnimation() {
		this.entryStartTime = performance.now();
		this.entryProgress = 0;

		this.entryStartPositions = [];
		for (let i = 0; i < this.groups.length; i++) {
			this.entryStartPositions.push({
				x: (Math.random() - 0.5) * 20,
				y: (Math.random() - 0.5) * 20,
				z: -10 - Math.random() * 15,
			});
			this.groups[i].scale.setScalar(0.01);
		}
	}

	_updateEntryAnimation(now) {
		const elapsed = now - this.entryStartTime;

		let allDone = true;
		for (let i = 0; i < this.groups.length; i++) {
			const staggeredElapsed = elapsed - i * ENTRY_STAGGER;
			if (staggeredElapsed < 0) {
				allDone = false;
				continue;
			}
			const t = Math.min(staggeredElapsed / ENTRY_DURATION, 1);
			const e = easeOutCubic(t);

			const start = this.entryStartPositions[i];
			const angle = this.ringAngle + i * ANGLE_STEP;
			const targetX = RING_RADIUS * Math.sin(angle);
			const targetZ = RING_RADIUS * Math.cos(angle);

			this.groups[i].position.x = lerp(start.x, targetX, e);
			this.groups[i].position.y = lerp(start.y, 0, e);
			this.groups[i].position.z = lerp(start.z, targetZ, e);

			const d = (targetZ + RING_RADIUS) / (2 * RING_RADIUS);
			const targetScale = lerp(0.35, 1.0, d);
			this.groups[i].scale.setScalar(lerp(0.01, targetScale, e));

			const dPow = Math.pow(d, 1.5);
			const targetOpacity = lerp(0.08, 1.0, dPow);
			this.groups[i].userData.mesh.material.opacity = targetOpacity * e;

			if (t < 1) allDone = false;
		}

		if (allDone) {
			this.entryProgress = 2; // done
			if (this.infoPanel) {
				const panel = this.infoPanel;
				panel.style.transition = 'opacity 1.4s ease';
				panel.style.opacity = '1';
				setTimeout(() => { panel.style.transition = ''; panel.style.opacity = ''; }, 1450);
			}
		}
	}

	// --- Selection Animation ---

	_selectTrack(index) {
		if (this.selectProgress >= 0) return;
		this.selectedIndex = index;
		this.selectProgress = 0;
		this.selectStartTime = performance.now();

		this.selectStartPositions = [];
		for (let i = 0; i < this.groups.length; i++) {
			const g = this.groups[i];
			this.selectStartPositions.push({
				x: g.position.x,
				y: g.position.y,
				z: g.position.z,
				scale: g.scale.x,
			});
		}
	}

	_updateSelectAnimation(now) {
		const elapsed = now - this.selectStartTime;
		const t = Math.min(elapsed / SELECT_DURATION, 1);
		const e = easeInCubic(t);

		for (let i = 0; i < this.groups.length; i++) {
			const start = this.selectStartPositions[i];
			const g = this.groups[i];

			if (i === this.selectedIndex) {
				g.position.x = lerp(start.x, 0, e);
				g.position.y = lerp(start.y, 0, e);
				g.position.z = lerp(start.z, 7.5, e);
				g.scale.setScalar(lerp(start.scale, 3.0, e));
			} else {
				g.userData.mesh.material.opacity = lerp(1, 0, e);
			}
		}

		if (t >= 1 && !this.navigated) {
			this.navigated = true;
			this.disposed = true;
			const trackId = this.trackIds[this.selectedIndex];
			if (this.onNavigate) {
				this.onNavigate(trackId);
			} else {
				window.location.href = '/' + trackId;
			}
		}
	}

	// --- Ring Layout ---

	getActiveTrackIndex() {
		// Front-most geometry (max z) is active
		let bestIdx = 0;
		let bestZ = -Infinity;
		for (let i = 0; i < this.groups.length; i++) {
			const angle = this.ringAngle + i * ANGLE_STEP;
			const z = RING_RADIUS * Math.cos(angle);
			if (z > bestZ) {
				bestZ = z;
				bestIdx = i;
			}
		}
		return bestIdx;
	}

	_updateRingPositions() {
		for (let i = 0; i < this.groups.length; i++) {
			const angle = this.ringAngle + i * ANGLE_STEP;
			const x = RING_RADIUS * Math.sin(angle);
			const z = RING_RADIUS * Math.cos(angle);

			this.groups[i].position.x = x;
			this.groups[i].position.y = 0;
			this.groups[i].position.z = z;

			// Depth factor
			const d = (z + RING_RADIUS) / (2 * RING_RADIUS);
			const scale = lerp(0.35, 1.0, d);
			this.groups[i].scale.setScalar(scale);

			// Opacity by depth — power curve so non-front items dim aggressively
			const dPow = Math.pow(d, 1.5);
			this.groups[i].userData.mesh.material.opacity = lerp(0.08, 1.0, dPow);
		}
	}

	_updateSelfRotation(ts) {
		for (let i = 0; i < this.groups.length; i++) {
			const speeds = this.groups[i].userData.rotSpeeds;
			this.groups[i].rotation.x += speeds.rx * ts;
			this.groups[i].rotation.y += speeds.ry * ts;
		}
	}

	// --- Info Panel ---

	setInfoPanel(panel, elements) {
		this.infoPanel = panel;
		this.infoPanelElements = elements;
		if (this.entryProgress < 2 && panel) { panel.style.opacity = '0'; panel.style.transition = 'none'; }
	}

	_updateInfoPanel() {
		if (!this.infoPanelElements) return;

		const activeIdx = this.getActiveTrackIndex();
		if (activeIdx === this.lastActiveIndex) return;

		const id = this.trackIds[activeIdx];
		const track = this.tracks[id];
		const els = this.infoPanelElements;

		// Fade out
		if (this.infoPanel) this.infoPanel.classList.add('fading');

		clearTimeout(this.infoFadeTimeout);
		this.infoFadeTimeout = setTimeout(() => {
			els.symbol.textContent = track.symbol;
			els.symbol.style.color = track.color;
			els.symbol.style.textShadow = `0 0 20px ${track.color}, 0 0 40px ${track.color}`;
			els.name.textContent = track.name.toUpperCase();
			els.meta.textContent = `${track.geometry.name} | ${track.bpm} | ${track.length}`;
			els.hint.href = '/' + id;

			if (this.infoPanel) this.infoPanel.classList.remove('fading');
		}, 200);

		// Update CSS accent
		document.documentElement.style.setProperty('--accent', track.color);
		if (this.onAccentChange) this.onAccentChange(track.color);

		this.lastActiveIndex = activeIdx;
	}

	// --- Main Loop ---

	_animate() {
		if (this.disposed) return;
		requestAnimationFrame(this._boundAnimate);

		if (document.hidden) return;

		const now = performance.now();

		// Frame-rate independent timing
		const rawDt = this.lastFrameTime > 0 ? (now - this.lastFrameTime) / 1000 : 1 / 60;
		const dt = Math.min(rawDt, 0.1); // cap at 100ms to prevent huge jumps
		this.lastFrameTime = now;
		const ts = dt * 60; // 1.0 at 60fps, 2.0 at 30fps, 0.5 at 120fps

		// Entry animation
		if (this.entryProgress >= 0 && this.entryProgress < 2) {
			this._updateEntryAnimation(now);
			this._updateSelfRotation(ts);
			this.renderer.render(this.scene, this.camera);
			return;
		}

		// Selection animation
		if (this.selectProgress >= 0) {
			this._updateSelectAnimation(now);
			this._updateSelfRotation(ts);
			this.renderer.render(this.scene, this.camera);
			return;
		}

		// Physics: momentum + friction + snap (frame-rate independent)
		if (!this.isDragging) {
			if (Math.abs(this.velocity) > SNAP_THRESHOLD) {
				this.ringAngle += this.velocity * ts;
				this.velocity *= Math.pow(FRICTION, ts);
			} else {
				this.velocity = 0;
				// Snap to nearest step with convergence threshold
				const nearest = Math.round(this.ringAngle / ANGLE_STEP) * ANGLE_STEP;
				const snapDelta = nearest - this.ringAngle;
				if (Math.abs(snapDelta) < 0.0001) {
					this.ringAngle = nearest;
				} else {
					const snapAlpha = 1 - Math.pow(1 - SNAP_LERP, ts);
					this.ringAngle = lerp(this.ringAngle, nearest, snapAlpha);
				}
			}
		}

		this._updateRingPositions();
		this._updateSelfRotation(ts);
		this._updateInfoPanel();

		this.renderer.render(this.scene, this.camera);
	}

	// --- Cleanup ---

	dispose() {
		this.disposed = true;

		this.canvas.removeEventListener('pointerdown', this._onPointerDown);
		window.removeEventListener('pointermove', this._onPointerMove);
		window.removeEventListener('pointerup', this._onPointerUp);
		window.removeEventListener('keydown', this._onKeyDown);
		window.removeEventListener('resize', this._onResize);

		if (this._themeObserver) this._themeObserver.disconnect();
		clearTimeout(this.infoFadeTimeout);

		for (let i = 0; i < this.groups.length; i++) {
			const g = this.groups[i];
			g.userData.mesh.geometry.dispose();
			g.userData.mesh.material.dispose();
			this.scene.remove(g);
		}
		this.groups.length = 0;

		this.renderer.dispose();

		// Null references so the WebGL renderer, scene graph, and canvas can be GC'd
		// if the carousel instance itself is retained anywhere.
		this.scene = null;
		this.camera = null;
		this.renderer = null;
		this.canvas = null;
	}
}

export function initCarousel(canvas, tracks, theme, startTrackId) {
	// WebGL availability check
	try {
		const testCanvas = document.createElement('canvas');
		const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
		if (!gl) return null;
	} catch (e) {
		return null;
	}

	try {
		return new OrbitalCarousel(canvas, tracks, theme, startTrackId);
	} catch (e) {
		console.error('Carousel init failed:', e);
		return null;
	}
}
