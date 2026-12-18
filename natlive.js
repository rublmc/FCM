// ==========================================
// FC MANAGER 27 - MODUL: LÄNDERSPIELE IM LIVE-TICKER (v1.29)
// Als Nationaltrainer spielst du die Spiele deiner Nationalmannschaft im GLEICHEN Live-Ticker wie die
// Ligaspiele – mit allen Funktionen (Ansprache, Konferenz, Taktik & Wechsel, Noten, Gegner, Elfmeter …).
//
// So funktioniert es („Nationalmannschafts-Modus“):
// • Vor dem Spiel wird vorübergehend auf die Nationalmannschaft umgeschaltet: Sie bekommt einen eigenen
//   Vereinseintrag (NAT_DE …), ihren Kader (nominierte Spieler) und ihre eigene Taktik (GameState.intl.tactics).
//   Die normale TAKTIK-Ansicht dient als Aufstellung – genau wie vor einem Ligaspiel.
// • Der Live-Ticker läuft im Modus 'intl'. Nach dem Abpfiff wird das Ergebnis verbucht (Weltrangliste, Quali,
//   Turnier, Länderspiel-Noten, Positionen lernen) und wieder auf deinen Verein zurückgeschaltet.
// • Gespeichert wird immer der echte Vereinsstand (siehe natSaveView in engine.js). Wird die App während
//   eines Länderspiels geschlossen, bleibt das Spiel einfach offen und startet beim nächsten ▶ WEITER neu.
// Spiele aus Länderspielpausen liegen in GameState.intl.liveQueue, Turnierspiele startest du unter
// 🌍 NATIONALTEAM → EM/WM. Muss NACH intl.js geladen werden.
// ==========================================
const NAT_LEAGUE_KEY = '__NAT';

function natPid(code) { return 'NAT_' + code; }
function isNatPid(id) { return typeof id === 'string' && id.startsWith('NAT_'); }
function natCodeOfPid(id) { return String(id).slice(4); }
function natCtxActive() { return Boolean(GameState.natCtx); }

// ---------- Umleitungen während des Nationalmannschafts-Modus ----------
// (tactics.js wird erst nach diesem Modul geladen – daher beim ersten Umschalten installieren)
let natOverridesInstalled = false;
function installNatOverrides() {
    if (natOverridesInstalled) return;
    natOverridesInstalled = true;
    const origGetClubPlayers = getClubPlayers;
    getClubPlayers = function (clubId = GameState.activeClubId) {
        if (GameState.natCtx && isNatPid(clubId)) return natCtxSquad(clubId);
        return origGetClubPlayers(clubId);
    };
    // Sperren aus dem Verein gelten nicht für die Nationalmannschaft (Verletzungen schon)
    const origSusp = isPlayerSuspended;
    isPlayerSuspended = function (p) {
        if (GameState.natCtx) return false;
        return origSusp(p);
    };
}

function natCtxSquad(pid) {
    const c = GameState.natCtx;
    const ids = (c && c.squads[natCodeOfPid(pid)]) || [];
    const out = [];
    ids.forEach(id => { const p = natPlayerById(id); if (p) out.push(p); });
    return out;
}

// ---------- Warteschlange (Länderspielpausen) ----------
function natLiveQueue() {
    const t = GameState.intl;
    if (!t) return [];
    if (!Array.isArray(t.liveQueue)) t.liveQueue = [];
    return t.liveQueue;
}
function natLiveHasPending() {
    const t = GameState.intl;
    if (!t) return false;
    const q = natLiveQueue();
    if (!q.length) return false;
    if (!t.user || q.some(e => e.h !== t.user.nat && e.a !== t.user.nat)) { natLiveResolveQueue(); return natLiveQueue().length > 0; }
    return true;
}
function natLivePendingLabel() {
    const q = natLiveQueue();
    return q.length ? `${natName(q[0].h)} – ${natName(q[0].a)}` : '';
}
function natApplyWindowResult(entry, r) {
    const t = GameState.intl;
    r.d = entry.d;
    r.c = entry.c;
    if (entry.c === 'Q' && t.quali) {
        t.quali.groups.forEach(g => g.m.forEach(m => { if (m[0] === entry.h && m[1] === entry.a && m[4] === entry.wi * 2 + entry.k) { m[2] = r.hg; m[3] = r.ag; } }));
    }
    delete r.et;
    t.results.push(r);
    t.liveQueue = natLiveQueue().filter(e => e.id !== entry.id);
    natCheckQualiComplete(false);
}
function natLiveResolveQueue() {
    [...natLiveQueue()].forEach(e => {
        const r = natPlayMatch(e.h, e.a, { squads: e.squads, homeAdv: true, effects: true, date:e.d, resultId:`window:${e.id.replace(/^nl_/, '')}`, k: e.kf || 25 });
        natApplyWindowResult(e, r);
    });
}
function natLiveResultToRes(lr) {
    const conv = (list) => (list || []).map(x => ({ p: natPlayerById(x.id), mins: x.mins })).filter(x => x.p);
    return { hg: lr.hg, ag: lr.ag, et: lr.et, pens: lr.pens, ps: lr.ps || null, scorers: lr.scorers, appsH: conv(lr.appsH), appsA: conv(lr.appsA) };
}

// ---------- Umschalten auf die Nationalmannschaft ----------
function natDefaultTactics(real) {
    const t = JSON.parse(JSON.stringify(real || {}));
    t.lineup = new Array(11).fill(null);
    t.bench = new Array(DEFAULT_BENCH_SIZE).fill(null);
    t.formation = (GameState.intl.userFormation && FORMATIONS[GameState.intl.userFormation]) ? GameState.intl.userFormation : '4-4-2';
    t.mentality = 'normal';
    t.aggression = 'normal';
    t.customCoords = null;
    for (const key of ['instructions','roles','presets','philosophy','pressing']) delete t[key];
    Object.keys(t).forEach(k => { if (/taker|captain|penalty|corner|freekick/i.test(k)) delete t[k]; });
    return t;
}

// cfg: { kind:'window'|'tour', entryId, stage, h, a, date, label, short, squads:{code:[ids]}, neutral, knockout, final, others:[[h,a]] }
function natCtxEnter(cfg) {
    if (GameState.natCtx || liveMatchState) return false;
    installNatOverrides();
    const t = GameState.intl;
    if (!t || !t.user) return false;
    const me = t.user.nat;
    const realClubId = GameState.activeClubId;
    const real = GameState.clubs[realClubId];
    const codes = new Set([cfg.h, cfg.a]);
    (cfg.others || []).forEach(([x, y]) => { codes.add(x); codes.add(y); });
    const squads = {};
    codes.forEach(c => {
        const given = cfg.squads && cfg.squads[c];
        squads[c] = (given && given.length) ? [...given] : (c === me ? natUserSquadValid(23).ids : autoNatSquad(c, 23));
    });
    GameState.natCtx = { ...cfg, me, realClubId, realTactics: GameState.tactics, squads, codes: [...codes] };
    codes.forEach(c => {
        GameState.clubs[natPid(c)] = {
            id: natPid(c), name: natName(c), leagueId: NAT_LEAGUE_KEY, isNational: true, nat: c,
            budget: c === me && real ? real.budget : 0,
            stadium: { name: `Nationalstadion ${natName(c)}`, capacity: 60000, roof: true, heating: true }
        };
        // Spieler aus nicht geladenen Ligen (Auslandsprofis & Heimatliga) für die Dauer des Spiels einbinden
        getVirtualNatPlayers(c).forEach(v => {
            if (squads[c].includes(v.id) && !GameState.players.includes(v)) { v.clubId = 'NATV'; GameState.players.push(v); }
        });
    });
    if (!t.tactics || !Array.isArray(t.tactics.lineup)) t.tactics = natDefaultTactics(GameState.tactics);
    GameState.tactics = t.tactics;
    GameState.activeClubId = natPid(me);
    natIndex(true);
    // Aufstellung prüfen: Spieler, die nicht im Kader sind, fliegen raus; leere Elf -> beste Elf
    const ids = new Set(squads[me]);
    GameState.tactics.lineup = GameState.tactics.lineup.map(id => (id && ids.has(id) ? id : null));
    GameState.tactics.bench = (GameState.tactics.bench || []).map(id => (id && ids.has(id) ? id : null));
    while (GameState.tactics.bench.length < DEFAULT_BENCH_SIZE) GameState.tactics.bench.push(null);
    ensureValidSquadAssignment();
    if (GameState.tactics.lineup.filter(Boolean).length < 11) autoPickBestLineup(false);
    UI.selectedSwapSource = null;
    renderHeader();
    switchToView('tactics');
    setStatus(`🌍 Länderspiel ${natName(cfg.h)} – ${natName(cfg.a)}: Stelle deine Elf auf und pfeife an.`);
    return true;
}

function natCtxExit() {
    const c = GameState.natCtx;
    if (!c) return;
    if (GameState.intl && GameState.tactics && GameState.activeClubId && isNatPid(GameState.activeClubId)) {
        GameState.intl.tactics = GameState.tactics;
        if (FORMATIONS[GameState.tactics.formation]) GameState.intl.userFormation = GameState.tactics.formation;
    }
    GameState.tactics = c.realTactics;
    GameState.activeClubId = c.realClubId;
    Object.keys(GameState.clubs).forEach(id => { if (isNatPid(id)) delete GameState.clubs[id]; });
    GameState.players = GameState.players.filter(p => !p.virtual);
    GameState.natCtx = null;
    natIndex(true);
    UI.selectedSwapSource = null;
}

// Banner über der Taktik-Ansicht
function natCtxDecorateTactics(viewport) {
    const c = GameState.natCtx;
    if (!c) return;
    const opp = c.h === c.me ? c.a : c.h;
    const oppLu = getAiLineup(natPid(opp));
    const ls = getLineupStatus();
    const html = `
        <div class="natctx-banner">
            <div class="natctx-head">
                <span>${natFlagSvg(c.h, 12)} <strong>${natName(c.h)}</strong> – <strong>${natName(c.a)}</strong> ${natFlagSvg(c.a, 12)}</span>
                <button type="button" id="btn-natctx-back" class="bmh-btn danger small-btn" style="padding:2px 7px;">✕ ZURÜCK</button>
            </div>
            <p>🌍 ${escHtml(c.label)} • ${formatGameDate(c.date, true)}${c.neutral ? ' • neutraler Ort' : (c.h === c.me ? ' • 🏟️ Heimspiel' : ' • 🚌 Auswärtsspiel')}${c.knockout ? ' • K.-o.-Spiel' : ''}</p>
            <p>${natName(opp)} spielt voraussichtlich im <strong>${oppLu.formation}</strong>. Kader: ${c.squads[c.me].length} Spieler • Startelf ${ls.onPitch}/${ls.required}${ls.ok ? ' ✅' : ' ⚠️'}</p>
            <div style="display:flex; gap:6px; margin-top:5px;">
                <button type="button" id="btn-natctx-kickoff" class="bmh-btn primary" style="flex:2;">▶ ANPFIFF (LIVE-TICKER)</button>
                <button type="button" id="btn-natctx-sim" class="bmh-btn small-btn" style="flex:1;">⏩ NUR ERGEBNIS</button>
            </div>
        </div>`;
    viewport.insertAdjacentHTML('afterbegin', html);
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('btn-natctx-kickoff', natCtxKickoff);
    on('btn-natctx-sim', natCtxSimulate);
    on('btn-natctx-back', () => {
        natCtxExit();
        renderHeader();
        switchToView('intl');
        setStatus('🌍 Das Länderspiel wartet weiter – ▶ WEITER startet es wieder.');
    });
}

function natCtxKickoff() {
    const c = GameState.natCtx;
    if (!c || liveMatchState) return;
    if (!checkLineupBeforeKickoff()) return;
    GameState.intl.userFormation = FORMATIONS[GameState.tactics.formation] ? GameState.tactics.formation : GameState.intl.userFormation;
    startLiveSession({
        mode: 'intl', date: c.date, homeId: natPid(c.h), awayId: natPid(c.a), neutral: Boolean(c.neutral),
        knockout: Boolean(c.knockout), final: Boolean(c.final), label: `🌍 ${c.label}`, short: c.short || 'LÄNDERSP.',
        others: (c.others || []).map(([x, y]) => ({ homeId: natPid(x), awayId: natPid(y), neutral: Boolean(c.neutral) }))
    });
}

// Ohne Live-Ticker berechnen
function natCtxSimulate() {
    const c = GameState.natCtx;
    if (!c || liveMatchState) return;
    if (!confirm('Das Spiel ohne Live-Ticker berechnen? Gespielt wird mit deiner Aufstellung.')) return;
    natCtxExit();
    if (c.kind === 'window') {
        const entry = natLiveQueue().find(e => e.id === c.entryId);
        if (entry) {
            const r = natPlayMatch(entry.h, entry.a, { squads: entry.squads, homeAdv: true, effects: true, date:entry.d, resultId:`window:${entry.id.replace(/^nl_/, '')}`, k: entry.kf || 25 });
            natApplyWindowResult(entry, r);
            addInbox('🌍', `Länderspiel: ${natName(r.h)} ${r.hg}:${r.ag} ${natName(r.a)}`, natResultLine(r), 'league', entry.d);
        }
        UI.intlSubTab = 'games';
    } else {
        const res = natPlayTourStage(false);
        res.label = NAT_STAGE_LABEL[c.stage];
        intlLastStageResults = res;
        UI.intlSubTab = 'tour';
    }
    natAfterMatchNavigation();
}

function natAfterMatchNavigation() {
    saveGame();
    renderHeader();
    if (natLiveHasPending()) { natLiveOpenNext(); return; }
    switchToView('intl');
    showPendingCelebration();
}

// ---------- Start ----------
function natLiveOpenNext() {
    const q = natLiveQueue();
    if (!q.length) return false;
    const e = q[0];
    return natCtxEnter({ kind: 'window', entryId: e.id, h: e.h, a: e.a, date: e.d, label: e.comp, short: e.c === 'Q' ? 'QUALI' : 'TESTSPIEL', squads: e.squads, neutral: false, knockout: false });
}
function natLiveStartTour() {
    const t = GameState.intl;
    const tour = t.tour;
    if (!tour || tour.done) return false;
    if (!tour.squads) natTourStart(tour);
    const pr = natTourUserPairing(tour);
    if (!pr) return false;
    // Alle anderen Spiele der Runde laufen in der Konferenz mit
    const others = [];
    if (pr.stage.startsWith('g')) {
        const PAIRS = { g1: [[0, 1], [2, 3]], g2: [[0, 2], [3, 1]], g3: [[3, 0], [1, 2]] }[pr.stage];
        tour.groups.forEach(g => PAIRS.forEach(([x, y]) => { if (!(g.t[x] === pr.h && g.t[y] === pr.a)) others.push([g.t[x], g.t[y]]); }));
    } else {
        (tour.ko[pr.stage] || []).forEach(p => { if (!(p[0] === pr.h && p[1] === pr.a)) others.push([p[0], p[1]]); });
    }
    const squads = {};
    [pr.h, pr.a].concat(...others).forEach(c => { squads[c] = tour.squads[c]; });
    return natCtxEnter({
        kind: 'tour', stage: pr.stage, h: pr.h, a: pr.a, date: natTourDate(tour, pr.stage), label: `${tour.short} • ${pr.label}`, short: tour.short,
        squads, neutral: !(tour.hosts || []).includes(pr.h), knockout: pr.knockout, final: pr.stage === 'f', others
    });
}

// ---------- Live-Spiel (Modus 'intl') vorbereiten: Spielobjekte für Ticker & Konferenz ----------
function natBuildLiveMatches(opts, dateISO) {
    const list = [];
    const mk = (m, isUser) => {
        const lm = buildLiveMatchObj(NAT_LEAGUE_KEY, { intl: true }, m, rollWeather(dateISO, 'DE', false));
        if (!isUser) {
            lm.hStr = calculateClubMatchStrength(m.homeId, !m.neutral) + gaussRandom() * 0.25;
            lm.aStr = calculateClubMatchStrength(m.awayId, false) + gaussRandom() * 0.25;
            const hosts = (GameState.intl.tour && GameState.intl.tour.hosts) || [];
            if (hosts.includes(natCodeOfPid(m.homeId))) lm.hStr += 0.15;
            if (hosts.includes(natCodeOfPid(m.awayId))) lm.aStr += 0.15;
        }
        return lm;
    };
    const user = mk({ homeId: opts.homeId, awayId: opts.awayId, neutral: opts.neutral }, true);
    list.push(user);
    (opts.others || []).forEach(m => list.push(mk(m, false)));
    return { user, list };
}

// ---------- Abpfiff: Ergebnis verbuchen ----------
function natLiveMatchToRes(lm, st, isUser) {
    const scorers = (lm.events || []).filter(e => e.type === 'goal').map(e => [e.side === 'home' ? 'h' : 'a', e.playerName || 'Unbekannt', e.minute, e.scorerId || null]);
    let pens = null;
    if (lm.pens && lm.winnerId) pens = lm.winnerId === lm.homeId ? 'h' : 'a';
    const sideApps = (pid) => {
        if (isUser && pid === GameState.activeClubId) {
            return Object.keys(st.minutesPlayedMap || {}).filter(id => (st.minutesPlayedMap[id] || 0) > 0).map(id => ({ id, mins: st.minutesPlayedMap[id] }));
        }
        const lu = getAiLineup(pid);
        return lu.xi.filter(x => x.p).map(x => ({ id: x.p.id, mins: 90 })).concat(lu.bench.filter(p => p.pos !== 'TW').slice(0, 3).map(p => ({ id: p.id, mins: 25 })));
    };
    const ps = pens && typeof lm.pens === 'string' && lm.pens.includes(':') ? lm.pens : null;
    return { hg: lm.homeGoals, ag: lm.awayGoals, et: Boolean(lm.et), pens, ps, scorers, appsH: sideApps(lm.homeId), appsA: sideApps(lm.awayId) };
}

// K.-o.-Spiele in der Konferenz: Unentschieden nach 90 Minuten -> Verlängerung/Elfmeter auswürfeln
function natDecideKoConference(lm) {
    if (lm.homeGoals !== lm.awayGoals) return;
    lm.et = true;
    const d = (lm.hStr || 6.5) - (lm.aStr || 6.5);
    if (Math.random() < 0.45) {
        const homeWins = Math.random() < 0.5 + clampNum(d * 0.1, -0.2, 0.2);
        const side = homeWins ? 'home' : 'away';
        const cid = homeWins ? lm.homeId : lm.awayId;
        const sc = pickScorerForClub(cid);
        if (homeWins) lm.homeGoals++; else lm.awayGoals++;
        lm.events.push({ minute: 91 + Math.floor(Math.random() * 29), side, type: 'goal', playerName: sc ? sc.name : 'Unbekannt', scorerId: sc ? sc.id : null });
    } else {
        const homeWins = Math.random() < 0.5 + clampNum(d * 0.06, -0.12, 0.12);
        lm.winnerId = homeWins ? lm.homeId : lm.awayId;
        lm.pens = natShootoutScore(homeWins ? 'h' : 'a', d * 10);     // v1.36: echtes Elfmeter-Ergebnis statt immer 5:4
    }
}

function finalizeIntlLive() {
    const st = liveMatchState;
    const c = GameState.natCtx;
    if (!st || !c) { liveMatchState = null; natCtxExit(); switchToView('intl'); return; }
    stopLiveTickerTimer();
    const um = st.userMatch;
    // Noten & Positionsminuten noch im Nationalmannschafts-Modus auslesen
    const grades = getLiveGrades();
    const squad = getClubPlayers();
    const gradeRows = [];
    squad.forEach(p => {
        const g = grades[p.id];
        if (typeof g !== 'number' || p.virtual) return;
        p.intlGradeSum = parseFloat(((p.intlGradeSum || 0) + g).toFixed(2));
        p.intlGradeCount = (p.intlGradeCount || 0) + 1;
        updatePlayerForm(p, g, true);
        gradeRows.push({ p, g });
    });
    learnPositionsFor(squad.filter(p => !p.virtual), st.posMinutes || {}, ' in der Nationalmannschaft');
    gradeRows.sort((a, b) => a.g - b.g);
    const motm = gradeRows.find(r => (st.minutesPlayedMap[r.p.id] || 0) >= 45) || gradeRows[0];
    // Konferenzspiele (K.-o.) entscheiden
    const all = (st.leaguesMatches[NAT_LEAGUE_KEY] || []);
    if (c.knockout) all.forEach(lm => { if (!lm.isUserMatch) natDecideKoConference(lm); });
    const results = {};
    all.forEach(lm => { results[natCodeOfPid(lm.homeId) + '-' + natCodeOfPid(lm.awayId)] = natLiveMatchToRes(lm, st, lm.isUserMatch); });
    const userKey = c.h + '-' + c.a;
    const userRes = results[userKey];
    const myGoals = c.h === c.me ? um.homeGoals : um.awayGoals;
    const oppGoals = c.h === c.me ? um.awayGoals : um.homeGoals;
    const won = myGoals > oppGoals || (userRes.pens && ((userRes.pens === 'h') === (c.h === c.me)));
    const draw = myGoals === oppGoals && !userRes.pens;
    liveMatchState = null;
    natCtxExit();
    const ctxNoInj = { effects: true, noInjury: true };
    if (c.kind === 'window') {
        const entry = natLiveQueue().find(e => e.id === c.entryId);
        const r = natFinishMatch(c.h, c.a, { ...ctxNoInj, homeAdv: true, date:c.date, resultId:entry ? `window:${entry.id.replace(/^nl_/, '')}` : null, k: (entry && entry.kf) || 25 }, natLiveResultToRes(userRes));
        if (entry) natApplyWindowResult(entry, r);
        UI.intlSubTab = 'games';
    } else {
        const tour = GameState.intl.tour;
        tour.liveRes = { stage: c.stage, map: results };
        const res = natPlayTourStage(false);
        res.label = NAT_STAGE_LABEL[c.stage];
        intlLastStageResults = res;
        UI.intlSubTab = 'tour';
    }
    addInbox('🌍', `Länderspiel: ${natName(c.h)} ${um.homeGoals}:${um.awayGoals}${um.pens ? ` (i.E. ${um.pens})` : (um.et ? ' n.V.' : '')} ${natName(c.a)}`,
        `${c.label} am ${formatGameDate(c.date, true)}.\n${won ? 'Ein Sieg für dich als Nationaltrainer!' : (draw ? 'Ein Unentschieden.' : 'Eine Niederlage – nächstes Mal wird es besser.')}${motm ? `\n⭐ Spieler des Spiels: ${motm.p.name} (Note ${gradeLabel(motm.g)})` : ''}${gradeRows.length ? `\n📝 Noten: ${gradeRows.map(r => `${getShortName(r.p.name)} ${gradeLabel(r.g)}`).join(', ')}` : ''}`,
        'league', c.date);
    natAfterMatchNavigation();
}

// ---------- Live-Tabelle (Turnier-Gruppe) ----------
function buildIntlLiveTableHtml(st) {
    const c = GameState.natCtx;
    const tour = GameState.intl && GameState.intl.tour;
    if (!c || c.kind !== 'tour' || !tour || !String(c.stage).startsWith('g')) {
        return `<div class="bmh-box" style="font-size:0.74rem;">${c && c.knockout ? 'K.-o.-Spiel – keine Tabelle. Wer verliert, ist raus.' : 'Länderspiel – keine Tabelle.'}</div>`;
    }
    const live = st.leaguesMatches[NAT_LEAGUE_KEY] || [];
    const groups = tour.groups.filter(g => g.t.includes(c.h) || g.t.includes(c.a) || live.some(lm => g.t.includes(natCodeOfPid(lm.homeId))));
    return groups.map(g => {
        const ms = g.m.map(m => m.slice());
        live.forEach(lm => { const h = natCodeOfPid(lm.homeId), a = natCodeOfPid(lm.awayId); if (g.t.includes(h)) ms.push([h, a, lm.homeGoals, lm.awayGoals]); });
        const tab = natGroupTable(g.t, ms, tour.comp === 'EM' ? 'uefa' : 'fifa');
        return `<div class="bmh-box" style="padding:6px;"><h3 style="font-size:0.78rem; color:var(--ic-green); margin-bottom:4px;">📊 LIVE-TABELLE GRUPPE ${g.n}</h3>${natGroupTableHtml(tab, c.me, 2, true)}</div>`;
    }).join('');
}

// ---------- Hinweis-Banner ----------
function buildNatLiveBannerHtml() {
    if (!natLiveHasPending()) return '';
    const q = natLiveQueue();
    return `<div class="bmh-box natlive-wait">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <div style="font-size:0.72rem;"><strong>🌍 LÄNDERSPIEL${q.length > 1 ? 'E' : ''} WARTEN (${q.length})</strong><br>${q.map(e => `${formatGameDate(e.d)}: ${natFlagSvg(e.h, 9)} ${natName(e.h)} – ${natName(e.a)} ${natFlagSvg(e.a, 9)}`).join('<br>')}</div>
            <button type="button" id="btn-natlive-open" class="bmh-btn primary small-btn">📋 AUFSTELLEN</button>
        </div></div>`;
}
function bindNatLiveBanner() {
    const b = document.getElementById('btn-natlive-open');
    if (b) b.addEventListener('click', () => natLiveOpenNext());
}
