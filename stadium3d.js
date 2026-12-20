// ==========================================
// FC MANAGER 27 - MODUL: STADIONANSICHT 3D (v1.21)
// Retro-3D-Ansicht von schräg oben/seitlich, gezeichnet in niedriger Auflösung (320 × 200)
// und pixelig hochskaliert – im Stil der Manager-Spiele um 2000.
// • Feste Kamera: Ein kleines Stadion wirkt klein (viel Umgebung), eine große Arena füllt das Bild.
// • Ausbaustufen: < 6.000 Haupttribüne + Stehwall • < 15.000 zwei Längsseiten + Stehwälle
//   ≥ 15.000 vier Tribünen • ≥ 30.000 geschlossene Ecken • Ränge 1 (< 12.000) bis 4 (≥ 60.000)
// • v1.32: ≥ 100.000 Mega-Arena (geschlossenes Oval, drei Steilränge, Fassade in Vereinsfarben, Flutlichtkranz)
// • Dach: ohne Ausbau nur ein Teildach über der Haupttribüne; nach dem Ausbau „Komplett-Überdachung“
//   ein umlaufendes Dach mit Stahlträgern, Dachkante in Vereinsfarbe und Lichtband.
// • VIP-Logen, Stehplätze, Flutlicht, Vereinsfarben und laufende Baustelle werden mitgezeichnet.
// Muss in index.html NACH stadium.js geladen werden.
// ==========================================

const STADIUM3D_W = 320;
const STADIUM3D_H = 200;

function st3dShade(hex, f) {
    const h = String(hex || '#888888').replace('#', '');
    const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
    const ch = [0, 2, 4].map(i => Math.max(0, Math.min(255, Math.round(parseInt(n.substr(i, 2), 16) * f))));
    return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

// ---------- Kamera (fest) ----------
// Welt: x = Spielfeldlänge (±52,5 m), y = Tiefe (positiv = weg von der Kamera), z = Höhe
const ST3D_CAM = { D: 240, H: 92, lookY: 4, F: 262, cx: 160, cy: 118 };
// v1.22: Drehung um die Stadionmitte (Bogenmaß) – zum Betrachten von allen Seiten
function st3dProject(x0, y0, z) {
    const c = ST3D_CAM;
    const ca = Math.cos(UI.st3dAngle), sa = Math.sin(UI.st3dAngle);
    const x = x0 * ca - y0 * sa, y = x0 * sa + y0 * ca;
    const a = Math.atan2(c.H, c.D + c.lookY);
    const Y = y + c.D, Z = z - c.H;
    const depth = Y * Math.cos(a) - Z * Math.sin(a);
    const v = Y * Math.sin(a) + Z * Math.cos(a);
    return { x: c.cx + c.F * x / depth, y: c.cy - c.F * v / depth, d: depth };
}

// ---------- Szene ----------
function buildStadium3DScene(club, opts = {}) {
    const st = { ...(club.stadium || {}), ...(opts.override || {}) };
    const cap = Math.max(500, st.capacity || 10000);
    let [c1, c2] = getClubColors(club.id);
    if (c1 === c2) c2 = '#202020';
    const rng = seededRng(hashString(String(club.id) + ':' + cap) || 1);
    const tiers = cap < 12000 ? 1 : (cap < 30000 ? 2 : (cap < 60000 ? 3 : 4));
    const bowl = cap >= 30000;
    const four = cap >= 15000;
    const tiny = cap < 6000;
    const standingShare = cap ? Math.min(1, (st.standing || 0) / cap) : 0.3;
    const proj = !opts.override && GameState.stadiumProject && GameState.stadiumProject.clubId === club.id ? GameState.stadiumProject : null;

    const L = 52.5, B = 34, G = 7;
    const TD = 12, TR = 7.2;
    const faces = [];
    const add = (pts3, c, bias = 0) => { faces.push({ w: pts3, c, bias }); };
    const sides = {
        N: { toW: (u, w, z) => [u, B + G + w, z] },
        S: { toW: (u, w, z) => [-u, -(B + G + w), z] },
        W: { toW: (u, w, z) => [-(L + G + w), -u, z] },
        E: { toW: (u, w, z) => [L + G + w, u, z] }
    };
    const crowdColors = (terrace) => terrace
        ? [c1, c2, '#5d6266', '#d9a47c', c1, '#3a3f43']
        : [c1, c1, c2, '#2a2f36', '#d9a47c', c1, st3dShade(c1, 0.75)];
    const fillPct = 0.55 + rng() * 0.35;

    const standBlock = (side, u0, u1, w0, w1, z0, z1, terrace, o = {}) => {
        const S = sides[side];
        const rows = Math.max(3, Math.round((w1 - w0) / 2.2));
        const segs = Math.max(4, Math.round((u1 - u0) / (terrace ? 5 : 4)));
        const cols = crowdColors(terrace);
        for (let r = 0; r < rows; r++) {
            const wa = w0 + (w1 - w0) * r / rows, wb = w0 + (w1 - w0) * (r + 1) / rows;
            const za = z0 + (z1 - z0) * r / rows, zb = z0 + (z1 - z0) * (r + 1) / rows;
            for (let k = 0; k < segs; k++) {
                const ua = u0 + (u1 - u0) * k / segs, ub = u0 + (u1 - u0) * (k + 1) / segs;
                let col = rng() < fillPct ? cols[Math.floor(rng() * cols.length)] : (terrace ? '#7b8186' : st3dShade(c1, 0.55));
                if (r % 2 === 1) col = st3dShade(col, 0.88);
                add([S.toW(ua, wa, za), S.toW(ub, wa, za), S.toW(ub, wb, zb), S.toW(ua, wb, zb)], col);
            }
            add([S.toW(u0, wa, za - 0.01), S.toW(u1, wa, za - 0.01), S.toW(u1, wa, za + (zb - za) * 0.5), S.toW(u0, wa, za + (zb - za) * 0.5)], terrace ? '#4a4f53' : '#33383d', -0.05);
        }
        add([S.toW(u0, w1, 0), S.toW(u1, w1, 0), S.toW(u1, w1, z1), S.toW(u0, w1, z1)], '#8d9399');
        add([S.toW(u0, w1, z1 * 0.35), S.toW(u1, w1, z1 * 0.35), S.toW(u1, w1, z1 * 0.42), S.toW(u0, w1, z1 * 0.42)], c1, -0.1);
        if (!o.noEnds) [u0, u1].forEach(u => add([S.toW(u, w0, 0), S.toW(u, w1, 0), S.toW(u, w1, z1), S.toW(u, w0, z0)], '#6f757a'));
        add([S.toW(u0, w0, 0), S.toW(u1, w0, 0), S.toW(u1, w0, z0), S.toW(u0, w0, z0)], '#e9ecef', -0.2);
    };
    const multiStand = (side, u0, u1, nT, terrace, o = {}) => {
        let w = 0, z = 0.9;
        for (let t = 0; t < nT; t++) {
            const w1 = w + TD, z1 = z + TR;
            standBlock(side, u0, u1, w, w1, z, z1, terrace && t === 0, o);
            if (o.vip && t === 0) {
                const S = sides[side];
                for (let v = 0; v < Math.min(3, o.vip); v++) {
                    const za = z1 + 0.3 + v * 1.1;
                    add([S.toW(u0 * 0.55, w1, za), S.toW(u1 * 0.55, w1, za), S.toW(u1 * 0.55, w1, za + 0.8), S.toW(u0 * 0.55, w1, za + 0.8)], v % 2 ? '#7fd0ff' : '#bfe9ff', -0.3);
                }
            }
            w = w1 + 1.5;
            z = z1 + (o.vip && t === 0 ? 3.6 : 1.6);
        }
        return { depth: w - 1.5, top: z - 1.6 };
    };
    const cornerBowl = (sx, sy, nT) => {
        const cxw = sx * (L + G), cyw = sy * (B + G);
        const steps = 6;
        let w = 0, z = 0.9;
        for (let t = 0; t < nT; t++) {
            const rows = 5;
            for (let r = 0; r < rows; r++) {
                const ra = w + TD * r / rows, rb = w + TD * (r + 1) / rows;
                const za = z + TR * r / rows, zb = z + TR * (r + 1) / rows;
                for (let k = 0; k < steps; k++) {
                    const a0 = (Math.PI / 2) * k / steps, a1 = (Math.PI / 2) * (k + 1) / steps;
                    const pt = (rad, a, zz) => [cxw + sx * rad * Math.cos(a), cyw + sy * rad * Math.sin(a), zz];
                    const cols = crowdColors(false);
                    const col = rng() < fillPct ? cols[Math.floor(rng() * cols.length)] : st3dShade(c1, 0.55);
                    add([pt(ra, a0, za), pt(ra, a1, za), pt(rb, a1, zb), pt(rb, a0, zb)], r % 2 ? st3dShade(col, 0.88) : col);
                }
            }
            w += TD + 1.5;
            z += TR + 1.6;
        }
        const top = z - 1.6, R = w - 1.5;
        for (let k = 0; k < steps; k++) {
            const a0 = (Math.PI / 2) * k / steps, a1 = (Math.PI / 2) * (k + 1) / steps;
            const pt = (a, zz) => [cxw + sx * R * Math.cos(a), cyw + sy * R * Math.sin(a), zz];
            add([pt(a0, 0), pt(a1, 0), pt(a1, top), pt(a0, top)], '#8d9399');
        }
    };

    const vip = st.vipLevel || 0;
    let mainTop = 8, mainDepth = 12;
    // v1.32: MEGA-ARENA ab 100.000 Plätzen – geschlossenes Oval mit drei steilen Rängen, VIP-Glasband,
    // Fassade mit Vereinsfarben, umlaufendem Dach (falls ausgebaut) und Flutlichtkranz
    const mega = cap >= 100000;
    const megaBowl = () => {
        const RC = 22, AX = L + G, BY = B + G;
        // Innenkante: abgerundetes Rechteck (Ecken mit Radius RC), Punkte + Außennormale
        const path = [];
        const seg = (x0, y0, x1, y1, nx, ny) => {
            const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
            for (let i = 0; i < n; i++) path.push({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, nx, ny });
        };
        seg(-(AX - RC), BY, AX - RC, BY, 0, 1);            // Nordseite (Haupttribüne)
        for (let i = 0; i < 8; i++) { const a = Math.PI / 2 - (Math.PI / 2) * i / 8; path.push({ x: AX - RC + RC * Math.cos(a), y: BY - RC + RC * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }); }
        seg(AX, BY - RC, AX, -(BY - RC), 1, 0);
        for (let i = 0; i < 8; i++) { const a = -(Math.PI / 2) * i / 8; path.push({ x: AX - RC + RC * Math.cos(a), y: -(BY - RC) + RC * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }); }
        seg(AX - RC, -BY, -(AX - RC), -BY, 0, -1);
        for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 - (Math.PI / 2) * i / 8; path.push({ x: -(AX - RC) + RC * Math.cos(a), y: -(BY - RC) + RC * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }); }
        seg(-AX, -(BY - RC), -AX, BY - RC, -1, 0);
        for (let i = 0; i < 8; i++) { const a = Math.PI - (Math.PI / 2) * i / 8; path.push({ x: -(AX - RC) + RC * Math.cos(a), y: BY - RC + RC * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }); }
        const N = path.length;
        const P = (i, w, z) => { const q = path[((i % N) + N) % N]; return [q.x + q.nx * w, q.y + q.ny * w, z]; };
        const Pm = (i, f, w, z) => { const a = P(i, w, z), b = P(i + 1, w, z); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z]; };
        const ring = (w0, w1, z0, z1, col, bias = 0) => { for (let i = 0; i < N; i++) add([P(i, w0, z0), P(i + 1, w0, z0), P(i + 1, w1, z1), P(i, w1, z1)], typeof col === 'function' ? col(i) : col, bias); };
        const MTD = 18.5, MTR = 12.5, rows = 7, tiersM = 3;
        const cols = crowdColors(false);
        let w = 0, z = 0.9;
        const tierTops = [];
        for (let t = 0; t < tiersM; t++) {
            for (let r = 0; r < rows; r++) {
                const wa = w + MTD * r / rows, wb = w + MTD * (r + 1) / rows;
                const za = z + MTR * r / rows, zb = z + MTR * (r + 1) / rows;
                ring(wa, wb, za, zb, () => { const c = rng() < fillPct ? cols[Math.floor(rng() * cols.length)] : st3dShade(c1, 0.55); return r % 2 ? st3dShade(c, 0.88) : c; });
            }
            // Brüstung vor jedem Rang
            ring(w, w, z - 0.01, z + 0.9, t === 0 ? '#e9ecef' : st3dShade(c1, 0.8), -0.2);
            const top = z + MTR;
            tierTops.push({ w: w + MTD, z: top });
            w += MTD + 1.5;
            z = top + (t === 0 ? (vip ? 4.2 : 2.6) : 2.2);
            if (t === 0) ring(w - 1.5, w - 1.5, top + 0.4, z - 0.4, (i) => (vip ? (i % 2 ? '#7fd0ff' : '#bfe9ff') : '#3a3f44'), -0.3);   // VIP-Glasband / Umlauf
        }
        const depth = w - 1.5, top = z - 2.2;
        mainTop = top; mainDepth = depth;
        // Fassade: Beton mit Band in Vereinsfarben
        ring(depth, depth, 0, top + 1.5, '#8d9399');
        ring(depth + 0.05, depth + 0.05, top * 0.30, top * 0.38, c1, -0.1);
        ring(depth + 0.05, depth + 0.05, top * 0.62, top * 0.68, c2, -0.1);
        // Umlaufendes Dach (wenn Komplett-Überdachung gebaut) – sonst nur Dachkante mit Lichtband
        const zr = top + 4.5, inner = st.roof ? depth * 0.32 : depth - 3;
        ring(inner, depth + 1, zr, zr + 1.6, (i) => (i % 2 ? '#c9d1d8' : '#aeb7c0'), -1.5);
        ring(inner, inner, zr - 1.4, zr, st3dShade(c1, 0.9), -1.6);
        ring(inner, inner, zr - 1.9, zr - 1.4, '#fff6c2', -1.65);
        // Flutlichtkranz: Scheinwerferband rund um die Dachkante
        for (let i = 0; i < N; i += 2) add([P(i, inner - 0.2, zr - 3.1), P(i + 1, inner - 0.2, zr - 3.1), P(i + 1, inner - 0.2, zr - 2.1), P(i, inner - 0.2, zr - 2.1)], '#fff3a8', -1.7);
        // Stützen der Dachkonstruktion außen
        for (let i = 0; i < N; i += 3) add([Pm(i, 0.42, depth + 1, 0), Pm(i, 0.58, depth + 1, 0), Pm(i, 0.58, depth + 1, zr + 1.6), Pm(i, 0.42, depth + 1, zr + 1.6)], '#5a6066', -1.4);
    };
    if (mega) {
        megaBowl();
    } else if (tiny) {
        standBlock('N', -24, 24, 0, 9, 0.8, 5.5, false, {});
        mainTop = 5.5; mainDepth = 9;
        standBlock('W', -18, 18, 0, 6, 0.4, 2.6, true, {});
        if (cap >= 3500) standBlock('S', -20, 20, 0, 5, 0.4, 2.2, true, {});
    } else if (!four) {
        const n = multiStand('N', -(L + G) * 0.85, (L + G) * 0.85, tiers, false, { vip });
        mainTop = n.top; mainDepth = n.depth;
        multiStand('S', -(L + G) * 0.75, (L + G) * 0.75, 1, standingShare > 0.35, {});
        standBlock('W', -(B + G) * 0.8, (B + G) * 0.8, 0, 9, 0.5, 4.2, true, {});
        standBlock('E', -(B + G) * 0.8, (B + G) * 0.8, 0, 9, 0.5, 4.2, true, {});
    } else {
        const endT = Math.max(1, tiers - (bowl ? 0 : 1));
        const n = multiStand('N', -(L + G), L + G, tiers, false, { vip, noEnds: bowl });
        mainTop = n.top; mainDepth = n.depth;
        multiStand('S', -(L + G), L + G, tiers, false, { noEnds: bowl });
        multiStand('W', -(B + G), B + G, endT, standingShare > 0.05, { noEnds: bowl });
        multiStand('E', -(B + G), B + G, endT, standingShare > 0.3, { noEnds: bowl });
        if (bowl) [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => cornerBowl(sx, sy, tiers));
    }

    // ---------- Dach ----------
    // Dachfläche (hellgrau mit Wellblech-Streifen), Dachkante (Vereinsfarbe), Lichtband und Stahlträger
    const roofCol = '#c9d1d8', roofRib = '#aeb7c0', roofEdge = st3dShade(c1, 0.9), roofLight = '#fff6c2';
    const roofOver = (side, u0, u1, depth, top, cover, full) => {
        const S = sides[side];
        const zr = top + 4;
        const win = depth * (1 - cover);
        const ribs = Math.max(4, Math.round((u1 - u0) / 6));
        for (let k = 0; k < ribs; k++) {
            const ua = u0 + (u1 - u0) * k / ribs, ub = u0 + (u1 - u0) * (k + 1) / ribs;
            add([S.toW(ua, win, zr), S.toW(ub, win, zr), S.toW(ub, depth + 1, zr + 1.4), S.toW(ua, depth + 1, zr + 1.4)], k % 2 ? roofCol : roofRib, -1.5);
        }
        // Dachkante (Blende) in Vereinsfarbe + Lichtband darunter
        add([S.toW(u0, win, zr - 1.3), S.toW(u1, win, zr - 1.3), S.toW(u1, win, zr), S.toW(u0, win, zr)], roofEdge, -1.6);
        if (full) add([S.toW(u0, win, zr - 1.7), S.toW(u1, win, zr - 1.7), S.toW(u1, win, zr - 1.3), S.toW(u0, win, zr - 1.3)], roofLight, -1.65);
        // Stützen bzw. Stahlträger außen
        const n = full ? 6 : 4;
        for (let k = 0; k <= n; k++) {
            const u = u0 + (u1 - u0) * k / n;
            add([S.toW(u - 0.6, depth + 1, 0), S.toW(u + 0.6, depth + 1, 0), S.toW(u + 0.6, depth + 1, zr + 1.4), S.toW(u - 0.6, depth + 1, zr + 1.4)], '#5a6066', -1.4);
            if (full) add([S.toW(u - 0.4, depth + 1, zr + 1.4), S.toW(u + 0.4, depth + 1, zr + 1.4), S.toW(u + 0.4, win + 2, zr + 4.5), S.toW(u - 0.4, win + 2, zr + 4.5)], '#6c737a', -1.7);
        }
        if (full) add([S.toW(u0, win + 2, zr + 4.2), S.toW(u1, win + 2, zr + 4.2), S.toW(u1, win + 2, zr + 4.8), S.toW(u0, win + 2, zr + 4.8)], '#6c737a', -1.75);
    };
    if (mega) {
        // Dach & Licht sind Teil der Mega-Arena
    } else if (st.roof && !tiny) {
        const cover = 0.62;
        const dep = four ? (tiers * (TD + 1.5) - 1.5) : mainDepth;
        const top = mainTop;
        roofOver('N', -(L + G), L + G, dep, top, cover, true);
        if (four) {
            roofOver('S', -(L + G), L + G, dep, top, cover, true);
            roofOver('W', -(B + G), B + G, dep, top, cover, true);
            roofOver('E', -(B + G), B + G, dep, top, cover, true);
            if (bowl) {
                [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
                    const zr = top + 4;
                    const ix = sx * (L + G), iy = sy * (B + G), R0 = dep * (1 - cover), R1 = dep + 1;
                    for (let k = 0; k < 6; k++) {
                        const a0 = (Math.PI / 2) * k / 6, a1 = (Math.PI / 2) * (k + 1) / 6;
                        const pt = (R, a, z) => [ix + sx * R * Math.cos(a), iy + sy * R * Math.sin(a), z];
                        add([pt(R0, a0, zr), pt(R0, a1, zr), pt(R1, a1, zr + 1.4), pt(R1, a0, zr + 1.4)], k % 2 ? roofCol : roofRib, -1.5);
                        add([pt(R0, a0, zr - 1.3), pt(R0, a1, zr - 1.3), pt(R0, a1, zr), pt(R0, a0, zr)], roofEdge, -1.6);
                        add([pt(R0, a0, zr - 1.7), pt(R0, a1, zr - 1.7), pt(R0, a1, zr - 1.3), pt(R0, a0, zr - 1.3)], roofLight, -1.65);
                    }
                });
            }
        } else {
            roofOver('S', -(L + G) * 0.75, (L + G) * 0.75, 12, 1 + TR, 0.75, true);
            roofOver('W', -(B + G) * 0.8, (B + G) * 0.8, 9, 4.2, 0.8, false);
            roofOver('E', -(B + G) * 0.8, (B + G) * 0.8, 9, 4.2, 0.8, false);
        }
    } else if (!tiny) {
        roofOver('N', -(L + G) * (four ? 0.6 : 0.5), (L + G) * (four ? 0.6 : 0.5), mainDepth, mainTop, 0.55, false);
    } else {
        roofOver('N', -24, 24, 9, 5.5, 0.6, false);
    }

    // ---------- Flutlicht (nur ohne Komplettdach – dann sitzt das Licht im Dach) ----------
    if (!mega && !st.roof && cap >= 2500) {
        const ext = four ? tiers * (TD + 1.5) + 6 : 14;
        const hgt = Math.max(26, mainTop + 22);
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
            const x = sx * (L + G + ext * 0.55), y = sy * (B + G + ext * 0.55);
            add([[x - 0.7, y, 0], [x + 0.7, y, 0], [x + 0.7, y, hgt], [x - 0.7, y, hgt]], '#555c62', -2);
            add([[x - 4, y, hgt], [x + 4, y, hgt], [x + 4, y, hgt + 4.5], [x - 4, y, hgt + 4.5]], '#fff3a8', -2.2);
            add([[x - 4, y, hgt + 1.5], [x + 4, y, hgt + 1.5], [x + 4, y, hgt + 2], [x - 4, y, hgt + 2]], '#b8a43a', -2.3);
        });
    }

    // ---------- Baustelle ----------
    if (proj && ['standing', 'seated', 'roof', 'vip'].includes(proj.type)) {
        const x = -(L + G) * 0.6, y = B + G + mainDepth + 10, h = mainTop + 30;
        add([[x - 0.8, y, 0], [x + 0.8, y, 0], [x + 0.8, y, h], [x - 0.8, y, h]], '#f2b705', -3);
        add([[x - 8, y, h], [x + 34, y, h], [x + 34, y, h + 1.6], [x - 8, y, h + 1.6]], '#f2b705', -3);
        add([[x + 30, y, h - 8], [x + 31, y, h - 8], [x + 31, y, h], [x + 30, y, h]], '#333', -3);
    }

    return { faces, cap, tiers };
}

function buildStadium3DBackground(club) {
    const out = [];
    const W = STADIUM3D_W, H = STADIUM3D_H;
    const keep = UI.st3dAngle; UI.st3dAngle = 0;
    const hz = st3dProject(0, 1500, 0).y;          // Horizont bleibt beim Drehen gleich
    UI.st3dAngle = keep;
    const sky = ['#1d2b53', '#26407a', '#2f5aa0', '#4a7fc4', '#7ea9dc', '#b3cfee'];
    sky.forEach((c, i) => out.push({ pts: [[0, (hz * i) / sky.length], [W, (hz * i) / sky.length], [W, (hz * (i + 1)) / sky.length + 1], [0, (hz * (i + 1)) / sky.length + 1]], c }));
    const rng = seededRng(hashString(String(club.id) + 'sky') || 1);
    let x = 0;
    while (x < W) {
        const w = 6 + Math.floor(rng() * 14), h = 4 + Math.floor(rng() * 14);
        out.push({ pts: [[x, hz - h], [x + w, hz - h], [x + w, hz + 1], [x, hz + 1]], c: rng() < 0.5 ? '#5b6e8a' : '#6b7f99' });
        if (rng() < 0.5) out.push({ pts: [[x + 2, hz - h + 2], [x + 3, hz - h + 2], [x + 3, hz - h + 3], [x + 2, hz - h + 3]], c: '#ffe680' });
        x += w + Math.floor(rng() * 4);
    }
    const ground = ['#3d6b2f', '#3a662d', '#36602a', '#335a28'];
    ground.forEach((c, i) => out.push({ pts: [[0, hz + (H - hz) * i / ground.length], [W, hz + (H - hz) * i / ground.length], [W, hz + (H - hz) * (i + 1) / ground.length + 1], [0, hz + (H - hz) * (i + 1) / ground.length + 1]], c }));
    // Vorplatz rund ums Stadion (sieht von allen Seiten gleich aus)
    const ring = [];
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; ring.push([Math.cos(a) * 118, Math.sin(a) * 92]); }
    out.push({ ground: true, w: ring, c: '#5f6b52' });
    for (let i = 0; i < 26; i++) {
        const ang = (i / 26) * Math.PI * 2;
        const R = 150 + (hashString('t' + i) % 40);
        out.push({ tree: true, wx: Math.cos(ang) * R * 1.25, wy: Math.sin(ang) * R * 0.95 });
    }
    return out;
}

function buildStadium3DPitch() {
    const out = [];
    const p = (x, y) => { const q = st3dProject(x, y, 0); return [q.x, q.y]; };
    out.push({ pts: [p(-62, -44), p(62, -44), p(62, 44), p(-62, 44)], c: '#2e7a3b' });
    const n = 14;
    for (let i = 0; i < n; i++) {
        const x0 = -52.5 + 105 * i / n, x1 = -52.5 + 105 * (i + 1) / n;
        out.push({ pts: [p(x0, -34), p(x1, -34), p(x1, 34), p(x0, 34)], c: i % 2 ? '#3f9a4c' : '#378b44' });
    }
    const L = (pts, w = 0.7) => out.push({ line: pts.map(([x, y]) => p(x, y)), w });
    L([[-52.5, -34], [52.5, -34], [52.5, 34], [-52.5, 34], [-52.5, -34]]);
    L([[0, -34], [0, 34]]);
    const circ = [];
    for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2; circ.push([Math.cos(a) * 9.15, Math.sin(a) * 9.15]); }
    L(circ);
    [-1, 1].forEach(s => {
        L([[s * 52.5, -20.15], [s * 36, -20.15], [s * 36, 20.15], [s * 52.5, 20.15]]);
        L([[s * 52.5, -9.16], [s * 47, -9.16], [s * 47, 9.16], [s * 52.5, 9.16]]);
    });
    return out;
}

// Szene & Hintergrund werden einmal gebaut (Weltkoordinaten) und je Bild neu projiziert -> flüssiges Drehen
function prepareStadium3D(club, opts = {}) {
    return { bg: buildStadium3DBackground(club), scene: buildStadium3DScene(club, opts) };
}

function drawStadium3D(canvas, club, opts = {}, prepared = null) {
    const ctx = canvas.getContext('2d');
    if (canvas.width !== STADIUM3D_W) canvas.width = STADIUM3D_W;
    if (canvas.height !== STADIUM3D_H) canvas.height = STADIUM3D_H;
    ctx.imageSmoothingEnabled = false;
    const prep = prepared || prepareStadium3D(club, opts);
    const poly = (pts, c) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(Math.round(x), Math.round(y)) : ctx.moveTo(Math.round(x), Math.round(y))));
        ctx.closePath();
        ctx.fill();
    };
    const proj2 = (x, y, z = 0) => { const q = st3dProject(x, y, z); return [q.x, q.y]; };
    // Himmel, Skyline, Boden (fest)
    prep.bg.filter(o => o.pts).forEach(o => poly(o.pts, o.c));
    prep.bg.filter(o => o.ground).forEach(o => poly(o.w.map(([x, y]) => proj2(x, y)), o.c));
    // Bäume
    const centerD = st3dProject(0, 0, 0).d;
    const trees = prep.bg.filter(t => t.tree).map(t => {
        const base = st3dProject(t.wx, t.wy, 0), top = st3dProject(t.wx, t.wy, 11);
        const r = Math.max(1.5, (base.y - top.y) * 0.45);
        return { x: base.x, y: top.y + r, r, d: base.d, trunk: [base.x, base.y] };
    });
    const tree = (t) => {
        ctx.fillStyle = '#4a3420';
        ctx.fillRect(Math.round(t.trunk[0]) - 1, Math.round(t.y), 2, Math.max(1, Math.round(t.trunk[1] - t.y)));
        ctx.fillStyle = '#1f4a22';
        ctx.beginPath(); ctx.arc(Math.round(t.x), Math.round(t.y), t.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d6630';
        ctx.beginPath(); ctx.arc(Math.round(t.x - t.r * 0.3), Math.round(t.y - t.r * 0.3), t.r * 0.55, 0, Math.PI * 2); ctx.fill();
    };
    trees.filter(t => t.d > centerD).sort((a, b) => b.d - a.d).forEach(tree);
    buildStadium3DPitch().forEach(o => {
        if (o.pts) poly(o.pts, o.c);
        else {
            ctx.strokeStyle = '#f2f5ee';
            ctx.lineWidth = o.w;
            ctx.beginPath();
            o.line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.stroke();
        }
    });
    // Stadion: projizieren, nach Tiefe sortieren (Maler-Algorithmus)
    const faces = prep.scene.faces.map(f => {
        const pr = f.w.map(p => st3dProject(p[0], p[1], p[2]));
        return { pts: pr.map(p => [p.x, p.y]), c: f.c, d: pr.reduce((s, p) => s + p.d, 0) / pr.length + f.bias };
    }).sort((a, b) => b.d - a.d);
    faces.forEach(f => poly(f.pts, f.c));
    trees.filter(t => t.d <= centerD).sort((a, b) => b.d - a.d).forEach(tree);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let y = 0; y < STADIUM3D_H; y += 2) ctx.fillRect(0, y, STADIUM3D_W, 1);
    return prep.scene;
}

function stadiumSizeLabel(cap) {
    if (cap < 6000) return 'Kleiner Sportplatz mit Haupttribüne';
    if (cap < 15000) return 'Kleines Stadion mit zwei Tribünen und Stehwällen';
    if (cap < 30000) return 'Mittelgroßes Stadion mit vier Tribünen';
    if (cap < 60000) return 'Großes Stadion – geschlossene Arena';
    if (cap < 100000) return 'Riesige Arena mit vier Rängen';
    return '🏟️ MEGA-ARENA – geschlossenes Oval mit drei Steilrängen und Flutlichtkranz';
}

let closeStadiumPreview = () => {};
function showStadiumView(club) {
    if (document.getElementById('stadium-overlay')) return;
    const st = club.stadium || {};
    const esc = escHtml;
    const canPreviewRoof = !st.roof && (st.capacity || 0) >= 6000;
    const shownName = getStadiumDisplayName(club);
    const div = document.createElement('div');
    div.id = 'stadium-overlay';
    div.className = 'trophy-overlay';
    div.innerHTML = `
        <div class="trophy-card" style="max-width:640px; width:100%;">
            <div class="trophy-kicker">🏟️ ${esc(shownName.toUpperCase())}</div>
            <canvas id="stadium3d-canvas" width="${STADIUM3D_W}" height="${STADIUM3D_H}" role="img" aria-label="${esc(`${shownName}, ${(st.capacity || 0).toLocaleString('de-DE')} Plätze`)}"
                style="width:100%; height:auto; aspect-ratio:${STADIUM3D_W}/${STADIUM3D_H}; image-rendering:pixelated; image-rendering:crisp-edges; display:block; border:2px solid #0b1c10; background:#0d1a10; touch-action:none; cursor:grab;"></canvas>
            <div style="display:flex; gap:4px; margin-top:5px;">
                <button id="btn-st3d-left" type="button" class="bmh-btn small-btn" style="flex:1;" aria-label="Nach links drehen">◀ DREHEN</button>
                <button id="btn-st3d-auto" type="button" class="bmh-btn small-btn" style="flex:1;">🔄 AUTO</button>
                <button id="btn-st3d-right" type="button" class="bmh-btn small-btn" style="flex:1;" aria-label="Nach rechts drehen">DREHEN ▶</button>
            </div>
            <p style="font-size:var(--caption); color:var(--muted); margin:3px 0 0 0;">Tipp: Mit dem Finger über das Bild wischen, um das Stadion zu drehen.</p>
            <div class="trophy-title" style="font-size:var(--table-text); margin-top:6px;">${(st.capacity || 0).toLocaleString('de-DE')} PLÄTZE</div>
            <div class="trophy-sub" id="stadium3d-sub">${stadiumSizeLabel(st.capacity || 0)} • Steh ${(st.standing || 0).toLocaleString('de-DE')} / Sitz ${(st.seated || 0).toLocaleString('de-DE')} • ${st.roof ? '🏗️ komplett überdacht' : 'Teildach über der Haupttribüne'}${st.vipLevel ? ` • VIP-Stufe ${st.vipLevel}` : ''}</div>
            ${canPreviewRoof ? '<button id="btn-stadium-roofprev" type="button" class="bmh-btn small-btn" style="width:100%; margin-top:6px;">👁️ VORSCHAU: MIT KOMPLETT-ÜBERDACHUNG</button>' : ''}
            <button id="btn-stadium-close" type="button" class="bmh-btn gold-btn" style="width:100%; padding:10px; margin-top:8px;">✕ SCHLIESSEN</button>
        </div>`;
    document.body.appendChild(div);
    const canvas = document.getElementById('stadium3d-canvas');
    let opts = {};
    let prep = null;
    UI.st3dAngle = 0;
    const draw = () => { try { drawStadium3D(canvas, club, opts, prep); } catch (e) { console.error('Stadionansicht konnte nicht gezeichnet werden', e); } };
    const rebuild = () => { try { prep = prepareStadium3D(club, opts); } catch (e) { prep = null; } draw(); };
    rebuild();
    // Drehen: Knöpfe, automatisch, Wischen
    let auto = false, raf = null, last = 0;
    const loop = (t) => {
        if (!auto || document.hidden || !div.isConnected) { setAuto(false); return; }
        if (t - last > 45) { UI.st3dAngle += 0.025; draw(); last = t; }        // ca. 20 Bilder/Sekunde (Retro & schonend für den Akku)
        raf = requestAnimationFrame(loop);
    };
    const setAuto = (on) => {
        auto = on;
        const b = document.getElementById('btn-st3d-auto');
        if (b) b.textContent = on ? '⏸ STOPP' : '🔄 AUTO';
        if (raf !== null) cancelAnimationFrame(raf);
        raf = on && !document.hidden ? requestAnimationFrame(loop) : null;
    };
    const turn = (d) => { setAuto(false); UI.st3dAngle += d; draw(); };
    document.getElementById('btn-st3d-left').addEventListener('click', () => turn(-Math.PI / 8));
    document.getElementById('btn-st3d-right').addEventListener('click', () => turn(Math.PI / 8));
    document.getElementById('btn-st3d-auto').addEventListener('click', () => setAuto(!auto));
    let dragX = null;
    canvas.addEventListener('pointerdown', (e) => { dragX = e.clientX; setAuto(false); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* ignorieren */ } });
    canvas.addEventListener('pointermove', (e) => {
        if (dragX === null) return;
        const w = canvas.getBoundingClientRect().width || 300;
        UI.st3dAngle += ((e.clientX - dragX) / w) * Math.PI;
        dragX = e.clientX;
        draw();
    });
    const endDrag = () => { dragX = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    const prev = document.getElementById('btn-stadium-roofprev');
    if (prev) {
        let on = false;
        prev.addEventListener('click', () => {
            on = !on;
            opts = on ? { override: { roof: true } } : {};
            rebuild();
            prev.textContent = on ? '👁️ ZURÜCK ZUM AKTUELLEN STADION' : '👁️ VORSCHAU: MIT KOMPLETT-ÜBERDACHUNG';
        });
    }
    const hide = () => { if (document.hidden) setAuto(false); };
    const close = () => {
        setAuto(false);
        document.removeEventListener('visibilitychange',hide);
        div.remove();
        closeStadiumPreview = () => {};
    };
    closeStadiumPreview = close;
    document.addEventListener('visibilitychange',hide);
    document.getElementById('btn-stadium-close').addEventListener('click', close);
    div.addEventListener('click', (e) => { if (e.target === div) close(); });
}
