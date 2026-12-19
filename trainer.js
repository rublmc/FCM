// ==========================================
// FC MANAGER 27 - MODUL: TRAINER (Karriere, Stationen, Erfolge) & TITEL-FEIER
// • Karriere: jede Station mit Zeitraum, Bilanz (S/U/N, Tore) und Saisonplatzierungen
// • Erfolge: Meisterschaften, Pokal- und Europapokalsiege, Aufstiege
// • Titel-Feier: Bei einem Titel erscheint ein Bild – ein Spieler in den Vereinsfarben stemmt den
//   Pokal in die Höhe. Gezeichnet als SVG, ohne echte Vereinswappen.
// ==========================================

// ---------- Vereinsfarben (ohne Wappen) ----------
// Bekannte Vereinsfarben über Namensteile; sonst feste Farbkombination je Verein
const CLUB_COLOR_HINTS = [
    ['bayern', '#dc052d', '#ffffff'], ['dortmund', '#fde100', '#000000'], ['schalke', '#004d9d', '#ffffff'], ['werder', '#1d9053', '#ffffff'],
    ['hamburger', '#ffffff', '#0a3f86'], ['köln', '#ffffff', '#ed1c24'], ['koeln', '#ffffff', '#ed1c24'], ['gladbach', '#ffffff', '#000000'],
    ['leipzig', '#ffffff', '#dd0741'], ['leverkusen', '#e32221', '#000000'], ['stuttgart', '#ffffff', '#e32219'], ['frankfurt', '#000000', '#e1000f'],
    ['wolfsburg', '#65b32e', '#ffffff'], ['union berlin', '#eb1923', '#ffffff'], ['hertha', '#005ca9', '#ffffff'], ['freiburg', '#e2001a', '#ffffff'],
    ['1860', '#6cace4', '#ffffff'], ['nürnberg', '#8b1a1a', '#000000'], ['st. pauli', '#6b4423', '#ffffff'], ['kaiserslautern', '#e2001a', '#ffffff'],
    ['hoffenheim', '#1961b5', '#ffffff'], ['mainz', '#ed1c24', '#ffffff'], ['augsburg', '#ba3733', '#46714d'], ['bochum', '#005ca9', '#ffffff'],
    ['heidenheim', '#e30613', '#003b79'], ['darmstadt', '#004e9e', '#ffffff'], ['düsseldorf', '#e30613', '#ffffff'], ['hannover', '#d50a1a', '#000000'],
    ['karlsruhe', '#0b3a8a', '#ffffff'], ['paderborn', '#0d3b8c', '#000000'], ['fürth', '#00843d', '#ffffff'], ['magdeburg', '#004d9d', '#ffffff'],
    ['rostock', '#004a99', '#ffffff'], ['braunschweig', '#fcd116', '#003b79'], ['bielefeld', '#004e95', '#000000'], ['münster', '#00843d', '#000000'],
    ['elversberg', '#000000', '#ffffff'], ['ulm', '#000000', '#ffffff'], ['regensburg', '#c8102e', '#ffffff'], ['kiel', '#004b97', '#ffffff'],
    ['real madrid', '#ffffff', '#d4af37'], ['barcelona', '#a50044', '#004d98'], ['atlético', '#cb3524', '#ffffff'], ['sevilla', '#ffffff', '#d81920'],
    ['valencia', '#ffffff', '#000000'], ['bilbao', '#ee2523', '#ffffff'], ['juventus', '#000000', '#ffffff'], ['inter', '#0068a8', '#000000'],
    ['ac mailand', '#fb090b', '#000000'], ['milan', '#fb090b', '#000000'], ['neapel', '#12a0d7', '#ffffff'], ['napoli', '#12a0d7', '#ffffff'],
    ['as rom', '#8e1f2f', '#f0bc42'], ['roma', '#8e1f2f', '#f0bc42'], ['lazio', '#87d8f7', '#ffffff'], ['florenz', '#592c82', '#ffffff'],
    ['liverpool', '#c8102e', '#ffffff'], ['chelsea', '#034694', '#ffffff'], ['arsenal', '#ef0107', '#ffffff'], ['manchester united', '#da291c', '#000000'],
    ['manchester city', '#6cabdd', '#ffffff'], ['tottenham', '#ffffff', '#132257'], ['newcastle', '#000000', '#ffffff'], ['aston villa', '#670e36', '#95bfe5'],
    ['everton', '#003399', '#ffffff'], ['west ham', '#7a263a', '#1bb1e7'], ['paris', '#004170', '#da291c'], ['marseille', '#ffffff', '#2faee0'],
    ['lyon', '#ffffff', '#1c3f94'], ['monaco', '#e51b22', '#ffffff'], ['lille', '#e01e13', '#ffffff'], ['ajax', '#ffffff', '#d2122e'],
    ['psv', '#ed1c24', '#ffffff'], ['feyenoord', '#e30613', '#ffffff'], ['benfica', '#e3061a', '#ffffff'], ['porto', '#00428c', '#ffffff'],
    ['sporting', '#008057', '#ffffff'], ['galatasaray', '#a90432', '#fdb912'], ['fenerbah', '#fbd10e', '#003d82'], ['beşiktaş', '#000000', '#ffffff'],
    ['besiktas', '#000000', '#ffffff'], ['celtic', '#018749', '#ffffff'], ['rangers', '#1b458f', '#ffffff'], ['salzburg', '#ffffff', '#d0021b'],
    ['rapid', '#00843d', '#ffffff'], ['austria wien', '#5e2b7e', '#ffffff'], ['sturm', '#000000', '#ffffff'], ['basel', '#e30613', '#004b9b'],
    ['young boys', '#ffd200', '#000000'], ['brügge', '#0067b1', '#000000'], ['anderlecht', '#4b2a83', '#ffffff'], ['olympiakos', '#e21a23', '#ffffff'],
    ['panathinaikos', '#006633', '#ffffff'], ['slavia', '#e30613', '#ffffff'], ['sparta', '#a50034', '#ffffff']
];
const CLUB_COLOR_PALETTE = [
    ['#c8102e', '#ffffff'], ['#0b3d91', '#ffffff'], ['#fde100', '#000000'], ['#00843d', '#ffffff'], ['#ffffff', '#000000'], ['#6cace4', '#ffffff'],
    ['#7a263a', '#6cace4'], ['#f58220', '#000000'], ['#c8102e', '#000000'], ['#0b3d91', '#fde100'], ['#5e2b7e', '#ffffff'], ['#000000', '#ffffff']
];

function getClubColors(clubId) {
    if (String(clubId).startsWith('nat_')) return natColors(String(clubId).slice(4));   // Nationalmannschaft
    const club = GameState.clubs[clubId];
    if (club && Array.isArray(club.colors) && club.colors.length >= 2) return [club.colors[0], club.colors[1]];
    const name = (club ? club.name : getAnyClubName(clubId) || '').toLowerCase();
    const hit = CLUB_COLOR_HINTS.find(h => name.includes(h[0]));
    if (hit) return [hit[1], hit[2]];
    return CLUB_COLOR_PALETTE[hashString(String(clubId)) % CLUB_COLOR_PALETTE.length];
}

// ---------- Pokal-Formen ----------
// type: 'league' (Meisterschale) | 'national' (Pokal) | 'cl' (Henkelpokal) | 'el' (schlanker Pokal) | 'ecl' (Pokal mit Spirale)
function trophyShapeSvg(type, cx, cy, s, uid) {
    const silver = `url(#${uid}Silver)`, gold = `url(#${uid}Gold)`;
    if (type === 'league') {
        // Meisterschale: runde Schale, leicht schräg gehalten
        return `<g transform="translate(${cx},${cy}) rotate(-8)">
            <ellipse cx="0" cy="0" rx="${46 * s}" ry="${46 * s}" fill="${silver}" stroke="#8a8f96" stroke-width="2"/>
            <ellipse cx="0" cy="0" rx="${36 * s}" ry="${36 * s}" fill="none" stroke="#e7eaee" stroke-width="2"/>
            <ellipse cx="0" cy="0" rx="${18 * s}" ry="${18 * s}" fill="${gold}" stroke="#a0781c" stroke-width="1.5"/>
            ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${Math.cos(a) * 28 * s}" cy="${Math.sin(a) * 28 * s}" r="${2.4 * s}" fill="#d4af37"/>`; }).join('')}
        </g>`;
    }
    if (type === 'cl') {
        // großer Henkelpokal
        return `<g transform="translate(${cx},${cy})">
            <path d="M${-26 * s},${-40 * s} Q${-30 * s},${10 * s} 0,${22 * s} Q${30 * s},${10 * s} ${26 * s},${-40 * s} Z" fill="${silver}" stroke="#8a8f96" stroke-width="2"/>
            <path d="M${-26 * s},${-30 * s} C${-62 * s},${-40 * s} ${-64 * s},${18 * s} ${-12 * s},${12 * s}" fill="none" stroke="${silver}" stroke-width="${7 * s}"/>
            <path d="M${26 * s},${-30 * s} C${62 * s},${-40 * s} ${64 * s},${18 * s} ${12 * s},${12 * s}" fill="none" stroke="${silver}" stroke-width="${7 * s}"/>
            <rect x="${-7 * s}" y="${20 * s}" width="${14 * s}" height="${16 * s}" fill="${silver}"/>
            <rect x="${-20 * s}" y="${34 * s}" width="${40 * s}" height="${10 * s}" fill="${silver}" stroke="#8a8f96" stroke-width="1.5"/>
        </g>`;
    }
    if (type === 'el') {
        return `<g transform="translate(${cx},${cy})">
            <path d="M${-22 * s},${-46 * s} L${22 * s},${-46 * s} L${12 * s},${8 * s} Q0,${16 * s} ${-12 * s},${8 * s} Z" fill="${silver}" stroke="#8a8f96" stroke-width="2"/>
            <path d="M${-16 * s},${-30 * s} L${16 * s},${-30 * s}" stroke="#e7eaee" stroke-width="2"/>
            <rect x="${-6 * s}" y="${12 * s}" width="${12 * s}" height="${20 * s}" fill="${silver}"/>
            <rect x="${-18 * s}" y="${30 * s}" width="${36 * s}" height="${12 * s}" fill="#3a3f47"/>
        </g>`;
    }
    if (type === 'wm') {
        // WM-Pokal: goldene Spirale, die eine Weltkugel trägt
        return `<g transform="translate(${cx},${cy})">
            <circle cx="0" cy="${-30 * s}" r="${17 * s}" fill="${gold}" stroke="#9c7412" stroke-width="2"/>
            <path d="M${-15 * s},${-34 * s} Q0,${-26 * s} ${15 * s},${-34 * s} M${-11 * s},${-42 * s} Q0,${-36 * s} ${11 * s},${-42 * s} M${-4 * s},${-46 * s} Q${-9 * s},${-30 * s} ${-4 * s},${-14 * s}" fill="none" stroke="#9c7412" stroke-width="1.5"/>
            <path d="M${-16 * s},${-20 * s} Q${-22 * s},${2 * s} ${-9 * s},${18 * s} L${9 * s},${18 * s} Q${22 * s},${2 * s} ${16 * s},${-20 * s} Q0,${-8 * s} ${-16 * s},${-20 * s} Z" fill="${gold}" stroke="#9c7412" stroke-width="2"/>
            <rect x="${-14 * s}" y="${18 * s}" width="${28 * s}" height="${6 * s}" fill="#1e7b3c"/>
            <rect x="${-14 * s}" y="${24 * s}" width="${28 * s}" height="${4 * s}" fill="${gold}"/>
            <rect x="${-14 * s}" y="${28 * s}" width="${28 * s}" height="${6 * s}" fill="#1e7b3c"/>
        </g>`;
    }
    if (type === 'em') {
        // EM-Pokal: hoher, schlanker Silberpokal mit breitem Rand
        return `<g transform="translate(${cx},${cy})">
            <path d="M${-22 * s},${-50 * s} L${22 * s},${-50 * s} L${16 * s},${-40 * s} L${11 * s},${10 * s} L${-11 * s},${10 * s} L${-16 * s},${-40 * s} Z" fill="${silver}" stroke="#8a8f96" stroke-width="2"/>
            <path d="M${-14 * s},${-38 * s} L${14 * s},${-38 * s}" stroke="#ffffff" stroke-width="2"/>
            <path d="M${-16 * s},${-40 * s} C${-30 * s},${-36 * s} ${-28 * s},${-18 * s} ${-12 * s},${-14 * s} M${16 * s},${-40 * s} C${30 * s},${-36 * s} ${28 * s},${-18 * s} ${12 * s},${-14 * s}" fill="none" stroke="${silver}" stroke-width="${4 * s}"/>
            <rect x="${-15 * s}" y="${10 * s}" width="${30 * s}" height="${22 * s}" fill="${silver}" stroke="#8a8f96" stroke-width="1.5"/>
        </g>`;
    }
    if (type === 'ecl') {
        return `<g transform="translate(${cx},${cy})">
            <path d="M${-14 * s},${-48 * s} Q${-30 * s},${-10 * s} ${-6 * s},${18 * s} L${6 * s},${18 * s} Q${30 * s},${-10 * s} ${14 * s},${-48 * s} Z" fill="${silver}" stroke="#8a8f96" stroke-width="2"/>
            <path d="M${-12 * s},${-36 * s} Q0,${-26 * s} ${12 * s},${-36 * s} M${-16 * s},${-20 * s} Q0,${-10 * s} ${16 * s},${-20 * s} M${-12 * s},${-4 * s} Q0,${6 * s} ${12 * s},${-4 * s}" fill="none" stroke="#2bb673" stroke-width="2"/>
            <rect x="${-14 * s}" y="${18 * s}" width="${28 * s}" height="${16 * s}" fill="#2a2f36"/>
        </g>`;
    }
    // nationaler Pokal: goldener Pokal mit zwei Henkeln
    return `<g transform="translate(${cx},${cy})">
        <path d="M${-24 * s},${-42 * s} L${24 * s},${-42 * s} Q${26 * s},${4 * s} 0,${14 * s} Q${-26 * s},${4 * s} ${-24 * s},${-42 * s} Z" fill="${gold}" stroke="#a0781c" stroke-width="2"/>
        <path d="M${-24 * s},${-34 * s} C${-44 * s},${-34 * s} ${-44 * s},${-6 * s} ${-16 * s},${0}" fill="none" stroke="${gold}" stroke-width="${5 * s}"/>
        <path d="M${24 * s},${-34 * s} C${44 * s},${-34 * s} ${44 * s},${-6 * s} ${16 * s},${0}" fill="none" stroke="${gold}" stroke-width="${5 * s}"/>
        <rect x="${-6 * s}" y="${12 * s}" width="${12 * s}" height="${14 * s}" fill="${gold}"/>
        <rect x="${-18 * s}" y="${24 * s}" width="${36 * s}" height="${12 * s}" fill="#5a3d0c" stroke="#a0781c" stroke-width="1.5"/>
    </g>`;
}

let trophySvgCounter = 0;
// Spieler in Vereinsfarben, der den Pokal in die Höhe stemmt. Kein Wappen, nur Trikotfarben.
function buildTrophySvg(type, clubId, opts = {}) {
    const [c1, c2] = getClubColors(clubId);
    const uid = 'tr' + (++trophySvgCounter) + '_' + Math.floor(Math.random() * 1e6);   // eindeutig je Bild (sonst schwarze Flächen in Safari)
    const w = 320, h = 400;
    const skin = opts.skin || ['#f1c7a5', '#d9a47c', '#a8714c', '#7a4b2f'][hashString(String(clubId) + 'skin') % 4];
    const hair = ['#2b1d14', '#5a3a22', '#111111', '#c9a15a'][hashString(String(clubId) + 'hair') % 4];
    const striped = hashString(String(clubId) + 'kit') % 3 === 0;
    const small = opts.small;
    const confetti = small ? '' : Array.from({ length: 46 }, (_, i) => {
        const x = (hashString(uid + 'x' + i) % w), y = (hashString(uid + 'y' + i) % (h - 120));
        const col = [c1, c2, '#e5b822', '#ffffff'][i % 4];
        return `<rect x="${x}" y="${y}" width="6" height="11" fill="${col}" opacity="0.9" transform="rotate(${(hashString(uid + 'r' + i) % 90) - 45} ${x} ${y})"/>`;
    }).join('');
    return `
    <svg class="trophy-svg" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Spieler stemmt den Pokal">
        <defs>
            <linearGradient id="${uid}Silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#c9cfd6"/><stop offset="1" stop-color="#8a9099"/></linearGradient>
            <linearGradient id="${uid}Gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.5" stop-color="#e5b822"/><stop offset="1" stop-color="#9c7412"/></linearGradient>
            <radialGradient id="${uid}bg" cx="0.5" cy="0.25" r="0.9"><stop offset="0" stop-color="#3b5d8f"/><stop offset="0.55" stop-color="#14213a"/><stop offset="1" stop-color="#070b14"/></radialGradient>
            <linearGradient id="${uid}beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
            <pattern id="${uid}stripe" width="22" height="10" patternUnits="userSpaceOnUse"><rect width="11" height="10" fill="${c1}"/><rect x="11" width="11" height="10" fill="${c2}"/></pattern>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#${uid}bg)"/>
        ${small ? '' : `<polygon points="60,0 110,0 175,330 120,330" fill="url(#${uid}beam)"/><polygon points="210,0 260,0 200,330 145,330" fill="url(#${uid}beam)"/>`}
        <!-- Tribüne -->
        <rect x="0" y="300" width="${w}" height="100" fill="#0d1a10"/>
        ${small ? '' : Array.from({ length: 64 }, (_, i) => `<circle cx="${(i % 32) * 10 + 5}" cy="${306 + Math.floor(i / 32) * 9}" r="3.4" fill="${[c1, c2, '#2a3340'][i % 3]}" opacity="0.75"/>`).join('')}
        <rect x="0" y="326" width="${w}" height="74" fill="#246b35"/>
        <rect x="0" y="326" width="${w}" height="3" fill="#ffffff" opacity="0.5"/>
        ${confetti}
        <!-- Spieler -->
        <g transform="translate(160,0)">
            <!-- Beine & Stutzen -->
            <rect x="-26" y="292" width="20" height="56" fill="${skin}"/>
            <rect x="6" y="292" width="20" height="56" fill="${skin}"/>
            <rect x="-27" y="318" width="22" height="36" fill="${c1}"/><rect x="5" y="318" width="22" height="36" fill="${c1}"/>
            <rect x="-27" y="322" width="22" height="4" fill="${c2}"/><rect x="5" y="322" width="22" height="4" fill="${c2}"/>
            <path d="M-30,352 h26 v8 h-30 z" fill="#111"/><path d="M4,352 h26 l4,8 h-30 z" fill="#111"/>
            <!-- Hose -->
            <path d="M-34,250 h68 l4,46 h-32 l-4,-18 l-4,18 h-32 z" fill="${c2 === '#ffffff' && c1 === '#ffffff' ? '#0b3d91' : c2}" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>
            <!-- Arme nach oben -->
            <path d="M-36,166 C-62,140 -66,110 -58,84" stroke="${c1}" stroke-width="22" fill="none" stroke-linecap="round"/>
            <path d="M36,166 C62,140 66,110 58,84" stroke="${c1}" stroke-width="22" fill="none" stroke-linecap="round"/>
            <path d="M-58,90 L-54,62" stroke="${skin}" stroke-width="16" stroke-linecap="round"/>
            <path d="M58,90 L54,62" stroke="${skin}" stroke-width="16" stroke-linecap="round"/>
            <!-- Trikot (ohne Wappen) -->
            <path d="M-40,150 Q0,138 40,150 L44,256 Q0,264 -44,256 Z" fill="${striped ? `url(#${uid}stripe)` : c1}" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>
            <path d="M-14,144 Q0,156 14,144" fill="none" stroke="${c2}" stroke-width="5"/>
            ${striped ? '' : `<path d="M-40,150 L-44,256" stroke="${c2}" stroke-width="5"/><path d="M40,150 L44,256" stroke="${c2}" stroke-width="5"/>`}
            <text x="0" y="214" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="34" fill="${c2}" stroke="${c1 === c2 ? '#000' : 'none'}">${opts.number || 10}</text>
            <!-- Kopf -->
            <rect x="-9" y="124" width="18" height="18" fill="${skin}"/>
            <ellipse cx="0" cy="110" rx="22" ry="25" fill="${skin}"/>
            <path d="M-22,104 Q-20,80 0,82 Q22,80 22,104 Q14,92 0,94 Q-14,92 -22,104 Z" fill="${hair}"/>
            <path d="M-11,116 Q0,128 11,116" fill="none" stroke="#5a1f1f" stroke-width="3" stroke-linecap="round"/>
            <circle cx="-8" cy="106" r="2.4" fill="#222"/><circle cx="8" cy="106" r="2.4" fill="#222"/>
        </g>
        <!-- Pokal über dem Kopf -->
        ${trophyShapeSvg(type, 160, type === 'league' ? 48 : 46, type === 'league' ? 0.95 : 1.05, uid)}
        ${small ? '' : `<text x="160" y="388" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="15" fill="#ffffff">${opts.caption || ''}</text>`}
    </svg>`;
}

// ---------- Karriere ----------
function ensureCareerInitialized() {
    if (!GameState.career || !Array.isArray(GameState.career.stations)) {
        GameState.career = { stations: [], titles: [] };
    }
    const c = GameState.career;
    if (!Array.isArray(c.titles)) c.titles = [];
    const uid = GameState.activeClubId;
    const cur = c.stations[c.stations.length - 1];
    if (uid && (!cur || cur.clubId !== uid || cur.to)) {
        if (cur && !cur.to) cur.to = GameState.meta.season;
        const club = GameState.clubs[uid];
        c.stations.push({
            clubId: uid, club: club ? club.name : uid, league: club && GameState.leagues[club.leagueId] ? GameState.leagues[club.leagueId].name : '',
            from: GameState.meta.season, to: null, games: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, seasons: [], titles: []
        });
    }
    if (!Array.isArray(GameState.pendingCelebrations)) GameState.pendingCelebrations = [];
    return c;
}

function getCurrentStation() {
    const c = ensureCareerInitialized();
    return c.stations[c.stations.length - 1] || null;
}

function recordCareerMatch(gf, ga, won, draw) {
    const s = getCurrentStation();
    if (!s) return;
    s.games++;
    if (won) s.w++; else if (draw) s.d++; else s.l++;
    s.gf += gf || 0;
    s.ga += ga || 0;
}

// Titel eintragen + Feier vormerken. type: 'league' | 'national' | 'cl' | 'el' | 'ecl'
// who (optional): { clubId, club, captain } – z. B. für Titel mit der Nationalmannschaft
function recordCareerTitle(type, name, who = null) {
    const c = ensureCareerInitialized();
    const s = who ? null : getCurrentStation();
    const uid = who ? who.clubId : GameState.activeClubId;
    const entry = { type, name, season: GameState.meta.season, clubId: uid, club: who ? who.club : getAnyClubName(uid) };
    if (who && who.captain) entry.captain = who.captain;
    if (c.titles.some(t => t.type === type && t.season === entry.season && t.clubId === uid)) return;
    c.titles.push(entry);
    if (s) s.titles.push(entry);
    GameState.pendingCelebrations.push(entry);
}

function recordCareerSeason(rank, size, promoted, relegated, leagueName) {
    const s = getCurrentStation();
    if (!s) return;
    const league = leagueName || '';
    const cups = [];
    if (GameState.cups) Object.values(GameState.cups.comps).forEach(comp => {
        if (!comp.teams.includes(GameState.activeClubId)) return;
        cups.push(`${comp.icon} ${comp.short}: ${getUserCompStatus(comp).text.replace('Dabei: ', '').replace('🏆 ', '')}`);
    });
    s.seasons.push({ season: GameState.meta.season, league, rank, size, promoted, relegated, cups });
    if (promoted) {
        const c = ensureCareerInitialized();
        c.titles.push({ type: 'promo', name: `Aufstieg aus der ${league}`, season: GameState.meta.season, clubId: GameState.activeClubId, club: getAnyClubName(GameState.activeClubId) });
    }
}

// ---------- Titel-Feier (Overlay) ----------
const TITLE_TYPE_LABEL = { league: 'MEISTER!', national: 'POKALSIEGER!', cl: 'CHAMPIONS-LEAGUE-SIEGER!', el: 'EUROPA-LEAGUE-SIEGER!', ecl: 'CONFERENCE-LEAGUE-SIEGER!', em: 'EUROPAMEISTER!', wm: 'WELTMEISTER!' };

function showPendingCelebration() {
    if (!Array.isArray(GameState.pendingCelebrations) || GameState.pendingCelebrations.length === 0) return false;
    if (document.getElementById('trophy-overlay')) return true;
    const t = GameState.pendingCelebrations[0];
    const squad = getClubPlayers();
    const best = [...squad].sort((a, b) => (hasTrait(b, 'leader') - hasTrait(a, 'leader')) || (b.clubApps || 0) - (a.clubApps || 0) || b.rating - a.rating)[0];
    const capP = !String(t.clubId).startsWith('nat_') && typeof getCaptain === 'function' ? getCaptain() : null;      // v1.32: echter Kapitän
    const captain = t.captain ? { id: t.captain, name: t.captain } : (String(t.clubId).startsWith('nat_') ? null : (capP || best));
    const div = document.createElement('div');
    div.id = 'trophy-overlay';
    div.className = 'trophy-overlay';
    div.innerHTML = `
        <div class="trophy-card">
            <div class="trophy-kicker">🏆 ${TITLE_TYPE_LABEL[t.type] || 'TITEL!'}</div>
            ${buildTrophySvg(t.type, t.clubId, { caption: `${t.club} • ${t.season}`, number: captain ? (hashString(captain.id) % 23) + 1 : 10 })}
            <div class="trophy-title">${t.name}</div>
            <div class="trophy-sub">${captain ? `Kapitän ${captain.name} stemmt den Pokal in den Nachthimmel!` : 'Die Mannschaft feiert!'}</div>
            <button id="btn-trophy-close" type="button" class="bmh-btn gold-btn" style="width:100%; padding:10px; margin-top:8px;">🎉 WEITER FEIERN</button>
        </div>`;
    document.body.appendChild(div);
    SoundFX.ensureCrowd();
    if (!PackageAudio.play('chants',['title'],PackageAudio.context(null)) && !SoundFX.playBuf('roar', { gain: 1 })) SoundFX.playUi('on');
    setTimeout(() => SoundFX.playBuf('applause', { gain: 0.8 }), 2200);
    document.getElementById('btn-trophy-close').addEventListener('click', () => {
        GameState.pendingCelebrations.shift();
        saveGame();
        div.remove();
        setTimeout(showPendingCelebration, 150);
    });
    return true;
}

// ---------- Ansicht ----------

function buildCareerHtml() {
    const c = ensureCareerInitialized();
    const coach = ensureCoachInitialized();
    const profile = careerProfile(c);
    const expectation = ensureCareerSeasonExpectation();
    const tot = c.stations.reduce((a, s) => ({ g: a.g + s.games, w: a.w + s.w, d: a.d + s.d, l: a.l + s.l, gf: a.gf + s.gf, ga: a.ga + s.ga }), { g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
    const ppg = tot.g ? ((tot.w * 3 + tot.d) / tot.g).toFixed(2).replace('.', ',') : '–';
    const majors = c.titles.filter(t => t.type !== 'promo').length;
    const promos = c.titles.filter(t => t.type === 'promo').length;
    const stationHtml = [...c.stations].reverse().map(s => {
        const sp = s.games ? ((s.w * 3 + s.d) / s.games).toFixed(2).replace('.', ',') : '–';
        const [c1, c2] = getClubColors(s.clubId);
        return `
            <div class="career-station ${s.to ? '' : 'current'}">
                <div class="career-head">
                    <span class="career-kit" style="background:linear-gradient(90deg, ${c1} 0 50%, ${c2} 50% 100%);"></span>
                    <div style="flex:1; min-width:0;"><strong>${careerEscape(s.club)}</strong><br><span>${careerEscape(s.league)} • ${careerEscape(s.from)} – ${careerEscape(s.to || 'heute')}${s.departure ? ' • '+careerEscape(s.departure):''}</span></div>
                    ${s.to ? '' : '<span class="sponsor-tag">AKTUELL</span>'}
                </div>
                <div class="career-stats">
                    <span><strong>${s.games}</strong> Spiele</span><span>🟢 ${s.w}</span><span>⚪ ${s.d}</span><span>🔴 ${s.l}</span><span>⚽ ${s.gf}:${s.ga}</span><span>Ø ${sp} Pkt.</span>
                </div>
                ${s.titles.length ? `<div class="career-titles">${s.titles.map(t => `🏆 ${t.name} (${t.season})`).join('<br>')}</div>` : ''}
                ${s.seasons.length ? `
                    <table class="bmh-table finance-table" style="margin-top:4px;">
                        <tbody>${s.seasons.map(se => `<tr><td style="white-space:normal;"><strong>${se.season}</strong> • ${se.league}${se.cups && se.cups.length ? `<br><span style="font-size:0.58rem; color:#555;">${se.cups.join(' • ')}</span>` : ''}</td><td style="text-align:right; font-weight:bold; white-space:nowrap;">${se.rank}. Platz${se.promoted ? ' ⬆️' : ''}${se.relegated ? ' ⬇️' : ''}</td></tr>`).join('')}</tbody>
                    </table>` : '<p style="font-size:0.62rem; color:#555; margin-top:4px;">Erste Saison läuft – die Platzierung wird zum Saisonende eingetragen.</p>'}
            </div>`;
    }).join('');
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.84rem; color:var(--ic-green); margin-bottom:6px;">🎓 ${GameState.meta.managerName || 'Trainer'}</h3>
            <div class="kpi-grid">
                <div class="kpi-card"><span class="kpi-label">TRAINERRUF</span><span class="kpi-value">${profile.rep}/100</span><small>${profile.label}</small></div>
                <div class="kpi-card"><span class="kpi-label">BESTE SAISONPLATZIERUNG</span><span class="kpi-value">${profile.bestRank === null ? "–" : profile.bestRank + ". Platz"}</span></div>
                <div class="kpi-card"><span class="kpi-label">STATIONEN</span><span class="kpi-value">${c.stations.length}</span></div>
                <div class="kpi-card"><span class="kpi-label">TITEL / AUFSTIEGE</span><span class="kpi-value">🏆 ${majors} • ⬆️ ${promos}</span></div>
                <div class="kpi-card"><span class="kpi-label">PFLICHTSPIELE</span><span class="kpi-value">${tot.g} (${tot.w}-${tot.d}-${tot.l})</span></div>
                <div class="kpi-card"><span class="kpi-label">PUNKTE / SPIEL • TORE</span><span class="kpi-value">${ppg} • ${tot.gf}:${tot.ga}</span></div>
            </div>
            <p style="font-size:0.66rem; color:#333;">${expectation ? `Vorstandsziel: <strong>Platz ${expectation.rank} oder besser</strong> • ` : ""}Vertrag bis <strong>${coach.untilYear}</strong> • ${formatMoneyShort(coach.salary)}/J. • Präsidium ${getBoardMoodInfo().icon} ${Math.round(GameState.board.mood)}%</p>
        </div>
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:6px;">🧭 STATIONEN</h3>
            ${stationHtml}
        </div>
        ${buildNationalCareerHtml()}`;
}

function buildTitlesHtml() {
    const c = ensureCareerInitialized();
    const titles = c.titles.filter(t => t.type !== 'promo');
    const promos = c.titles.filter(t => t.type === 'promo');
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.84rem; color:var(--ic-green); margin-bottom:6px;">🏆 TROPHÄENSCHRANK (${titles.length})</h3>
            ${titles.length === 0 ? '<p style="font-size:0.72rem;">Noch kein Titel – Meisterschaft, Pokal und Europapokal warten! Bei jedem Titel gibt es eine Feier mit Pokalbild.</p>' : `
            <div class="trophy-grid">
                ${[...titles].reverse().map((t, i) => `
                    <button type="button" class="trophy-tile" data-tidx="${titles.length - 1 - i}">
                        ${buildTrophySvg(t.type, t.clubId, { small: true })}
                        <strong>${t.name}</strong><span>${t.club} • ${t.season}</span>
                    </button>`).join('')}
            </div>
            <p style="font-size:0.58rem; color:#555; margin-top:4px;">👆 Tippe auf einen Titel, um die Feier noch einmal zu sehen.</p>`}
        </div>
        ${promos.length ? `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">⬆️ AUFSTIEGE (${promos.length})</h3>
            <p style="font-size:0.70rem; line-height:1.5;">${promos.map(t => `⬆️ ${t.club}: ${t.name} (${t.season})`).join('<br>')}</p>
        </div>` : ''}`;
}

function renderTrainerView(viewport) {
    ensureCareerInitialized();
    let body;
    if (UI.trainerSubTab === 'titles') body = buildTitlesHtml();
    else if (UI.trainerSubTab === 'contract') body = buildCoachTabHtml();
    else if (UI.trainerSubTab === 'market') body = buildCareerMarketHtml();
    else if (UI.trainerSubTab === 'world') body = buildCareerWorldHtml();
    else body = buildCareerHtml();
    viewport.innerHTML = `
        <h2 class="section-title">Trainerkarriere <span>${escHtml(GameState.meta.managerName || '')}</span></h2>
        <div class="sub-tab-bar">
            <button type="button" class="sub-tab-btn ${UI.trainerSubTab === 'career' ? 'active' : ''}" data-trtab="career">🧭 KARRIERE</button>
            <button type="button" class="sub-tab-btn ${UI.trainerSubTab === 'titles' ? 'active' : ''}" data-trtab="titles">🏆 ERFOLGE</button>
            <button type="button" class="sub-tab-btn ${UI.trainerSubTab === 'contract' ? 'active' : ''}" data-trtab="contract">✍️ VERTRAG</button>
            <button type="button" class="sub-tab-btn ${UI.trainerSubTab === 'market' ? 'active' : ''}" data-trtab="market">💼 TRAINERBÖRSE</button>
            <button type="button" class="sub-tab-btn ${UI.trainerSubTab === 'world' ? 'active' : ''}" data-trtab="world">🗞️ FUSSBALLWELT</button>
        </div>
        ${body}`;
    const rerender = () => renderTrainerView(viewport);
    viewport.querySelectorAll('[data-trtab]').forEach(b => b.addEventListener('click', (e) => { UI.trainerSubTab = e.currentTarget.dataset.trtab; activeNegotiation = null; rerender(); }));
    viewport.querySelectorAll('.trophy-tile').forEach(b => b.addEventListener('click', (e) => {
        const titles = GameState.career.titles.filter(t => t.type !== 'promo');
        const t = titles[parseInt(e.currentTarget.dataset.tidx, 10)];
        if (!t) return;
        GameState.pendingCelebrations.unshift(t);
        showPendingCelebration();
    }));
    if (UI.trainerSubTab === 'contract') bindCoachTabEvents(viewport, rerender);
    if (UI.trainerSubTab === 'world') viewport.querySelectorAll('[data-board-meeting]').forEach(b=>b.addEventListener('click',()=>{if(startBoardMeeting(b.dataset.boardMeeting))rerender();}));
    if (UI.trainerSubTab === 'world') viewport.querySelectorAll('[data-team-choice]').forEach(b=>b.addEventListener('click',()=>{resolveCareerTeamDecision(b.dataset.teamChoice);rerender();}));
    if (UI.trainerSubTab === 'market') {
        const offers=getCareerContractOffers();
        viewport.querySelectorAll('.career-accept').forEach(b=>b.addEventListener('click',async ()=>{
            const offer=offers[Number(b.dataset.offer)];
            if (!offer || !confirm('Trainervertrag bei '+offer.name+' unterschreiben? Du verlässt deinen bisherigen Verein.')) return;
            b.disabled=true;
            const result=await acceptCareerOffer(offer.clubId);
            if(!result.ok){alert(result.error);rerender();return;}
            UI.selectedLeagueViewId=GameState.clubs[GameState.activeClubId].leagueId;
            UI.selectedFixtureMatchday=1;
            renderHeader();switchToView('calendar');
        }));
    }
}

// v1.44: Ruf und Trainerbörse aus der bestehenden Karriere ableiten.
// Keine neuen Pflichtfelder in alten Spielständen; keine Vereinswechsel in dieser Etappe.
function careerEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function careerProfile(career) {
    const stations = Array.isArray(career?.stations) ? career.stations : [];
    const titles = Array.isArray(career?.titles) ? career.titles : [];
    const sum = (key) => stations.reduce((s,x) => s + (Number.isFinite(x[key]) ? Math.max(0,x[key]) : 0), 0);
    const games = sum('games'), wins = sum('w'), draws = sum('d');
    const seasons = stations.flatMap(x => Array.isArray(x.seasons) ? x.seasons : []);
    const completed = seasons.filter(s => Number.isFinite(s.rank) && Number.isFinite(s.size) && s.size > 1 && s.rank >= 1 && s.rank <= s.size);
    // Letzte fünf Saisonplatzierungen; bei wenigen Spielen keine zufälligen Rufsprünge.
    const recent = completed.slice(-5);
    const placing = recent.length ? recent.reduce((s,x) => s + (1 - (x.rank-1)/(x.size-1)),0)/recent.length : 0.5;
    const ppg = games ? Math.max(0,Math.min(3,(wins*3+draws)/games)) : 0;
    const performance = (ppg-1.4)*12*Math.min(1,games/34);
    const achievements = Math.min(20, titles.filter(t=>t.type!=='promo').length*4 + seasons.filter(s=>s.promoted).length*3);
    const setbacks = Math.min(15, recent.filter(s=>s.relegated).length*5);
    const rep = Math.round(Math.max(0,Math.min(100, 40 + Math.min(12,completed.length*2) + performance + (placing-.5)*18 + achievements - setbacks)));
    const label = rep>=80?'International renommiert':rep>=65?'Etablierter Erfolgstrainer':rep>=50?'Aufstrebender Trainer':rep>=35?'Trainer im Aufbau':'Unter Druck';
    return {rep,label,games,wins,draws,ppg,seasons:completed.length,bestRank:completed.length?Math.min(...completed.map(s=>s.rank)):null,clubs:new Set(stations.map(s=>s.clubId).filter(Boolean)).size,goals:sum('gf'),against:sum('ga')};
}

function getCareerMarketCandidates(profile = careerProfile(ensureCareerInitialized()), sameCountry = false) {
    const own = GameState.clubs[GameState.activeClubId];
    if (!own || GameState.natCtx) return [];
    const ownTier = GameState.leagues[own.leagueId]?.tier || 1;
    const strength = getClubTop11Strength(own.id);
    const country = getLeagueCountry(own.leagueId);
    const season = GameState.meta.season;
    const candidates = [];
    for (const club of Object.values(GameState.clubs)) {
        if (club.id===own.id || club.reserve || !GameState.leagues[club.leagueId] || String(club.id).startsWith('NAT_')) continue;
        if (sameCountry && getLeagueCountry(club.leagueId)!==country) continue;
        if (typeof isPlayableCountry === 'function' && !isPlayableCountry(getLeagueCountry(club.leagueId))) continue;
        const tier = GameState.leagues[club.leagueId].tier || 1;
        const rating = getClubTop11Strength(club.id);
        if (!Number.isFinite(rating) || rating <= 0) continue;
        const gap = rating - strength;
        if (tier < ownTier-1 || gap > (profile.rep>=65?1.1:0.45)) continue;
        if (tier < ownTier && profile.rep<50) continue;
        const order = GameState.prevStandings?.[club.leagueId] || [];
        const rank = order.indexOf(club.id);
        const pressure = rank>=0 && order.length>1 ? rank/(order.length-1) : .5;
        const local = getLeagueCountry(club.leagueId)===country;
        if(!local && (profile.rep < 62 || profile.seasons < 2) && (profile.rep < 71 || profile.seasons < 1)) continue;
        const leagueGap=getLeagueReputation(club.leagueId)-getLeagueReputation(own.leagueId);
        if(!local && (leagueGap < -14 || profile.rep < getClubReputation(club.id)-8)) continue;
        const variation = (hashSeed32(season+':market:'+club.id)%100)/100;
        const score = Math.round(Math.max(0,Math.min(100, 34+profile.rep*.45+pressure*12-gap*12+(local?7:Math.max(-5,Math.min(7,leagueGap*.24)))+variation*6+Math.max(-5,Math.min(5,(profile.rep-getClubReputation(club.id))*.12)))));
        if (score<48) continue;
        candidates.push({clubId:club.id,name:club.name,league:GameState.leagues[club.leagueId].name,foreign:!local,score,reason:!local?'Internationales Angebot nach sportlichen Erfolgen':pressure>.7?'Sportlicher Neustart denkbar':gap>.2?'Ambitionierter nächster Schritt':'Passendes sportliches Profil'});
    }
    candidates.sort((a,b)=>b.score-a.score || String(a.clubId).localeCompare(String(b.clubId)));
    if(sameCountry) return candidates.slice(0,6);
    const foreign=candidates.filter(c=>c.foreign).slice(0,2);
    return [...candidates.filter(c=>!c.foreign).slice(0,6-foreign.length),...foreign];
}

// Club-specific state is archived rather than carried to a new employer.
// Existing save format serializes all GameState fields, so no migration is required.
const CAREER_CLUB_FIELDS = ['finance','fans','seasonEvents','board','coach','training','preseason','winterBreak',
    'lastBreakReport','lastMatchReport','lastSeasonDevelopmentReport','matchReports','transferOffers','staff','staffOffers',
    'staffOffersSeason','negoBlocks','tactics','youthAcademy','sponsors','stadiumProject','captain','chemistry',
    'scouting','nlz','credit','boardBudget','agenda','playerCommits','inbox'];
const CAREER_CLUB_META = ['welcomedClubId','lastSeasonTitles','lastSeasonTitlesSeason','lastDayRun','finStatus',
    'finLastWeekly','lastStaffApplicantMsg','pendingYouthExtra','worldNewsLast','worldRumorLast','worldTeamLast','worldCoachRumorLast'];

function careerSwitchBlockReason() {
    const s = GameState;
    if (s.natCtx || (typeof liveMatchState !== 'undefined' && liveMatchState)) return 'Beende zuerst das laufende Spiel.';
    if (s.meta.phase !== 'preseason' || (s.meta.preseasonWeek || 1) !== 1) return 'Vereinswechsel sind zum Beginn der Sommervorbereitung möglich.';
    if (s.career?.lastSwitchSeason === s.meta.season) return 'Du hast in dieser Saison bereits einen neuen Vertrag unterschrieben.';
    if (!careerProfile(s.career).seasons) return 'Der erste Trainerwechsel ist nach einer abgeschlossenen Saison möglich.';
    if ((s.preseason?.weeks || []).some(w=>w.booking || w.completed) || (s.preseason?.camps || []).length) return 'Zuerst gebuchte Vorbereitungstermine stornieren.';
    if ((s.agenda || []).some(a=>!a.done)) return 'Zuerst offene Termine im Kalender abschließen oder stornieren.';
    if ((s.scouting?.jobs || []).length) return 'Zuerst offene Scoutingaufträge abschließen.';
    if (s.credit?.active || s.stadiumProject || s.nlz?.build) return 'Ein laufender Kredit oder Ausbau muss zunächst abgeschlossen sein.';
    if ((s.pendingTransfers || []).length || (s.players || []).some(p=>p.loanFrom && (p.clubId===s.activeClubId || p.loanFrom===s.activeClubId))) return 'Zuerst vereinbarte Transfers und Leihen abschließen.';
    if ((s.pendingCelebrations || []).length) return 'Zuerst die ausstehenden Titelfeiern ansehen.';
    if (s.cups?.season !== s.meta.season) return 'Der Pokalspielplan muss zuerst initialisiert werden.';
    if ((s.catchUps || []).length || Object.values(s.schedule || {}).some(l=>(l.matchdays || []).some(m=>m.played))) return 'Der Spielbetrieb der neuen Saison hat bereits begonnen.';
    if (Object.values(s.cups?.comps || {}).some(c=>(c.rounds || []).some(r=>(r.matches || []).some(m=>m.played)))) return 'Der Pokalspielbetrieb hat bereits begonnen.';
    return '';
}

function getCareerContractOffers() {
    return withClubIndex(getCareerContractOffersInner);
}
function getCareerContractOffersInner() {
    const own = GameState.clubs[GameState.activeClubId];
    if (!own || GameState.natCtx) return [];
    const profile = careerProfile(ensureCareerInitialized());
    const country = getLeagueCountry(own.leagueId);
    const options = getCareerMarketCandidates(profile);
    const dismissed = GameState.career?.dismissal?.clubId === own.id;
    if (dismissed && !options.length) {
        Object.values(GameState.clubs).filter(c=>c.id!==own.id && !c.reserve && GameState.leagues[c.leagueId] &&
            getLeagueCountry(c.leagueId)===country && getClubPlayers(c.id).length>=11)
            .sort((a,b)=>getClubTop11Strength(a.id)-getClubTop11Strength(b.id)).slice(0,3).forEach(c=>{
                options.push({clubId:c.id,name:c.name,league:GameState.leagues[c.leagueId].name,score:48,reason:'Neustart nach Vertragsende'});
            });
    }
    return options.filter(x=>getClubPlayers(x.clubId).length>=11).map(x=>{
        const club=GameState.clubs[x.clubId], tier=GameState.leagues[club.leagueId]?.tier || 1;
        const avg=getClubAverageRating(club.id);
        const base=tier===1?900000:tier===2?280000:90000;
        const salary=Math.max(10000,Math.round(base*Math.max(.5,Math.min(3,Math.pow(avg/7,5)))*(0.85+profile.rep/500)/10000)*10000);
        const ordered=Object.values(GameState.clubs).filter(c=>c.leagueId===club.leagueId)
            .sort((a,b)=>getClubTop11Strength(b.id)-getClubTop11Strength(a.id)||String(a.id).localeCompare(String(b.id)));
        const expected=Math.max(1,ordered.findIndex(c=>c.id===club.id)+1);
        const frac=expected/Math.max(1,ordered.length);
        const goal=frac<=.2?'top':frac<=.4?'upper':frac<=.65?'mid':'none';
        return {...x,salary,years:x.score>=68?2:1,goal,expected,season:GameState.meta.season};
    });
}

function buildCareerMarketHtml() {
    const p = careerProfile(ensureCareerInitialized());
    const offers = getCareerContractOffers();
    const block = careerSwitchBlockReason();
    const notice=GameState.career.dismissal?.clubId===GameState.activeClubId
        ? '<p><strong>⚠️ Dein Präsidium plant einen Trainerwechsel.</strong> Nutze die Trainerbörse für einen Neustart.</p>' : '';
    return '<div class="bmh-box"><h3>TRAINERBÖRSE • '+p.rep+'/100</h3><p>'+p.label+'</p>'+notice+
        '<p style="font-size:0.7rem">'+careerEscape(block || 'Du kannst jetzt einen neuen Trainervertrag unterschreiben. Deine bisherige Karriere bleibt erhalten.')+'</p>'+
        '<p style="font-size:0.65rem">Internationale Angebote folgen auf nachgewiesene sportliche Erfolge. Ein Wechsel ist einmal je Saison zum Vorbereitungsbeginn möglich.</p></div>'+
        (offers.length?offers.map((x,j)=>'<div class="bmh-box"><strong>'+careerEscape(x.name)+'</strong><br><span>'+careerEscape(x.league)+' • Profil '+x.score+'/100</span><br><small>'+x.reason+'</small>'+
            '<p>'+careerEscape(formatMoneyShort(x.salary))+'/J. • '+x.years+' Jahr(e) • '+careerEscape(COACH_GOALS[x.goal].label)+'</p>'+
            '<button type="button" class="bmh-btn career-accept" data-offer="'+j+'" '+(block?'disabled':'')+'>VERTRAG ANNEHMEN</button></div>').join(''):'<div class="bmh-box">Aktuell keine passenden Vereine.</div>');
}

let careerSwitchRunning=false;
async function acceptCareerOffer(clubId) {
    if (careerSwitchRunning) return {ok:false,error:'Ein Wechsel wird bereits verarbeitet.'};
    const block=careerSwitchBlockReason();
    if (block) return {ok:false,error:block};
    const offer=getCareerContractOffers().find(x=>x.clubId===clubId);
    if (!offer) return {ok:false,error:'Das Angebot ist nicht mehr verfügbar.'};
    if (typeof getActiveSlotId==='function' && !getActiveSlotId()) return {ok:false,error:'Kein aktiver Spielstand.'};
    careerSwitchRunning=true;
    const original=GameState;
    const body=typeof document!=='undefined'?document.body:null;
    const wasInert=body?.inert;
    if(body) body.inert=true;
    try {
        // A confirmed save of the existing club is required before modifying the working copy.
        if (typeof saveGameNow==='function' && !(await saveGameNow())) throw Error('Sichern des bisherigen Spielstands fehlgeschlagen.');
        GameState=JSON.parse(JSON.stringify(original));
        const gs=GameState, old=gs.activeClubId, season=gs.meta.season;
        const c=ensureCareerInitialized();
        if (!c.clubArchives || typeof c.clubArchives!=='object') c.clubArchives={};
        const archive={season,clubId:old};
        CAREER_CLUB_FIELDS.forEach(k=>{if(gs[k]!==undefined)archive[k]=gs[k];});
        c.clubArchives[old]=archive;
        const oldStation=getCurrentStation();
        if (oldStation) {oldStation.to=season;oldStation.departure=c.dismissal?.clubId===old?'Vertragsende / Präsidium':'Vereinswechsel';}
        const returning=c.clubArchives[clubId];
        // Restore durable club assets only; expired contracts and past-season balances are not resurrected.
        CAREER_CLUB_FIELDS.forEach(k=>{gs[k]=null;});
        gs.activeClubId=clubId;
        gs.finance=null;gs.staff={};gs.staffOffers=[];gs.negoBlocks={};gs.inbox=[];gs.agenda=[];
        gs.transferOffers=[];gs.matchReports=[];gs.playerCommits={};
        gs.tactics={formation:'4-4-2',mentality:'normal',aggression:'normal',lineup:[],bench:[]};
        gs.youthAcademy={clubId,players:[]};
        gs.sponsors={clubId,main:null,boards:null,kit:null,naming:null,offersMain:[],offersBoards:[],offersKit:[],offersNaming:[]};
        gs.board={mood:65,log:[]};
        gs.coach={salary:offer.salary,untilYear:getCurrentSeasonEndYear()+offer.years-1,goal:offer.goal,signedSeason:season,reminded:false};
        if (returning) {
            const year=getCurrentSeasonEndYear();
            if (returning.nlz) gs.nlz={...returning.nlz,clubId,build:null,lastMonth:null};
            for (const [k,v] of Object.entries(returning.staff || {})) if(v && v.untilYear>=year) gs.staff[k]=v;
            for (const k of ['main','boards','kit','naming']) if(returning.sponsors?.[k]?.untilYear>=year) gs.sponsors[k]=returning.sponsors[k];
            // Retain youth prospects while aging them over elapsed seasons.
            const years=Math.max(0,parseInt(season)-parseInt(returning.season));
            if (returning.youthAcademy?.players) gs.youthAcademy.players=returning.youthAcademy.players.map(p=>({...p,age:(p.age||17)+years})).filter(p=>p.age<=19);
        }
        CAREER_CLUB_META.forEach(k=>delete gs.meta[k]);
        c.lastSwitchSeason=season;c.dismissal=null;c.worldDecision=null;c.expectation=null;
        // Keep the existing cup qualification, draws and already awarded entry premiums.
        // A coaching change must not redraw the world or pay participation money twice.
        if (gs.cups?.season !== season) throw Error('Der Pokalspielplan ist noch nicht initialisiert.');
        const oldLeague=gs.clubs[old].leagueId, newLeague=gs.clubs[clubId].leagueId;
        const foreign=getLeagueCountry(oldLeague)!==getLeagueCountry(newLeague);
        if (oldLeague !== newLeague) rescheduleCareerCupCalendar();
        if (foreign) replaceCareerDomesticCup(getLeagueCountry(newLeague));
        ensureCareerInitialized();
        ensureFinanceLedger();
        initGameWorld();
        if (foreign && gs.cups.comps.national?.teams.includes(clubId)) {
            bookMoney('prizes',NATIONAL_CUP_PRIZES[0],clubId,`domestic-entry:${season}`);
        }
        const ledger=ensureFinanceLedger();
        const balance=gs.clubs[clubId].budget;
        const booked=Object.values(ledger.items || {}).reduce((sum,v)=>sum+v,0);
        if (ledger.openingBalance + booked !== balance) throw Error('Finanzbuchhaltung des neuen Vereins ist nicht ausgeglichen.');
        addInbox('🤝','Trainervertrag unterschrieben','Du übernimmst '+gs.clubs[clubId].name+'. Deine bisherige Karriere bleibt erhalten.','board');
        if (!(await saveGameNow())) throw Error('Der neue Vertrag konnte nicht gespeichert werden.');
        return {ok:true,clubId};
    } catch (e) {
        GameState=original;
        // Cancel any deferred save from initializers and restore the old committed state.
        try { await saveGameNow(); } catch (_) {}
        console.error('Trainerwechsel abgebrochen:',e);
        return {ok:false,error:String(e.message||e)};
    } finally {if(body) body.inert=Boolean(wasInert);careerSwitchRunning=false;}
}


// Save a season-opening board expectation so promotion does not retroactively alter the target.
function ensureCareerSeasonExpectation() {
    const club=GameState.clubs[GameState.activeClubId];
    if(!club || GameState.natCtx)return null;
    const c=ensureCareerInitialized(), existing=c.expectation;
    if(existing?.season===GameState.meta.season && existing.clubId===club.id)return existing;
    const ranked=withClubIndex(()=>Object.values(GameState.clubs).filter(x=>x.leagueId===club.leagueId)
        .map(x=>({id:x.id,rating:getClubTop11Strength(x.id)}))
        .sort((a,b)=>b.rating-a.rating||String(a.id).localeCompare(String(b.id))));
    const expected=Math.max(1,ranked.findIndex(x=>x.id===club.id)+1);
    const mood=GameState.board?.mood??70;
    const rank=Math.min(ranked.length||1,Math.max(1,expected+(mood>=85?-1:mood<35?1:0)));
    c.expectation={season:GameState.meta.season,clubId:club.id,leagueId:club.leagueId,rank,size:ranked.length};
    return c.expectation;
}
