// ==========================================
// EVZ - Audio Controller
// Version: 3.0 | Web Audio API analysis
// ==========================================

export class AudioController {
	constructor(trackId) {
		this.trackId = trackId;
		this.actx = null;
		this.analyser = null;
		this.source = null;
		this.audioElement = null;
		this.gainNode = null;
		this.isPlaying = false;
		this.freqData = new Uint8Array(128); // Expanded for full spectrum
		this.stateCallback = null;
		this.smoothBass = 0;
		this.smoothTreble = 0;
		this._analysisResult = { bass: 0, treble: 0, elapsed: 0, spectrum: null };
	}

	async init(callback) {
		this.stateCallback = callback;
		const AudioContext = window.AudioContext || window.webkitAudioContext;
		this.actx = new AudioContext();
		this.analyser = this.actx.createAnalyser();
		this.analyser.fftSize = 256; // 256 FFT = 128 frequency bins
		this.analyser.smoothingTimeConstant = 0.8;
		this.gainNode = this.actx.createGain();

		this.audioElement = new Audio(`/audio/${this.trackId}`);
		this.audioElement.crossOrigin = "anonymous";
		this.source = this.actx.createMediaElementSource(this.audioElement);
		this.source.connect(this.gainNode);
		this.gainNode.connect(this.analyser);
		this.analyser.connect(this.actx.destination);

		this.audioElement.addEventListener('canplay', () => {
			if (this.stateCallback) this.stateCallback('canplay');
		}, {
			once: true
		});

		this.audioElement.addEventListener('ended', () => {
			this.isPlaying = false;
			if (this.stateCallback) this.stateCallback('ended');
		});

		this.audioElement.load();
	}

	async play() {
		if (!this.actx) return;
		if (this.actx.state === 'suspended') await this.actx.resume();
		try {
			this.gainNode.gain.cancelScheduledValues(this.actx.currentTime);
			this.gainNode.gain.setValueAtTime(0, this.actx.currentTime);
			await this.audioElement.play();
			this.gainNode.gain.linearRampToValueAtTime(1, this.actx.currentTime + 0.5);
			this.isPlaying = true;
			if (this.stateCallback) this.stateCallback('playing');
		} catch (e) {
			console.error(e);
			if (this.stateCallback) this.stateCallback('error');
		}
	}

	pause() {
		if (!this.isPlaying || !this.actx) return;
		try {
			this.gainNode.gain.cancelScheduledValues(this.actx.currentTime);
			this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.actx.currentTime);
			this.gainNode.gain.linearRampToValueAtTime(0, this.actx.currentTime + 0.4);
			setTimeout(() => {
				this.audioElement.pause();
				this.isPlaying = false;
				if (this.stateCallback) this.stateCallback('paused');
			}, 400);
		} catch (e) {
			console.error(e);
		}
	}

	getRange(start, end) {
		let sum = 0;
		for (let i = start; i < end; i++) sum += this.freqData[i];
		return sum / ((end - start) * 255);
	}

	getAnalysis() {
		if (!this.analyser) return this._analysisResult;
		this.analyser.getByteFrequencyData(this.freqData);

		// Frequency Band Targeting (Smooth Audio Analysis)
		// Updated ranges for 128 bins (doubled from 64 bins)
		const subBass = this.getRange(0, 4); // 0-60Hz
		const bass = this.getRange(4, 16); // 60-250Hz
		const highMid = this.getRange(64, 96); // 2-6kHz
		const treble = this.getRange(96, 128); // 6kHz+

		const targetBass = subBass * 0.8 + bass * 0.2;
		const targetTreble = highMid * 0.3 + treble * 0.7;

		// Attack/Release smoothing for "voluptuous" motion (Fast up, Slow down)
		const bassLerp = targetBass > this.smoothBass ? 0.4 : 0.05;
		const trebleLerp = targetTreble > this.smoothTreble ? 0.4 : 0.05;

		this.smoothBass += (targetBass - this.smoothBass) * bassLerp;
		this.smoothTreble += (targetTreble - this.smoothTreble) * trebleLerp;

		// Reuse pre-allocated result object (GC-free)
		this._analysisResult.bass = this.smoothBass;
		this._analysisResult.treble = this.smoothTreble;
		this._analysisResult.elapsed = this.audioElement ? this.audioElement.currentTime : 0;
		this._analysisResult.spectrum = this.freqData;
		return this._analysisResult;
	}

	async dispose() {
		if (this._disposed) return;
		this._disposed = true;
		if (this.gainNode && this.actx) {
			try {
				this.gainNode.gain.linearRampToValueAtTime(0, this.actx.currentTime + 0.1);
			} catch (e) {}
		}
		if (this.actx) {
			await new Promise(r => setTimeout(r, 100));
			try { await this.actx.close(); } catch (e) {}
		}
	}
}

export const audioMsg = {
	type: 'AUDIO',
	payload: {
		bass: 0,
		treble: 0,
		spectrum: null
	}
};
