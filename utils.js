// ==========================================
// FC MANAGER 27 - MODUL: GEMEINSAME HILFSFUNKTIONEN (v1.24)
// Zufall mit festem Startwert, Hash, Poisson & Co. – vorher mehrfach in einzelnen Modulen vorhanden.
// Wird als ERSTES Skript geladen (index.html und start.html).
// ==========================================

// Fester Hash aus einem Text (z. B. Spieler-ID) – Ergebnis bleibt über alle Versionen gleich
function hashString(str) {
    let h = 7;
    for (const ch of String(str)) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
    return h;
}

// Stärkerer 32-Bit-Hash (für Zufallsfolgen, die nur aus einem Text-Schlüssel entstehen)
function hashSeed32(str) {
    const s = String(str);
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return (h ^ (h >>> 16)) >>> 0;
}

// Zufallsgenerator mit festem Startwert (Mulberry32): gleiche Zahl -> immer gleiche Folge
function seededRng(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Tore nach Poisson-Verteilung (Erwartungswert lambda, höchstens maxGoals)
function poissonSample(lambda, maxGoals = 8) {
    const L = Math.exp(-Math.max(0.05, Math.min(5, lambda)));
    let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L && k <= maxGoals);
    return k - 1;
}

function clampNum(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
}

// Normalverteilter Zufall (Mittel 0, Streuung 1)
function gaussRandom() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// ---------- Tabellen (Liga, Live-Blitztabelle, Europapokal-Ligaphase, Nationalteams) ----------
function newTableRow(clubId, name) {
    return { clubId, name, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0 };
}

// Ein Ergebnis in die Tabelle (Objekt clubId -> Zeile) eintragen
function tableAddResult(rows, homeId, awayId, hg, ag) {
    const h = rows[homeId], a = rows[awayId];
    if (!h || !a || hg === null || hg === undefined || ag === null || ag === undefined) return;
    h.played++; a.played++;
    h.gf += hg; h.ga += ag; a.gf += ag; a.ga += hg;
    if (hg > ag) { h.won++; a.lost++; h.points += 3; }
    else if (hg < ag) { a.won++; h.lost++; a.points += 3; }
    else { h.drawn++; a.drawn++; h.points++; a.points++; }
}

// Tordifferenz berechnen und sortieren: Punkte, Tordifferenz, Tore, dann tiebreak(a, b)
function finishTable(rows, tiebreak = (a, b) => String(a.name).localeCompare(String(b.name))) {
    return Object.values(rows)
        .map(r => ({ ...r, gd: r.gf - r.ga }))
        .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || tiebreak(a, b));
}
