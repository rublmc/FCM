// ==========================================
// FC MANAGER 27 - MODUL: SOUND (v2.2 – CC0-Stadion-SFX + deutsche Ansprache)
// Stadion-Atmosphäre, Fangesänge, Torjubel (Formanten + Applaus), Alu-Pfosten,
// Dual-Kammer-Trillerpfeife, Fingerpfiffe, Kabinen-Ansprache (Raumhall + Foley),
// Verhandlungs-Reaktionen (Stimm-Formanten + Türknallen) und UI-Klänge.
// CC0-Stadion-SFX mit Offline-Fallback; deutsche Trainer- und Verhandlungssprache via Geräte-Stimme. Ein Schalter: Sound an/aus.
// ==========================================
// Audio verwendet eine eigene Zufallsquelle und verbraucht keine Simulationswürfe.
const audioRandom = (() => {
    let state = 0x3e27a9b5;
    return () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return (state >>> 0) / 4294967296;
    };
})();
const SoundFX = {
    ctx: null,
    master: null,
    noise: null,
    amb: null,             // laufende Stadion-Atmosphäre
    eventsMuted: false,    // true während "Bis zur Pause vorspulen"
    lastPlay: {},
    unlocked: false,       // iPhone: Audio wurde per Berührung freigeschaltet
    silentEl: null,
    _remotePlayers: [],
    _skipRemoteAmbienceOnce: false,
    REAL_SFX: {}, // Standardsynthese. Dateien werden ausschließlich als lokales Paket geladen.

    enabled() {
        return Boolean(getSetting('sound'));
    },

    // AudioContext erst nach einer Nutzer-Interaktion erzeugen (iPhone-Vorgabe)
    ensure() {
        if (!this.enabled()) return null;
        if (!this.ctx) {
            const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
            if (!AC) return null;
            try {
                this.ctx = new AC();
                this.master = this.ctx.createGain();
                this.master.gain.value = 0.82;
                const comp = this.ctx.createDynamicsCompressor ? this.ctx.createDynamicsCompressor() : null;
                if (comp) {
                    comp.threshold.value = -10;
                    comp.knee.value = 12;
                    comp.ratio.value = 4;
                    comp.attack.value = 0.005;
                    comp.release.value = 0.15;
                    this.master.connect(comp);
                    comp.connect(this.ctx.destination);
                } else {
                    this.master.connect(this.ctx.destination);
                }
                this.noise = this.makeNoiseBuffer(2);
                this.makeStadiumVerb();
                this.makeRoomVerb();
            } catch (e) {
                this.ctx = null;
                return null;
            }
        }
        // iPhone kennt neben 'suspended' auch 'interrupted' (z. B. nach Anruf / App-Wechsel)
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
        return this.ctx;
    },

    // Muss direkt in einer Berührung (touchend/click) aufgerufen werden – sonst bleibt Safari stumm
    unlock() {
        if (!this.enabled()) return;
        // 1) iOS 17+: Wiedergabe-Modus "playback" -> Ton auch bei aktivem Stummschalter
        try {
            if (typeof navigator !== 'undefined' && navigator.audioSession && navigator.audioSession.type !== 'playback') {
                navigator.audioSession.type = 'playback';
            }
        } catch (e) { /* ältere Geräte */ }
        // 2) Ältere iPhones: kurzer stiller HTML-Audio-Clip schaltet ebenfalls auf "Wiedergabe" um
        if (!this.unlocked) {
            try {
                if (!this.silentEl) {
                    this.silentEl = new Audio('data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==');
                    this.silentEl.setAttribute('playsinline', '');
                    this.silentEl.volume = 0.01;
                }
                const pr = this.silentEl.play();
                if (pr && pr.catch) pr.catch(() => {});
            } catch (e) { /* ignorieren */ }
        }
        // 3) AudioContext innerhalb der Berührung erzeugen/fortsetzen und einen stillen Puffer abspielen
        const ctx = this.ensure();
        if (!ctx) return;
        try {
            const buf = ctx.createBuffer(1, 1, 22050);
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start(0);
        } catch (e) { /* ignorieren */ }
        if (ctx.state === 'running') this.unlocked = true;
        this.ensureCrowd();
    },

    statusLabel() {
        if (!this.enabled()) return 'aus';
        const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
        if (!AC) return '❌ Browser unterstützt kein Web-Audio';
        if (!this.ctx) return '⏳ startet beim nächsten Tippen';
        if (this.ctx.state === 'running') return '✅ aktiv';
        return '⏳ blockiert – einmal auf den Bildschirm tippen';
    },

    // Weiter Stadionhall (2,3 s) für Schiri-Pfiffe, Fan-Pfiffe & Außenklänge
    makeStadiumVerb() {
        if (!this.ctx.createConvolver) return;
        const R = this.ctx.sampleRate, n = Math.round(R * 2.3);
        const ir = this.ctx.createBuffer(2, n, R);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            let lp = 0;
            const pre = Math.round(R * (0.028 + c * 0.005));
            for (let i = pre; i < n; i++) {
                const t = (i - pre) / R;
                lp += 0.32 * ((audioRandom() * 2 - 1) - lp);
                const early = (i - pre < R * 0.11 && audioRandom() < 0.005) ? 3.5 : 1;
                d[i] = lp * Math.exp(-t * 2.9) * early;
            }
        }
        this.verb = this.ctx.createConvolver();
        this.verb.buffer = ir;
        this.verbIn = this.ctx.createGain();
        this.verbIn.gain.value = 0.52;
        this.verbIn.connect(this.verb);
        this.verb.connect(this.master);
    },

    // Kompakter Raumhall (0,46 s) für Kabine & Büro (Ansprachen, Verhandlungen, Türknallen)
    makeRoomVerb() {
        if (!this.ctx.createConvolver) return;
        const R = this.ctx.sampleRate, n = Math.round(R * 0.46);
        const ir = this.ctx.createBuffer(2, n, R);
        const taps = [0.011, 0.019, 0.029, 0.041, 0.058, 0.079];
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const t = i / R;
                lp += 0.45 * ((audioRandom() * 2 - 1) - lp);
                d[i] = lp * Math.exp(-t * 11.5) * 0.45;
            }
            taps.forEach((tp, idx) => {
                const pos = Math.round((tp + c * 0.0025) * R);
                if (pos < n) d[pos] += (idx % 2 === 0 ? 1 : -1) * Math.exp(-tp * 14) * 0.85;
            });
        }
        this.roomVerb = this.ctx.createConvolver();
        this.roomVerb.buffer = ir;
        this.roomVerbIn = this.ctx.createGain();
        this.roomVerbIn.gain.value = 0.42;
        this.roomVerbIn.connect(this.roomVerb);
        this.roomVerb.connect(this.master);
    },

    toOut(node, send = 0.35) {
        node.connect(this.master);
        if (this.verbIn && send > 0) {
            const s = this.ctx.createGain();
            s.gain.value = send;
            node.connect(s);
            s.connect(this.verbIn);
        }
    },

    toRoom(node, send = 0.35) {
        node.connect(this.master);
        if (this.roomVerbIn && send > 0) {
            const s = this.ctx.createGain();
            s.gain.value = send;
            node.connect(s);
            s.connect(this.roomVerbIn);
        }
    },

    makeNoiseBuffer(seconds) {
        const len = Math.floor(this.ctx.sampleRate * seconds);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
            const w = audioRandom() * 2 - 1;
            b0 = 0.99765 * b0 + w * 0.0990460;
            b1 = 0.96300 * b1 + w * 0.2965164;
            b2 = 0.57000 * b2 + w * 1.0526913;
            d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
        }
        return buf;
    },

    throttle(key, minGapMs) {
        const now = Date.now();
        if (this.lastPlay[key] && now - this.lastPlay[key] < minGapMs) return false;
        this.lastPlay[key] = now;
        return true;
    },

    // ---------- Bausteine ----------
    noiseSource(loop = false) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noise;
        src.loop = loop;
        if (!loop) src.loopStart = 0;
        return src;
    },

    envGain(t0, attack, hold, release, peak) {
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
        g.gain.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
        return g;
    },

    filter(type, freq, q = 1) {
        const f = this.ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        return f;
    },

    crowdBurst({ t = 0, dur = 2, attack = 0.2, release = 1.5, peak = 0.5, f0 = 900, f1 = 1200, q = 0.8, type = 'bandpass' }) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;
        const src = this.noiseSource(true);
        const bp = this.filter(type, f0, q);
        bp.frequency.setValueAtTime(f0, t0);
        bp.frequency.linearRampToValueAtTime(f1, t0 + attack + dur * 0.5);
        const g = this.envGain(t0, attack, Math.max(0, dur - attack), release, peak);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(t0, audioRandom());
        src.stop(t0 + dur + release + 0.1);
    },

    // Physische Dual-Kammer-Trillerpfeife mit Korkkugel, Atemluft & Sättigung
    whistleTone(t, dur, vol = 0.24, dropOff = false) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;
        const f = 2760 + audioRandom() * 110;
        const endF = dropOff ? f * 0.84 : f * 0.985;

        const out = ctx.createGain();
        out.gain.setValueAtTime(0.0001, t0);
        out.gain.exponentialRampToValueAtTime(vol, t0 + 0.018);
        out.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.06));
        out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.04);

        const shaper = ctx.createWaveShaper();
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
            const x = (i * 2) / 255 - 1;
            curve[i] = Math.tanh(x * 1.8);
        }
        shaper.curve = curve;

        // Korkkugel-Triller (~36 Hz)
        const trem = ctx.createGain();
        trem.gain.value = 0.64;
        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(33, t0);
        lfo.frequency.linearRampToValueAtTime(dropOff ? 26 : 39, t0 + dur);
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0.36;
        lfo.connect(lfoG);
        lfoG.connect(trem.gain);

        const mkOsc = (freq, endFreq, g, type = 'sine') => {
            const o = ctx.createOscillator();
            o.type = type;
            o.frequency.setValueAtTime(freq * 0.88, t0);
            o.frequency.exponentialRampToValueAtTime(freq, t0 + 0.032);
            if (dropOff) {
                o.frequency.setValueAtTime(freq, t0 + dur * 0.65);
                o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
            }
            const fm = ctx.createGain();
            fm.gain.value = freq * 0.022;
            lfo.connect(fm);
            fm.connect(o.frequency);
            const og = ctx.createGain();
            og.gain.value = g;
            o.connect(og);
            og.connect(trem);
            o.start(t0);
            o.stop(t0 + dur + 0.08);
        };

        mkOsc(f, endF, 0.72, 'sine');
        mkOsc(f * 1.096, endF * 1.096, 0.38, 'sine');
        mkOsc(f * 2.0, endF * 2.0, 0.07, 'triangle');

        // Anblas-Atemluft
        const nz = this.noiseSource(true);
        const bp = this.filter('bandpass', f * 1.05, 5.5);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.65, t0);
        ng.gain.exponentialRampToValueAtTime(0.32, t0 + 0.08);
        nz.connect(bp);
        bp.connect(ng);
        ng.connect(trem);
        nz.start(t0, audioRandom());
        nz.stop(t0 + dur + 0.08);

        trem.connect(shaper);
        shaper.connect(out);
        this.toOut(out, 0.58);
        lfo.start(t0);
        lfo.stop(t0 + dur + 0.08);
    },

    // Realistischer einzelner Handklatscher (Stereo-Panorama + Kabinenhall)
    clap(t, vol = 0.35, pan = 0) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;
        const src = this.noiseSource(false);
        const bp1 = this.filter('bandpass', 1150 + audioRandom() * 350, 1.3);
        const bp2 = this.filter('bandpass', 2400 + audioRandom() * 500, 1.8);
        const g = this.envGain(t0, 0.003, 0.008, 0.075, vol);
        const mix = ctx.createGain();
        mix.gain.value = 0.9;
        src.connect(bp1);
        src.connect(bp2);
        bp1.connect(mix);
        bp2.connect(mix);
        mix.connect(g);
        if (ctx.createStereoPanner) {
            const p = ctx.createStereoPanner();
            p.pan.value = Math.max(-1, Math.min(1, pan));
            g.connect(p);
            this.toRoom(p, 0.38);
        } else {
            this.toRoom(g, 0.38);
        }
        src.start(t0, audioRandom() * 1.5);
        src.stop(t0 + 0.14);
    },

    // Natürliche menschliche Stimme: Glottis-Puls + Brustresonanz + 3 Vokal-Formanten + Atemanteil
    voice({
        t = 0, dur = 0.3, f0 = 160, f1 = null, vowel = 'a',
        vol = 0.24, voices = 1, detune = 0.02, vibrato = 0.01,
        attack = 0.025, release = 0.08, breath = 0.12, pan = 0, room = true
    }) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;
        const formants = {
            a: [760, 1220, 2550],
            o: [460, 860, 2450],
            u: [320, 780, 2300],
            m: [250, 460, 2100],
            e: [440, 1880, 2600]
        }[vowel] || [680, 1150, 2500];

        const out = this.envGain(t0, attack, Math.max(0.01, dur - attack), release, vol);
        const fChest = this.filter('lowpass', 220, 1.1);
        const f1n = this.filter('bandpass', formants[0], 5.5);
        const f2n = this.filter('bandpass', formants[1], 6.5);
        const f3n = this.filter('bandpass', formants[2], 8.0);

        const mix = ctx.createGain();
        mix.gain.value = vowel === 'm' ? 2.1 : 3.4;

        const gChest = ctx.createGain(); gChest.gain.value = vowel === 'm' ? 0.55 : 0.32;
        const g1 = ctx.createGain(); g1.gain.value = 1.0;
        const g2 = ctx.createGain(); g2.gain.value = vowel === 'm' ? 0.35 : 0.72;
        const g3 = ctx.createGain(); g3.gain.value = vowel === 'm' ? 0.12 : 0.32;

        fChest.connect(gChest); gChest.connect(mix);
        f1n.connect(g1); g1.connect(mix);
        f2n.connect(g2); g2.connect(mix);
        f3n.connect(g3); g3.connect(mix);
        mix.connect(out);

        if (ctx.createStereoPanner) {
            const p = ctx.createStereoPanner();
            p.pan.value = Math.max(-1, Math.min(1, pan));
            out.connect(p);
            if (room) this.toRoom(p, 0.32); else this.toOut(p, 0.32);
        } else {
            if (room) this.toRoom(out, 0.32); else this.toOut(out, 0.32);
        }

        // Glottis-Dämpfung (weicher als roher Sägezahn)
        const glottisLP = this.filter('lowpass', 1950, 0.7);
        glottisLP.connect(fChest);
        glottisLP.connect(f1n);
        glottisLP.connect(f2n);
        glottisLP.connect(f3n);

        for (let v = 0; v < voices; v++) {
            const osc = ctx.createOscillator();
            osc.type = vowel === 'm' ? 'triangle' : 'sawtooth';
            const det = voices > 1 ? (audioRandom() * 2 - 1) * detune : 0;
            osc.frequency.setValueAtTime(f0 * (1 + det), t0);
            if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(45, f1 * (1 + det)), t0 + dur);
            if (vibrato) {
                const l = ctx.createOscillator();
                l.frequency.value = 5.2 + audioRandom() * 1.2;
                const lg = ctx.createGain();
                lg.gain.value = f0 * vibrato;
                l.connect(lg);
                lg.connect(osc.frequency);
                l.start(t0);
                l.stop(t0 + dur + release + 0.05);
            }
            const vg = ctx.createGain();
            vg.gain.value = 1 / voices;
            osc.connect(vg);
            vg.connect(glottisLP);
            osc.start(t0);
            osc.stop(t0 + dur + release + 0.05);
        }

        // Feiner Atem-/Stimmband-Hauch
        if (breath > 0) {
            const nz = this.noiseSource(true);
            const bp = this.filter('bandpass', formants[1], 3.0);
            const bg = ctx.createGain();
            bg.gain.value = breath;
            nz.connect(bp);
            bp.connect(bg);
            bg.connect(f1n);
            bg.connect(f2n);
            nz.start(t0, audioRandom());
            nz.stop(t0 + dur + release + 0.05);
        }
    },

    // ---------- Stadion-Akustik-Synthese (integriert, keine crowd.js nötig) ----------
    crowd: {},
    crowdQueued: false,
    crowdProgress: 0,
    excite: 0.3,
    previewUntil: 0,

    JOB_NAMES: [
        'calm', 'excited', 'roar', 'groan', 'ooh',
        'jeers', 'applause', 'post', 'shouts',
        'chantClap', 'chantOle', 'chantOh'
    ],

    _makeBiquad(type, freq, Q, sr) {
        const w0 = (2 * Math.PI * Math.min(freq, sr * 0.45)) / sr;
        const cosW = Math.cos(w0), sinW = Math.sin(w0);
        const alpha = sinW / (2 * Math.max(0.1, Q));
        let b0, b1, b2, a0, a1, a2;
        if (type === 'bandpass') {
            b0 = alpha; b1 = 0; b2 = -alpha;
            a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
        } else if (type === 'lowpass') {
            b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = (1 - cosW) / 2;
            a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
        } else {
            b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = (1 + cosW) / 2;
            a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha;
        }
        const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0;
        let z1 = 0, z2 = 0;
        return (x) => {
            const y = nb0 * x + z1;
            z1 = nb1 * x - na1 * y + z2;
            z2 = nb2 * x - na2 * y;
            return y;
        };
    },

    _finishStereoBuffer(L, R, sr, { reverbMix = 0.28, loopFadeSec = 0, targetPeak = 0.86 } = {}) {
        const len = L.length;
        if (reverbMix > 0) {
            const d1 = Math.round(sr * 0.043), d2 = Math.round(sr * 0.071);
            const d3 = Math.round(sr * 0.113), d4 = Math.round(sr * 0.167);
            const outL = new Float32Array(len), outR = new Float32Array(len);
            let lpL = 0, lpR = 0;
            for (let i = 0; i < len; i++) {
                const rL = (i >= d1 ? R[i - d1] * 0.45 : 0) + (i >= d3 ? L[i - d3] * 0.32 : 0);
                const rR = (i >= d2 ? L[i - d2] * 0.45 : 0) + (i >= d4 ? R[i - d4] * 0.32 : 0);
                lpL += 0.25 * (rL - lpL);
                lpR += 0.25 * (rR - lpR);
                outL[i] = L[i] + lpL * reverbMix;
                outR[i] = R[i] + lpR * reverbMix;
            }
            L.set(outL);
            R.set(outR);
        }
        if (loopFadeSec > 0) {
            const xf = Math.min(Math.floor(len * 0.25), Math.round(sr * loopFadeSec));
            for (let i = 0; i < xf; i++) {
                const t = i / xf;
                const gIn = Math.sin(t * Math.PI * 0.5);
                const gOut = Math.cos(t * Math.PI * 0.5);
                const tailIdx = len - xf + i;
                L[i] = L[i] * gIn + L[tailIdx] * gOut;
                R[i] = R[i] * gIn + R[tailIdx] * gOut;
            }
            const trimLen = len - xf;
            L = L.subarray(0, trimLen);
            R = R.subarray(0, trimLen);
        }
        let peak = 0.0001;
        for (let i = 0; i < L.length; i++) {
            L[i] = Math.tanh(L[i] * 1.15);
            R[i] = Math.tanh(R[i] * 1.15);
            const m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
            if (m > peak) peak = m;
        }
        const scale = targetPeak / peak;
        for (let i = 0; i < L.length; i++) {
            L[i] *= scale;
            R[i] *= scale;
        }
        const buf = this.ctx.createBuffer(2, L.length, sr);
        if (buf.copyToChannel) {
            buf.copyToChannel(L, 0);
            buf.copyToChannel(R, 1);
        } else {
            buf.getChannelData(0).set(L);
            buf.getChannelData(1).set(R);
        }
        return buf;
    },

    _injectClaps(L, R, sr, startSec, endSec, densityPerSec, amp = 0.35) {
        const startIdx = Math.max(0, Math.floor(startSec * sr));
        const endIdx = Math.min(L.length, Math.floor(endSec * sr));
        const totalClaps = Math.floor((endSec - startSec) * densityPerSec);
        const clapLen = Math.round(sr * 0.045);
        for (let c = 0; c < totalClaps; c++) {
            const pos = startIdx + Math.floor(audioRandom() * Math.max(1, endIdx - startIdx - clapLen));
            const pan = audioRandom();
            const gL = Math.cos(pan * Math.PI * 0.5) * amp * (0.5 + audioRandom() * 0.8);
            const gR = Math.sin(pan * Math.PI * 0.5) * amp * (0.5 + audioRandom() * 0.8);
            let prev = 0;
            for (let k = 0; k < clapLen; k++) {
                const env = Math.exp(-k / (sr * (0.006 + audioRandom() * 0.004)));
                const raw = (audioRandom() * 2 - 1);
                const bp = raw - prev * 0.72;
                prev = raw;
                const s = bp * env;
                L[pos + k] += s * gL;
                R[pos + k] += s * gR;
            }
        }
    },

    _buildStadiumBuffer(name) {
        const sr = this.ctx.sampleRate;

        if (name === 'calm' || name === 'excited') {
            const isExc = name === 'excited';
            const dur = 8.5;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const fL1 = this._makeBiquad('bandpass', isExc ? 440 : 320, 1.3, sr);
            const fL2 = this._makeBiquad('bandpass', isExc ? 980 : 720, 1.8, sr);
            const fR1 = this._makeBiquad('bandpass', isExc ? 465 : 340, 1.3, sr);
            const fR2 = this._makeBiquad('bandpass', isExc ? 1030 : 760, 1.8, sr);
            let b0L = 0, b1L = 0, b0R = 0, b1R = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const swell = 0.85 + 0.15 * Math.sin(2 * Math.PI * t * (isExc ? 0.35 : 0.18));
                const wL = audioRandom() * 2 - 1, wR = audioRandom() * 2 - 1;
                b0L = 0.992 * b0L + wL * 0.08; b1L = 0.94 * b1L + wL * 0.18;
                b0R = 0.992 * b0R + wR * 0.08; b1R = 0.94 * b1R + wR * 0.18;
                const base = isExc ? 0.55 : 0.34;
                L[i] = (fL1(b0L + b1L) * 1.4 + fL2(b1L) * 0.9) * base * swell;
                R[i] = (fR1(b0R + b1R) * 1.4 + fR2(b1R) * 0.9) * base * swell;
            }
            if (isExc) this._injectClaps(L, R, sr, 0.2, dur - 0.2, 45, 0.18);
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.25, loopFadeSec: 1.0, targetPeak: isExc ? 0.42 : 0.28 });
        }

        if (name === 'roar') {
            // TORJUBEL: Formant-Chor ("TOOOOR!") + Brust-Rumble + Stereo-Applaus-Gewitter
            const dur = 4.8;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const fLowL = this._makeBiquad('lowpass', 240, 0.9, sr);
            const fLowR = this._makeBiquad('lowpass', 250, 0.9, sr);
            const fForm1L = this._makeBiquad('bandpass', 580, 3.2, sr);
            const fForm2L = this._makeBiquad('bandpass', 1040, 3.6, sr);
            const fForm1R = this._makeBiquad('bandpass', 610, 3.2, sr);
            const fForm2R = this._makeBiquad('bandpass', 1090, 3.6, sr);
            const fAir = this._makeBiquad('bandpass', 2350, 2.4, sr);

            const voices = [138, 154, 172, 195, 224, 258, 292, 330];
            const phases = voices.map(() => audioRandom());
            let pinkL = 0, pinkR = 0;

            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const att = Math.min(1, t / 0.32);
                const dec = t < 2.2 ? 1.0 : Math.exp(-(t - 2.2) * 0.95);
                const surge = 1 + 0.14 * Math.sin(2 * Math.PI * t * 1.4);
                const env = Math.pow(att, 0.75) * dec * surge;

                const wL = audioRandom() * 2 - 1, wR = audioRandom() * 2 - 1;
                pinkL = 0.985 * pinkL + wL * 0.14;
                pinkR = 0.985 * pinkR + wR * 0.14;

                let choirL = 0, choirR = 0;
                for (let v = 0; v < voices.length; v++) {
                    const pitchRise = t < 1.2 ? (1 + 0.12 * Math.sin((t / 1.2) * Math.PI)) : 1.0;
                    const freq = voices[v] * pitchRise * (1 + 0.008 * Math.sin(t * (5 + v)));
                    phases[v] = (phases[v] + freq / sr) % 1;
                    const saw = phases[v] * 2 - 1;
                    if (v % 2 === 0) choirL += saw; else choirR += saw;
                }

                const excL = pinkL * 1.6 + choirL * 0.16;
                const excR = pinkR * 1.6 + choirR * 0.16;
                const air = fAir((wL + wR) * 0.5) * 0.55;

                L[i] = (fLowL(pinkL) * 1.7 + fForm1L(excL) * 2.2 + fForm2L(excL) * 1.5 + air) * env;
                R[i] = (fLowR(pinkR) * 1.7 + fForm1R(excR) * 2.2 + fForm2R(excR) * 1.5 + air) * env;
            }
            this._injectClaps(L, R, sr, 0.25, 4.4, 340, 0.32);
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.34, targetPeak: 0.92 });
        }

        if (name === 'ooh') {
            // RAUNEN BEI GROSSCHANCE: Erst Luft anhalten ("Oooooh!"), dann enttäuschtes "Aaaaw"
            const dur = 2.7;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const f1L = this._makeBiquad('bandpass', 410, 4.2, sr);
            const f2L = this._makeBiquad('bandpass', 780, 4.5, sr);
            const f1R = this._makeBiquad('bandpass', 430, 4.2, sr);
            const f2R = this._makeBiquad('bandpass', 810, 4.5, sr);
            const fAwL = this._makeBiquad('bandpass', 620, 3.2, sr);
            const fAwR = this._makeBiquad('bandpass', 650, 3.2, sr);

            const voices = [148, 165, 182, 205, 232, 260];
            const phases = voices.map(() => audioRandom());
            let pink = 0;

            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const env = Math.min(1, t / 0.22) * Math.exp(-Math.max(0, t - 0.85) * 1.35);
                const w = audioRandom() * 2 - 1;
                pink = 0.985 * pink + w * 0.12;

                const contour = t < 0.85 ? (0.94 + (t / 0.85) * 0.24) : (1.18 - Math.min(0.42, (t - 0.85) * 0.28));
                let cL = 0, cR = 0;
                for (let v = 0; v < voices.length; v++) {
                    phases[v] = (phases[v] + (voices[v] * contour) / sr) % 1;
                    const s = phases[v] * 2 - 1;
                    if (v % 2 === 0) cL += s; else cR += s;
                }
                const blendAw = Math.max(0, Math.min(1, (t - 0.75) / 0.45));
                const inL = pink * 1.3 + cL * 0.24;
                const inR = pink * 1.3 + cR * 0.24;
                const oohL = f1L(inL) * 2.4 + f2L(inL) * 1.6;
                const oohR = f1R(inR) * 2.4 + f2R(inR) * 1.6;
                const awL = fAwL(inL) * 2.1;
                const awR = fAwR(inR) * 2.1;
                L[i] = (oohL * (1 - blendAw * 0.65) + awL * blendAw) * env;
                R[i] = (oohR * (1 - blendAw * 0.65) + awR * blendAw) * env;
            }
            this._injectClaps(L, R, sr, 1.15, 2.5, 95, 0.22);
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.32, targetPeak: 0.84 });
        }

        if (name === 'groan') {
            // GEGENTOR / ENTTÄUSCHUNG: Tiefes kollektives Stöhnen ("Ooooh nein...")
            const dur = 3.0;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const f1L = this._makeBiquad('bandpass', 360, 3.6, sr);
            const f2L = this._makeBiquad('bandpass', 710, 3.8, sr);
            const f1R = this._makeBiquad('bandpass', 380, 3.6, sr);
            const f2R = this._makeBiquad('bandpass', 740, 3.8, sr);
            const voices = [135, 152, 168, 188, 210];
            const phases = voices.map(() => audioRandom());
            let pink = 0;

            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const env = Math.min(1, t / 0.26) * Math.exp(-Math.max(0, t - 0.6) * 1.1);
                const w = audioRandom() * 2 - 1;
                pink = 0.988 * pink + w * 0.12;
                const drop = 1.05 - Math.min(0.38, t * 0.18);
                let cL = 0, cR = 0;
                for (let v = 0; v < voices.length; v++) {
                    phases[v] = (phases[v] + (voices[v] * drop) / sr) % 1;
                    const s = phases[v] * 2 - 1;
                    if (v % 2 === 0) cL += s; else cR += s;
                }
                const inL = pink * 1.5 + cL * 0.22;
                const inR = pink * 1.5 + cR * 0.22;
                L[i] = (f1L(inL) * 2.5 + f2L(inL) * 1.5) * env;
                R[i] = (f1R(inR) * 2.5 + f2R(inR) * 1.5) * env;
            }
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.30, targetPeak: 0.80 });
        }

        if (name === 'jeers') {
            // PFEIFKONZERT & BUHRUFE BEI ROTER KARTE
            const dur = 3.6;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const fBooL = this._makeBiquad('bandpass', 340, 3.4, sr);
            const fBooR = this._makeBiquad('bandpass', 365, 3.4, sr);
            const fMid = this._makeBiquad('bandpass', 860, 1.6, sr);
            let pink = 0;

            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const env = Math.min(1, t / 0.24) * Math.exp(-Math.max(0, t - 2.1) * 1.25);
                const w = audioRandom() * 2 - 1;
                pink = 0.985 * pink + w * 0.14;
                L[i] = (fBooL(pink) * 2.8 + fMid(pink) * 1.1) * env;
                R[i] = (fBooR(pink) * 2.8 + fMid(pink) * 1.1) * env;
            }

            // 26 schrille Zuschauer-Pfiffe im Stereo-Panorama
            for (let wIdx = 0; wIdx < 26; wIdx++) {
                const startT = 0.08 + audioRandom() * 2.5;
                const wDur = 0.45 + audioRandom() * 0.65;
                const s0 = Math.floor(startT * sr);
                const s1 = Math.min(len, Math.floor((startT + wDur) * sr));
                const baseF = 1850 + audioRandom() * 1450;
                const pan = audioRandom();
                const gL = Math.cos(pan * Math.PI * 0.5) * (0.14 + audioRandom() * 0.14);
                const gR = Math.sin(pan * Math.PI * 0.5) * (0.14 + audioRandom() * 0.14);
                const downSlide = audioRandom() < 0.6;
                let ph = audioRandom();
                for (let k = s0; k < s1; k++) {
                    const lt = (k - s0) / sr;
                    const prog = lt / wDur;
                    const wEnv = Math.min(1, lt / 0.04) * Math.min(1, (wDur - lt) / 0.08);
                    const freq = downSlide
                        ? baseF * (1.12 - prog * 0.34)
                        : baseF * (0.85 + Math.sin(prog * Math.PI) * 0.32);
                    ph = (ph + freq / sr) % 1;
                    const sig = Math.sin(2 * Math.PI * ph) * wEnv;
                    L[k] += sig * gL;
                    R[k] += sig * gR;
                }
            }
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.35, targetPeak: 0.88 });
        }

        if (name === 'applause') {
            // APPLAUS (Verletzung / Auswechslung)
            const dur = 3.2;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const fWarm = this._makeBiquad('bandpass', 520, 1.4, sr);
            let pink = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const env = Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 1.6) * 1.2);
                const w = audioRandom() * 2 - 1;
                pink = 0.985 * pink + w * 0.1;
                const bed = fWarm(pink) * 0.8 * env;
                L[i] = bed;
                R[i] = bed;
            }
            this._injectClaps(L, R, sr, 0.08, 2.9, 280, 0.34);
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.30, targetPeak: 0.82 });
        }

        if (name === 'post') {
            // ALU-PFOSTENTREFFER / LATTENSCHUSS
            const dur = 1.9;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const modes = [
                { f: 318, tau: 0.42, a: 0.55 },
                { f: 842, tau: 0.28, a: 0.48 },
                { f: 1590, tau: 0.16, a: 0.32 },
                { f: 2480, tau: 0.09, a: 0.20 }
            ];
            let thudPh = 0;
            for (let i = 0; i < len; i++) {
                const t = i / sr;
                const thudEnv = Math.exp(-t / 0.022);
                const thudF = 125 * Math.exp(-t * 18) + 42;
                thudPh = (thudPh + thudF / sr) % 1;
                const thud = Math.sin(2 * Math.PI * thudPh) * thudEnv * 0.95;

                let ringL = 0, ringR = 0;
                for (let m = 0; m < modes.length; m++) {
                    const md = modes[m];
                    const e = Math.exp(-t / md.tau) * md.a;
                    ringL += Math.sin(2 * Math.PI * md.f * t) * e;
                    ringR += Math.sin(2 * Math.PI * (md.f * 1.004) * t) * e;
                }
                L[i] = thud + ringL;
                R[i] = thud + ringR;
            }
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.42, targetPeak: 0.90 });
        }

        if (name === 'shouts') {
            // 8 EINZELNE ZURUFE AUS DEM PUBLIKUM (je 1.25s Slot -> 10.0s gesamt)
            const slotSec = 1.25;
            const dur = slotSec * 8;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);
            const f1 = this._makeBiquad('bandpass', 760, 4.8, sr);
            const f2 = this._makeBiquad('bandpass', 1420, 5.2, sr);

            for (let s = 0; s < 8; s++) {
                const baseIdx = Math.floor(s * slotSec * sr + sr * 0.06);
                const pan = (s % 2 === 0 ? 0.2 : 0.8) + (audioRandom() - 0.5) * 0.25;
                const gL = Math.cos(pan * Math.PI * 0.5);
                const gR = Math.sin(pan * Math.PI * 0.5);
                const sylCount = 1 + (s % 2);
                let curIdx = baseIdx;
                for (let syl = 0; syl < sylCount; syl++) {
                    const sLen = Math.round(sr * (0.18 + audioRandom() * 0.16));
                    const pitch0 = 145 + audioRandom() * 95;
                    const pitch1 = pitch0 * (0.78 + audioRandom() * 0.35);
                    let ph = 0;
                    for (let k = 0; k < sLen && curIdx + k < len; k++) {
                        const p = k / sLen;
                        const env = Math.sin(p * Math.PI) * 0.55;
                        const freq = pitch0 + (pitch1 - pitch0) * p;
                        ph = (ph + freq / sr) % 1;
                        const raw = (ph * 2 - 1) + (audioRandom() * 2 - 1) * 0.15;
                        const v = (f1(raw) * 2.2 + f2(raw) * 1.6) * env;
                        L[curIdx + k] += v * gL;
                        R[curIdx + k] += v * gR;
                    }
                    curIdx += sLen + Math.round(sr * 0.07);
                }
            }
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.38, targetPeak: 0.72 });
        }

        if (name === 'chantClap' || name === 'chantOle' || name === 'chantOh') {
            // 3 STADION-FANGESÄNGE (je 4.8s Stereo)
            const dur = 4.8;
            const len = Math.round(sr * dur);
            const L = new Float32Array(len), R = new Float32Array(len);

            if (name === 'chantClap') {
                const pattern = [0.2, 0.55, 1.0, 1.25, 1.5, 1.95, 2.15, 2.35, 2.55, 3.1, 3.45, 3.9, 4.15, 4.4];
                pattern.forEach(beat => {
                    this._injectClaps(L, R, sr, beat - 0.03, beat + 0.06, 950, 0.45);
                });
                const fHey1 = this._makeBiquad('bandpass', 640, 3.5, sr);
                const fHey2 = this._makeBiquad('bandpass', 1750, 4.0, sr);
                const h0 = Math.floor(2.75 * sr), h1 = Math.floor(3.05 * sr);
                let ph = 0;
                for (let k = h0; k < h1; k++) {
                    const p = (k - h0) / (h1 - h0);
                    const env = Math.sin(p * Math.PI) * 0.7;
                    ph = (ph + (185 - p * 35) / sr) % 1;
                    const raw = (ph * 2 - 1) + (audioRandom() * 2 - 1) * 0.4;
                    const sig = (fHey1(raw) * 2.0 + fHey2(raw) * 1.4) * env;
                    L[k] += sig;
                    R[k] += sig;
                }
                return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.36, targetPeak: 0.85 });
            }

            const isOle = name === 'chantOle';
            const notes = isOle
                ? [
                    { t: 0.15, d: 0.35, f: 196 }, { t: 0.55, d: 0.65, f: 220 },
                    { t: 1.35, d: 0.35, f: 196 }, { t: 1.75, d: 0.65, f: 220 },
                    { t: 2.55, d: 0.35, f: 247 }, { t: 2.95, d: 0.55, f: 220 },
                    { t: 3.60, d: 0.90, f: 196 }
                ]
                : [
                    { t: 0.15, d: 1.05, f: 147 }, { t: 1.25, d: 0.95, f: 165 },
                    { t: 2.25, d: 1.05, f: 175 }, { t: 3.35, d: 1.15, f: 147 }
                ];
            const fV1 = this._makeBiquad('bandpass', isOle ? 460 : 370, 4.0, sr);
            const fV2 = this._makeBiquad('bandpass', isOle ? 1550 : 760, 4.5, sr);
            const choirVoices = [0.985, 0.994, 1.0, 1.007, 1.016, 1.995, 2.008];
            const phases = choirVoices.map(() => audioRandom());

            for (let i = 0; i < len; i++) {
                const t = i / sr;
                let activeNote = null;
                for (let n = 0; n < notes.length; n++) {
                    if (t >= notes[n].t && t <= notes[n].t + notes[n].d) {
                        activeNote = notes[n];
                        break;
                    }
                }
                if (!activeNote) continue;
                const lt = t - activeNote.t;
                const env = Math.min(1, lt / 0.08) * Math.min(1, (activeNote.d - lt) / 0.12);
                let cL = 0, cR = 0;
                for (let v = 0; v < choirVoices.length; v++) {
                    const freq = activeNote.f * choirVoices[v] * (1 + 0.01 * Math.sin(t * (4.5 + v)));
                    phases[v] = (phases[v] + freq / sr) % 1;
                    const s = phases[v] * 2 - 1;
                    if (v % 2 === 0) cL += s; else cR += s;
                }
                const breath = (audioRandom() * 2 - 1) * 0.25;
                L[i] = (fV1(cL * 0.35 + breath) * 2.2 + fV2(cL * 0.35 + breath) * 1.4) * env;
                R[i] = (fV1(cR * 0.35 + breath) * 2.2 + fV2(cR * 0.35 + breath) * 1.4) * env;
            }
            for (let b = 0.3; b < 4.5; b += 0.6) {
                this._injectClaps(L, R, sr, b - 0.02, b + 0.05, 520, 0.28);
            }
            return this._finishStereoBuffer(L, R, sr, { reverbMix: 0.36, targetPeak: 0.82 });
        }

        return null;
    },

    ensureCrowd() {
        if (this.crowdQueued) return;
        const ctx = this.ensure();
        if (!ctx) return;
        this.crowdQueued = true;
        const names = this.JOB_NAMES.slice();
        const next = () => {
            const name = names.shift();
            if (!name) {
                this.crowdProgress = this.JOB_NAMES.length;
                return;
            }
            setTimeout(() => {
                try {
                    const buf = this._buildStadiumBuffer(name);
                    if (buf) this.crowd[name] = buf;
                } catch (e) {
                    console.warn('Publikum ' + name + ' konnte nicht erzeugt werden', e);
                }
                this.crowdProgress++;
                next();
            }, 0);
        };
        next();
    },

    crowdReady() {
        return Boolean(this.crowd.calm && this.crowd.excited);
    },

    crowdStatusLabel() {
        const total = this.JOB_NAMES.length;
        if (!this.enabled()) return 'aus';
        if (this.crowdProgress >= total) return '✅ fertig berechnet';
        if (!this.crowdQueued) return '⏳ startet beim nächsten Tippen';
        return `⏳ wird berechnet (${this.crowdProgress}/${total})`;
    },

    _remoteAudioAvailable() {
        return typeof Audio !== 'undefined';
    },

    playRemoteSfx(name, { gain = 1, rate = 1, loop = false } = {}) {
        const url = this.REAL_SFX[name];
        if (!url || !this._remoteAudioAvailable()) return false;
        try {
            const audio = new Audio(url);
            audio.preload = 'auto';
            audio.volume = Math.max(0, Math.min(1, gain));
            audio.playbackRate = rate;
            audio.loop = loop;
            this._remotePlayers.push(audio);
            const cleanup = () => { this._remotePlayers = this._remotePlayers.filter(x => x !== audio); };
            audio.addEventListener('ended', cleanup, { once: true });
            audio.addEventListener('error', cleanup, { once: true });
            const promise = audio.play();
            if (promise && typeof promise.catch === 'function') promise.catch(() => cleanup());
            return true;
        } catch (e) { return false; }
    },

    playBuf(name, { gain = 1, rate = 1, offset = 0, dur = null, category = 'events' } = {}) {
        if (!PackageAudio.enabled(category)) return false;
        gain *= PackageAudio.settings(category).volume;
        if (this.REAL_SFX[name] && this.playRemoteSfx(name, { gain, rate })) return true;
        const buf = this.crowd[name];
        if (!buf || !this.ctx || !this.master) return false;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        if (src.playbackRate) src.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = gain;
        src.connect(g);
        g.connect(this.master);
        if (dur != null) src.start(0, offset, dur);
        else src.start(0, offset);
        return true;
    },

    bump(v) {
        this.excite = Math.max(this.excite, v);
        this.applyExcite(0.35);
    },

    baseExcite() {
        const st = liveMatchState;
        if (!st || !st.userMatch) return 0.3;
        const m = st.minute || 0;
        let b = m <= 3 ? 0.5 : (m < 70 ? 0.22 : (m < 82 ? 0.32 : 0.42));
        const um = st.userMatch;
        if (m >= 60 && Math.abs((um.homeGoals || 0) - (um.awayGoals || 0)) <= 1) b += 0.15;
        return Math.min(0.7, b);
    },

    applyExcite(ramp = 1.2) {
        const a = this.amb;
        if (!a) return;
        const e = Math.max(0, Math.min(1, this.excite));
        if (a.remoteAudio) {
            a.remoteAudio.volume = Math.max(0.08, Math.min(0.72, 0.24 + e * 0.42));
            return;
        }
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        try {
            a.cg.gain.cancelScheduledValues(t);
            a.eg.gain.cancelScheduledValues(t);
            a.cg.gain.linearRampToValueAtTime(Math.cos(e * Math.PI / 2), t + ramp);
            a.eg.gain.linearRampToValueAtTime(Math.sin(e * Math.PI / 2), t + ramp);
        } catch (err) { /* ignorieren */ }
    },

    startAmbience() {
        if (this.amb || !this.ensure()) return false;
        this.ensureCrowd();
        if (!this._skipRemoteAmbienceOnce && this.REAL_SFX.ambience && this._remoteAudioAvailable()) {
            try {
                const audio = new Audio(this.REAL_SFX.ambience);
                audio.preload = 'auto';
                audio.loop = true;
                audio.volume = 0.34;
                this.amb = { remoteAudio: audio, tick: null, shout: null, chant: null, whistle: null };
                const playPromise = audio.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch(() => {
                        if (this.amb && this.amb.remoteAudio === audio) {
                            this.stopAmbience();
                            this._skipRemoteAmbienceOnce = true;
                            this.startAmbience();
                        }
                    });
                }
                this.excite = this.baseExcite();
                this.applyExcite(0.5);
                this.scheduleAmbTick();
                this.scheduleShout();
                this.scheduleChant();
                this.scheduleCrowdWhistle();
                return true;
            } catch (e) { /* Offline-/Browser-Fallback unten */ }
        }
        this._skipRemoteAmbienceOnce = false;
        if (!this.crowdReady()) return false;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const out = ctx.createGain();
        out.gain.setValueAtTime(0.0001, now);
        out.gain.linearRampToValueAtTime(1.0, now + 1.6);
        out.connect(this.master);
        const mkLoop = (buf) => {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;
            const g = ctx.createGain();
            g.gain.value = 0.0001;
            src.connect(g);
            g.connect(out);
            return { src, g };
        };
        const calm = mkLoop(this.crowd.calm), exc = mkLoop(this.crowd.excited);
        const off = audioRandom() * 5;
        calm.src.start(0, off % this.crowd.calm.duration);
        exc.src.start(0, off % this.crowd.excited.duration);
        this.amb = { out, cg: calm.g, eg: exc.g, srcs: [calm.src, exc.src], tick: null, shout: null, chant: null, whistle: null };
        this.excite = this.baseExcite();
        this.applyExcite(0.5);
        this.scheduleAmbTick();
        this.scheduleShout();
        this.scheduleChant();
        this.scheduleCrowdWhistle();
        return true;
    },

    scheduleAmbTick() {
        const a = this.amb;
        if (!a) return;
        a.tick = setTimeout(() => {
            if (!this.amb) return;
            const base = this.baseExcite();
            this.excite = base + (this.excite - base) * 0.90;
            this.applyExcite(1.0);
            this.scheduleAmbTick();
        }, 1000);
    },

    scheduleShout() {
        const a = this.amb;
        if (!a) return;
        a.shout = setTimeout(() => {
            if (!this.amb) return;
            if (!this.eventsMuted) {
                const i = Math.floor(audioRandom() * 8);
                this.playBuf('shouts', { category:'ambience', offset: i * 1.25, dur: 1.2, gain: 0.5 + this.excite * 0.55, rate: 0.95 + audioRandom() * 0.1 });
            }
            this.scheduleShout();
        }, (2600 + audioRandom() * 5200) / (0.6 + this.excite));
    },

    scheduleChant() {
        const a = this.amb;
        if (!a) return;
        a.chant = setTimeout(() => {
            if (!this.amb) return;
            if (!this.eventsMuted && this.excite > 0.25) this.playChant();
            this.scheduleChant();
        }, 28000 + audioRandom() * 30000);
    },

    playChant() {
        if (!PackageAudio.enabled('chants')) return;
        if (PackageAudio.play('chants',['chant','cheer','clap','drums'],PackageAudio.context(audioRandom()<0.72?'home':'away'))) return;
        const names = ['chantClap', 'chantOle', 'chantOh'].filter(n => this.crowd[n]);
        if (!names.length || !this.ensure()) return;
        const n = names[Math.floor(audioRandom() * names.length)];
        this.playBuf(n, { gain: 0.88, category:'chants' });
        this.bump(Math.max(this.excite, 0.55));
    },

    scheduleCrowdWhistle() {
        const a = this.amb;
        if (!a) return;
        a.whistle = setTimeout(() => {
            if (!this.amb) return;
            if (!this.eventsMuted && this.ctx) this.crowdWhistle();
            this.scheduleCrowdWhistle();
        }, 30000 + audioRandom() * 40000);
    },

    // Realistische Zwei-Finger-Pfiffe aus dem Publikum (Doppel-Resonanz + Atemluft + Stereo)
    crowdWhistle() {
        const ctx = this.ctx;
        const t0 = ctx.currentTime;
        const n = 1 + Math.floor(audioRandom() * 3);
        for (let i = 0; i < n; i++) {
            const st = t0 + i * (0.09 + audioRandom() * 0.28);
            const len = 0.45 + audioRandom() * 0.48;
            const f = 1950 + audioRandom() * 1050;
            const panVal = audioRandom() * 2 - 1;

            const g = this.envGain(st, 0.035, len * 0.58, len * 0.38, 0.024 + audioRandom() * 0.015);
            const lp = this.filter('lowpass', 3600, 0.8);

            // Hauptton + leichter Luftwirbel-Oberton
            const o1 = ctx.createOscillator();
            const o2 = ctx.createOscillator();
            o1.type = 'sine';
            o2.type = 'sine';
            const g2 = ctx.createGain();
            g2.gain.value = 0.25;

            if (audioRandom() < 0.55) {
                o1.frequency.setValueAtTime(f * 0.78, st);
                o1.frequency.exponentialRampToValueAtTime(f * 1.24, st + len * 0.42);
                o1.frequency.exponentialRampToValueAtTime(f * 0.72, st + len);
            } else {
                o1.frequency.setValueAtTime(f * 0.88, st);
                o1.frequency.exponentialRampToValueAtTime(f * 1.12, st + len * 0.8);
                o1.frequency.exponentialRampToValueAtTime(f * 0.94, st + len);
            }
            o2.frequency.setValueAtTime(f * 1.007, st);
            o2.frequency.exponentialRampToValueAtTime(f * 1.015, st + len);

            // Anblas-Luftgeräusch
            const nz = this.noiseSource(true);
            const bp = this.filter('bandpass', f * 1.04, 7.5);
            const ng = ctx.createGain();
            ng.gain.value = 0.45;

            o1.connect(lp);
            o2.connect(g2); g2.connect(lp);
            nz.connect(bp); bp.connect(ng); ng.connect(lp);
            lp.connect(g);

            if (ctx.createStereoPanner) {
                const p = ctx.createStereoPanner();
                p.pan.value = panVal;
                g.connect(p);
                this.toOut(p, 0.72);
            } else {
                this.toOut(g, 0.72);
            }

            o1.start(st); o1.stop(st + len + 0.08);
            o2.start(st); o2.stop(st + len + 0.08);
            nz.start(st, audioRandom()); nz.stop(st + len + 0.08);
        }
    },

    stopAmbience() {
        const a = this.amb;
        if (!a) return;
        ['tick', 'shout', 'chant', 'whistle'].forEach(k => { if (a[k]) clearTimeout(a[k]); });
        this.amb = null;
        if (a.remoteAudio) {
            try { a.remoteAudio.pause(); a.remoteAudio.currentTime = 0; } catch (e) { /* ignorieren */ }
            return;
        }
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        try {
            a.out.gain.cancelScheduledValues(t);
            a.out.gain.setValueAtTime(a.out.gain.value || 1.0, t);
            a.out.gain.linearRampToValueAtTime(0.0001, t + 0.8);
            a.srcs.forEach(n => { try { n.stop(t + 0.9); } catch (e) { /* bereits gestoppt */ } });
        } catch (e) { /* ignorieren */ }
    },

    choir({ t = 0, dur = 1.5, f0 = 160, f1 = 160, vowel = 'a', vol = 0.12, voices = 10 }) {
        this.voice({ t, dur, f0, f1, vowel, vol, voices, detune: 0.05, vibrato: 0.012, attack: Math.min(0.2, dur * 0.2), release: Math.min(1.0, dur * 0.5), breath: 0.2, room: false });
    },

    // ---------- Ereignisse im Live-Ticker ----------
    playTickerEvent(type, text = '') {
        if (!PackageAudio.enabled('events') || !this.enabled() || this.eventsMuted || !this.ensure()) return;
        this.ensureCrowd();
        const has = (n) => Boolean(this.REAL_SFX[n] || this.crowd[n]);
        if (type === 'goal') {
            if (!this.throttle('goal', 1500)) return;
            if (has('roar')) {
                this.playBuf('roar', { gain: 1 });
                this.bump(1);
                if (this.amb && audioRandom() < 0.6) {
                    setTimeout(() => { if (this.amb && !this.eventsMuted) this.playChant(); }, 5000 + audioRandom() * 1400);
                }
            } else {
                this.choir({ dur: 2.4, f0: 150, f1: 235, vowel: 'a', vol: 0.5, voices: 12 });
            }
        } else if (type === 'opp-goal') {
            if (!this.throttle('opp', 1500)) return;
            if (has('groan')) {
                this.playBuf('groan', { gain: 1 });
                this.excite = Math.min(this.excite, 0.2);
                this.applyExcite(0.6);
            } else {
                this.choir({ dur: 1.6, f0: 175, f1: 110, vowel: 'o', vol: 0.30, voices: 10 });
            }
        } else if (type === 'card-red') {
            if (!this.throttle('card', 800)) return;
            if (this.playRemoteSfx('red')) { this.bump(0.75); return; }
            if (has('jeers')) {
                this.playBuf('jeers', { gain: 0.92 });
                this.bump(0.75);
            } else if (has('groan')) {
                this.playBuf('groan', { gain: 0.8, offset: 0.1 });
                this.bump(0.7);
            }
            this.crowdWhistle();
        } else if (type === 'card-yellow') {
            if (!this.throttle('card', 800)) return;
            if (this.playRemoteSfx('yellow')) { this.bump(0.45); return; }
            if (has('groan')) this.playBuf('groan', { gain: 0.45, rate: 1.08 });
            this.bump(0.45);
        } else if (type === 'injury') {
            if (!this.throttle('inj', 800)) return;
            this.playRemoteSfx('short');
            if (has('applause')) this.playBuf('applause', { gain: 0.55 });
        } else if (type === 'info' && /pfosten|latte|knapp|gefährlich|rettet|pariert/i.test(text)) {
            if (!this.throttle('chance', 2500)) return;
            if (/pfosten|latte/i.test(text) && has('post')) {
                this.playBuf('post', { gain: 0.95 });
                setTimeout(() => {
                    if (has('ooh') && !this.eventsMuted) this.playBuf('ooh', { gain: 0.95 });
                }, 140);
                this.bump(0.72);
            } else if (has('ooh')) {
                this.playBuf('ooh', { gain: 1 });
                this.bump(0.65);
            } else {
                this.choir({ dur: 1.0, f0: 150, f1: 240, vowel: 'u', vol: 0.25, voices: 8 });
            }
        }
    },

    // Vorschau in den Einstellungen
    preview(kind) {
        this.unlock();
        this.ensureCrowd();
        if (!this.crowdReady() && kind === 'stadium' && !this._remoteAudioAvailable()) return 'wait';
        const map = { goal: 'roar', groan: 'groan', ooh: 'ooh', applause: 'applause', jeers: 'jeers', post: 'post', chant: null };
        if (kind === 'whistle') {
            this.playWhistle('fulltime');
            return 'ok';
        }
        if (kind === 'stadium') {
            this.previewUntil = Date.now() + 14000;
            this.stopAmbience();
            this.startAmbience();
            this.excite = 0.35;
            this.applyExcite(0.5);
            setTimeout(() => {
                if (Date.now() >= this.previewUntil) {
                    this.previewUntil = 0;
                    this.syncAmbience();
                }
            }, 14200);
            return 'ok';
        }
        if (kind === 'chant') {
            if (!this.crowd.chantOle) return 'wait';
            this.playChant();
            return 'ok';
        }
        if (kind === 'coach_motivation') {
            return this.speakGerman('Männer, wir sind bereit. Von der ersten Minute an mutig sein, füreinander kämpfen und dieses Spiel gewinnen!', { rate: 0.96, pitch: 0.80 }) ? 'ok' : 'unsupported';
        }
        if (kind && kind.startsWith('talk_')) {
            this.playTeamTalk(kind.slice(5));
            return 'ok';
        }
        if (kind && kind.startsWith('neg_')) {
            this.playNegotiation(kind.slice(4));
            return 'ok';
        }
        if (kind === 'ui') {
            this.playUi();
            return 'ok';
        }
        const buf = map[kind];
        if (!buf || !(this.REAL_SFX[buf] || this.crowd[buf])) return 'wait';
        this.playBuf(buf, { gain: 1 });
        return 'ok';
    },

    // Pfiffe: Anpfiff (1 lang), Halbzeit (2), Abpfiff (3, der letzte lang mit abfallender Luft)
    playWhistle(kind, fallback=false) {
        if (!PackageAudio.enabled('events')) return;
        if (!fallback && PackageAudio.play('events',[kind],PackageAudio.context(null),
            {onDone:reason=>{if(reason==='error') this.playWhistle(kind,true);}})) return;
        if (!this.ensure()) return;
        const play = name => { if (this.enabled() && !this.eventsMuted) this.playRemoteSfx(name); };
        if (kind === 'kickoff') play('long');
        else if (kind === 'halftime') { play('short'); setTimeout(() => play('long'), 650); }
        else if (kind === 'fulltime') { play('short'); setTimeout(() => play('short'), 650); setTimeout(() => play('long'), 1300); }
    },

    // ---------- Kabinen-Ansprache (v2.1: Formant-Stimme + Kabinenhall + Foley) ----------
    // Realistische Silben-Kadenz mit Vokalwechseln, Brustresonanz und Kabinenhall
    wahWah({ syllables = 9, base = 155, spread = 45, minLen = 0.12, maxLen = 0.28, vol = 0.24, angry = false, rising = false }) {
        const vowels = angry ? ['a', 'o', 'e', 'a'] : ['o', 'a', 'e', 'u'];
        let t = 0;
        for (let i = 0; i < syllables; i++) {
            const len = minLen + audioRandom() * (maxLen - minLen);
            const isLast = i === syllables - 1;
            const accent = (angry && i % 3 === 2) || (rising && isLast);
            const pitch0 = base + (audioRandom() * 2 - 1) * spread + (accent ? spread * 0.75 : 0);
            const pitch1 = rising && isLast
                ? pitch0 * 1.24
                : pitch0 * (angry ? 0.84 : (0.88 + audioRandom() * 0.18));
            const vowel = vowels[(i + Math.floor(audioRandom() * 2)) % vowels.length];

            this.voice({
                t,
                dur: len,
                f0: pitch0,
                f1: pitch1,
                vowel,
                vol: vol * (accent ? 1.18 : 0.95),
                voices: 1,
                vibrato: angry ? 0.006 : 0.012,
                attack: angry ? 0.014 : 0.025,
                release: 0.06,
                breath: angry ? 0.22 : 0.12,
                pan: -0.12,
                room: true
            });

            t += len + (audioRandom() < 0.24 ? 0.11 : 0.035);
        }
        return t;
    },

    // Physischer Schlag auf den Kabinentisch / die Taktiktafel
    _lockerSlam(t, vol = 0.65) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;

        // 1) Tiefer Korpus-Wumms
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(105, t0);
        sub.frequency.exponentialRampToValueAtTime(36, t0 + 0.18);
        const subG = this.envGain(t0, 0.003, 0.015, 0.22, vol * 0.95);
        sub.connect(subG);
        this.toRoom(subG, 0.45);
        sub.start(t0);
        sub.stop(t0 + 0.28);

        // 2) Holz-/Metall-Anschlag
        const src = this.noiseSource(false);
        const bpWood = this.filter('bandpass', 260, 2.2);
        const bpCrack = this.filter('bandpass', 1450, 1.5);
        const gWood = this.envGain(t0, 0.002, 0.012, 0.16, vol * 0.85);
        const gCrack = this.envGain(t0, 0.001, 0.005, 0.06, vol * 0.55);
        src.connect(bpWood); bpWood.connect(gWood);
        src.connect(bpCrack); bpCrack.connect(gCrack);
        this.toRoom(gWood, 0.5);
        this.toRoom(gCrack, 0.55);
        src.start(t0, audioRandom());
        src.stop(t0 + 0.25);
    },

    // Taktiktafel-Magnet-Klick & Stift-Tippen
    _boardTap(t, pitch = 2100, vol = 0.28) {
        const ctx = this.ctx;
        const t0 = ctx.currentTime + t;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pitch, t0);
        osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, t0 + 0.025);
        const g = this.envGain(t0, 0.001, 0.004, 0.028, vol);
        osc.connect(g);
        this.toRoom(g, 0.42);
        osc.start(t0);
        osc.stop(t0 + 0.05);
    },

    // Verständliche deutsche Trainer- und Verhandlungssprache über die im Gerät
    // vorhandene Sprachsynthese. Keine Cloud, kein API-Key und kein kostenpflichtiger Dienst.
    // Die tatsächlich verfügbare Stimme hängt vom Browser/Betriebssystem ab.
    speakGerman(text, { rate = 0.94, pitch = 0.82, volume = 0.92, delay = 0, category = 'teamTalk' } = {}) {
        if (!this.enabled() || typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
        try {
            const synth = window.speechSynthesis;
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = 'de-DE';
            utter.rate = rate;
            utter.pitch = pitch;
            utter.volume = volume*PackageAudio.settings(category).volume;
            const voices = synth.getVoices ? synth.getVoices() : [];
            const german = voices.filter(v => v.localService===true && /^de(-|_)/i.test(v.lang || ''));
            // Wenn das Betriebssystem männlich klingende deutsche Stimmen anbietet,
            // werden sie bevorzugt; Namen/Verfügbarkeit variieren je nach Gerät.
            const maleLike = german.find(v => /markus|stefan|daniel|yannick|male|thomas|hans/i.test(v.name || ''));
            const preferred = maleLike || german.find(v => /de-de/i.test(v.lang || '')) || german[0];
            if (!preferred) return false;
            utter.voice = preferred;
            if (this._speechTimer) clearTimeout(this._speechTimer);
            // Alte Ansprache beenden, damit keine Stimmen übereinanderliegen.
            synth.cancel();
            this._speechTimer = setTimeout(() => {
                try { synth.speak(utter); } catch (e) { /* Browser blockiert Sprache */ }
            }, Math.max(0, delay));
            return true;
        } catch (e) { return false; }
    },

    playTeamTalk(talkId) {
        if (!PackageAudio.enabled('teamTalk') || !this.enabled() || !this.ensure()) return;
        if (talkId === 'wake_up') {
            // Wutrede: energischer Trainer + zwei kräftige Schläge auf den Kabinentisch
            const spoken = this.speakGerman('Jungs, wacht endlich auf! Wir sind viel zu passiv. Geht raus, gewinnt eure Zweikämpfe und zeigt, dass ihr dieses Spiel unbedingt gewinnen wollt!', { rate: 1.02, pitch: 0.76 });
            const t = spoken ? 3.8 : this.wahWah({ syllables: 12, base: 185, spread: 52, minLen: 0.09, maxLen: 0.20, vol: 0.28, angry: true });
            this._lockerSlam(0.78, 0.68);
            this._lockerSlam(Math.max(1.35, t * 0.72), 0.74);
        } else if (talkId === 'praise') {
            // Lob: warme Ansprache + ehrlicher Mannschafts-Applaus & "Jawohl!"-Rufe in der Kabine
            const spoken = this.speakGerman('Starke Leistung, genau so! Ihr habt füreinander gekämpft und euch diesen Moment verdient. Weiter so, Männer!', { rate: 0.92, pitch: 0.84 });
            const t = spoken ? 3.4 : this.wahWah({ syllables: 7, base: 168, spread: 34, minLen: 0.14, maxLen: 0.26, vol: 0.22, rising: true });
            for (let i = 0; i < 24; i++) {
                const pan = (audioRandom() * 2 - 1) * 0.85;
                this.clap(t + 0.08 + i * 0.075 + audioRandom() * 0.05, 0.18 + audioRandom() * 0.12, pan);
            }
            this.voice({ t: t + 0.22, dur: 0.34, f0: 155, f1: 195, vowel: 'a', vol: 0.18, voices: 4, detune: 0.04, pan: 0.3, breath: 0.18 });
        } else if (talkId === 'tactical') {
            // Taktik: Magnetsteine klacken auf die Taktiktafel, ruhige Analyse
            this._boardTap(0.04, 2350, 0.30);
            this._boardTap(0.28, 1950, 0.26);
            const spoken = this.speakGerman('Wir verschieben kompakter. Der Außenverteidiger sichert ab, und im Zentrum halten wir die Abstände klein. Nach Ballgewinn spielen wir schnell in die Tiefe.', { rate: 0.88, pitch: 0.80 });
            const t = spoken ? 4.2 : this.wahWah({ syllables: 9, base: 150, spread: 28, minLen: 0.14, maxLen: 0.28, vol: 0.21 });
            this._boardTap(t * 0.55, 2550, 0.28);
            this._boardTap(t + 0.05, 1850, 0.25);
        } else if (talkId === 'calm') {
            // Beruhigen: tiefer, ruhiger Bariton mit entspanntem Atemzug
            if (!this.speakGerman('Ganz ruhig, Männer. Wir bleiben konzentriert, spielen unseren Fußball und machen keine hektischen Fehler.', { rate: 0.86, pitch: 0.78 })) {
                this.wahWah({ syllables: 6, base: 128, spread: 18, minLen: 0.22, maxLen: 0.36, vol: 0.19 });
            }
        } else if (talkId === 'humor') {
            // Humor: lockerer Spruch + herzhaftes Lachen in der Kabine
            const spoken = this.speakGerman('Heute läuft sogar der Ball für uns. Also bleibt locker und habt Spaß!', { rate: 0.98, pitch: 0.88 });
            const t = spoken ? 2.6 : this.wahWah({ syllables: 6, base: 165, spread: 38, minLen: 0.12, maxLen: 0.24, vol: 0.21, rising: true });
            setTimeout(() => {
                this.playNegotiation('happy');
                // Zweiter Mitspieler lacht leicht versetzt mit
                this.voice({ t: 0.12, dur: 0.11, f0: 195, f1: 170, vowel: 'a', vol: 0.14, pan: 0.45, breath: 0.2 });
                this.voice({ t: 0.29, dur: 0.11, f0: 182, f1: 155, vowel: 'a', vol: 0.13, pan: 0.45, breath: 0.2 });
            }, Math.round(t * 1000) + 70);
        }
    },

    // ---------- Verhandlungen (v2.1: Organische Stimm-Reaktionen & echtes Türknallen) ----------
    playNegotiation(mood) {
        if (!PackageAudio.enabled('negotiation') || !this.enabled() || !this.ensure()) return;
        const ctx = this.ctx;

        if (mood === 'happy') {
            if (this.speakGerman('Das klingt nach einer guten Einigung. Willkommen im Team!', { category:'negotiation', rate: 0.92, pitch: 0.86 })) {
                this._boardTap(0.75, 3200, 0.22);
                return;
            }
            // Herzhaftes Lachen ("Ha-ha-ha-ha-ha") mit Glottis-Puls, Atem-Hauch & Vertrags-Klick
            let t = 0;
            const base = 225 + audioRandom() * 35;
            for (let i = 0; i < 5; i++) {
                const f = base * (1 - i * 0.05);
                const len = 0.095 + (i === 4 ? 0.04 : 0);
                this.voice({
                    t,
                    dur: len,
                    f0: f * 1.06,
                    f1: f * 0.88,
                    vowel: i % 2 === 0 ? 'a' : 'o',
                    vol: 0.24 * (1 - i * 0.08),
                    attack: 0.01,
                    release: 0.045,
                    breath: 0.26,
                    pan: 0.15,
                    room: true
                });
                t += 0.145 + (i === 2 ? 0.035 : 0);
            }
            // Kugelschreiber-Klick zum Abschluss
            this._boardTap(t + 0.06, 3200, 0.22);
        } else if (mood === 'positive') {
            if (this.speakGerman('Damit können wir arbeiten. Das Angebot ist interessant.', { category:'negotiation', rate: 0.9, pitch: 0.84 })) return;
            // Zustimmendes "Mmh-hm!" (zweisilbig ansteigend)
            this.voice({ t: 0.00, dur: 0.18, f0: 132, f1: 122, vowel: 'm', vol: 0.28, attack: 0.03, release: 0.04, breath: 0.05, pan: 0.12 });
            this.voice({ t: 0.22, dur: 0.46, f0: 128, f1: 184, vowel: 'm', vol: 0.34, attack: 0.04, release: 0.14, vibrato: 0.01, breath: 0.08, pan: 0.12 });
        } else if (mood === 'skeptical') {
            if (this.speakGerman('Da bin ich noch nicht überzeugt. Können wir über die Details sprechen?', { category:'negotiation', rate: 0.86, pitch: 0.82 })) return;
            // Nachdenkliches, skeptisches "Hmmmm..." (abfallend mit kleinem Seufzer am Ende)
            this.voice({ t: 0.00, dur: 0.92, f0: 146, f1: 102, vowel: 'm', vol: 0.34, attack: 0.08, release: 0.22, vibrato: 0.012, breath: 0.08, pan: 0.12 });
            const t0 = ctx.currentTime + 0.82;
            const nz = this.noiseSource(false);
            const bp = this.filter('bandpass', 720, 1.4);
            const g = this.envGain(t0, 0.04, 0.06, 0.22, 0.09);
            nz.connect(bp); bp.connect(g); this.toRoom(g, 0.3);
            nz.start(t0); nz.stop(t0 + 0.36);
        } else if (mood === 'angry') {
            if (this.speakGerman('So kommen wir nicht zusammen. Das Angebot ist deutlich zu niedrig.', { category:'negotiation', rate: 1.0, pitch: 0.78 })) return;
            // Verärgertes "Hmpf!" + scharfes Schnauben
            this.voice({ t: 0.00, dur: 0.24, f0: 124, f1: 82, vowel: 'm', vol: 0.38, attack: 0.016, release: 0.06, breath: 0.15, pan: 0.12 });
            const t0 = ctx.currentTime + 0.21;
            const src = this.noiseSource(false);
            const bp = this.filter('bandpass', 1150, 1.8);
            bp.frequency.setValueAtTime(1250, t0);
            bp.frequency.exponentialRampToValueAtTime(620, t0 + 0.16);
            const g = this.envGain(t0, 0.008, 0.03, 0.14, 0.26);
            src.connect(bp); bp.connect(g); this.toRoom(g, 0.35);
            src.start(t0); src.stop(t0 + 0.22);
        } else if (mood === 'quit') {
            // Verhandlungsabbruch: Stuhl rückt zurück -> Türschnapper -> schweres Vollholz-Türknallen!
            const now = ctx.currentTime;

            // 1) Kurzes Stuhlrücken / Aufstehen (t = 0.0s)
            const chairSrc = this.noiseSource(false);
            const chairBP = this.filter('bandpass', 210, 3.5);
            const chairG = this.envGain(now, 0.015, 0.04, 0.08, 0.22);
            chairSrc.connect(chairBP); chairBP.connect(chairG); this.toRoom(chairG, 0.4);
            chairSrc.start(now); chairSrc.stop(now + 0.16);

            // 2) Metallischer Türschnapper (t = 0.17s)
            this._boardTap(0.17, 3600, 0.32);

            // 3) Schweres Türknallen (t = 0.20s)
            const tSlam = now + 0.20;
            const slamSub = ctx.createOscillator();
            slamSub.type = 'sine';
            slamSub.frequency.setValueAtTime(92, tSlam);
            slamSub.frequency.exponentialRampToValueAtTime(32, tSlam + 0.26);
            const slamSubG = this.envGain(tSlam, 0.002, 0.025, 0.32, 0.92);
            slamSub.connect(slamSubG);
            this.toRoom(slamSubG, 0.55);
            slamSub.start(tSlam);
            slamSub.stop(tSlam + 0.42);

            const slamNoise = this.noiseSource(false);
            const bpBody = this.filter('bandpass', 185, 1.8);
            const bpFrame = this.filter('bandpass', 980, 1.4);
            const gBody = this.envGain(tSlam, 0.002, 0.02, 0.28, 0.85);
            const gFrame = this.envGain(tSlam, 0.001, 0.008, 0.11, 0.65);
            slamNoise.connect(bpBody); bpBody.connect(gBody);
            slamNoise.connect(bpFrame); bpFrame.connect(gFrame);
            this.toRoom(gBody, 0.6);
            this.toRoom(gFrame, 0.65);
            slamNoise.start(tSlam, audioRandom());
            slamNoise.stop(tSlam + 0.38);
        }
    },

    // Moderner, warmer Bestätigungston (Broadcast-/Marimba-Klang)
    playUi(kind) {
        if (!PackageAudio.enabled('ui') || PackageAudio.play('ui',[kind==='cancel'?'cancel':'confirm'],PackageAudio.context(null)) || !this.ensure()) return;
        const t0 = this.ctx.currentTime;
        const notes = kind === 'cancel' ? [660, 495] : [587.33, 880];
        notes.forEach((f, i) => {
            const st = t0 + i * 0.075;
            const o1 = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            o1.type = 'sine';
            o2.type = 'triangle';
            o1.frequency.value = f;
            o2.frequency.value = f * 2;
            const g2 = this.ctx.createGain();
            g2.gain.value = 0.14;
            const g = this.envGain(st, 0.006, 0.03, 0.16, 0.16);
            o1.connect(g);
            o2.connect(g2); g2.connect(g);
            this.toRoom(g, 0.22);
            o1.start(st); o1.stop(st + 0.24);
            o2.start(st); o2.stop(st + 0.24);
        });
    },

    // Atmosphäre passend zum Live-Spiel an/aus (wird bei jeder Header-Aktualisierung geprüft)
    syncAmbience() {
        const st = liveMatchState;
        let shouldRun = PackageAudio.enabled('ambience') && this.enabled() && st && st.userMatch && !st.isPaused &&
            (st.phase === 'FIRST_HALF' || st.phase === 'SECOND_HALF') &&
            (typeof document === 'undefined' || document.visibilityState !== 'hidden');
        if (PackageAudio.syncAmbience(st,shouldRun)) shouldRun=false;
        if (this.previewUntil && Date.now() < this.previewUntil) return;
        if (shouldRun && !this.amb) {
            const ok = this.startAmbience();
            if (!ok && !this.retryTimer && this.enabled()) {
                this.retryTimer = setTimeout(() => {
                    this.retryTimer = null;
                    this.syncAmbience();
                }, 1500);
            }
        } else if (!shouldRun && this.amb) {
            this.stopAmbience();
        }
    },

    onSettingChanged(on) {
        if (!on) {
            PackageAudio.stopAll(true);
            clearTimeout(this._speechTimer);
            window.speechSynthesis?.cancel();
            this._remotePlayers.forEach(audio=>audio.pause());
            this.stopAmbience();
            if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
        } else {
            this.ensure();
            this.syncAmbience();
        }
    }
};

// iPhone: Audio darf nur innerhalb einer echten Berührung starten.
// Safari zählt dafür 'touchend' bzw. 'click' – NICHT 'pointerdown' (daran lag der fehlende Ton).
['touchend', 'click', 'keydown'].forEach(evt => {
    document.addEventListener(evt, () => SoundFX.unlock(), { passive: true, capture: true });
});
document.addEventListener('visibilitychange', () => {
    if (!SoundFX.ctx) return;
    if (document.visibilityState === 'hidden') {
        SoundFX.stopAmbience();
        SoundFX.ctx.suspend().catch(() => {});
    } else if (SoundFX.enabled()) {
        SoundFX.unlocked = false; // nach App-Wechsel beim nächsten Tippen neu freischalten
        SoundFX.ctx.resume().catch(() => {});
        SoundFX.syncAmbience();
    }
});
