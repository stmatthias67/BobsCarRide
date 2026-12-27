// --- SOUND-EFFEKTE (NEU AUFGEBAUTER WEB-AUDIO-SYNTHESIZER) ---
class SoundEffects {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.muted = false;
        this.engineOsc = null;
        this.engineSubOsc = null;
        this.engineGain = null;
        this.engineFreq = 0;
        this.musicTimer = null;
        this.musicStep = 0;
        this.musicPlaying = false;
        this.musicBoostMode = false;
        this.musicLevel = 1;
        this.musicFreeMode = false;
    }

    // Erstellt den AudioContext und einen zentralen MasterGain-Knoten neu
    init() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;

            if (!this.ctx || this.ctx.state === 'closed') {
                this.ctx = new AudioCtx();
                this.masterGain = this.ctx.createGain();
                this.masterGain.gain.value = this.muted ? 0 : 0.85;
                this.masterGain.connect(this.ctx.destination);
                this.createBuses();
            }

            if (!this.masterGain && this.ctx) {
                this.masterGain = this.ctx.createGain();
                this.masterGain.gain.value = this.muted ? 0 : 0.85;
                this.masterGain.connect(this.ctx.destination);
                this.createBuses();
            }

            if (this.ctx.state === 'suspended') {
                const res = this.ctx.resume();
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {});
                }
            }
        } catch (e) {}
        return this.ctx;
    }

    ensureReady() {
        if (this.muted) return null;
        const ctx = this.init();
        if (!ctx || !this.masterGain) return null;
        try {
            this.masterGain.gain.setValueAtTime(0.85, ctx.currentTime);
            if (ctx.state === 'suspended') {
                const res = ctx.resume();
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {});
                }
            }
        } catch (e) {}
        return ctx;
    }

    // Musik und Effekte haben eigene Regler
    createBuses() {
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.applyVolumes();
    }

    applyVolumes() {
        if (!this.musicGain) return;
        this.musicGain.gain.value = settings.musicVolume;
        this.sfxGain.gain.value = settings.sfxVolume;
    }

    setMuted(muteState) {
        this.muted = Boolean(muteState);
        if (this.ctx && this.masterGain) {
            try {
                this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
            } catch (e) {}
        }
        if (this.muted) {
            this.stopEngine();
            this.stopMusic();
        }
    }

    // Erzeugt für jedes Level (sowie die Endlos-Modi) ein eigenes Musik-Pattern
    getLevelMusicPattern(level = 1, freeMode = false) {
        if (freeMode) {
            return {
                scale: [146.83, 174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00],
                bassPattern: [0, 0, 2, 2, 4, 4, 3, 2, 5, 5, 4, 3, 2, 1, 0, 2],
                leadPattern: [7, 5, 4, 5, 7, -1, 6, 4, 5, 4, 2, 4, 5, 3, 2, 0],
                bassType: 'triangle',
                leadType: 'triangle',
                stepMs: 170
            };
        }

        const lvl = Math.max(1, Math.min(TOTAL_LEVELS, parseInt(level, 10) || 1));
        const scales = [
            [130.81, 146.83, 164.81, 196.00, 220.00, 261.63, 293.66, 329.63],
            [146.83, 164.81, 174.61, 220.00, 246.94, 293.66, 329.63, 349.23],
            [164.81, 185.00, 196.00, 246.94, 277.18, 329.63, 369.99, 392.00],
            [174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00, 440.00],
            [196.00, 220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88],
            [110.00, 123.47, 130.81, 164.81, 196.00, 220.00, 246.94, 261.63]
        ];

        const bassWaves = ['triangle', 'sine', 'triangle'];
        const leadWaves = ['triangle', 'sine', 'square'];

        const scale = scales[(lvl - 1) % scales.length];
        const bassType = bassWaves[(lvl - 1) % bassWaves.length];
        const leadType = leadWaves[Math.floor((lvl - 1) / 2) % leadWaves.length];

        const shift = (lvl - 1) % 7;
        const alt = lvl % 2 === 0;
        const bassPattern = [
            0, shift % 5, 2, (shift + 2) % 6,
            4, (shift + 1) % 5, 3, (shift + 3) % 6,
            5, (shift + 2) % 5, 4, (shift + 4) % 6,
            2, (shift + 1) % 6, 1, alt ? 3 : 0
        ];

        const leadPattern = [
            (7 + shift) % 8, -1, (5 + shift) % 8, (6 + shift) % 8,
            (4 + shift) % 8, (5 + shift) % 8, -1, (3 + shift) % 8,
            (7 - shift + 8) % 8, (6 - shift + 8) % 8, (4 + shift) % 8, -1,
            (5 + shift) % 8, (2 + shift) % 8, (3 + shift) % 8, (0 + shift) % 8
        ];

        const baseStepMs = lvl === 1 ? 230 : Math.max(150, 215 - (lvl - 1) * 1.5);

        return {
            scale,
            bassPattern,
            leadPattern,
            bassType,
            leadType,
            stepMs: Math.round(baseStepMs)
        };
    }

    startMusic(boostMode = false, level = this.musicLevel, freeMode = this.musicFreeMode) {
        if (this.muted) return;
        this.init();
        this.musicBoostMode = Boolean(boostMode);
        this.musicLevel = Math.max(1, Math.min(TOTAL_LEVELS, parseInt(level, 10) || 1));
        this.musicFreeMode = Boolean(freeMode);

        if (this.musicPlaying && this.musicTimer) {
            return;
        }

        this.stopMusic();
        this.musicPlaying = true;
        this.musicStep = 0;

        const pattern = this.getLevelMusicPattern(this.musicLevel, this.musicFreeMode);
        const len = pattern.bassPattern.length;

        const scheduleStep = () => {
            if (!this.musicPlaying || this.muted) return;
            const ctx = this.ensureReady();
            if (!ctx || !this.masterGain) return;

            const now = ctx.currentTime;
            const idx = this.musicStep % len;
            const bassIdx = pattern.bassPattern[idx];
            const leadIdx = pattern.leadPattern[idx];

            const bassFreq = bassIdx >= 0 ? pattern.scale[bassIdx % pattern.scale.length] : 0;
            const leadFreq = leadIdx >= 0 ? pattern.scale[leadIdx % pattern.scale.length] * 2 : 0;

            if (bassFreq > 0) {
                const bOsc = ctx.createOscillator();
                const bGain = ctx.createGain();
                bOsc.type = pattern.bassType;
                bOsc.frequency.setValueAtTime(this.musicBoostMode ? bassFreq * 1.122 : bassFreq, now);

                bGain.gain.setValueAtTime(0.001, now);
                bGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
                bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

                bOsc.connect(bGain);
                bGain.connect(this.musicGain);

                bOsc.start(now);
                bOsc.stop(now + 0.2);
            }

            if (leadFreq > 0) {
                const lOsc = ctx.createOscillator();
                const lGain = ctx.createGain();
                lOsc.type = pattern.leadType;
                lOsc.frequency.setValueAtTime(this.musicBoostMode ? leadFreq * 1.122 : leadFreq, now);

                lGain.gain.setValueAtTime(0.001, now);
                lGain.gain.linearRampToValueAtTime(0.09, now + 0.015);
                lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

                lOsc.connect(lGain);
                lGain.connect(this.musicGain);

                lOsc.start(now);
                lOsc.stop(now + 0.17);
            }

            this.musicStep += 1;
            const intervalMs = this.musicBoostMode ? Math.max(120, Math.round(pattern.stepMs * 0.72)) : pattern.stepMs;
            this.musicTimer = setTimeout(scheduleStep, intervalMs);
        };

        scheduleStep();
    }

    setMusicBoost(enabled) {
        const nextBoost = Boolean(enabled);
        if (this.musicBoostMode === nextBoost) return;
        this.musicBoostMode = nextBoost;
        if (this.musicPlaying && !this.muted) {
            this.stopMusic();
            this.startMusic(this.musicBoostMode, this.musicLevel, this.musicFreeMode);
        }
    }

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicTimer) {
            clearTimeout(this.musicTimer);
            this.musicTimer = null;
        }
    }

    // Pause / App im Hintergrund: alles anhalten, auch bereits geplante Töne
    pauseAll() {
        this.stopEngine();
        this.stopMusic();
        if (this.ctx && this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
        }
    }

    startEngine() {
        if (this.muted) return;
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        this.stopEngine();

        try {
            const now = ctx.currentTime;
            this.engineOsc = ctx.createOscillator();
            this.engineSubOsc = ctx.createOscillator();
            this.engineGain = ctx.createGain();

            this.engineOsc.type = 'triangle';
            this.engineFreq = 75;
            this.engineOsc.frequency.setValueAtTime(75, now);

            this.engineSubOsc.type = 'sine';
            this.engineSubOsc.frequency.setValueAtTime(37.5, now);

            this.engineGain.gain.setValueAtTime(0.08, now);

            this.engineOsc.connect(this.engineGain);
            this.engineSubOsc.connect(this.engineGain);
            this.engineGain.connect(this.sfxGain);

            this.engineOsc.start(now);
            this.engineSubOsc.start(now);
        } catch (e) {}
    }

    updateEngine(speedRatio) {
        if (!this.engineOsc || this.muted || !this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const clamped = Math.max(0, Math.min(2, speedRatio));
            const freq = 68 + clamped * 110;
            if (Math.abs(freq - this.engineFreq) < 1) return;
            this.engineFreq = freq;
            this.engineOsc.frequency.setValueAtTime(freq, now);
            if (this.engineSubOsc) {
                this.engineSubOsc.frequency.setValueAtTime(freq * 0.5, now);
            }
        } catch (e) {}
    }

    stopEngine() {
        [this.engineOsc, this.engineSubOsc].forEach((osc) => {
            if (osc) {
                try { osc.stop(); } catch (e) {}
                try { osc.disconnect(); } catch (e) {}
            }
        });
        this.engineOsc = null;
        this.engineSubOsc = null;
        if (this.engineGain) {
            try { this.engineGain.disconnect(); } catch (e) {}
            this.engineGain = null;
        }
    }

    // Neuer Snack-/Essen-Klang: fröhlicher Doppel-Plopp
    playSnack() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            [523.25, 783.99].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t0 = now + idx * 0.06;
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t0);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t0 + 0.09);

                gain.gain.setValueAtTime(0.001, t0);
                gain.gain.linearRampToValueAtTime(0.2, t0 + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);

                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + 0.13);
            });
        } catch (e) {}
    }

    // Neuer Münz-Klang: heller Arcade-Klingelton
    playCoin() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            [1046.50, 1567.98].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t0 = now + idx * 0.065;
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t0);

                gain.gain.setValueAtTime(0.001, t0);
                gain.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);

                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + 0.19);
            });
        } catch (e) {}
    }

    // Neuer Kollisions-Klang: dumpfer Stoß
    playBump() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(165, now);
            osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.24);
        } catch (e) {}
    }

    // Neuer Fall-Klang: abfallende Rutsch-Kurve
    playFall() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(75, now + 0.55);

            gain.gain.setValueAtTime(0.24, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.58);
        } catch (e) {}
    }

    // Neuer Furz-Boost-Klang: brummender Turbo-Effekt
    playFartBoost() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const lfo = ctx.createOscillator();
            const lfoGain = ctx.createGain();
            const gain = ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(125, now);
            osc.frequency.linearRampToValueAtTime(78, now + 0.6);
            osc.frequency.linearRampToValueAtTime(62, now + 2.4);

            lfo.type = 'sine';
            lfo.frequency.setValueAtTime(24, now);
            lfoGain.gain.setValueAtTime(22, now);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
            gain.gain.setValueAtTime(0.18, now + 2.0);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);

            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);

            osc.connect(gain);
            gain.connect(this.sfxGain);

            osc.start(now);
            lfo.start(now);
            osc.stop(now + 2.65);
            lfo.stop(now + 2.65);
        } catch (e) {}
    }

    // Schild fängt einen Treffer ab: kurzer metallischer Doppelton
    playShield() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            [880, 1318.5].forEach((freq) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now);
                osc.frequency.exponentialRampToValueAtTime(freq * 0.7, now + 0.25);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(now);
                osc.stop(now + 0.3);
            });
        } catch (e) {}
    }

    // UI-Klick-Sound für Buttons & Auswahlmenüs
    playClick(pitch = 660) {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(pitch, now);
            osc.frequency.exponentialRampToValueAtTime(pitch * 1.2, now + 0.055);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.07);
        } catch (e) {}
    }

    // Feiner Lenk-/Balance-Impuls
    playSteerTick(isBalance = false) {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = isBalance ? 'triangle' : 'sine';
            const startFreq = isBalance ? 340 : 210;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(startFreq * 0.82, now + 0.05);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.06);
        } catch (e) {}
    }

    // Sieges-Fanfare beim Abschließen eines Levels
    playLevelWin() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t0 = now + idx * 0.095;
                const dur = idx === notes.length - 1 ? 0.34 : 0.14;
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t0);

                gain.gain.setValueAtTime(0.001, t0);
                gain.gain.linearRampToValueAtTime(0.22, t0 + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + dur + 0.02);
            });
        } catch (e) {}
    }

    playJump() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.32);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(now);
            osc.stop(now + 0.42);
        } catch (e) {}
    }

    // Kauf-/Freischalt-Akkord für Shop & Geheimcodes
    playUnlock() {
        const ctx = this.ensureReady();
        if (!ctx || !this.masterGain) return;
        try {
            const now = ctx.currentTime;
            const chord = [587.33, 739.99, 880.00, 1174.66];
            chord.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t0 = now + idx * 0.055;
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t0);

                gain.gain.setValueAtTime(0.001, t0);
                gain.gain.linearRampToValueAtTime(0.18, t0 + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);

                osc.connect(gain);
                gain.connect(this.sfxGain);
                osc.start(t0);
                osc.stop(t0 + 0.24);
            });
        } catch (e) {}
    }
}

const sfx = new SoundEffects();

// Entriegelt Web Audio sofort bei der ersten Interaktion und startet die Fahrt-Sounds
function unlockAudioFromUserGesture() {
    if (sfx.muted) return;
    const ctx = sfx.init();
    if (!ctx) return;

    const startActiveSoundsIfNeeded = () => {
        if (!sfx.muted && gameState === 'PLAYING' && resumeCountdown <= 0) {
            if (!sfx.engineOsc) sfx.startEngine();
            if (!sfx.musicPlaying) {
                sfx.startMusic(
                    leonard.fartBoostTimer > 0,
                    currentLevel,
                    isFreeMode
                );
            }
        }
    };

    if (ctx.state === 'suspended') {
        const res = ctx.resume();
        if (res && typeof res.then === 'function') {
            res.then(startActiveSoundsIfNeeded).catch(() => {});
        } else {
            startActiveSoundsIfNeeded();
        }
    } else {
        startActiveSoundsIfNeeded();
    }
}

document.addEventListener('pointerdown', unlockAudioFromUserGesture, { passive: true });
document.addEventListener('keydown', unlockAudioFromUserGesture, { passive: true });
