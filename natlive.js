// ==========================================
// FC MANAGER 27 - MODUL: LÄNDERSPIELE LIVE (v1.27)
// Als Nationaltrainer spielst du die Spiele deiner Nationalmannschaft selbst:
// • Vor dem Anpfiff: Formation, Startelf & Bank aus dem nominierten Kader wählen, Taktik festlegen
// • Live-Ticker mit Toren, Chancen, Karten, Halbzeit, Verlängerung & Elfmeterschießen
// • Während des Spiels: bis zu 5 Wechsel, Positionen tauschen, Formation & Taktik ändern
// • Gegner steht nach seiner Formation auf dem Feld (Positionen, Stärke auf der Position)
// • Spieler auf fremden Positionen sind schwächer (gleiche Regeln wie im Verein, siehe skills.js)
// Länderspiele aus den Länderspielpausen landen in GameState.intl.liveQueue und werden vor dem nächsten
// Vereinsspiel gespielt (Knopf ▶ WEITER). Turnierspiele startest du unter 🌍 NATIONALTEAM → EM/WM.
// Muss NACH intl.js geladen werden.
// ==========================================
let natLiveState = null;
let natLiveTimer = null;
const NAT_LIVE_SPEED_MS = { 1: 650, 2: 300, 4: 110 };
const NAT_LIVE_MAX_SUBS = 5;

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
    // Nicht (mehr) Nationaltrainer dieser Spiele: still simulieren
    if (!t.user || q.some(e => e.h !== t.user.nat && e.a !== t.user.nat)) { natLiveResolveQueue(); return natLiveQueue().length > 0; }
    return true;
}
function natLivePendingLabel() {
    const q = natLiveQueue();
    if (!q.length) return '';
    const e = q[0];
    return `${natName(e.h)} – ${natName(e.a)}`;
}
// Ergebnis eines Fensterspiels eintragen (Qualigruppe, Ergebnisliste)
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
// Alle offenen Länderspiele simulieren (z. B. Rücktritt, Saisonwechsel)
function natLiveResolveQueue() {
    const q = [...natLiveQueue()];
    q.forEach(e => {
        const r = natPlayMatch(e.h, e.a, { squads: e.squads, homeAdv: true, effects: true, k: e.kf || 25 });
        natApplyWindowResult(e, r);
    });
}

// Live-Ergebnis -> Format für natFinishMatch
function natLiveResultToRes(lr) {
    const conv = (list) => (list || []).map(x => ({ p: natPlayerById(x.id), mins: x.mins })).filter(x => x.p);
    return { hg: lr.hg, ag: lr.ag, et: lr.et, pens: lr.pens, scorers: lr.scorers, appsH: conv(lr.appsH), appsA: conv(lr.appsA) };
}

// ---------- Start ----------
function natLiveOpenNext() {
    const q = natLiveQueue();
    if (!q.length) return false;
    const e = q[0];
    natLiveBegin({ kind: 'window', entryId: e.id, h: e.h, a: e.a, date: e.d, label: e.comp, squads: e.squads, ctx: { homeAdv: true, effects: true, k: e.kf || 25 } });
    return true;
}
function natLiveStartTour() {
    const t = GameState.intl;
    const tour = t.tour;
    if (!tour || tour.done) return false;
    if (!tour.squads) natTourStart(tour);
    const pr = natTourUserPairing(tour);
    if (!pr) return false;
    natLiveBegin({
        kind: 'tour', stage: pr.stage, h: pr.h, a: pr.a, date: natTourDate(tour, pr.stage), label: `${tour.short} • ${pr.label}`,
        squads: { [pr.h]: tour.squads[pr.h], [pr.a]: tour.squads[pr.a] },
        ctx: { hosts: tour.hosts, effects: true, tourFatigue: true, k: 40, scorerTable: tour.scorers, knockout: pr.knockout }
    });
    return true;
}

function natLiveAvail(ids) {
    return (ids || []).map(natPlayerById).filter(p => p && (p.virtual || !isPlayerInjured(p)));
}

function natLiveBegin(cfg) {
    const t = GameState.intl;
    const me = t.user.nat;
    const side = cfg.h === me ? 'h' : 'a';
    const opp = side === 'h' ? cfg.a : cfg.h;
    const mySquad = natLiveAvail(cfg.squads[me] && cfg.squads[me].length ? cfg.squads[me] : natUserSquadValid(23).ids);
    const oppSquad = natLiveAvail(cfg.squads[opp] && cfg.squads[opp].length ? cfg.squads[opp] : autoNatSquad(opp, 23));
    const formation = t.userFormation && FORMATIONS[t.userFormation] ? t.userFormation : natBestXI(mySquad.map(p => p.id)).formation;
    const L = natBestXI(mySquad.map(p => p.id), null, formation);
    // v1.28: Viele Nationaltrainer stellen ihr System gezielt gegen deins ein
    const oppCounters = hashString(String(opp) + ':cnt:' + (GameState.meta.season || '')) % 10 < 7;
    const O = natBestXI(oppSquad.map(p => p.id), natPreferredFormation(opp), null, oppCounters ? FORMATIONS[formation] : null);
    natLiveState = {
        kind: cfg.kind, entryId: cfg.entryId || null, stage: cfg.stage || null,
        h: cfg.h, a: cfg.a, me, opp, side, date: cfg.date, label: cfg.label, ctx: cfg.ctx,
        squad: mySquad.map(p => p.id),
        formation,
        lineup: L.slots.map(x => (x.p ? x.p.id : null)),
        bench: L.bench.map(p => p.id),
        oppFormation: O.formation, oppCounter: oppCounters,
        preTalk: null, preStr: 0, preCard: 1, htTalk: null, htStr: 0, htCard: 1,
        posMins: {}, gradeNoise: {}, cardsMine: 0,
        oppOn: O.slots.map(x => ({ id: x.p ? x.p.id : null, pos: x.pos })),
        oppBench: O.bench.map(p => p.id),
        oppIds: oppSquad.map(p => p.id),
        phase: 'LINEUP', minute: 0, hg: 0, ag: 0, et: false, pens: null, penLog: [],
        log: [], scorers: [], mins: {}, onSince: {}, subsUsed: 0, oppSubs: 0,
        yellow: {}, sentOff: [], oppSentOff: [],
        speed: 1, paused: true, tab: 'lineup', selSlot: null, selBench: null,
        noiseH: (Math.random() - 0.5) * 0.2, noiseA: (Math.random() - 0.5) * 0.2,
        stats: { shH: 0, shA: 0 }
    };
    stopNatLiveTimer();
    renderHeader();
    switchToView('natlive');
    setStatus(`🌍 Länderspiel: ${natName(cfg.h)} – ${natName(cfg.a)} • Aufstellung wählen`);
}

// ---------- Stärke ----------
function natLiveFatigue(st, id) {
    const on = st.mins[id] || 0;
    return Math.min(0.35, Math.max(0, on - 55) * 0.006);
}
function natLiveSlotEff(p, pos, st) {
    if (!p) return 0;
    const base = natEffRating(p) + getSkillSlotBonus(p, pos) - (st ? natLiveFatigue(st, p.id) : 0);
    return applyPositionPenalty(base, p, pos);
}
function natLiveMySlots(st) {
    const slots = FORMATIONS[st.formation] || FORMATIONS['4-4-2'];
    return slots.map((pos, i) => {
        const id = st.lineup[i];
        const p = id && !st.sentOff.includes(id) ? natPlayerById(id) : null;
        return { p, pos, eff: natLiveSlotEff(p, pos, st), i };
    });
}
function natLiveOppSlots(st) {
    return st.oppOn.map((x, i) => {
        const p = x.id && !st.oppSentOff.includes(x.id) ? natPlayerById(x.id) : null;
        return { p, pos: x.pos, eff: natLiveSlotEff(p, x.pos, st), i };
    });
}
function natLiveMatchup(st) {
    const mine = FORMATIONS[st.formation] || FORMATIONS['4-4-2'], theirs = FORMATIONS[st.oppFormation] || FORMATIONS['4-4-2'];
    return { my: formationMatchup(mine, theirs), op: formationMatchup(theirs, mine) };
}
function natLiveStrengths(st) {
    const mu = natLiveMatchup(st);
    const second = st.phase === 'SECOND_HALF' || st.phase === 'ET' || st.phase === 'ET_BREAK' || (st.phase === 'FULLTIME' && st.minute > 45);
    const talk = (st.preStr || 0) + (second ? (st.htStr || 0) : 0);
    const my = natLiveMySlots(st).reduce((s, x) => s + x.eff, 0) / 11 + mu.my + talk;
    const op = natLiveOppSlots(st).reduce((s, x) => s + x.eff, 0) / 11 + mu.op;
    let sH = (st.side === 'h' ? my : op) + st.noiseH;
    let sA = (st.side === 'h' ? op : my) + st.noiseA;
    if (st.ctx.homeAdv) sH += 0.18;
    if (st.ctx.hosts) { if (st.ctx.hosts.includes(st.h)) sH += 0.15; if (st.ctx.hosts.includes(st.a)) sA += 0.15; }
    return { sH, sA, my, op };
}

// ---------- Ablauf ----------
function stopNatLiveTimer() {
    if (natLiveTimer) { clearInterval(natLiveTimer); natLiveTimer = null; }
}
function startNatLiveTimer() {
    stopNatLiveTimer();
    const st = natLiveState;
    if (!st) return;
    natLiveTimer = setInterval(() => natLiveTick(), NAT_LIVE_SPEED_MS[st.speed] || 650);
}
function natLiveLog(min, type, text) {
    const st = natLiveState;
    if (!st) return;
    st.log.unshift({ min, type, text });
    if (st.log.length > 140) st.log.length = 140;
    if (type === 'goal' || type === 'opp-goal' || type === 'card-red' || type === 'card-yellow') SoundFX.playTickerEvent(type, text);
}
function natLiveKickoff() {
    const st = natLiveState;
    if (!st || st.phase !== 'LINEUP') return;
    const onPitch = st.lineup.filter(Boolean).length;
    if (onPitch < 11) { alert(`Deine Startelf ist unvollständig (${onPitch}/11). Bitte alle Positionen besetzen.`); return; }
    GameState.intl.userFormation = st.formation;
    st.lineup.forEach(id => { if (id) { st.mins[id] = 0; st.onSince[id] = 0; } });
    st.oppOn.forEach(x => { if (x.id) st.mins[x.id] = 0; });
    st.phase = 'FIRST_HALF';
    st.paused = false;
    st.tab = 'ticker';
    natLiveLog("1'", 'halftime', `🏟️ ANPFIFF! ${natName(st.h)} gegen ${natName(st.a)} • ${st.label}${st.ctx.homeAdv ? '' : ' • neutraler Ort'} • ${natName(st.me)} im ${st.formation}, ${natName(st.opp)} im ${st.oppFormation}`);
    SoundFX.playWhistle('kickoff');
    startNatLiveTimer();
    renderHeader();
    renderView('natlive');
}
function natLiveTogglePause() {
    const st = natLiveState;
    if (!st || !['FIRST_HALF', 'SECOND_HALF', 'ET'].includes(st.phase)) return;
    st.paused = !st.paused;
    if (st.paused) stopNatLiveTimer(); else startNatLiveTimer();
    renderHeader();
    renderView('natlive');
}
function natLiveResume() {
    const st = natLiveState;
    if (!st) return;
    if (st.phase === 'HALFTIME') { st.phase = 'SECOND_HALF'; natLiveLog("46'", 'halftime', '▶ Anpfiff zur 2. Halbzeit'); SoundFX.playWhistle('kickoff'); }
    else if (st.phase === 'ET_BREAK') { st.phase = 'ET'; st.et = true; natLiveLog("91'", 'halftime', '⏱️ Die Verlängerung beginnt!'); SoundFX.playWhistle('kickoff'); }
    else if (!['FIRST_HALF', 'SECOND_HALF', 'ET'].includes(st.phase)) return;
    st.paused = false;
    st.tab = 'ticker';
    startNatLiveTimer();
    renderHeader();
    renderView('natlive');
}

function natLivePickScorer(slots) {
    const f = slots.filter(x => x.p && x.pos !== 'TW');
    if (!f.length) return null;
    return pickWeighted(f, x => natAttackW(x.pos) * Math.pow(Math.max(1, x.eff) / 7, 2)).p;
}
function natLiveRandom(slots, filter) {
    const f = slots.filter(x => x.p && (!filter || filter(x)));
    return f.length ? f[Math.floor(Math.random() * f.length)].p : null;
}

const NAT_LIVE_CHANCES = [
    (a, d, gk) => `${a} zieht aus 18 Metern ab – knapp am Pfosten vorbei!`,
    (a, d, gk) => `Flanke von links, ${a} kommt zum Kopfball – ${gk} pariert stark!`,
    (a, d, gk) => `${a} setzt sich gegen ${d} durch, sein Schuss wird geblockt.`,
    (a, d, gk) => `Konter! ${a} läuft allein aufs Tor zu – ${gk} rettet mit dem Fuß!`,
    (a, d, gk) => `${a} versucht es mit einem Schlenzer – der Ball streicht über die Latte.`,
    (a, d, gk) => `Ecke, Gewühl im Strafraum – ${d} klärt in höchster Not vor ${a}.`,
    (a, d, gk) => `Freistoß aus aussichtsreicher Position: ${a} zirkelt den Ball an die Latte!`,
    (a, d, gk) => `${a} spielt Doppelpass und schießt – ${gk} ist zur Stelle.`
];
const NAT_LIVE_PLAY = [
    (a, d) => `${a} verteilt die Bälle im Mittelfeld, das Spiel wird ruhiger.`,
    (a, d) => `${d} gewinnt einen wichtigen Zweikampf gegen ${a}.`,
    (a, d) => `Die Fans singen die Hymne noch einmal – Gänsehaut im Stadion.`,
    (a, d) => `${a} fordert lautstark den Ball – ${d} ist aufmerksam.`,
    (a, d) => `Ballbesitzphase mit vielen Querpässen. Niemand will einen Fehler machen.`
];
const NAT_LIVE_GOAL = [
    (s) => `${s} trifft!`, (s) => `${s} schiebt eiskalt ins lange Eck!`, (s) => `Kopfball ${s} – drin!`,
    (s) => `${s} zieht ab – unhaltbar in den Winkel!`, (s) => `${s} vollendet einen herrlichen Spielzug!`, (s) => `Abstauber: ${s} ist zur Stelle!`
];

function natLiveTick() {
    const st = natLiveState;
    if (!st || st.paused) return;
    st.minute++;
    const m = st.minute;
    const mySlots = natLiveMySlots(st), opSlots = natLiveOppSlots(st);
    mySlots.forEach(x => {
        if (!x.p) return;
        st.mins[x.p.id] = (st.mins[x.p.id] || 0) + 1;
        st.posMins[x.p.id] = st.posMins[x.p.id] || {};
        st.posMins[x.p.id][x.pos] = (st.posMins[x.p.id][x.pos] || 0) + 1;
    });
    opSlots.forEach(x => { if (x.p) st.mins[x.p.id] = (st.mins[x.p.id] || 0) + 1; });
    const { sH, sA } = natLiveStrengths(st);
    const { lh, la } = natGoalRates(sH, sA, st.h, st.a);
    const hSlots = st.side === 'h' ? mySlots : opSlots;
    const aSlots = st.side === 'h' ? opSlots : mySlots;
    const lbl = `${m}'`;
    const goal = (sideKey) => {
        const sl = sideKey === 'h' ? hSlots : aSlots;
        const p = natLivePickScorer(sl);
        if (sideKey === 'h') st.hg++; else st.ag++;
        st.scorers.push([sideKey, p ? p.name : 'Unbekannt', m, p ? p.id : null]);
        const mine = sideKey === st.side;
        natLiveLog(lbl, mine ? 'goal' : 'opp-goal', `⚽ TOR für ${natName(sideKey === 'h' ? st.h : st.a)}! ${pickOne(NAT_LIVE_GOAL)(`<strong>${p ? escHtml(p.name) : 'Ein Angreifer'}</strong>`)} (${st.hg}:${st.ag})`);
    };
    if (Math.random() < lh / 90) goal('h');
    if (Math.random() < la / 90) goal('a');
    // Chancen & Spielszenen
    const r = Math.random();
    if (r < 0.10) {
        const att = Math.random() < lh / (lh + la) ? 'h' : 'a';
        const A = att === 'h' ? hSlots : aSlots, D = att === 'h' ? aSlots : hSlots;
        const a = natLivePickScorer(A), d = natLiveRandom(D, x => ['IV', 'LV', 'RV', 'DM'].includes(x.pos)), gk = D.find(x => x.pos === 'TW' && x.p);
        if (a) {
            if (att === 'h') st.stats.shH++; else st.stats.shA++;
            natLiveLog(lbl, 'info', `${att === st.side ? '🔵' : '🔴'} ${pickOne(NAT_LIVE_CHANCES)(escHtml(a.name), d ? escHtml(d.name) : 'der Verteidiger', gk ? escHtml(gk.p.name) : 'der Torwart')}`);
        }
    } else if (r < 0.14) {
        const a = natLiveRandom(Math.random() < 0.5 ? hSlots : aSlots), d = natLiveRandom(Math.random() < 0.5 ? aSlots : hSlots);
        if (a && d) natLiveLog(lbl, 'info', pickOne(NAT_LIVE_PLAY)(escHtml(a.name), escHtml(d.name)));
    }
    // Karten
    const second = st.phase !== 'FIRST_HALF';
    const myCard = (st.preCard || 1) * (second ? (st.htCard || 1) : 1);
    [['h', hSlots], ['a', aSlots]].forEach(([sk, sl]) => {
        if (Math.random() < 0.011 * (sk === st.side ? myCard : 1)) {
            const p = natLiveRandom(sl, x => x.pos !== 'TW');
            if (!p) return;
            const mine = sk === st.side;
            if (st.yellow[p.id]) {
                natLiveLog(lbl, 'card-red', `🟨🟥 Gelb-Rot für ${escHtml(p.name)} (${natName(sk === 'h' ? st.h : st.a)})!`);
                if (mine) st.sentOff.push(p.id); else st.oppSentOff.push(p.id);
            } else {
                st.yellow[p.id] = true;
                natLiveLog(lbl, 'card-yellow', `🟨 Gelbe Karte für ${escHtml(p.name)} (${natName(sk === 'h' ? st.h : st.a)}).`);
            }
        } else if (Math.random() < 0.0007) {
            const p = natLiveRandom(sl, x => x.pos !== 'TW');
            if (!p) return;
            natLiveLog(lbl, 'card-red', `🟥 Glatt Rot für ${escHtml(p.name)} (${natName(sk === 'h' ? st.h : st.a)}) nach einer Notbremse!`);
            if (sk === st.side) st.sentOff.push(p.id); else st.oppSentOff.push(p.id);
        }
    });
    if (st.sentOff.length && st.selSlot === null) { /* Unterzahl: Hinweis im Taktik-Reiter */ }
    natLiveOppAiSubs(st, m);
    // Phasenwechsel
    if (m === 45 && st.phase === 'FIRST_HALF') {
        st.phase = 'HALFTIME'; st.paused = true; stopNatLiveTimer();
        natLiveLog("45'", 'halftime', `⏸ HALBZEIT: ${natName(st.h)} ${st.hg}:${st.ag} ${natName(st.a)}`);
        SoundFX.playWhistle('halftime');
    } else if (m === 90 && st.phase === 'SECOND_HALF') {
        if (st.ctx.knockout && st.hg === st.ag) {
            st.phase = 'ET_BREAK'; st.paused = true; stopNatLiveTimer();
            natLiveLog("90'", 'halftime', `⏱️ Unentschieden nach 90 Minuten (${st.hg}:${st.ag}) – es geht in die Verlängerung!`);
            SoundFX.playWhistle('halftime');
        } else natLiveFulltime();
    } else if (m === 120 && st.phase === 'ET') {
        if (st.hg === st.ag) natLivePenalties();
        else natLiveFulltime();
    }
    if (natLiveState) renderView('natlive');
    renderHeader();
}

// Gegner wechselt zwischen der 58. und 80. Minute müde oder schwache Spieler aus
function natLiveOppAiSubs(st, m) {
    if (st.oppSubs >= 3 || m < 58 || ![58, 66, 74, 80].includes(m) || !st.oppBench.length) return;
    const slots = natLiveOppSlots(st).filter(x => x.p && x.pos !== 'TW');
    if (!slots.length) return;
    const worst = slots.sort((a, b) => a.eff - b.eff)[0];
    let bestId = null, bestE = worst.eff + 0.15;
    st.oppBench.forEach(id => {
        const p = natPlayerById(id);
        if (!p) return;
        const e = natLiveSlotEff(p, worst.pos, null);
        if (e > bestE) { bestE = e; bestId = id; }
    });
    if (!bestId) return;
    const inP = natPlayerById(bestId);
    st.oppOn[worst.i] = { id: bestId, pos: worst.pos };
    st.oppBench = st.oppBench.filter(x => x !== bestId);
    st.mins[bestId] = 0;
    st.oppSubs++;
    natLiveLog(`${m}'`, 'sub', `🔄 Wechsel bei ${natName(st.opp)}: ${escHtml(inP.name)} kommt für ${escHtml(worst.p.name)} (${worst.pos}).`);
}

function natLivePenalties() {
    const st = natLiveState;
    stopNatLiveTimer();
    st.paused = true;
    natLiveLog("120'", 'halftime', '🎯 ELFMETERSCHIESSEN!');
    const order = (slots) => slots.filter(x => x.p && x.pos !== 'TW').sort((a, b) => (getPlayerAttr(b.p, 'shoot') || b.eff) - (getPlayerAttr(a.p, 'shoot') || a.eff)).map(x => x.p);
    const hS = st.side === 'h' ? natLiveMySlots(st) : natLiveOppSlots(st);
    const aS = st.side === 'h' ? natLiveOppSlots(st) : natLiveMySlots(st);
    const hT = order(hS), aT = order(aS);
    const gkOf = (sl) => { const g = sl.find(x => x.pos === 'TW' && x.p); return g ? g.eff : 6; };
    const prob = (p, gkE) => natClamp(0.75 + ((natEffRating(p) - 6.5) - (gkE - 6.5)) * 0.03 + (hasSkill(p, 'elfmeter') ? 0.06 : 0), 0.55, 0.92);
    let h = 0, a = 0, i = 0;
    while (i < 30) {
        const ph = hT[i % Math.max(1, hT.length)], pa = aT[i % Math.max(1, aT.length)];
        const okH = ph && Math.random() < prob(ph, gkOf(aS));
        if (okH) h++;
        natLiveLog('i.E.', okH ? (st.side === 'h' ? 'goal' : 'opp-goal') : 'info', `${okH ? '✅' : '❌'} ${natName(st.h)}: ${ph ? escHtml(ph.name) : '?'} ${okH ? 'verwandelt' : 'scheitert'} (${h}:${a})`);
        if (i < 5 && (h > a + (5 - i) || a > h + (4 - i))) break;
        const okA = pa && Math.random() < prob(pa, gkOf(hS));
        if (okA) a++;
        natLiveLog('i.E.', okA ? (st.side === 'a' ? 'goal' : 'opp-goal') : 'info', `${okA ? '✅' : '❌'} ${natName(st.a)}: ${pa ? escHtml(pa.name) : '?'} ${okA ? 'verwandelt' : 'scheitert'} (${h}:${a})`);
        i++;
        if (i < 5 && (h > a + (5 - i) || a > h + (5 - i))) break;
        if (i >= 5 && h !== a) break;
    }
    st.pens = h > a ? 'h' : 'a';
    st.penScore = `${h}:${a}`;
    natLiveLog('i.E.', 'halftime', `🏁 ${natName(st.pens === 'h' ? st.h : st.a)} gewinnt das Elfmeterschießen ${h}:${a}!`);
    natLiveFulltime();
}

function natLiveFulltime() {
    const st = natLiveState;
    stopNatLiveTimer();
    st.phase = 'FULLTIME';
    st.paused = true;
    st.tab = 'ticker';
    natLiveLog(`${st.minute}'`, 'halftime', `🏁 ABPFIFF: ${natName(st.h)} ${st.hg}:${st.ag}${st.pens ? ` (i.E. ${st.penScore})` : (st.et ? ' n.V.' : '')} ${natName(st.a)}`);
    SoundFX.playWhistle('fulltime');
    renderHeader();
}

// Spiel abschließen: Ergebnis verbuchen und zurück zur Übersicht
function natLiveFinish() {
    const st = natLiveState;
    if (!st || st.phase !== 'FULLTIME') return;
    const myIds = new Set(st.squad);
    const oppIds = new Set(st.oppIds || []);
    const appsOf = (code) => Object.keys(st.mins).filter(id => st.mins[id] > 0 && (code === st.me ? myIds.has(id) : oppIds.has(id))).map(id => ({ id, mins: st.mins[id] }));
    const lr = { hg: st.hg, ag: st.ag, et: st.et, pens: st.pens, scorers: st.scorers.filter(s => s[3] || s[1]), appsH: appsOf(st.h), appsA: appsOf(st.a) };
    const t = GameState.intl;
    const won = (st.side === 'h' ? st.hg > st.ag : st.ag > st.hg) || (st.pens && st.pens === st.side);
    const draw = st.hg === st.ag && !st.pens;
    const motmLine = natLiveApplyAfterMatch(st);
    natLiveState = null;
    stopNatLiveTimer();
    if (st.kind === 'window') {
        const entry = natLiveQueue().find(e => e.id === st.entryId);
        const r = natFinishMatch(st.h, st.a, st.ctx, natLiveResultToRes(lr));
        if (entry) natApplyWindowResult(entry, r);
        addInbox('🌍', `Länderspiel: ${natName(st.h)} ${st.hg}:${st.ag} ${natName(st.a)}`, `${st.label} am ${formatGameDate(st.date, true)}.\n${natResultLine(r)}\n${won ? 'Ein Sieg für dich als Nationaltrainer!' : (draw ? 'Ein Unentschieden.' : 'Eine Niederlage – nächstes Mal wird es besser.')}${motmLine ? '\n' + motmLine : ''}`, 'league', st.date);
        UI.intlSubTab = 'games';
    } else {
        const tour = t.tour;
        tour.liveRes = { stage: st.stage, h: st.h, a: st.a, res: lr };
        const res = natPlayTourStage(false);
        res.label = NAT_STAGE_LABEL[st.stage];
        intlLastStageResults = res;
        UI.intlSubTab = 'tour';
    }
    saveGame();
    renderHeader();
    if (natLiveHasPending()) {
        setStatus(`🌍 Nächstes Länderspiel wartet: ${natLivePendingLabel()}`);
        natLiveOpenNext();
        return;
    }
    switchToView('intl');
    showPendingCelebration();
}

// Spiel ohne Live-Ticker berechnen (nur vor dem Anpfiff)
function natLiveSimulate() {
    const st = natLiveState;
    if (!st || st.phase !== 'LINEUP') return;
    if (!confirm('Das Spiel ohne Live-Ticker berechnen? Dein Co-Trainer stellt die beste Elf auf.')) return;
    natLiveState = null;
    const t = GameState.intl;
    if (st.kind === 'window') {
        const entry = natLiveQueue().find(e => e.id === st.entryId);
        if (entry) {
            const r = natPlayMatch(entry.h, entry.a, { squads: entry.squads, homeAdv: true, effects: true, k: entry.kf || 25 });
            natApplyWindowResult(entry, r);
            addInbox('🌍', `Länderspiel: ${natName(r.h)} ${r.hg}:${r.ag} ${natName(r.a)}`, natResultLine(r), 'league', entry.d);
        }
        UI.intlSubTab = 'games';
    } else {
        const res = natPlayTourStage(false);
        res.label = NAT_STAGE_LABEL[st.stage];
        intlLastStageResults = res;
        UI.intlSubTab = 'tour';
    }
    saveGame();
    renderHeader();
    if (natLiveHasPending()) { natLiveOpenNext(); return; }
    switchToView('intl');
    showPendingCelebration();
}

// ---------- Aufstellung & Wechsel ----------
function natLiveIsRunning(st) {
    return st.phase !== 'LINEUP';
}
function natLiveSelectSlot(i) {
    const st = natLiveState;
    if (!st) return;
    if (st.selBench !== null) { natLiveBenchToSlot(st.selBench, i); return; }
    if (st.selSlot === null) { st.selSlot = i; }
    else if (st.selSlot === i) { st.selSlot = null; }
    else {
        // Positionen tauschen (kein Wechsel)
        const a = st.selSlot;
        if (st.sentOff.includes(st.lineup[a]) || st.sentOff.includes(st.lineup[i])) { setStatus('🟥 Ein vom Platz gestellter Spieler kann nicht verschoben werden.'); st.selSlot = null; renderView('natlive'); return; }
        const tmp = st.lineup[a]; st.lineup[a] = st.lineup[i]; st.lineup[i] = tmp;
        st.selSlot = null;
        setStatus('🔁 Positionen getauscht.');
    }
    renderView('natlive');
}
function natLiveSelectBench(id) {
    const st = natLiveState;
    if (!st) return;
    if (st.selSlot !== null) { natLiveBenchToSlot(id, st.selSlot); return; }
    st.selBench = st.selBench === id ? null : id;
    renderView('natlive');
}
function natLiveBenchToSlot(benchId, slotIdx) {
    const st = natLiveState;
    const outId = st.lineup[slotIdx];
    if (outId && st.sentOff.includes(outId)) { setStatus('🟥 Für einen vom Platz gestellten Spieler darf niemand eingewechselt werden.'); st.selSlot = null; st.selBench = null; renderView('natlive'); return; }
    if (natLiveIsRunning(st)) {
        if (st.phase === 'FULLTIME') return;
        if (st.subsUsed >= NAT_LIVE_MAX_SUBS) { alert(`Alle ${NAT_LIVE_MAX_SUBS} Wechsel sind aufgebraucht.`); st.selSlot = null; st.selBench = null; renderView('natlive'); return; }
        if ((st.subbedOut || []).includes(benchId)) return;
        st.subsUsed++;
        st.subbedOut = st.subbedOut || [];
        if (outId) st.subbedOut.push(outId);
        st.mins[benchId] = st.mins[benchId] || 0;
        const pin = natPlayerById(benchId), pout = outId ? natPlayerById(outId) : null;
        const pos = (FORMATIONS[st.formation] || [])[slotIdx];
        natLiveLog(`${Math.max(1, st.minute)}'`, 'sub', `🔄 Wechsel bei ${natName(st.me)}: ${escHtml(pin.name)} kommt${pout ? ` für ${escHtml(pout.name)}` : ''} (${pos}).`);
    }
    st.lineup[slotIdx] = benchId;
    st.bench = st.bench.filter(x => x !== benchId);
    if (outId) st.bench.push(outId);
    st.selSlot = null; st.selBench = null;
    renderView('natlive');
}
function natLiveSetFormation(f) {
    const st = natLiveState;
    if (!st || !FORMATIONS[f]) return;
    st.formation = f;
    if (st.phase === 'LINEUP') GameState.intl.userFormation = f;
    else {
        const mu = natLiveMatchup(st);
        const d = mu.my - mu.op;
        natLiveLog(`${Math.max(1, st.minute)}'`, 'info', `📋 ${natName(st.me)} stellt um auf ${f}${Math.abs(d) >= 0.01 ? ` – ${d > 0 ? 'Systemvorteil' : 'Systemnachteil'} gegen das ${st.oppFormation}` : ''}.`);
    }
    st.selSlot = null;
    renderView('natlive');
}
function natLiveAutoLineup() {
    const st = natLiveState;
    if (!st || st.phase !== 'LINEUP') return;
    const L = natBestXI(st.squad, null, st.formation);
    st.lineup = L.slots.map(x => (x.p ? x.p.id : null));
    st.bench = st.squad.filter(id => !st.lineup.includes(id));
    st.selSlot = null; st.selBench = null;
    setStatus('🧑‍🏫 Der Co-Trainer hat die beste Elf für dieses System aufgestellt.');
    renderView('natlive');
}

// ---------- Ansicht ----------
function natLiveScoreHtml(st) {
    const phaseTxt = { LINEUP: 'AUFSTELLUNG', FIRST_HALF: `${st.minute}'`, HALFTIME: 'HALBZEIT', SECOND_HALF: `${st.minute}'`, ET_BREAK: 'VOR DER VERLÄNGERUNG', ET: `${st.minute}' n.V.`, FULLTIME: 'ABPFIFF' }[st.phase] || '';
    const pillCls = st.phase === 'FULLTIME' ? 'fulltime' : (st.paused ? 'paused' : '');
    const running = ['FIRST_HALF', 'SECOND_HALF', 'ET'].includes(st.phase);
    return `
        <div class="live-scoreboard-card">
            <div class="live-clock-bar"><span class="live-minute-pill ${pillCls}">${phaseTxt}</span><span>🌍 ${escHtml(st.label)} • ${formatGameDate(st.date)}</span></div>
            <div class="live-teams-row">
                <span class="live-team-name">${natFlagSvg(st.h, 12)} ${natName(st.h)}${st.side === 'h' ? ' ⭐' : ''}</span>
                <span class="live-score-digits">${st.hg} : ${st.ag}</span>
                <span class="live-team-name away">${st.side === 'a' ? '⭐ ' : ''}${natName(st.a)} ${natFlagSvg(st.a, 12)}</span>
            </div>
            ${st.pens ? `<p style="font-size:0.66rem; text-align:center; margin-top:3px;">Elfmeterschießen ${st.penScore}</p>` : ''}
            ${running || st.phase === 'HALFTIME' || st.phase === 'ET_BREAK' ? `
            <div class="live-controls-bar">
                <button type="button" class="speed-btn ${st.paused ? 'pause-active' : ''}" id="nl-pause">${st.phase === 'HALFTIME' ? '▶ 2. HZ' : (st.phase === 'ET_BREAK' ? '▶ VERL.' : (st.paused ? '▶ WEITER' : '⏸ PAUSE'))}</button>
                ${[1, 2, 4].map(sp => `<button type="button" class="speed-btn nl-speed ${st.speed === sp ? 'active' : ''}" data-sp="${sp}">${sp}×</button>`).join('')}
                <button type="button" class="speed-btn" id="nl-skip">⏭ ENDE</button>
            </div>` : ''}
        </div>`;
}
function natLiveTickerHtml(st) {
    return `<div class="ticker-feed-box">${st.log.length ? st.log.map(e => `<div class="ticker-item ${e.type}"><span class="ticker-min">${e.min}</span><span>${e.text}</span></div>`).join('') : '<p style="font-size:0.7rem;">Noch keine Szenen.</p>'}</div>`;
}
function natLiveMyPitchHtml(st) {
    const coords = FORMATION_COORDS[st.formation] || FORMATION_COORDS['4-4-2'];
    const slots = natLiveMySlots(st);
    const nodes = (FORMATIONS[st.formation] || []).map((pos, i) => {
        const id = st.lineup[i];
        const p = id ? natPlayerById(id) : null;
        const sent = id && st.sentOff.includes(id);
        const c = coords[i] || { x: 50, y: 50 };
        const eff = p && !sent ? slots[i].eff : 0;
        const k = p ? positionFitKind(p, pos) : 'main';
        const mismatch = p && k !== 'main' && k !== 'second';
        return `<div class="pitch-node nl-slot ${!p || sent ? 'empty-slot' : ''} ${mismatch ? 'mismatch' : ''} ${st.selSlot === i ? 'selected-swap' : ''}" data-slot="${i}" style="left:${c.x}%; top:${c.y}%;" title="${p ? escAttr(p.name + ' – ' + getPlayerPositions(p).join('/') + ' • ' + POSITION_FIT_LABEL[k]) : ''}">
            <div class="pitch-node-top"><span class="pitch-node-pos">${pos}</span><span class="pitch-node-rating">${p && !sent ? eff.toFixed(1) : '--'}</span></div>
            ${p ? secondPosHtml(p, pos) : ''}
            <div class="pitch-node-name">${p ? (sent ? '🟥 ' : '') + escHtml(getShortName(p.name)) + (st.yellow[p.id] && !sent ? ' 🟨' : '') + (natLiveFatigue(st, p.id) > 0.15 ? ' 😓' : '') : '+ FREI'}</div>
        </div>`;
    }).join('');
    return `<div class="pitch-board live-pitch-board">
        <div class="pitch-halfline"></div><div class="pitch-circle"></div><div class="pitch-box-top"></div><div class="pitch-box-bottom"></div>${nodes}</div>`;
}
function natLiveBenchHtml(st) {
    const selPos = st.selSlot !== null ? (FORMATIONS[st.formation] || [])[st.selSlot] : null;
    const running = natLiveIsRunning(st);
    const list = st.bench.map(natPlayerById).filter(Boolean).filter(p => !(st.subbedOut || []).includes(p.id))
        .sort((a, b) => (selPos ? natLiveSlotEff(b, selPos, null) - natLiveSlotEff(a, selPos, null) : (POS_ORDER[a.pos] || 99) - (POS_ORDER[b.pos] || 99) || natEffRating(b) - natEffRating(a)));
    if (!list.length) return '<p style="font-size:0.68rem;">Keine Wechselspieler mehr.</p>';
    return list.map(p => {
        const k = selPos ? positionFitKind(p, selPos) : 'main';
        const good = k === 'main' || k === 'second';
        return `<div class="live-sub-row ${st.selBench === p.id ? 'nl-bench-sel' : ''}">
            <span style="width:24%; font-size:0.66rem;">${posListHtml(p, selPos)}</span>
            <span style="flex:1; min-width:0; line-height:1.2;">${p.virtual ? '' : natFlagHtml(p, 9) + ' '}<strong title="${escAttr(p.name)}">${escHtml(getAbbrevName(p.name))}</strong> ${natEffRating(p).toFixed(1)}<br><span style="font-size:0.58rem; color:#555;">${p.virtual ? 'Heimatliga' : escHtml(natPlayerClubLabel(p))}${p.virtual ? '' : ` • ⚡${Math.round(getFitness(p))}%`}</span></span>
            ${selPos ? `<span style="font-size:0.64rem; white-space:nowrap;" title="${escAttr(POSITION_FIT_LABEL[k])}">als ${selPos}<br><b style="color:${good ? 'var(--ic-green)' : '#a82424'};">${natLiveSlotEff(p, selPos, null).toFixed(1)}</b></span>` : ''}
            <button type="button" class="mini-action-btn ${selPos ? 'youth' : ''} nl-bench" data-pid="${p.id}" style="width:auto; padding:3px 7px;" ${running && st.subsUsed >= NAT_LIVE_MAX_SUBS ? 'disabled' : ''}>${selPos ? (running ? '🔄 EINWECHSELN' : '⬆ AUFSTELLEN') : (st.selBench === p.id ? '✓ GEWÄHLT' : 'WÄHLEN')}</button>
        </div>`;
    }).join('');
}
function natLiveOppHtml(st) {
    const list = st.oppOn.map((x, i) => ({ p: x.id ? natPlayerById(x.id) : null, id: null, name: x.id ? (natPlayerById(x.id) || {}).name || '?' : '?', pos: x.pos, slot: i }))
        .map(x => ({ ...x, eff: x.p ? natLiveSlotEff(x.p, x.pos, st) : 0 }));
    const sentNames = st.oppSentOff.map(id => (natPlayerById(id) || {}).name);
    const off = list.filter(x => x.p && !['main', 'second'].includes(positionFitKind(x.p, x.pos))).length;
    const s = natLiveStrengths(st);
    return `
        <p style="font-size:0.66rem; margin:2px 0 4px 0;"><strong>👀 ${natName(st.opp)} • System ${st.oppFormation}</strong> • Stärke der Elf ca. ${s.op.toFixed(2)} (deine: ${s.my.toFixed(2)})${off ? ` • <span style="color:#a82424;">${off} auf ungewohnter Position</span>` : ''}</p>
        <div class="pitch-board live-pitch-board opp-pitch">
            <div class="pitch-halfline"></div><div class="pitch-circle"></div><div class="pitch-box-top"></div><div class="pitch-box-bottom"></div>
            ${buildOppPitchNodesHtml(list, st.oppFormation, { sentNames })}
        </div>
        ${buildOppBenchHtml(st.oppBench.map(natPlayerById).filter(Boolean).slice(0, 12))}
        ${natLiveMatchupHtml(st)}`;
}

function renderNatLiveView(viewport) {
    const st = natLiveState;
    if (!st) { renderIntlView(viewport); return; }
    const t = GameState.intl;
    const running = natLiveIsRunning(st);
    const tabs = st.phase === 'LINEUP'
        ? [['lineup', '📋 AUFSTELLUNG'], ['opp', '👀 GEGNER']]
        : [['ticker', '📰 TICKER'], ['lineup', `📋 TAKTIK & WECHSEL (${st.subsUsed}/${NAT_LIVE_MAX_SUBS})`], ['opp', '👀 GEGNER']];
    if (!tabs.some(x => x[0] === st.tab)) st.tab = tabs[0][0];
    const s = natLiveStrengths(st);
    let body = '';
    if (st.tab === 'ticker') body = natLiveTickerHtml(st);
    else if (st.tab === 'opp') body = natLiveOppHtml(st);
    else {
        const selPos = st.selSlot !== null ? (FORMATIONS[st.formation] || [])[st.selSlot] : null;
        body = `
            <div class="bmh-box" style="padding:8px;">
                <div style="display:grid; grid-template-columns: 1fr 1fr${st.phase === 'LINEUP' ? ' auto' : ''}; gap:4px; margin-bottom:6px;">
                    <select id="nl-formation" class="bmh-select" style="margin-bottom:0; font-size:0.70rem; padding:4px;" ${st.phase === 'FULLTIME' ? 'disabled' : ''}>${Object.keys(FORMATIONS).map(f => `<option value="${f}" ${f === st.formation ? 'selected' : ''}>System ${f}</option>`).join('')}</select>
                    <select id="nl-tactic" class="bmh-select" style="margin-bottom:0; font-size:0.70rem; padding:4px;" ${st.phase === 'FULLTIME' ? 'disabled' : ''}>
                        <option value="off" ${t.userTactic === 'off' ? 'selected' : ''}>⚔️ Offensiv</option>
                        <option value="bal" ${(t.userTactic || 'bal') === 'bal' ? 'selected' : ''}>⚖️ Ausgewogen</option>
                        <option value="def" ${t.userTactic === 'def' ? 'selected' : ''}>🛡️ Defensiv</option>
                    </select>
                    ${st.phase === 'LINEUP' ? '<button type="button" id="nl-auto" class="bmh-btn primary small-btn">⚡ BESTE 11</button>' : ''}
                </div>
                <p style="font-size:0.62rem; color:#444; margin:0 0 4px 0;">Stärke deiner Elf: <strong>${s.my.toFixed(2)}</strong> • Gegner: <strong>${s.op.toFixed(2)}</strong>. ${st.phase === 'LINEUP' ? 'Tippe einen Platz an und dann einen anderen Platz (Tausch) oder einen Bankspieler (aufstellen).' : 'Platz antippen, dann Bankspieler einwechseln – oder zwei Plätze antippen, um Positionen zu tauschen.'} Rot = Spieler auf fremder Position (schwächer).</p>
                ${natLiveMatchupHtml(st)}
                ${selPos ? `<div class="swap-banner" style="padding:4px 8px; margin-bottom:6px;"><span style="font-size:0.68rem;">🎯 <strong>${selPos}</strong> gewählt – Bankspieler sind nach ihrer Stärke auf dieser Position sortiert.</span><button type="button" id="nl-clear" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button></div>` : ''}
                ${st.sentOff.length ? `<p style="font-size:0.64rem; color:#a82424;">🟥 Unterzahl: ${st.sentOff.length} Spieler vom Platz gestellt – sein Platz bleibt leer.</p>` : ''}
                ${natLiveMyPitchHtml(st)}
                <h4 style="font-size:0.76rem; color:var(--ic-green); margin:6px 0 4px 0;">🪑 ERSATZBANK (${st.bench.length})${running ? ` • Wechsel ${st.subsUsed}/${NAT_LIVE_MAX_SUBS}` : ''}</h4>
                ${natLiveBenchHtml(st)}
            </div>`;
    }
    const halftimeBox = st.phase === 'HALFTIME' || st.phase === 'ET_BREAK' ? `
        <div class="live-pause-banner"><strong>${st.phase === 'HALFTIME' ? '⏸ HALBZEIT' : '⏱️ GLEICH GEHT ES IN DIE VERLÄNGERUNG'}</strong><br>
        <span style="font-size:0.68rem;">Jetzt ist Zeit für Wechsel, eine neue Formation oder eine andere Taktik (📋 TAKTIK & WECHSEL).</span>
        ${natLiveGradesHtml(st, false)}
        ${natLiveHtTalkHtml(st)}
        <button type="button" id="nl-resume" class="bmh-btn gold-btn" style="width:100%; margin-top:6px;">▶ ${st.phase === 'HALFTIME' ? 'ANPFIFF 2. HALBZEIT' : 'VERLÄNGERUNG STARTEN'}</button></div>` : '';
    const ftBox = st.phase === 'FULLTIME' ? `
        <div class="match-report-card">
            <p style="color:var(--ic-gold); font-weight:bold;">🏁 ENDSTAND: ${natName(st.h)} ${st.hg}:${st.ag}${st.pens ? ` (i.E. ${st.penScore})` : (st.et ? ' n.V.' : '')} ${natName(st.a)}</p>
            ${st.scorers.length ? `<div class="match-events-list">${st.scorers.map(sc => `⚽ ${sc[2]}' ${escHtml(sc[1])} (${natName(sc[0] === 'h' ? st.h : st.a)})`).join('<br>')}</div>` : ''}
            ${natLiveGradesHtml(st, true)}
            <button type="button" id="nl-finish" class="bmh-btn gold-btn" style="width:100%; margin-top:6px;">✔ ERGEBNIS ÜBERNEHMEN</button>
        </div>` : '';
    const lineupBox = st.phase === 'LINEUP' ? `
        <div class="bmh-box" style="padding:8px; background:var(--ib-pale); border-color:var(--ibd-green2);">
            <p style="font-size:0.72rem;"><strong>🌍 ${natName(st.me)}</strong> gegen <strong>${natName(st.opp)}</strong> (System ${st.oppFormation}) • ${st.ctx.homeAdv ? (st.side === 'h' ? '🏟️ Heimspiel' : '🚌 Auswärtsspiel') : '🏟️ neutraler Ort'}${st.ctx.knockout ? ' • K.-o.-Spiel (Verlängerung & Elfmeterschießen möglich)' : ''}</p>
            ${natLiveMatchupHtml(st)}
            ${natLivePreTalkHtml(st)}
            <div style="display:flex; gap:6px; margin-top:6px;">
                <button type="button" id="nl-kickoff" class="bmh-btn primary" style="flex:2;">▶ ANPFIFF</button>
                <button type="button" id="nl-sim" class="bmh-btn small-btn" style="flex:1;">⏩ NUR ERGEBNIS</button>
            </div>
        </div>` : '';
    viewport.innerHTML = `
        ${natLiveScoreHtml(st)}
        ${lineupBox}${halftimeBox}${ftBox}
        <div class="sub-tab-bar ${tabs.length === 2 ? 'two-tabs' : ''}">${tabs.map(([k, l]) => `<button type="button" class="sub-tab-btn ${st.tab === k ? 'active' : ''}" data-nltab="${k}">${l}</button>`).join('')}</div>
        ${body}`;
    bindNatLiveView(viewport);
}

function bindNatLiveView(viewport) {
    const st = natLiveState;
    if (!st) return;
    const rer = () => renderView('natlive');
    viewport.querySelectorAll('[data-nltab]').forEach(b => b.addEventListener('click', (e) => {
        st.tab = e.currentTarget.dataset.nltab;
        // Beim Umstellen pausiert das Spiel automatisch (sonst springen die Knöpfe weg)
        if (st.tab === 'lineup' && ['FIRST_HALF', 'SECOND_HALF', 'ET'].includes(st.phase) && !st.paused) { st.paused = true; stopNatLiveTimer(); setStatus('⏸ Spiel pausiert – Wechsel & Taktik.'); renderHeader(); }
        rer();
    }));
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('nl-kickoff', natLiveKickoff);
    viewport.querySelectorAll('.nl-pretalk').forEach(b => b.addEventListener('click', (e) => natLiveApplyPreTalk(e.currentTarget.dataset.talk)));
    viewport.querySelectorAll('.nl-httalk').forEach(b => b.addEventListener('click', (e) => natLiveApplyHtTalk(e.currentTarget.dataset.talk)));
    on('nl-sim', natLiveSimulate);
    on('nl-finish', natLiveFinish);
    on('nl-resume', natLiveResume);
    on('nl-auto', natLiveAutoLineup);
    on('nl-clear', () => { st.selSlot = null; st.selBench = null; rer(); });
    on('nl-pause', () => { if (st.phase === 'HALFTIME' || st.phase === 'ET_BREAK') natLiveResume(); else natLiveTogglePause(); });
    on('nl-skip', () => {
        // bis zur nächsten Unterbrechung (Halbzeit / Ende) ohne Anzeige durchrechnen
        if (st.phase === 'HALFTIME' || st.phase === 'ET_BREAK') natLiveResume();
        stopNatLiveTimer();
        st.paused = false;
        const muted = SoundFX.eventsMuted;
        SoundFX.eventsMuted = true;
        let guard = 0;
        while (natLiveState && !natLiveState.paused && guard++ < 130) natLiveTick();
        SoundFX.eventsMuted = muted;
        renderHeader();
        renderView('natlive');
    });
    viewport.querySelectorAll('.nl-speed').forEach(b => b.addEventListener('click', (e) => {
        st.speed = parseInt(e.currentTarget.dataset.sp, 10) || 1;
        if (!st.paused) startNatLiveTimer();
        rer();
    }));
    viewport.querySelectorAll('.nl-slot').forEach(n => n.addEventListener('click', (e) => {
        if (st.phase === 'FULLTIME') return;
        natLiveSelectSlot(parseInt(e.currentTarget.dataset.slot, 10));
    }));
    viewport.querySelectorAll('.nl-bench').forEach(b => b.addEventListener('click', (e) => {
        if (st.phase === 'FULLTIME') return;
        natLiveSelectBench(e.currentTarget.dataset.pid);
    }));
    const f = document.getElementById('nl-formation');
    if (f) f.addEventListener('change', (e) => natLiveSetFormation(e.target.value));
    const tac = document.getElementById('nl-tactic');
    if (tac) tac.addEventListener('change', (e) => {
        GameState.intl.userTactic = e.target.value;
        if (natLiveIsRunning(st)) natLiveLog(`${Math.max(1, st.minute)}'`, 'info', `📋 Neue Taktik: ${{ off: 'offensiv', bal: 'ausgewogen', def: 'defensiv' }[e.target.value]}.`);
        rer();
    });
}

// Hinweis-Banner (Hauptmenü, Büro, Kalender)
function buildNatLiveBannerHtml() {
    if (!natLiveHasPending()) return '';
    const q = natLiveQueue();
    return `<div class="bmh-box" style="padding:8px; background:#e7f5ff; border-color:#1c5fb8;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <div style="font-size:0.72rem;"><strong>🌍 LÄNDERSPIEL${q.length > 1 ? 'E' : ''} WARTEN (${q.length})</strong><br>${q.map(e => `${formatGameDate(e.d)}: ${natFlagSvg(e.h, 9)} ${natName(e.h)} – ${natName(e.a)} ${natFlagSvg(e.a, 9)} <span style="font-size:0.6rem;">(${escHtml(e.comp)})</span>`).join('<br>')}</div>
            <button type="button" id="btn-natlive-open" class="bmh-btn primary small-btn">⚽ JETZT SPIELEN</button>
        </div></div>`;
}
function bindNatLiveBanner() {
    const b = document.getElementById('btn-natlive-open');
    if (b) b.addEventListener('click', () => natLiveOpenNext());
}

// ==========================================
// v1.28: ANSPRACHEN IM LÄNDERSPIEL (vor dem Spiel & in der Halbzeit)
// Gleiche Ansprachen wie im Verein. Die Wirkung hängt von der Lage ab (Favorit/Außenseiter, Turnier,
// Spielstand) und vom Charakter der Spieler. Die Vereins-Motivation der Spieler bleibt unberührt.
// ==========================================
function natLivePreContext(st) {
    const s = natLiveStrengths(st);
    const diff = s.my - s.op;
    const starters = natLiveMySlots(st).filter(x => x.p && !x.p.virtual).map(x => x.p);
    const big = st.kind === 'tour';
    return {
        oppName: natName(st.opp), diff, role: diff < -0.45 ? 'underdog' : (diff > 0.55 ? 'favorite' : 'even'),
        lowMood: false, highMood: false, streakL: false, streakW: false, big, euro: false, final: st.stage === 'f',
        hot: starters.filter(p => hasTrait(p, 'hothead')).length, diva: starters.filter(p => hasTrait(p, 'diva')).length,
        leader: starters.filter(p => hasTrait(p, 'leader')).length, pro: starters.filter(p => hasTrait(p, 'pro')).length,
        starters
    };
}
function natLiveApplyPreTalk(id) {
    const st = natLiveState;
    if (!st || st.phase !== 'LINEUP' || st.preTalk) return;
    const opt = PRE_TALK_OPTIONS.find(o => o.id === id);
    if (!opt) return;
    const c = natLivePreContext(st);
    const fit = preTalkFit(id, c);
    const pBack = Math.max(0.02, Math.min(0.60, (0.14 - fit * 0.20) * PRE_TALK_RISK[id]));
    const pGood = Math.max(0.20, Math.min(0.92, 0.55 + fit * 0.40));
    let result = 'meh';
    if (Math.random() < pBack) result = 'backfire';
    else if (Math.random() < pGood) result = 'good';
    const base = PRE_TALK_BASE[id];
    let str, card;
    if (result === 'good') { let k = Math.max(0.85, Math.min(1.35, 0.85 + 0.45 * Math.max(0, fit))); if (c.leader) k *= 1.12; str = base.str * k; card = base.card; }
    else if (result === 'meh') { str = base.str * 0.3; card = 1; }
    else { str = PRE_TALK_BACKFIRE[id].str; card = PRE_TALK_BACKFIRE[id].card; }
    if (id === 'fire' && c.hot > 0) card = Math.min(1.5, card + 0.08 * c.hot);
    st.preStr = parseFloat(str.toFixed(2));
    st.preCard = card;
    st.preTalk = {
        label: `${opt.icon} ${opt.short} (${result === 'good' ? 'wirkt' : (result === 'meh' ? 'verpufft' : 'geht nach hinten los')})`,
        text: pickFrom(PRE_TALK_TEXTS[id][result]), reactions: buildPreTalkReactions(id, result, c).map(r => r.text), result
    };
    SoundFX.playTeamTalk(PRE_TALK_SOUND[id]);
    setStatus(`🗣️ Ansprache: ${st.preTalk.label}`);
    renderView('natlive');
}
// Halbzeit: Wirkung abhängig vom Spielstand (Aufrütteln bei Rückstand, Loben bei Führung …)
function natLiveApplyHtTalk(id) {
    const st = natLiveState;
    if (!st || (st.phase !== 'HALFTIME' && st.phase !== 'ET_BREAK') || st.htTalk) return;
    const talk = TEAM_TALK_OPTIONS.find(o => o.id === id);
    if (!talk) return;
    const my = st.side === 'h' ? st.hg : st.ag, op = st.side === 'h' ? st.ag : st.hg;
    const lead = my - op;
    let k = 1;
    if (id === 'wake_up') k = lead < 0 ? 1.25 : (lead > 0 ? 0.3 : 0.8);
    else if (id === 'praise') k = lead > 0 ? 1.2 : (lead < 0 ? 0.4 : 0.9);
    else if (id === 'tactical') k = lead > 0 ? 1.15 : 0.9;
    else if (id === 'calm') k = Math.abs(lead) <= 1 ? 1.1 : 0.8;
    if (id === 'wake_up' && lead > 0 && Math.random() < 0.35) k = -0.4;         // Überheblichkeit: wirkt sich negativ aus
    st.htStr = parseFloat(((st.htStr || 0) + talk.strBonus * k).toFixed(2));
    st.htCard = talk.cardMult;
    st.htTalk = `${talk.icon} ${talk.title} – ${k >= 1.1 ? 'kommt genau richtig an!' : (k >= 0.75 ? 'wirkt.' : (k > 0 ? 'verpufft weitgehend.' : 'geht nach hinten los – die Spieler wirken überheblich.'))}`;
    natLiveLog(`${st.minute}'`, 'info', `🗣️ Kabinenansprache: ${st.htTalk}`);
    if (talk.id !== 'none') SoundFX.playTeamTalk(talk.id);
    renderView('natlive');
}

// ---------- Noten (1,0 – 6,0) für deine Nationalspieler ----------
function natLiveLastPos(st, id) {
    const pm = st.posMins[id];
    if (!pm) return null;
    return Object.keys(pm).sort((a, b) => pm[b] - pm[a])[0];
}
function natLiveGradeFor(st, p) {
    const mins = st.mins[p.id] || 0;
    if (mins < 15) return null;
    const pos = natLiveLastPos(st, p.id) || p.pos;
    const eff = natLiveSlotEff(p, pos, null);
    let g = clampNum(3.55 - 0.27 * (eff - 7.0), 2.7, 4.3);
    if (st.gradeNoise[p.id] === undefined) st.gradeNoise[p.id] = clampNum(gaussRandom() * 0.4, -0.9, 0.9);
    g += st.gradeNoise[p.id];
    const gf = st.side === 'h' ? st.hg : st.ag, ga = st.side === 'h' ? st.ag : st.hg;
    if (gf > ga) g -= 0.12; else if (gf < ga) g += 0.12;
    if (pos === 'TW') g += ga === 0 ? -0.35 : 0.28 * ga - 0.10;
    else if (['IV', 'LV', 'RV'].includes(pos)) g += ga === 0 ? -0.25 : 0.18 * ga - 0.10;
    else if (['DM', 'ZM', 'LM', 'RM', 'OM'].includes(pos)) g += 0.07 * ga - 0.05 * Math.min(gf, 3);
    else g += -0.05 * Math.min(gf, 3);
    const goals = st.scorers.filter(sc => sc[0] === st.side && sc[3] === p.id).length;
    if (goals) g -= 0.85 + 0.55 * (goals - 1);
    if (st.yellow[p.id]) g += 0.15;
    if (st.sentOff.includes(p.id)) g += 2.0;
    if (mins < 90) g = 3.55 + (g - 3.55) * Math.max(0.35, mins / 90);
    return clampNum(g, 1.0, 6.0);
}
function natLiveGradeRows(st) {
    return st.squad.map(natPlayerById).filter(Boolean).map(p => ({ p, g: natLiveGradeFor(st, p), pos: natLiveLastPos(st, p.id) || p.pos }))
        .filter(r => typeof r.g === 'number').sort((a, b) => a.g - b.g);
}
function natLiveGradesHtml(st, full) {
    const rows = natLiveGradeRows(st);
    if (!rows.length) return '';
    if (!full) {
        const best = rows.slice(0, 3), worst = rows.slice(-3).reverse().filter(r => !best.includes(r));
        const line = (r) => `<span class="grade-line">${gradeBadgeHtml(r.g)} ${escHtml(getShortName(r.p.name))} <em>(${r.pos})</em></span>`;
        return `<div class="ht-grades"><strong style="font-size:0.70rem;">📝 NOTEN ZUR ${st.phase === 'ET_BREAK' ? 'VERLÄNGERUNG' : 'HALBZEIT'}</strong>
            <div style="display:flex; gap:8px; margin-top:3px; flex-wrap:wrap;">
                <div style="flex:1; min-width:120px;"><span style="font-size:0.60rem; color:var(--ic-lime);">STARK</span><br>${best.map(line).join('<br>')}</div>
                <div style="flex:1; min-width:120px;"><span style="font-size:0.60rem; color:#ff8787;">SCHWACH</span><br>${worst.length ? worst.map(line).join('<br>') : '–'}</div>
            </div></div>`;
    }
    const motm = rows.find(r => (st.mins[r.p.id] || 0) >= 45) || rows[0];
    return `<div class="match-events-list" style="margin-top:4px;"><strong style="color:var(--ic-gold);">📝 NOTEN ${natName(st.me).toUpperCase()}</strong><br>
        ${rows.map(r => `<span class="grade-chip ${gradeClass(r.g)}">${gradeLabel(r.g)} ${escHtml(getShortName(r.p.name))}</span>`).join(' ')}
        ${motm ? `<br>⭐ <strong>Spieler des Spiels:</strong> ${escHtml(motm.p.name)} (${gradeLabel(motm.g)})` : ''}</div>`;
}
// Beim Übernehmen: Noten speichern (eigener Länderspiel-Schnitt), Form anpassen, Positionen lernen
function natLiveApplyAfterMatch(st) {
    const rows = natLiveGradeRows(st);
    rows.forEach(r => {
        const p = r.p;
        if (p.virtual) return;
        p.intlGradeSum = parseFloat(((p.intlGradeSum || 0) + r.g).toFixed(2));
        p.intlGradeCount = (p.intlGradeCount || 0) + 1;
        updatePlayerForm(p, r.g, true);
    });
    const real = st.squad.map(natPlayerById).filter(p => p && !p.virtual);
    learnPositionsFor(real, st.posMins, ' in der Nationalmannschaft');
    const motm = rows.find(r => (st.mins[r.p.id] || 0) >= 45);
    return motm ? `⭐ Spieler des Spiels: ${motm.p.name} (${gradeLabel(motm.g)})` : '';
}

// ---------- Ansichts-Bausteine ----------
function natLivePreTalkHtml(st) {
    if (st.preTalk) return `<div class="pretalk-result" style="font-size:0.66rem; margin-top:6px;"><strong>🗣️ ${st.preTalk.label}</strong><br>${escHtml(st.preTalk.text)}${st.preTalk.reactions.length ? '<br>' + st.preTalk.reactions.map(escHtml).join('<br>') : ''}</div>`;
    return `<div style="margin-top:6px;"><strong style="font-size:0.68rem;">🗣️ ANSPRACHE VOR DEM SPIEL</strong> <span style="font-size:0.6rem;">(freiwillig)</span>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px; margin-top:3px;">${PRE_TALK_OPTIONS.map(o => `<button type="button" class="bmh-btn small-btn nl-pretalk" data-talk="${o.id}" title="${escAttr(o.desc)}" style="font-size:0.62rem; padding:4px;">${o.icon} ${o.short}</button>`).join('')}</div></div>`;
}
function natLiveHtTalkHtml(st) {
    if (st.htTalk) return `<p style="font-size:0.66rem; margin-top:4px;">🗣️ ${escHtml(st.htTalk)}</p>`;
    return `<div style="margin-top:6px;"><strong style="font-size:0.68rem;">🗣️ KABINENANSPRACHE</strong>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px; margin-top:3px;">${TEAM_TALK_OPTIONS.map(o => `<button type="button" class="bmh-btn small-btn nl-httalk" data-talk="${o.id}" title="${escAttr(o.desc)}" style="font-size:0.60rem; padding:4px;">${o.icon} ${escHtml(o.title.split(' (')[0])}</button>`).join('')}</div></div>`;
}
function natLiveMatchupHtml(st) {
    return `<p style="font-size:0.64rem; margin:3px 0;">📋 Dein ${st.formation} gegen ${st.oppFormation}${st.oppCounter ? ' (🧠 gezielt gegen dein System gewählt)' : ''}: ${formationMatchupBadge(FORMATIONS[st.formation], FORMATIONS[st.oppFormation])}</p>`;
}
