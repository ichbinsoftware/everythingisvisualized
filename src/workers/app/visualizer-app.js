// ==========================================
// Visualizer App - Main Orchestrator
// Version: 3.0 | Modular Architecture
// ==========================================

import { AudioController, audioMsg } from './modules/visualizer-audio.js';
import { SpanPool, LyricEngine } from './modules/visualizer-lyrics.js';

class VisualizerState {
	constructor() {
		this.isPlaying = false;
		this.currentPhaseName = "ORIGIN";
		this.currentParticleName = "BREATH";
		this.currentRenderMode = "standard";
		this.currentMotionMode = "SPIN";
		this.currentTransition = "";
		this.isTabVisible = !document.hidden;
		this.lastX = 0;
		this.lastY = 0;
		this.isDragging = false;
	}
}

let worker, audioController;
let lyricEngine;
let resizeTimeout;
let inputHandlers = null; // { onMove, onDown, onUp } — held so cleanup can detach them

const appState = new VisualizerState();
const aperture = { el: null, glow: null, state: 'loading', parallaxX: 0, parallaxY: 0 };

let _controlsTimer = null;
function showControls() {
	document.body.classList.add('controls-active');
	clearTimeout(_controlsTimer);
	_controlsTimer = null;
	if (appState.isPlaying) {
		_controlsTimer = setTimeout(() => {
			document.body.classList.remove('controls-active');
			_controlsTimer = null;
		}, 3000);
	}
}
const spanPool = new SpanPool(300);

// Theme Logic
const themeToggle = document.getElementById('themeToggle');
if (themeToggle) {
	themeToggle.addEventListener('click', () => {
		const newTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
		document.documentElement.setAttribute('data-theme', newTheme);
		localStorage.setItem('evr-theme', newTheme);
	});
}

document.documentElement.setAttribute('data-theme', localStorage.getItem('evr-theme') || 'dark');

// PAGE VISIBILITY API - Stop rendering when tab is hidden
document.addEventListener('visibilitychange', () => {
	appState.isTabVisible = !document.hidden;
	if (worker) {
		worker.postMessage({
			type: 'VISIBILITY',
			payload: appState.isTabVisible
		});
	}
	// AUDIO LIFECYCLE MANAGEMENT (Optimization)
	if (audioController && audioController.actx) {
		if (document.hidden) {
			audioController.actx.suspend();
		} else if (appState.isPlaying) {
			audioController.actx.resume();
		}
	}
});

// CLEANUP FUNCTION
function cleanupAndExit(url) {
	appState.isPlaying = false;
	if (inputHandlers) {
		document.removeEventListener('mousemove', inputHandlers.onMove);
		document.removeEventListener('mousedown', inputHandlers.onDown);
		document.removeEventListener('mouseup', inputHandlers.onUp);
		document.removeEventListener('touchmove', inputHandlers.onMove);
		document.removeEventListener('touchstart', inputHandlers.onDown);
		document.removeEventListener('touchend', inputHandlers.onUp);
		inputHandlers = null;
	}
	if (worker) {
		worker.postMessage({
			type: 'DISPOSE'
		});
		worker.terminate();
		worker = null;
	}
	if (audioController) {
		audioController.dispose().then(() => {
			if (url) window.location.href = url;
		});
	} else {
		if (url) window.location.href = url;
	}
}

window.addEventListener('beforeunload', () => {
	if (worker) {
		worker.postMessage({ type: 'DISPOSE' });
		worker.terminate();
	}
});

window.onload = () => {
	// Loader will be hidden when worker sends RENDER_STARTED
	if (CONFIG.track) {
		sessionStorage.setItem('evz-last-track', CONFIG.id);
		initPlayer();
	} else {
		document.getElementById('loader').classList.add('hidden');
	}
};

function initPlayer() {
	const canvas = document.getElementById('viz');

	// Grab aperture element (only exists on track pages)
	aperture.el = document.getElementById('aperture');
	aperture.glow = document.getElementById('aperture-glow');

	// Safari/older browser compatibility check
	if (typeof canvas.transferControlToOffscreen !== 'function') {
		console.error('OffscreenCanvas not supported - requires Safari 16.4+ or modern Chrome/Firefox');
		document.getElementById('loader').classList.add('hidden');
		if (aperture.el) aperture.el.classList.remove('state-loading');
		const timeDisplay = document.getElementById('time-display');
		if (timeDisplay) {
			timeDisplay.innerHTML = 'BROWSER NOT SUPPORTED // Requires Safari 16.4+ or Chrome/Firefox';
			timeDisplay.style.color = '#ff8844';
		}
		return;
	}

	const offscreen = canvas.transferControlToOffscreen();

	// Loading progress: expand aperture circle
	if (aperture.el) aperture.el.style.setProperty('--load-radius', '30%');
	const geoMap = {
		'Octahedron': {
			shapeStyle: 3,
			deformType: 1
		},
		'Torus Knot': {
			shapeStyle: 1,
			deformType: 0
		},
		'Plane': {
			shapeStyle: 2,
			deformType: 2
		},
		'Cone': {
			shapeStyle: 0,
			deformType: 1
		},
		'Box': {
			shapeStyle: 4,
			deformType: 1
		},
		'Cylinder': {
			shapeStyle: 6,
			deformType: 2
		},
		'Torus': {
			shapeStyle: 5,
			deformType: 0
		},
		'Icosahedron': {
			shapeStyle: 8,
			deformType: 1
		},
		'Sphere': {
			shapeStyle: 7,
			deformType: 0
		}
	};
	const baseConfig = geoMap[CONFIG.geo.name] || {
		shapeStyle: 0,
		deformType: 0
	};
	const pConfig = {
		...baseConfig
	};

	// RANDOM PARTICLE EFFECT SELECTION
	if (CONFIG.particleEffects && CONFIG.particleEffects.length > 0) {
		const randomIndex = Math.floor(Math.random() * CONFIG.particleEffects.length);
		const chosenEffectMode = CONFIG.particleEffects[randomIndex];
		pConfig.particleMode = chosenEffectMode;
		appState.currentParticleName = CONFIG.particleNames[chosenEffectMode];
	} else {
		pConfig.particleMode = pConfig.shapeStyle;
	}

	worker = new Worker('/assets/app/modules/visualizer-engine.js', {
		type: "module"
	});

	// LISTEN FOR MESSAGES FROM WORKER
	worker.onmessage = (e) => {
		if (e.data.type === 'RENDER_STARTED') {
			// Aperture: expand to 70%, fade loader text
			if (aperture.el) aperture.el.style.setProperty('--load-radius', '70%');
			document.getElementById('loader').classList.add('hidden');
		}
		if (e.data.type === 'VISUALIZER_READY') {
			// Transition from loading circle → full viewport → contracting → idle
			// Matches the same smooth aperture animation as pause/halt
			if (aperture.el) {
				aperture.el.classList.remove('state-loading');
				aperture.el.classList.add('state-playing');
				aperture.state = 'playing';
				// Let browser apply full-viewport clip-path, then contract
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						if (aperture.el) {
							aperture.el.classList.remove('state-playing');
							aperture.el.classList.add('state-contracting');
							aperture.state = 'contracting';
							setTimeout(() => {
								if (aperture.el) {
									aperture.el.classList.remove('state-contracting');
									aperture.el.classList.add('state-idle');
									aperture.state = 'idle';
									document.body.classList.add('state-idle');
								}
							}, 700);
						}
					});
				});
			}
		}
		if (e.data.type === 'PHASE_CHANGE') {
			// Handle object payload
			const data = e.data.payload;
			if (typeof data === 'object') {
				appState.currentPhaseName = data.name;
				// Format particle name (e.g. 'matrix_rain' -> 'MATRIX RAIN')
				appState.currentParticleName = (data.particle || 'STANDARD').toUpperCase().replace(/_/g, ' ');
				appState.currentRenderMode = data.renderMode || 'standard';
				appState.currentMotionMode = data.motionMode || 'SPIN';
				if (data.transition) appState.currentTransition = data.transition;
			} else {
				appState.currentPhaseName = data;
			}
			
			if (CONFIG.debugPhase) console.log("PHASE_CHANGE received:", appState.currentPhaseName);

			// NEW: Update display immediately if not playing
			if (!appState.isPlaying) {
				const timeDisplay = document.getElementById('time-display');
				if (timeDisplay) timeDisplay.textContent = `${appState.currentPhaseName} | ${appState.currentRenderMode} | ${appState.currentMotionMode} | STANDBY`;
			}
		}
	};

	// ERROR HANDLER FOR WORKER - Provides visibility into worker failures
	worker.onerror = (e) => {
		console.error('Visualizer Worker Error:', {
			message: e.message,
			filename: e.filename,
			lineno: e.lineno,
			colno: e.colno
		});
		// Update UI to show error state
		const timeDisplay = document.getElementById('time-display');
		if (timeDisplay) {
			timeDisplay.innerHTML = 'WORKER ERROR // CHECK CONSOLE';
			timeDisplay.style.color = '#ff4444';
		}
	};

	worker.postMessage({
		type: 'INIT',
		payload: {
			canvas: offscreen,
			width: window.innerWidth,
			height: window.innerHeight,
			color: CONFIG.track.color,
			imageUrls: [`/image/${CONFIG.id}?i=0`, `/image/${CONFIG.id}?i=1`],
			proceduralConfig: pConfig,
			bpm: CONFIG.track.bpm,
			debugPhase: CONFIG.debugPhase,
			pixelRatio: window.devicePixelRatio || 1,
			trackId: CONFIG.id
		}
	}, [offscreen]);

	// Loading progress: worker initialized
	if (aperture.el) aperture.el.style.setProperty('--load-radius', '50%');

	window.addEventListener('resize', () => {
		clearTimeout(resizeTimeout);
		resizeTimeout = setTimeout(() => {
			if (worker) {
				worker.postMessage({
					type: 'RESIZE',
					payload: {
						width: window.innerWidth,
						height: window.innerHeight
					}
				});
			}
		}, 100);
	});

	// Tap-to-pulse detection: a quick press with little movement = a tap (vs a drag).
	const TAP_MS = 250, TAP_MOVE_NORM = 0.06, HOLD_MS = 900, HOLD_GAIN = 2.0;
	let tapDownT = 0, tapDownNX = 0, tapDownNY = 0, tapMoveDist = 0;

	// Mouse input buffered here, flushed once per frame in animate()
	const onMove = (e) => {
		if (!worker) return;
		const x = e.touches ? e.touches[0].clientX : e.clientX;
		const y = e.touches ? e.touches[0].clientY : e.clientY;
		let dx = 0,
			dy = 0;
		if (appState.isDragging) {
			dx = x - appState.lastX;
			dy = y - appState.lastY;
		}
		appState.lastX = x;
		appState.lastY = y;
		const normX = (x / window.innerWidth) * 2 - 1;
		const normY = -(y / window.innerHeight) * 2 + 1;

		// Track displacement from the press point (for tap-vs-drag)
		const _td = Math.abs(normX - tapDownNX) + Math.abs(normY - tapDownNY);
		if (_td > tapMoveDist) tapMoveDist = _td;

		// Aperture parallax in idle state
		if (aperture.el && aperture.state === 'idle') {
			aperture.el.style.setProperty('--parallax-x', (normX * 1.5) + '%');
			aperture.el.style.setProperty('--parallax-y', (normY * 1.5) + '%');
		}

		if (appState.isPlaying) showControls();

		// Accumulate dx/dy if multiple moves per frame
		if (pendingInput.dirty) {
			pendingInput.dx += dx;
			pendingInput.dy += dy;
		} else {
			pendingInput.dx = dx;
			pendingInput.dy = dy;
			pendingInput.dirty = true;
		}
		pendingInput.x = normX;
		pendingInput.y = normY;
		pendingInput.isDown = appState.isDragging;
	};
	const onDown = (e) => {
		if (!worker) return;
		showControls();
		appState.isDragging = true;
		appState.lastX = e.touches ? e.touches[0].clientX : e.clientX;
		appState.lastY = e.touches ? e.touches[0].clientY : e.clientY;
		tapDownNX = (appState.lastX / window.innerWidth) * 2 - 1;
		tapDownNY = -(appState.lastY / window.innerHeight) * 2 + 1;
		tapDownT = performance.now();
		tapMoveDist = 0;
		worker.postMessage({
			type: 'INPUT',
			payload: {
				isDown: true,
				dx: 0,
				dy: 0,
				x: 0,
				y: 0
			}
		});
	};
	const onUp = () => {
		if (!worker) return;
		appState.isDragging = false;
		const heldMs = performance.now() - tapDownT;
		const isStillPress = tapMoveDist < TAP_MOVE_NORM;
		worker.postMessage({
			type: 'INPUT',
			payload: {
				isDown: false,
				dx: 0,
				dy: 0,
				x: 0,
				y: 0
			}
		});
		// Tap-to-pulse + hold-to-charge: any still press (not a drag) fires a burst at the
		// press point, scaled by how long it was held — a flick taps (1×), a long hold
		// charges up to (1 + HOLD_GAIN)×. Sent AFTER the INPUT(up) above, whose x/y:0
		// would otherwise re-centre the pulse.
		if (isStillPress) {
			const charge = Math.min(1, Math.max(0, (heldMs - TAP_MS) / HOLD_MS));
			worker.postMessage({ type: 'TAP', payload: { x: tapDownNX, y: tapDownNY, strength: 1 + charge * HOLD_GAIN } });
		}
	};

	document.addEventListener('mousemove', onMove);
	document.addEventListener('mousedown', onDown);
	document.addEventListener('mouseup', onUp);
	document.addEventListener('touchmove', onMove, { passive: true });
	document.addEventListener('touchstart', onDown, { passive: true });
	document.addEventListener('touchend', onUp);
	inputHandlers = { onMove, onDown, onUp };

	const playBtn = document.getElementById('play-btn');
	playBtn.addEventListener('click', toggleAudio);
	document.getElementById('back-btn').addEventListener('click', () => {
		cleanupAndExit('/');
	});
	document.getElementById('reload-btn').addEventListener('click', () => window.location.reload());

	lyricEngine = new LyricEngine(CONFIG, spanPool);
	lyricEngine.prepare();
}

async function toggleAudio() {
	const btn = document.getElementById('play-btn');

	if (!audioController) {
		btn.textContent = '...';
		btn.disabled = true;
		audioController = new AudioController(CONFIG.id);

		await audioController.init((status) => {
			if (status === 'canplay') {
				btn.disabled = false;
				// Defer to avoid re-entrant call while init() is still awaiting
				if (!audioController.isPlaying) setTimeout(() => { if (!audioController.isPlaying) toggleAudio(); }, 0);
			} else if (status === 'playing') {
				appState.isPlaying = true;
				btn.textContent = 'STOP';
				showControls(); // briefly visible then auto-hides after 3s

				// Aperture: idle → playing
				if (aperture.el) {
					if (aperture.glow) aperture.glow.classList.add('glow-pulse');
					setTimeout(() => {
						if (aperture.glow) aperture.glow.classList.remove('glow-pulse');
						aperture.el.classList.remove('state-idle', 'state-contracting');
						aperture.el.classList.add('state-playing');
						aperture.state = 'playing';
						document.body.classList.remove('state-idle');
						document.body.classList.add('state-playing');
						aperture.el.style.setProperty('--parallax-x', '0%');
						aperture.el.style.setProperty('--parallax-y', '0%');
					}, 100);
				}

				worker.postMessage({
					type: 'PLAY_STATE',
					payload: { playing: true, retriggerBoost: true }
				});
				lyricEngine.start();
				animate();
			} else if (status === 'paused') {
				appState.isPlaying = false;
				btn.textContent = 'PLAY';
				showControls(); // stays visible (no timer when not playing)

				// Aperture: playing → contracting → idle
				if (aperture.el) {
					aperture.el.classList.remove('state-playing');
					aperture.el.classList.add('state-contracting');
					aperture.state = 'contracting';
					document.body.classList.remove('state-playing');
					setTimeout(() => {
						if (aperture.el) {
							aperture.el.classList.remove('state-contracting');
							aperture.el.classList.add('state-idle');
							aperture.state = 'idle';
							document.body.classList.add('state-idle');
						}
					}, 700);
				}

				worker.postMessage({
					type: 'PLAY_STATE',
					payload: { playing: false, transitionDuration: 700 }
				});
				lyricEngine.stop();
			} else if (status === 'ended') {
				appState.isPlaying = false;
				btn.textContent = 'PLAY';
				showControls(); // stays visible

				// Aperture: playing → contracting → idle
				if (aperture.el) {
					aperture.el.classList.remove('state-playing');
					aperture.el.classList.add('state-contracting');
					aperture.state = 'contracting';
					document.body.classList.remove('state-playing');
					setTimeout(() => {
						if (aperture.el) {
							aperture.el.classList.remove('state-contracting');
							aperture.el.classList.add('state-idle');
							aperture.state = 'idle';
							document.body.classList.add('state-idle');
						}
					}, 700);
				}

				worker.postMessage({
					type: 'PLAY_STATE',
					payload: { playing: false, transitionDuration: 700 }
				});
				lyricEngine.stop();
			} else if (status === 'error') {
				btn.textContent = 'ERROR';
			}
		});
		return;
	}

	if (audioController.isPlaying) {
		audioController.pause();
	} else {
		audioController.play();
	}
}

const timeDisplay = document.getElementById('time-display');
const headerCountdown = document.getElementById('header-countdown');
let _countdownTotal = 0;
let _lastCountdownSec = -1;
if (CONFIG.track && CONFIG.track.length) {
	const [_cm, _cs] = CONFIG.track.length.split(':').map(Number);
	_countdownTotal = _cm * 60 + _cs;
}
const pendingInput = { x: 0, y: 0, dx: 0, dy: 0, isDown: false, dirty: false }; // Reusable (GC-free)
const inputMsg = { type: 'INPUT', payload: pendingInput };

function animate() {
	// CRITICAL: Only analyze audio when actively playing
	if (!appState.isPlaying || !worker || !audioController) return;

	const analysis = audioController.getAnalysis();
	const nextMutation = 7.0 - (analysis.elapsed % 7.0);

	// DISPLAY PHASE INFO (throttled via string compare — only writes on change)
	const transStr = appState.currentTransition ? ` → ${appState.currentTransition}` : '';
	const displayStr = `${appState.currentPhaseName} | ${appState.currentRenderMode} | ${appState.currentMotionMode}${transStr} | ${lyricEngine.currentLanguage}`;
	if (displayStr !== animate._lastDisplay) {
		timeDisplay.textContent = displayStr;
		animate._lastDisplay = displayStr;
	}

	// HEADER COUNTDOWN — updates at most once per second (no string alloc on equal)
	if (headerCountdown && _countdownTotal > 0) {
		const remaining = Math.max(0, _countdownTotal - analysis.elapsed);
		const remSec = remaining > 0 ? Math.ceil(remaining) : 0;
		if (remSec !== _lastCountdownSec) {
			_lastCountdownSec = remSec;
			headerCountdown.textContent = `${Math.floor(remSec / 60)}:${(remSec % 60).toString().padStart(2, '0')}`;
		}
	}

	// SYNC LYRICS WITH AUDIO TIME
	lyricEngine.update(analysis.elapsed);

	audioMsg.payload.bass = analysis.bass;
	audioMsg.payload.treble = analysis.treble;
	audioMsg.payload.spectrum = analysis.spectrum; // Full frequency spectrum
	worker.postMessage(audioMsg);

	// Flush buffered mouse input (max once per frame)
	if (pendingInput.dirty) {
		worker.postMessage(inputMsg);
		pendingInput.dirty = false;
		pendingInput.dx = 0;
		pendingInput.dy = 0;
	}

	// Schedule next frame only after successful processing
	requestAnimationFrame(animate);
}