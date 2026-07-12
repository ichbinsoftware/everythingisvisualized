// ==========================================
// EVZ - Lyric Engine
// Version: 3.0 | Multilingual text distribution
// ==========================================

// Object Pooling for UI Elements
export class SpanPool {
	constructor(size) {
		this.maxSize = size;
		this.pool = [];
		for (let i = 0; i < size; i++) this.pool.push(document.createElement('span'));
	}
	get() {
		const s = this.pool.pop() || document.createElement('span');
		s.className = '';
		s.removeAttribute('style');
		s.removeAttribute('data-orig');
		s.textContent = '';
		return s;
	}
	release(s) {
		if (this.pool.length < this.maxSize) this.pool.push(s);
	}
}

export const LYRIC_INTRO_DELAY_SECONDS = 12.0;
export const LYRIC_SLOT_INTERVAL_SECONDS = 10;
export const LYRIC_DISPLAY_DURATION_MS = 6000;
export const GLITCH_FRAME_INTERVAL_MS = 200;

export class LyricEngine {
	constructor(config, spanPool) {
		this.config = config;
		this.spanPool = spanPool;
		this.queue = [];
		this.currentLanguage = 'English';
		this.shownLanguages = new Set();
		this.index = -1;
		this.isPlaying = false;
		this.glitchFrameId = null;
		this.cleanupTimer = null;
		this._pendingTimeouts = [];

		this.ALL_LANGUAGES = ['de', 'es', 'zh', 'uk', 'ar', 'ja', 'fr', 'pt', 'hi', 'he', 'sw', 'ko', 'id'];
		this.LANGUAGE_NAMES = {
			'en': 'English',
			'de': 'German',
			'es': 'Spanish',
			'zh': 'Chinese',
			'uk': 'Ukrainian',
			'ar': 'Arabic',
			'ja': 'Japanese',
			'fr': 'French',
			'pt': 'Portuguese',
			'hi': 'Hindi',
			'he': 'Hebrew',
			'sw': 'Swahili',
			'ko': 'Korean',
			'id': 'Indonesian'
		};
		this.SYMBOLS = ['_', '+', '='];
	}

	shuffleArray(array) {
		const shuffled = [...array];
		for (let i = shuffled.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
		}
		return shuffled;
	}

	prepare() {
		const lines = Array.isArray(this.config.lyrics) ? this.config.lyrics : this.config.lyrics.split('\n').filter(Boolean);

		let trackDurationSeconds = 300;
		if (this.config.track && this.config.track.length) {
			const [min, sec] = this.config.track.length.split(':').map(Number);
			trackDurationSeconds = (min * 60) + sec;
		}

		const totalSlots = Math.floor(trackDurationSeconds / LYRIC_SLOT_INTERVAL_SECONDS);
		const lyricCount = lines.length;
		const manifestoSlots = Math.max(0, totalSlots - lyricCount);

		const shuffledLyrics = this.shuffleArray(lines);
		const shuffledManifesto = this.shuffleArray(this.config.manifesto);
		let manifestoIndex = 0;

		const insertInterval = lyricCount > 0 ? Math.floor(lyricCount / Math.min(manifestoSlots, lyricCount)) : 1;

		this.queue = [];
		for (let i = 0; i < lyricCount; i++) {
			this.queue.push({
				text: shuffledLyrics[i],
				type: 'lyric'
			});
			if (manifestoIndex < manifestoSlots) {
				if (insertInterval > 0 && (i + 1) % insertInterval === 0 && i < lyricCount - 1) {
					const mText = shuffledManifesto[manifestoIndex % shuffledManifesto.length];
					this.queue.push({
						text: mText,
						type: 'manifesto'
					});
					manifestoIndex++;
				}
			}
		}

		while (manifestoIndex < manifestoSlots && manifestoIndex < shuffledManifesto.length) {
			this.queue.push({
				text: shuffledManifesto[manifestoIndex],
				type: 'manifesto'
			});
			manifestoIndex++;
		}

		while (this.queue.length < totalSlots) {
			const mText = shuffledManifesto[manifestoIndex % shuffledManifesto.length];
			this.queue.push({
				text: mText,
				type: 'manifesto'
			});
			manifestoIndex++;
		}
	}

	start() {
		this.isPlaying = true;
	}

	stop() {
		this.isPlaying = false;
		if (this.glitchFrameId) cancelAnimationFrame(this.glitchFrameId);
		if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
		for (let i = 0; i < this._pendingTimeouts.length; i++) clearTimeout(this._pendingTimeouts[i]);
		this._pendingTimeouts.length = 0;
	}

	update(currentTime) {
		if (!this.isPlaying) return;
		
		if (currentTime < LYRIC_INTRO_DELAY_SECONDS) return;

		// Determine which slot we should be in
		const targetIndex = Math.floor((currentTime - LYRIC_INTRO_DELAY_SECONDS) / LYRIC_SLOT_INTERVAL_SECONDS);
		if (targetIndex !== this.index) {
			this.index = targetIndex;
			this.showNext();
		}
	}

	showNext() {
		if (!this.isPlaying) {
			if (this.glitchFrameId) cancelAnimationFrame(this.glitchFrameId);
			return;
		}

		const stage = document.getElementById('center-stage');
		const oldSpans = stage.querySelectorAll('span');
		stage.innerHTML = '';
		oldSpans.forEach(s => this.spanPool.release(s));

		if (this.queue.length === 0) return;

		let item = this.queue[this.index % this.queue.length];
		let textToShow = item.text;
		let type = item.type;
		let currentLangKey = 'en';

		if (Math.random() < 0.5 && this.config.rosetta[textToShow]) {
			const unshownLangs = this.ALL_LANGUAGES.filter(l => !this.shownLanguages.has(l));
			const availableLangs = unshownLangs.length > 0 ? unshownLangs : this.ALL_LANGUAGES;

			if (unshownLangs.length === 0) this.shownLanguages.clear();

			const lang = availableLangs[Math.floor(Math.random() * availableLangs.length)];
			if (this.config.rosetta[textToShow][lang]) {
				textToShow = this.config.rosetta[textToShow][lang];
				this.shownLanguages.add(lang);
				currentLangKey = lang;
			}
		}

		this.currentLanguage = this.LANGUAGE_NAMES[currentLangKey] || 'English';

		const words = textToShow.split(' ');
		const fragment = document.createDocumentFragment();
		const lineDiv = document.createElement('div');
		lineDiv.className = type === 'manifesto' ? 'lyric-line manifesto-hack' : 'lyric-line';

		words.forEach(word => {
			const wordSpan = this.spanPool.get();
			wordSpan.className = 'word';
			wordSpan.style.display = 'inline-block';
			wordSpan.style.whiteSpace = 'pre';

			for (let i = 0; i < word.length; i++) {
				const charSpan = this.spanPool.get();
				charSpan.className = 'char';
				charSpan.dataset.orig = word[i];
				charSpan.textContent = word[i];
				wordSpan.appendChild(charSpan);
			}
			wordSpan.appendChild(document.createTextNode('\u00A0'));
			lineDiv.appendChild(wordSpan);
		});

		fragment.appendChild(lineDiv);
		stage.appendChild(fragment);

		const lineEl = stage.querySelector('.lyric-line');
		const chars = stage.querySelectorAll('.char');
		requestAnimationFrame(() => {
			if (lineEl) lineEl.classList.add('visible');
		});

		if (this.glitchFrameId) cancelAnimationFrame(this.glitchFrameId);
		for (let i = 0; i < this._pendingTimeouts.length; i++) clearTimeout(this._pendingTimeouts[i]);
		this._pendingTimeouts.length = 0;

		let lastTime = 0;
		const loop = (now) => {
			if (now - lastTime > GLITCH_FRAME_INTERVAL_MS) {
				lastTime = now;
				chars.forEach(span => {
					const r = Math.random();
					if (r < 0.0005) {
						span.textContent = this.SYMBOLS[Math.floor(Math.random() * this.SYMBOLS.length)];
						this._pendingTimeouts.push(setTimeout(() => {
							span.textContent = span.dataset.orig;
						}, 250));
					} else if (r > 0.0005 && r < 0.0045) {
						span.classList.add('fx-dim');
						this._pendingTimeouts.push(setTimeout(() => {
							span.classList.remove('fx-dim');
						}, 800));
					}
				});
			}
			this.glitchFrameId = requestAnimationFrame(loop);
		};
		this.glitchFrameId = requestAnimationFrame(loop);

		// Schedule cleanup (clear previous timer to avoid stacking)
		if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
		this.cleanupTimer = setTimeout(() => {
			if (lineEl) lineEl.classList.remove('visible');
			cancelAnimationFrame(this.glitchFrameId);
			this.cleanupTimer = null;
		}, LYRIC_DISPLAY_DURATION_MS);
	}
}
