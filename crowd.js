// ==========================================
// FC MANAGER 27 - MODUL: PUBLIKUMS-KLÄNGE (Synthese, v1.33 – komplett überarbeitet)
// Das Publikum wird aus vielen einzelnen Menschen berechnet – jetzt deutlich natürlicher:
// • Stimmen mit echtem Stimmlippen-Puls (statt Sägezahn), Zittern (Jitter/Shimmer), Hauch und gleitenden Vokalen
// • STEREO: jede Person sitzt an einem eigenen Platz (links/rechts, nah/fern) – ferne Stimmen klingen dumpfer
// • Großer Stadionhall in Stereo mit Vorverzögerung und Echo von der Gegentribüne
// • Klatschen: jeder Zuschauer klatscht in seinem eigenen Takt und mit eigenem Klang
// • Fanpfiffe, Pfeifkonzert, Fan-Trommel und Gesänge vieler Stimmen
// Alles wird einmalig im Hintergrund zu Audio-Puffern berechnet (reine Mathematik, keine Dateien nötig).
// Rückgabe eines Auftrags: { L: Float32Array, R: Float32Array }
// ==========================================

const CrowdSynth = {
    RATE: 22050,

    randn(rng) {
        let u = 0;
        while (u === 0) u = rng();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
    },

    // Formanten (F1, F2, F3, F4) der Vokale in Hz (Männerstimme; Frauen/Kinder werden skaliert)
    VOWELS: {
        a: [760, 1250, 2550, 3400], e: [460, 1900, 2550, 3400], i: [300, 2200, 2950, 3500], o: [480, 860, 2450, 3300],
        u: [330, 760, 2350, 3200], ae: [660, 1680, 2450, 3350], oe: [480, 1480, 2400, 3300], y: [300, 1650, 2300, 3300]
    },
    VOWEL_TALK: { a: 3, e: 3, o: 2.5, i: 1.5, u: 1.2, ae: 2, oe: 1, y: 0.6 },
    VOWEL_SHOUT: { a: 5, o: 2.5, ae: 2.5, e: 1.5 },

    pickVowel(rng, weights) {
        const keys = Object.keys(weights);
        let tot = 0;
        keys.forEach(k => { tot += weights[k]; });
        let r = rng() * tot;
        for (const k of keys) { r -= weights[k]; if (r <= 0) return k; }
        return keys[0];
    },

    // Stimmlippen-Puls (Rosenberg-Modell, abgeleitet = Abstrahlung am Mund) als Tabelle
    _glottal: null,
    _glottalOpen: null,
    glottal() {
        if (this._glottal) return this._glottal;
        const N = 512, g = new Float32Array(N), d = new Float32Array(N), open = new Float32Array(N);
        const Tp = 0.42, Tn = 0.18;
        for (let i = 0; i < N; i++) {
            const p = i / N;
            g[i] = p < Tp ? 0.5 * (1 - Math.cos(Math.PI * p / Tp)) : (p < Tp + Tn ? Math.cos(Math.PI * (p - Tp) / (2 * Tn)) : 0);
            open[i] = g[i];
        }
        let mean = 0;
        for (let i = 0; i < N; i++) { d[i] = g[(i + 1) % N] - g[i]; mean += d[i]; }
        mean /= N;
        let mx = 0;
        for (let i = 0; i < N; i++) { d[i] -= mean; mx = Math.max(mx, Math.abs(d[i])); }
        for (let i = 0; i < N; i++) d[i] /= mx;
        this._glottal = d;
        this._glottalOpen = open;
        return d;
    },

    // Stereo-Puffer anlegen
    stereo(seconds) {
        const n = Math.round(seconds * this.RATE);
        return { L: new Float32Array(n), R: new Float32Array(n) };
    },

    // ---------- Eine Stimme (Silbe/Ruf) ----------
    // o: { rng, start, dur, contour:[Hz…], vowels:['a','o'] (Vokale gleiten), amp, breath, cons, fs, att, rel, vib,
    //      jitter, pan (-1..1), dist (0 nah .. 1 fern), circular, swell, bw (Bandbreiten-Faktor, Schreien = breiter) }
    addVoice(buf, o) {
        const R = this.RATE, L = buf.L, Rr = buf.R, len = L.length;
        const n = Math.max(16, Math.round(o.dur * R));
        const GT = this.glottal(), GO = this._glottalOpen;
        const rng = o.rng;
        const vows = (o.vowels || [o.vowel || 'a']).map(v => this.VOWELS[v] || this.VOWELS.a);
        const fs = o.fs || 1, bwf = o.bw || 1;
        const BW = [90 * bwf, 110 * bwf, 160 * bwf, 220 * bwf];
        const FG = [1.0, 0.85, 0.38, 0.18];
        // Resonator-Zustände
        let y11 = 0, y12 = 0, y21 = 0, y22 = 0, y31 = 0, y32 = 0, y41 = 0, y42 = 0;
        let a11 = 0, a12 = 0, g1 = 0, a21 = 0, a22 = 0, g2 = 0, a31 = 0, a32 = 0, g3 = 0, a41 = 0, a42 = 0, g4 = 0;
        const coef = (fc, bw) => {
            const r = Math.exp(-Math.PI * bw / R), th = 2 * Math.PI * Math.min(fc, R * 0.45) / R;
            return [2 * r * Math.cos(th), -r * r, (1 - r * r) * Math.sin(th)];
        };
        const setFormants = (q) => {
            const segs = vows.length - 1;
            let v;
            if (segs <= 0) v = vows[0];
            else {
                const sp = Math.min(segs - 1e-6, q * segs), k = sp | 0, f = sp - k;
                const A = vows[k], B = vows[k + 1];
                v = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f, A[3] + (B[3] - A[3]) * f];
            }
            let c = coef(v[0] * fs, BW[0]); a11 = c[0]; a12 = c[1]; g1 = c[2] * FG[0];
            c = coef(v[1] * fs, BW[1]); a21 = c[0]; a22 = c[1]; g2 = c[2] * FG[1];
            c = coef(v[2] * fs, BW[2]); a31 = c[0]; a32 = c[1]; g3 = c[2] * FG[2];
            c = coef(v[3] * fs, BW[3]); a41 = c[0]; a42 = c[1]; g4 = c[2] * FG[3];
        };
        let ph = rng();
        let seed = (rng() * 4294967296) | 0;
        const pts = o.contour, segs = pts.length - 1;
        const att = Math.max(1, Math.min(n * 0.45, (o.att || 0.03) * R));
        const rel = Math.max(1, Math.min(n * 0.55, (o.rel || 0.06) * R));
        const breath = o.breath == null ? 0.18 : o.breath;
        const voiced = (1 - breath) * 1.0, asp = breath * 1.4 / 2147483648, whisper = breath * 0.25 / 2147483648;
        const jitter = o.jitter == null ? 0.012 : o.jitter;
        const consAmp = (o.cons == null ? 0.45 : o.cons) * (1 / 2147483648) * 1.6;
        const cn = Math.min(n >> 1, Math.round((0.015 + rng() * 0.035) * R));
        const cfc = 2400 + rng() * 2800, cr = Math.exp(-Math.PI * 2400 / R), cth = 2 * Math.PI * Math.min(cfc, R * 0.45) / R;
        const cb1 = 2 * cr * Math.cos(cth), cb2 = -cr * cr, cg = (1 - cr * cr) * Math.sin(cth);
        let c1 = 0, c2 = 0;
        const vib = o.vib || 0.006;
        const vstep = (4.6 + rng() * 1.6) * 6.283 * 32 / R;
        let vph = rng() * 6.283;
        const swell = o.swell || 0;
        // Platz im Stadion: Panorama (gleiche Leistung), Laufzeitunterschied, Entfernung
        const pan = o.pan == null ? (rng() * 2 - 1) : o.pan, dist = o.dist == null ? rng() : o.dist;
        const ang = (pan + 1) * Math.PI / 4;
        const amp = o.amp / (1 + 2.2 * dist);
        const gL = Math.cos(ang) * amp, gR = Math.sin(ang) * amp;
        const itd = Math.round(Math.abs(pan) * 0.00055 * R);
        const offL = pan > 0 ? itd : 0, offR = pan < 0 ? itd : 0;
        const lpA = 1 - Math.exp(-2 * Math.PI * (5200 - 4000 * dist) / R);
        let lp = 0;
        const si = Math.round(o.start * R);
        const circ = !!o.circular;
        let dph = 0, jit = 1, shim = 1;
        for (let i = 0; i < n; i++) {
            if ((i & 31) === 0) {
                const q = i / n, sp = q * segs, k = Math.min(segs - 1, sp | 0);
                vph += vstep;
                dph = (pts[k] + (pts[k + 1] - pts[k]) * (sp - k)) * (1 + vib * Math.sin(vph)) / R;
                setFormants(q);
            }
            ph += dph * jit;
            if (ph >= 1) {
                ph -= 1;
                seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
                jit = 1 + jitter * (seed / 2147483648);
                seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
                shim = 1 + 0.12 * (seed / 2147483648);
            }
            const gi = (ph * 512) | 0;
            seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
            const x = GT[gi] * voiced * shim + seed * (asp * GO[gi] + whisper);
            const y1 = g1 * x + a11 * y11 + a12 * y12; y12 = y11; y11 = y1;
            const y2 = g2 * x + a21 * y21 + a22 * y22; y22 = y21; y21 = y2;
            const y3 = g3 * x + a31 * y31 + a32 * y32; y32 = y31; y31 = y3;
            const y4 = g4 * x + a41 * y41 + a42 * y42; y42 = y41; y41 = y4;
            let env = 1;
            if (i < att) { const qq = i / att; env = qq * qq * (3 - 2 * qq); }
            else if (i > n - rel) { const qq = (n - i) / rel; env = qq * qq * (3 - 2 * qq); }
            if (swell) env *= 1 - swell + swell * Math.sin(3.14159 * i / n);
            let sig = (y1 + y2 + y3 + y4) * env;
            if (i < cn) {
                seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
                const c = cg * seed * consAmp + cb1 * c1 + cb2 * c2; c2 = c1; c1 = c;
                sig += c * (1 - i / cn);
            }
            lp += lpA * (sig - lp);
            let wl = si + i + offL, wr = si + i + offR;
            if (circ) { wl = ((wl % len) + len) % len; wr = ((wr % len) + len) % len; }
            if (wl >= 0 && wl < len) L[wl] += lp * gL;
            if (wr >= 0 && wr < len) Rr[wr] += lp * gR;
        }
    },

    // ---------- Händeklatschen: zwei Mikro-Schläge (Handflächen), eigener Klang je Person ----------
    makeClapper(rng) {
        return { fc: 900 + rng() * 1700, fc2: 2200 + rng() * 1800, decay: 0.004 + rng() * 0.007, pan: rng() * 2 - 1, dist: rng(), amp: 0.6 + rng() * 0.8 };
    },
    addClap(buf, startSec, cl, amp, rng, circular) {
        const R = this.RATE, L = buf.L, Rr = buf.R, len = L.length;
        const n = Math.round((cl.decay * 5 + 0.004) * R);
        const mk = (fc, bw) => { const r = Math.exp(-Math.PI * bw / R), th = 2 * Math.PI * fc / R; return [2 * r * Math.cos(th), -r * r, (1 - r * r)]; };
        const A = mk(cl.fc * (0.95 + rng() * 0.1), 900), B = mk(cl.fc2, 2200);
        let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
        const tau = cl.decay * R, micro = Math.round((0.0008 + rng() * 0.0014) * R);
        const ang = (cl.pan + 1) * Math.PI / 4, g = amp * cl.amp / (1 + 2 * cl.dist);
        const gL = Math.cos(ang) * g, gR = Math.sin(ang) * g;
        const lpA = 1 - Math.exp(-2 * Math.PI * (6000 - 4200 * cl.dist) / R);
        let lp = 0;
        const si = Math.round(startSec * R);
        for (let i = 0; i < n; i++) {
            const e = Math.exp(-i / tau) + (i >= micro ? 0.7 * Math.exp(-(i - micro) / tau) : 0);
            const x = (rng() * 2 - 1) * e;
            const ya = A[2] * x + A[0] * a1 + A[1] * a2; a2 = a1; a1 = ya;
            const yb = B[2] * x + B[0] * b1 + B[1] * b2; b2 = b1; b1 = yb;
            lp += lpA * ((ya * 1.2 + yb * 0.8) * 6 - lp);
            let w = si + i;
            if (circular) w = ((w % len) + len) % len;
            if (w < 0 || w >= len) continue;
            L[w] += lp * gL; Rr[w] += lp * gR;
        }
    },

    // Viele Klatschende über einen Zeitraum; dens(t) = 0..1 bestimmt, wie viele gerade klatschen
    *addApplause(buf, t0, t1, people, dens, rng, circular = false, amp = 0.5) {
        for (let p = 0; p < people; p++) {
            const cl = this.makeClapper(rng);
            const rate = 3.6 + rng() * 2.6;
            const thr = rng();
            let t = t0 + rng() / rate;
            while (t < t1) {
                if (dens(t) > thr) this.addClap(buf, t, cl, amp, rng, circular);
                t += (1 / rate) * (1 + (rng() - 0.5) * 0.12);
            }
            if (p % 12 === 11) yield;
        }
    },

    // Fan-Trommel (Pauke): Grundton + Oberton (auch auf dem Handy-Lautsprecher hörbar) + Fellgeräusch
    addDrum(buf, startSec, amp, pan = 0) {
        const R = this.RATE, L = buf.L, Rr = buf.R, len = L.length;
        const n = Math.round(0.42 * R);
        let ph = 0, ph2 = 0, nz = 0, s = 12345;
        const ang = (pan + 1) * Math.PI / 4, gL = Math.cos(ang) * amp, gR = Math.sin(ang) * amp;
        const si = Math.round(startSec * R);
        for (let i = 0; i < n; i++) {
            const f = 58 + 70 * Math.exp(-i / (0.03 * R));
            ph += f / R; ph2 += f * 2.3 / R;
            s = (Math.imul(s, 1664525) + 1013904223) | 0;
            nz += 0.18 * (s / 2147483648 - nz);
            const v = Math.sin(6.283 * ph) * Math.exp(-i / (0.16 * R)) + 0.45 * Math.sin(6.283 * ph2) * Math.exp(-i / (0.06 * R)) + nz * 2.2 * Math.exp(-i / (0.012 * R));
            const w = si + i;
            if (w < 0 || w >= len) continue;
            L[w] += v * gL; Rr[w] += v * gR;
        }
    },

    // Fanpfiff (Finger im Mund): steigt an, fällt ab – oder der lange „Pfiff gegen den Schiri“
    addFanWhistle(buf, startSec, dur, f0, shape, amp, pan, dist, rng, circular = false) {
        const R = this.RATE, L = buf.L, Rr = buf.R, len = L.length;
        const n = Math.round(dur * R);
        let ph = 0, s = (rng() * 1e9) | 0, nz = 0;
        const ang = (pan + 1) * Math.PI / 4, g = amp / (1 + 2.5 * dist);
        const gL = Math.cos(ang) * g, gR = Math.sin(ang) * g;
        const vr = 5 + rng() * 3;
        const si = Math.round(startSec * R);
        for (let i = 0; i < n; i++) {
            const q = i / n;
            let f;
            if (shape === 'wolf') f = q < 0.45 ? f0 * (0.75 + 0.5 * (q / 0.45)) : f0 * (1.25 - 0.55 * ((q - 0.45) / 0.55));
            else if (shape === 'rise') f = f0 * (0.8 + 0.3 * q);
            else f = f0 * (1 + 0.02 * Math.sin(6.283 * vr * i / R));
            ph += f / R;
            s = (Math.imul(s, 1664525) + 1013904223) | 0;
            nz += 0.3 * (s / 2147483648 - nz);
            const env = Math.min(1, q / 0.06) * Math.min(1, (1 - q) / 0.12);
            const v = (Math.sin(6.283 * ph) * 0.9 + nz * 0.25) * env;
            let w = si + i;
            if (circular) w = ((w % len) + len) % len;
            if (w < 0 || w >= len) continue;
            L[w] += v * gL; Rr[w] += v * gR;
        }
    },

    // Gefiltertes Rauschen in Vokalfarbe (verdichtet große Mengen, z. B. Torjubel) – env(t) 0..1
    addVowelWash(buf, t0, dur, vowel, fs, amp, env, seed) {
        const R = this.RATE, L = buf.L, Rr = buf.R, len = L.length;
        const v = this.VOWELS[vowel] || this.VOWELS.a;
        const mk = (fc, bw) => { const r = Math.exp(-Math.PI * bw / R), th = 2 * Math.PI * Math.min(fc, R * 0.45) / R; return [2 * r * Math.cos(th), -r * r, (1 - r * r) * Math.sin(th)]; };
        const F = [mk(v[0] * fs, 260), mk(v[1] * fs, 320), mk(v[2] * fs, 420)];
        const W = [1, 0.8, 0.35];
        const st = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]];
        let sa = seed | 0, sb = (seed * 7 + 3) | 0;
        const n = Math.round(dur * R), si = Math.round(t0 * R);
        for (let i = 0; i < n; i++) {
            const e = env(i / R) * amp;
            sa = (Math.imul(sa, 1664525) + 1013904223) | 0;
            sb = (Math.imul(sb, 22695477) + 1) | 0;
            const xs = [sa / 2147483648, sb / 2147483648];
            const w = si + i;
            if (w < 0 || w >= len) continue;
            for (let c = 0; c < 2; c++) {
                const z = st[c];
                let out = 0;
                for (let k = 0; k < 3; k++) {
                    const y = F[k][2] * xs[c] + F[k][0] * z[k * 2] + F[k][1] * z[k * 2 + 1];
                    z[k * 2 + 1] = z[k * 2]; z[k * 2] = y;
                    out += y * W[k];
                }
                if (c === 0) L[w] += out * e; else Rr[w] += out * e;
            }
        }
    },

    // ---------- Stereo-Stadionhall (Freeverb-Prinzip) + Echo von der Gegentribüne ----------
    // circular = nahtlose Schleife (zweimal durchlaufen, zweiter Durchlauf ist eingeschwungen)
    // Synchron (für Tests) – im Spiel wird reverbG mit Zwischen-Pausen verwendet
    reverb(buf, opts) {
        const g = this.reverbG(buf, opts);
        let r = g.next();
        while (!r.done) r = g.next();
        return r.value;
    },
    *reverbG(buf, { rt60 = 2.0, wet = 0.4, damp = 0.45, predelay = 0.03, echo = 0.16, echoDelay = 0.3, circular = false, tail = 0 } = {}) {
        const R = this.RATE;
        let L = buf.L, Rr = buf.R;
        if (tail > 0) {
            const ext = Math.round(tail * R);
            const nl = new Float32Array(L.length + ext), nr = new Float32Array(L.length + ext);
            nl.set(L); nr.set(Rr); L = nl; Rr = nr;
        }
        const n = L.length;
        const base = [558, 594, 638, 678, 711, 745, 778, 808].map(d => Math.round(d * 1.7));
        const mkSet = (spread) => base.map(d => {
            const len = d + spread;
            return { b: new Float32Array(len), i: 0, len, fb: Math.pow(10, -3 * len / R / rt60), st: 0 };
        });
        const combsL = mkSet(0), combsR = mkSet(23);
        const mkAp = (spread) => [278, 220, 170, 112].map(d => ({ b: new Float32Array(d + spread), i: 0, len: d + spread }));
        const apL = mkAp(0), apR = mkAp(11);
        const pd = Math.max(1, Math.round(predelay * R)), pdb = new Float32Array(pd);
        let pdi = 0;
        const ed = Math.max(1, Math.round(echoDelay * R)), ebL = new Float32Array(ed), ebR = new Float32Array(ed);
        let ei = 0, elpL = 0, elpR = 0;
        const outL = new Float32Array(n), outR = new Float32Array(n);
        const passes = circular ? 2 : 1;
        const d1 = damp, d2 = 1 - damp;
        const runComb = (c, x) => {
            const y = c.b[c.i];
            c.st = y * d2 + c.st * d1;
            c.b[c.i] = x + c.st * c.fb;
            if (++c.i >= c.len) c.i = 0;
            return y;
        };
        const runAp = (a, x) => {
            const z = a.b[a.i];
            const out = z - x;
            a.b[a.i] = x + z * 0.5;
            if (++a.i >= a.len) a.i = 0;
            return out;
        };
        for (let pass = 0; pass < passes; pass++) {
            for (let i = 0; i < n; i++) {
                const xin = (L[i] + Rr[i]) * 0.5;
                const x = pdb[pdi]; pdb[pdi] = xin; if (++pdi >= pd) pdi = 0;
                let sl = 0, sr = 0;
                for (let k = 0; k < 8; k++) { sl += runComb(combsL[k], x * 0.12); sr += runComb(combsR[k], x * 0.12); }
                for (let k = 0; k < 4; k++) { sl = runAp(apL[k], sl); sr = runAp(apR[k], sr); }
                // Echo von der gegenüberliegenden Tribüne (dumpf, Seiten vertauscht)
                const eL = ebL[ei], eR = ebR[ei];
                ebL[ei] = Rr[i]; ebR[ei] = L[i]; if (++ei >= ed) ei = 0;
                elpL += 0.12 * (eL - elpL); elpR += 0.12 * (eR - elpR);
                if (pass === passes - 1) {
                    outL[i] = L[i] * (1 - wet) + sl * wet * 1.6 + elpL * echo;
                    outR[i] = Rr[i] * (1 - wet) + sr * wet * 1.6 + elpR * echo;
                }
                if ((i & 16383) === 16383) yield;
            }
        }
        return { L: outL, R: outR };
    },

    // ---------- Pegel & Filter ----------
    rms(buf) {
        let s = 0;
        const n = buf.L.length;
        for (let i = 0; i < n; i++) s += buf.L[i] * buf.L[i] + buf.R[i] * buf.R[i];
        return Math.sqrt(s / Math.max(1, 2 * n));
    },
    scale(buf, k) {
        for (let i = 0; i < buf.L.length; i++) {
            buf.L[i] = Math.max(-0.98, Math.min(0.98, buf.L[i] * k));
            buf.R[i] = Math.max(-0.98, Math.min(0.98, buf.R[i] * k));
        }
        return buf;
    },
    normalizeRms(buf, target) {
        const r = this.rms(buf);
        return this.scale(buf, r > 1e-9 ? target / r : 1);
    },
    // Lautester Abschnitt (win Sekunden) auf Ziel-RMS bringen
    normalizeLoudest(buf, win, target) {
        const R = this.RATE, w = Math.max(64, Math.round(win * R)), step = Math.round(0.1 * R);
        let best = 0;
        for (let s = 0; s + w <= buf.L.length; s += step) {
            let e = 0;
            for (let i = s; i < s + w; i += 2) e += buf.L[i] * buf.L[i] + buf.R[i] * buf.R[i];
            best = Math.max(best, Math.sqrt(e / w));
        }
        return this.scale(buf, best > 1e-9 ? target / best : 1);
    },
    // Hochpass 2. Ordnung; circular = zweimal durchlaufen (nahtlose Schleife)
    highpass(buf, fc, circular = false) {
        const R = this.RATE, w0 = 2 * Math.PI * fc / R, cw = Math.cos(w0), al = Math.sin(w0) / (2 * 0.707);
        const b0 = (1 + cw) / 2, b1 = -(1 + cw), b2 = (1 + cw) / 2, a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
        [buf.L, buf.R].forEach(ch => {
            let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            for (let pass = 0; pass < (circular ? 2 : 1); pass++) {
                for (let i = 0; i < ch.length; i++) {
                    const x = ch[i];
                    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
                    x2 = x1; x1 = x; y2 = y1; y1 = y;
                    if (pass === (circular ? 1 : 0)) ch[i] = y;
                }
            }
        });
        return buf;
    },
    // Sanftes Tiefpass-Rauschen als nahtlose Schleife (Luft, Grollen der Tribünen)
    addLoopNoise(buf, fc, amp, seed) {
        const R = this.RATE, n = buf.L.length, F = Math.round(0.5 * R);
        const a = 1 - Math.exp(-2 * Math.PI * fc / R);
        [buf.L, buf.R].forEach((ch, c) => {
            const rng = seededRng(seed + c * 101);
            const tmp = new Float32Array(n + F);
            let y1 = 0, y2 = 0;
            for (let i = 0; i < n + F; i++) { y1 += a * ((rng() * 2 - 1) - y1); y2 += a * (y1 - y2); tmp[i] = y2; }
            let e = 0;
            for (let i = 0; i < n; i++) e += tmp[i] * tmp[i];
            const k = amp / (Math.sqrt(e / n) || 1);
            for (let i = 0; i < n; i++) {
                let v = tmp[i];
                if (i < F) { const q = i / F; v = tmp[i] * Math.sin(q * Math.PI / 2) + tmp[n + i] * Math.cos(q * Math.PI / 2); }
                ch[i] += v * k;
            }
        });
    },

    // ---------- Zuschauer ----------
    makeSpeaker(rng, excited) {
        const r = rng();
        let f0, fs, kind;
        if (r < 0.62) { kind = 'm'; f0 = 95 + rng() * 45; fs = 1.0; }
        else if (r < 0.9) { kind = 'f'; f0 = 180 + rng() * 60; fs = 1.15; }
        else { kind = 'k'; f0 = 250 + rng() * 80; fs = 1.3; }
        if (excited) f0 *= 1.18;
        // Entfernung: die meisten Stimmen kommen aus der Ferne, wenige sitzen direkt nebenan
        const dist = Math.min(1, Math.pow(rng(), 0.55));
        return { kind, f0, fs, amp: Math.exp(this.randn(rng) * 0.45), pan: rng() * 2 - 1, dist };
    },

    // ==========================================
    // BERECHNUNGS-AUFGABEN (Generatoren: geben zwischendurch die Kontrolle ab)
    // ==========================================
    // Stimmengewirr als nahtlose Schleife: Gemurmel, Zurufe, Klatscher, ferne Pfiffe, beim „excited“-Bett ein ferner Fanblock
    *bedJob(kind) {
        const excited = kind === 'excited';
        const R = this.RATE, seconds = excited ? 16 : 18;
        const rng = seededRng(excited ? 4243 : 1718);
        const buf = this.stereo(seconds);
        const nSpeakers = excited ? 95 : 70;
        const p1 = rng() * 6.283, p2 = rng() * 6.283;
        const swellAt = (tt) => Math.max(0.4, 1 + 0.32 * Math.sin(6.283 * tt / (seconds / 2) + p1) + 0.2 * Math.sin(6.283 * tt / (seconds / 3) + p2));
        for (let s = 0; s < nSpeakers; s++) {
            const sp = this.makeSpeaker(rng, excited);
            let t = rng() * 3;
            while (t < seconds) {
                const shout = rng() < (excited ? 0.16 : 0.04);
                let f = sp.f0 * (1 + this.randn(rng) * 0.05);
                if (shout) {
                    const dur = 0.3 + rng() * 0.5;
                    const v = this.pickVowel(rng, this.VOWEL_SHOUT);
                    this.addVoice(buf, { rng, start: t, dur, contour: [f * 1.1, f * 1.4, f * 1.15], vowels: [v, v === 'a' ? 'ae' : 'a'], amp: sp.amp * 1.6 * swellAt(t), breath: 0.35, cons: 0.7, fs: sp.fs, att: 0.03, rel: 0.15, vib: 0.012, jitter: 0.03, bw: 1.4, pan: sp.pan, dist: sp.dist, circular: true });
                    t += dur + 0.25;
                } else {
                    const syl = 2 + Math.floor(rng() * 6);
                    for (let k = 0; k < syl; k++) {
                        const dur = 0.09 + rng() * 0.16;
                        const f2 = f * (1 + (rng() - 0.55) * 0.16);
                        this.addVoice(buf, { rng, start: t, dur, contour: [f, f2], vowels: [this.pickVowel(rng, this.VOWEL_TALK), this.pickVowel(rng, this.VOWEL_TALK)], amp: sp.amp * swellAt(t), breath: 0.16 + rng() * 0.18, cons: 0.3 + rng() * 0.6, fs: sp.fs, att: 0.015, rel: 0.04, vib: 0.004, jitter: 0.015, pan: sp.pan, dist: sp.dist, circular: true });
                        t += dur + 0.012 + rng() * 0.06;
                        f = f2;
                    }
                }
                t += (excited ? 0.1 + rng() * 0.8 : 0.4 + rng() * 2.4) / swellAt(t);
            }
            if (s % 2 === 1) yield;
        }
        // Vereinzelte Klatscher, ferne Fanpfiffe
        const nClapP = excited ? 24 : 8;
        for (let c = 0; c < nClapP; c++) {
            const cl = this.makeClapper(rng);
            const t0 = rng() * seconds, k = 2 + Math.floor(rng() * 5), rate = 3.5 + rng() * 2;
            for (let j = 0; j < k; j++) this.addClap(buf, t0 + j / rate, cl, 0.5, rng, true);
        }
        const nWh = excited ? 5 : 2;
        for (let w = 0; w < nWh; w++) this.addFanWhistle(buf, rng() * seconds, 0.5 + rng() * 0.6, 2100 + rng() * 1000, rng() < 0.5 ? 'wolf' : 'rise', 0.05, rng() * 2 - 1, 0.6 + rng() * 0.4, rng, true);
        yield;
        // Ferner Fanblock (Fankurve gegenüber): Gesang + Trommel, leise und dumpf – nahtlos in der Schleife
        if (excited) {
            const beat = 0.52, base = 118;
            const mel = [[0, 2, 'o'], [0, 1, 'o'], [3, 1, 'e'], [5, 2, 'o'], [3, 2, 'e']];
            for (let rep = 0; rep * 8 * beat < seconds; rep++) {
                let tb = rep * 8 * beat;
                mel.forEach(([semi, beats, v]) => {
                    for (let s = 0; s < 14; s++) {
                        const f = base * Math.pow(2, semi / 12) * (rng() < 0.3 ? 2 : 1) * (1 + this.randn(rng) * 0.01);
                        this.addVoice(buf, { rng, start: tb + (rng() - 0.5) * 0.05, dur: beats * beat * 0.9, contour: [f, f], vowel: v, amp: 0.55, breath: 0.25, fs: 1, att: 0.05, rel: 0.1, vib: 0.008, pan: -0.4 + rng() * 0.8, dist: 0.95, circular: true });
                    }
                    tb += beats * beat;
                });
                yield;
            }
        }
        this.normalizeRms(buf, 1.0);
        const wetBuf = yield* this.reverbG(buf, { rt60: excited ? 2.2 : 2.0, wet: excited ? 0.45 : 0.42, predelay: 0.035, echo: 0.12, circular: true });
        yield;
        this.addLoopNoise(wetBuf, 900, 0.10, 77);
        this.addLoopNoise(wetBuf, 90, 0.05, 78);
        this.highpass(wetBuf, 70, true);
        yield;
        return this.normalizeRms(wetBuf, excited ? 0.08 : 0.036);
    },

    // TOR! Kollektiver Aufschrei („Jaaaa!“) – Stimmen steigen an, dann Jubel, Pfiffe, Applaus und ein spontanes „Hey!“
    *roarJob() {
        const seconds = 9;
        const rng = seededRng(9002);
        const buf = this.stereo(seconds);
        for (let s = 0; s < 150; s++) {
            const sp = this.makeSpeaker(rng, true);
            const t = -Math.log(1 - rng() * 0.96) * 0.12;                 // fast alle gleichzeitig
            const dur = 1.6 + rng() * 3.6;
            const f = sp.f0 * 1.25;
            const v = this.pickVowel(rng, this.VOWEL_SHOUT);
            this.addVoice(buf, { rng, start: t, dur, contour: [f * 0.85, f * 1.35, f * 1.28, f * 1.1, f * 0.95], vowels: [v, 'a', rng() < 0.5 ? 'ae' : 'a'], amp: sp.amp * 1.3, breath: 0.42, cons: 0.4, fs: sp.fs, att: 0.06, rel: Math.min(1.8, dur * 0.6), vib: 0.016, jitter: 0.04, bw: 1.6, swell: 0.2, pan: sp.pan, dist: sp.dist });
            if (s % 5 === 0) yield;
        }
        // Dichte der Menge: „Aaah“-Rauschen, steigt in 0,25 s an
        this.addVowelWash(buf, 0, 6.5, 'a', 1.1, 0.8, (t) => Math.min(1, t / 0.25) * (t < 2.2 ? 1 : Math.max(0, 1 - (t - 2.2) / 4.3)), 4711);
        yield;
        // Jubelpfiffe
        for (let w = 0; w < 9; w++) this.addFanWhistle(buf, 0.4 + rng() * 3.5, 0.5 + rng() * 0.7, 2000 + rng() * 1300, rng() < 0.6 ? 'wolf' : 'rise', 0.12, rng() * 2 - 1, 0.2 + rng() * 0.7, rng);
        // Applaus schwillt an
        yield* this.addApplause(buf, 1.2, 8.5, 110, (t) => t < 2.2 ? (t - 1.2) * 0.7 : (t < 5.6 ? 0.7 : Math.max(0, 0.7 - (t - 5.6) / 3.7)), rng, false, 0.13);
        yield;
        // Ein spontanes „Hey! Hey!“ aus dem Block
        [3.4, 4.0].forEach(tb => {
            for (let s = 0; s < 40; s++) {
                const sp = this.makeSpeaker(rng, true);
                const f = sp.f0 * 1.2;
                this.addVoice(buf, { rng, start: tb + (rng() - 0.5) * 0.06, dur: 0.28, contour: [f * 1.1, f * 0.95], vowels: ['e', 'i'], amp: sp.amp * 0.9, breath: 0.35, cons: 0.9, fs: sp.fs, att: 0.01, rel: 0.1, bw: 1.3, pan: sp.pan, dist: sp.dist });
            }
        });
        yield;
        const out = yield* this.reverbG(buf, { rt60: 2.4, wet: 0.42, predelay: 0.03, echo: 0.18, tail: 1.6 });
        this.highpass(out, 60);
        return this.normalizeLoudest(out, 1.0, 0.22);
    },

    // Gegentor: enttäuschtes „Ohhh…“ (fallend), vereinzelte Buhrufe, dann gespenstische Stille mit ein paar Pfiffen
    *groanJob() {
        const seconds = 4;
        const rng = seededRng(5151);
        const buf = this.stereo(seconds);
        for (let s = 0; s < 80; s++) {
            const sp = this.makeSpeaker(rng, false);
            const t = rng() * 0.35;
            const dur = 1.0 + rng() * 1.6;
            const boo = s % 5 === 0;
            const f = boo ? sp.f0 * 0.9 : sp.f0 * 1.2;
            this.addVoice(buf, { rng, start: t, dur, contour: boo ? [f, f * 0.97, f * 0.9] : [f * 1.1, f * 0.95, f * 0.7], vowels: boo ? ['u', 'u'] : ['o', rng() < 0.5 ? 'a' : 'o'], amp: sp.amp * 1.15, breath: 0.3, fs: sp.fs, att: 0.06, rel: Math.min(1.0, dur * 0.6), vib: 0.012, jitter: 0.025, bw: 1.3, swell: 0.3, pan: sp.pan, dist: sp.dist });
            if (s % 5 === 0) yield;
        }
        this.addVowelWash(buf, 0, 2.6, 'o', 1.05, 0.3, (t) => Math.min(1, t / 0.2) * Math.max(0, 1 - t / 2.6), 818);
        for (let w = 0; w < 3; w++) this.addFanWhistle(buf, 1.6 + rng() * 1.8, 0.6 + rng() * 0.5, 2300 + rng() * 800, 'flat', 0.05, rng() * 2 - 1, 0.7, rng);
        yield;
        const out = yield* this.reverbG(buf, { rt60: 2.1, wet: 0.42, predelay: 0.03, echo: 0.15, tail: 1.4 });
        this.highpass(out, 60);
        return this.normalizeLoudest(out, 0.8, 0.13);
    },

    // Großchance: Luft anhalten, aufsteigendes „Uuuh–OOOH!“, dann fallendes „ahhh“ und anerkennendes Klatschen
    *oohJob() {
        const seconds = 3.6;
        const rng = seededRng(778);
        const buf = this.stereo(seconds);
        for (let s = 0; s < 95; s++) {
            const sp = this.makeSpeaker(rng, true);
            const t = rng() * 0.22;
            const dur = 1.2 + rng() * 1.2;
            const f = sp.f0 * 1.05;
            this.addVoice(buf, { rng, start: t, dur, contour: [f * 0.9, f * 1.4, f * 1.25, f * 0.85], vowels: ['u', 'o', 'o', 'a'], amp: sp.amp, breath: 0.32, fs: sp.fs, att: 0.08, rel: Math.min(0.8, dur * 0.5), vib: 0.012, jitter: 0.03, bw: 1.3, swell: 0.35, pan: sp.pan, dist: sp.dist });
            if (s % 6 === 0) yield;
        }
        this.addVowelWash(buf, 0, 2.2, 'o', 1.05, 0.3, (t) => Math.min(1, t / 0.3) * Math.max(0, 1 - t / 2.2), 919);
        yield* this.addApplause(buf, 1.6, 3.4, 45, (t) => t < 2.0 ? (t - 1.6) / 0.8 : Math.max(0, 0.5 - (t - 2.0) / 2.8), rng, false, 0.12);
        yield;
        const out = yield* this.reverbG(buf, { rt60: 2.0, wet: 0.4, predelay: 0.03, echo: 0.15, tail: 1.2 });
        this.highpass(out, 60);
        return this.normalizeLoudest(out, 0.8, 0.14);
    },

    // Applaus: viele Hände, jeder in seinem Takt, dazu ein paar anerkennende Rufe
    *applauseJob() {
        const seconds = 5.5;
        const rng = seededRng(31338);
        const buf = this.stereo(seconds);
        yield* this.addApplause(buf, 0, seconds, 160, (t) => t < 0.5 ? t / 0.5 : (t > 3.4 ? Math.max(0, 1 - (t - 3.4) / 1.9) : 1), rng, false, 0.45);
        yield;
        for (let s = 0; s < 6; s++) {
            const sp = this.makeSpeaker(rng, true);
            const f = sp.f0 * 1.2;
            this.addVoice(buf, { rng, start: 0.4 + rng() * 2.5, dur: 0.5 + rng() * 0.4, contour: [f, f * 1.2, f * 0.9], vowels: ['a', 'ae'], amp: sp.amp * 0.8, breath: 0.35, fs: sp.fs, att: 0.04, rel: 0.2, bw: 1.3, pan: sp.pan, dist: sp.dist });
        }
        yield;
        const out = yield* this.reverbG(buf, { rt60: 1.9, wet: 0.38, predelay: 0.03, echo: 0.12, tail: 1.0 });
        return this.normalizeLoudest(out, 1.0, 0.10);
    },

    // Pfeifkonzert & Buhrufe (Rote Karte, Fehlentscheidung)
    *jeersJob() {
        const seconds = 4.5;
        const rng = seededRng(6661);
        const buf = this.stereo(seconds);
        for (let w = 0; w < 70; w++) {
            const t = rng() * 1.2, dur = 1.0 + rng() * 2.4;
            this.addFanWhistle(buf, t, dur, 1900 + rng() * 1500, rng() < 0.8 ? 'flat' : 'wolf', 0.09, rng() * 2 - 1, rng(), rng);
            if (w % 10 === 9) yield;
        }
        yield;
        for (let s = 0; s < 55; s++) {
            const sp = this.makeSpeaker(rng, false);
            const t = rng() * 0.6, dur = 1.2 + rng() * 2;
            const f = sp.f0 * 0.95;
            this.addVoice(buf, { rng, start: t, dur, contour: [f, f * 0.96, f * 0.9], vowels: ['u', 'u'], amp: sp.amp, breath: 0.3, fs: sp.fs, att: 0.1, rel: Math.min(0.8, dur * 0.5), vib: 0.01, jitter: 0.03, bw: 1.2, pan: sp.pan, dist: sp.dist });
            if (s % 6 === 0) yield;
        }
        const out = yield* this.reverbG(buf, { rt60: 2.1, wet: 0.42, predelay: 0.03, echo: 0.15, tail: 1.2 });
        this.highpass(out, 60);
        return this.normalizeLoudest(out, 1.0, 0.12);
    },

    // Fangesang 1: Klatsch-Rhythmus mit Trommel und „Hey!“
    *chantClapJob() {
        const bpm = 108, beat = 60 / bpm, seconds = beat * 8.6;
        const rng = seededRng(2025);
        const buf = this.stereo(seconds);
        const pat = [0, 1, 2, 2.5, 3];
        const clappers = [];
        for (let c = 0; c < 70; c++) clappers.push(this.makeClapper(rng));
        for (const off of [0, 4]) for (let i = 0; i < pat.length; i++) { const p = pat[i]; {
            const tb = (off + p) * beat;
            clappers.forEach(cl => this.addClap(buf, tb + this.randn(rng) * 0.016, cl, 0.32, rng, false));
            if (i === 0 || i === 2) this.addDrum(buf, tb, 0.9, -0.2);
            if (i === 4) {
                this.addDrum(buf, tb, 0.6, -0.2);
                for (let s = 0; s < 45; s++) {
                    const sp = this.makeSpeaker(rng, true);
                    const f = sp.f0 * 1.2;
                    this.addVoice(buf, { rng, start: tb + this.randn(rng) * 0.02, dur: 0.25, contour: [f * 1.1, f * 0.95], vowels: ['e', 'i'], amp: sp.amp * 0.8, breath: 0.35, cons: 0.9, fs: sp.fs, att: 0.01, rel: 0.08, bw: 1.3, pan: sp.pan, dist: sp.dist });
                }
            }
            yield;
        } }
        const out = yield* this.reverbG(buf, { rt60: 2.1, wet: 0.4, predelay: 0.03, echo: 0.16, tail: 1.4 });
        this.highpass(out, 45);
        return this.normalizeLoudest(out, 1.2, 0.11);
    },

    // Fangesang 2/3: Gesang vieler Stimmen (Unisono, Männer- und Frauenstimmen im Oktavabstand)
    *chantSongJob(kind) {
        const rng = seededRng(kind === 'ole' ? 6061 : 7071);
        const beat = kind === 'ole' ? 0.42 : 0.46;
        const notes = kind === 'ole'
            ? [[0, 1, ['o', 'o']], [5, 2, ['e', 'e']], [5, 1, ['o', 'o']], [4, 1, ['e', 'e']], [4, 1, ['o', 'o']], [2, 1, ['e', 'e']], [2, 1, ['o', 'o']], [0, 3, ['e', 'e']]]   // O-lé, o-lé o-lé o-lé
            : [[7, 1.5, ['o', 'o']], [7, 0.5, ['o', 'o']], [4, 1, ['o', 'o']], [7, 1, ['o', 'o']], [9, 1, ['o', 'u']], [7, 1, ['o', 'o']], [4, 2, ['o', 'o']]];
        const total = notes.reduce((s, x) => s + x[1], 0) * beat;
        const buf = this.stereo(total + 0.5);
        const singers = 110;
        for (let s = 0; s < singers; s++) {
            const sp = this.makeSpeaker(rng, true);
            const octave = sp.kind === 'm' ? 1 : 2;
            const base = (kind === 'ole' ? 147 : 131) * octave * Math.pow(2, this.randn(rng) * 0.025);
            let t = 0.05 + this.randn(rng) * 0.03;
            notes.forEach(([semi, beats, vows]) => {
                const f = base * Math.pow(2, semi / 12);
                const dur = beats * beat * 0.92;
                this.addVoice(buf, { rng, start: t, dur, contour: [f * 0.97, f * 1.0, f * 1.0], vowels: vows, amp: sp.amp, breath: 0.3, cons: 0.25, fs: sp.fs, att: 0.04, rel: 0.12, vib: 0.01 + rng() * 0.008, jitter: 0.02, bw: 1.25, pan: sp.pan, dist: sp.dist });
                t += beats * beat + this.randn(rng) * 0.012;
            });
            if (s % 6 === 0) yield;
        }
        let tb = 0.05;
        notes.forEach(([, beats]) => { this.addDrum(buf, tb, 0.75, 0.3); tb += beats * beat; });
        yield;
        const out = yield* this.reverbG(buf, { rt60: 2.2, wet: 0.42, predelay: 0.03, echo: 0.18, tail: 1.4 });
        this.highpass(out, 45);
        return this.normalizeLoudest(out, 1.5, 0.11);
    },

    // Einzelne Zurufe aus dem Publikum („Hey!“, „Los!“, „Schiri!“) – 8 Stück im Abstand von 1,25 s
    *shoutsJob() {
        const slot = 1.25, count = 8;
        const rng = seededRng(1235);
        const buf = this.stereo(slot * count);
        const words = [[['e', 'i']], [['o', 'o'], ['o', 'o']], [['i', 'i'], ['i', 'i']], [['a', 'ae']], [['o', 'u'], ['e', 'e']], [['a', 'a'], ['o', 'o']], [['ae', 'e']], [['u', 'o'], ['a', 'a']]];
        for (let i = 0; i < count; i++) {
            const t0 = i * slot + 0.08;
            const sp = this.makeSpeaker(rng, true);
            sp.dist = 0.15 + rng() * 0.4;
            const f = sp.f0 * 1.25;
            let t = t0;
            words[i].forEach((vows, k, arr) => {
                const dur = 0.16 + rng() * 0.22;
                const last = k === arr.length - 1;
                this.addVoice(buf, { rng, start: t, dur, contour: [f * 1.05, f * 1.15, f * (last ? 0.85 : 1.05)], vowels: vows, amp: 1.3, breath: 0.35, cons: 0.8, fs: sp.fs, att: 0.015, rel: 0.1, vib: 0.01, jitter: 0.03, bw: 1.35, pan: sp.pan * 0.7, dist: sp.dist });
                t += dur + 0.04;
            });
            yield;
        }
        const out = yield* this.reverbG(buf, { rt60: 2.0, wet: 0.48, predelay: 0.03, echo: 0.2 });
        // Pegel je Zuruf angleichen
        const R = this.RATE;
        for (let i = 0; i < count; i++) {
            const a = Math.round(i * slot * R), b = Math.min(out.L.length, Math.round((i + 1) * slot * R));
            let e = 0;
            for (let j = a; j < b; j++) e += out.L[j] * out.L[j] + out.R[j] * out.R[j];
            const rms = Math.sqrt(e / Math.max(1, 2 * (b - a))) || 1;
            const k = 0.085 / rms;
            for (let j = a; j < b; j++) {
                out.L[j] = Math.max(-0.95, Math.min(0.95, out.L[j] * k));
                out.R[j] = Math.max(-0.95, Math.min(0.95, out.R[j] * k));
            }
        }
        return out;
    },

    // Reihenfolge: zuerst die Atmosphäre (wird sofort gebraucht), dann Ereignisse
    JOB_NAMES: ['calm', 'excited', 'roar', 'ooh', 'groan', 'applause', 'shouts', 'jeers', 'chantClap', 'chantOle', 'chantOh'],

    makeJob(name) {
        switch (name) {
            case 'calm': return this.bedJob('calm');
            case 'excited': return this.bedJob('excited');
            case 'roar': return this.roarJob();
            case 'groan': return this.groanJob();
            case 'ooh': return this.oohJob();
            case 'applause': return this.applauseJob();
            case 'jeers': return this.jeersJob();
            case 'chantClap': return this.chantClapJob();
            case 'chantOle': return this.chantSongJob('ole');
            case 'chantOh': return this.chantSongJob('oh');
            case 'shouts': return this.shoutsJob();
            default: return null;
        }
    },

    // Alles auf einmal berechnen (nur für Tests)
    renderSync(name) {
        const g = this.makeJob(name);
        let r = g.next();
        while (!r.done) r = g.next();
        return r.value;
    },

    // Im Hintergrund berechnen, ohne die Oberfläche zu blockieren (ca. 8 ms pro Zeitscheibe)
    runJob(gen, onDone) {
        const now = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const step = () => {
            const t0 = now();
            let r;
            do {
                r = gen.next();
                if (r.done) { onDone(r.value); return; }
            } while (now() - t0 < 8);
            setTimeout(step, 0);
        };
        setTimeout(step, 0);
    }
};
