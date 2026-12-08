// ==========================================
// FC MANAGER 27 - MODUL: STANDARDS, ELFMETERSCHÜTZEN & GEGNER-AUFSTELLUNG
// • Unter 📋 TAKTIK legst du feste Schützen fest: Freistöße, Elfmeter, Ecken links, Ecken rechts.
//   Steht der Schütze nicht (mehr) auf dem Platz, übernimmt automatisch der beste verfügbare Spieler.
// • Vor dem Elfmeterschießen wählst du die 5 Schützen und ihre Reihenfolge – oder lässt den Co-Trainer entscheiden.
// • Im Live-Ticker kannst du die gegnerische Aufstellung auf dem Spielfeld anzeigen.
// ==========================================

const SET_PIECE_KINDS = {
    fk:  { icon: '🎯', label: 'Freistöße',     short: 'FREISTOSS' },
    pen: { icon: '🥅', label: 'Elfmeter',      short: 'ELFMETER' },
    cl:  { icon: '⛳', label: 'Ecken links',   short: 'ECKE LINKS' },
    cr:  { icon: '⛳', label: 'Ecken rechts',  short: 'ECKE RECHTS' }
};

function ensureSetPieces() {
    if (!GameState.tactics.setPieces || typeof GameState.tactics.setPieces !== 'object') {
        GameState.tactics.setPieces = { fk: null, pen: null, cl: null, cr: null };
    }
    return GameState.tactics.setPieces;
}

// Spieler, die gerade auf dem Platz stehen (live: ohne Verletzte/Rote Karte)
function getOnPitchPlayers() {
    const sq = getClubPlayers();
    const st = liveMatchState;
    return (GameState.tactics.lineup || []).map(id => sq.find(p => p.id === id)).filter(p => {
        if (!p) return false;
        if (st && st.userMatch) {
            if ((st.sentOffIds || []).includes(p.id) || (st.injuredIds || []).includes(p.id) || (st.subbedOutIds || []).includes(p.id)) return false;
        }
        return true;
    });
}

// Eignung eines Spielers für eine Standardsituation
function setPieceScore(p, kind) {
    if (!p) return -99;
    if (p.pos === 'TW') return -50;
    const attr = (k) => (getPlayerAttr(p, k) || p.rating);
    let s;
    if (kind === 'pen') s = attr('shoot') * 0.7 + attr('iq') * 0.3 + (hasSkill(p, 'elfmeter') ? 2.5 : 0) + (hasSkill(p, 'freistoss') ? 0.4 : 0);
    else if (kind === 'fk') s = attr('shoot') * 0.5 + attr('tech') * 0.5 + (hasSkill(p, 'freistoss') ? 2.5 : 0);
    else {
        s = attr('tech') * 0.8 + attr('iq') * 0.2 + (hasSkill(p, 'freistoss') ? 1.2 : 0) + (hasSkill(p, 'zauber') ? 0.5 : 0);
        const side = kind === 'cl' ? ['LM', 'LA', 'LV'] : ['RM', 'RA', 'RV'];
        if (side.includes(p.pos)) s += 0.4;
        if (['IV', 'ST'].includes(p.pos)) s -= 0.6;          // Kopfballspieler sollen in den Strafraum
    }
    return s;
}

function getAutoSetPieceTaker(kind, pool = null) {
    const list = (pool || getOnPitchPlayers()).filter(p => p.pos !== 'TW');
    if (!list.length) return null;
    return [...list].sort((a, b) => setPieceScore(b, kind) - setPieceScore(a, kind))[0];
}

// Schütze für eine Standardsituation – festgelegter Spieler, sonst automatisch
function getSetPieceTaker(kind) {
    const sp = ensureSetPieces();
    const on = getOnPitchPlayers();
    const chosen = sp[kind] ? on.find(p => p.id === sp[kind]) : null;
    return chosen || getAutoSetPieceTaker(kind, on);
}

// Ausführender für beliebige Vereine (KI: bester Spieler der Live-Aufstellung)
function pickSetPieceTakerFor(clubId, kind) {
    if (clubId === GameState.activeClubId) {
        const p = getSetPieceTaker(kind);
        return p ? { id: p.id, name: p.name } : null;
    }
    const xi = liveMatchState ? getLiveSideXI(clubId) : null;
    if (!xi || !xi.outfield.length) return null;
    const real = xi.outfield.map(x => (x.id ? GameState.players.find(p => p.id === x.id) : null)).filter(Boolean);
    if (real.length) {
        const best = [...real].sort((a, b) => setPieceScore(b, kind) - setPieceScore(a, kind))[0];
        return { id: best.id, name: best.name };
    }
    const order = [...xi.outfield].sort((a, b) => (ATTACK_WEIGHTS[b.pos] || 1) - (ATTACK_WEIGHTS[a.pos] || 1));
    return { id: null, name: order[0].name };
}

// ---------- Taktik-Ansicht ----------
function buildSetPiecesHtml() {
    const sp = ensureSetPieces();
    const sq = getClubPlayers();
    const lineupIds = new Set((GameState.tactics.lineup || []).filter(Boolean));
    const benchIds = new Set((GameState.tactics.bench || []).filter(Boolean));
    const cand = sq.filter(p => p.pos !== 'TW' && (lineupIds.has(p.id) || benchIds.has(p.id)))
        .sort((a, b) => (lineupIds.has(b.id) - lineupIds.has(a.id)) || (b.rating - a.rating));
    const rows = Object.keys(SET_PIECE_KINDS).map(k => {
        const meta = SET_PIECE_KINDS[k];
        const auto = getAutoSetPieceTaker(k, sq.filter(p => lineupIds.has(p.id)));
        const cur = sp[k] ? sq.find(p => p.id === sp[k]) : null;
        const warn = cur && !lineupIds.has(cur.id) ? ' <span style="color:#a82424;" title="Steht nicht in der Startelf – bis zu seiner Einwechslung schießt der Automatik-Schütze">⚠️</span>' : '';
        const opts = [`<option value="">🤖 Automatisch${auto ? ` (${escHtml(getAbbrevName(auto.name))})` : ''}</option>`]
            .concat(cand.map(p => `<option value="${p.id}" ${sp[k] === p.id ? 'selected' : ''}>${lineupIds.has(p.id) ? '' : '🪑 '}${escHtml(getAbbrevName(p.name))} (${p.pos})${skillIconsHtml(p).replace(/<[^>]+>/g, '')}</option>`));
        if (cur && !cand.includes(cur)) opts.push(`<option value="${cur.id}" selected>${escHtml(getAbbrevName(cur.name))} (nicht im Kader)</option>`);
        return `<div class="setpiece-row">
                    <label for="sp-${k}">${meta.icon} ${meta.label}${warn}</label>
                    <select id="sp-${k}" class="bmh-select sp-select" data-kind="${k}">${opts.join('')}</select>
                </div>`;
    }).join('');
    return `
        <div class="bmh-box" style="padding:8px;">
            <div class="squad-zone-header">
                <span>🎯 <strong>STANDARDSITUATIONEN</strong></span>
                <span style="font-size:0.62rem; color:#444;">Schützen festlegen</span>
            </div>
            <div class="setpiece-grid">${rows}</div>
            <p style="font-size:0.6rem; color:#444; margin-top:4px;">Steht ein Schütze nicht auf dem Platz (Bank, Auswechslung, Verletzung), übernimmt automatisch der Beste. Fähigkeiten wie 🎯 Freistoßprofi oder 🥅 Elfmeterkönig wirken besonders, wenn der Spieler auch schießt.</p>
        </div>`;
}

function bindSetPieces(rerender) {
    document.querySelectorAll('.sp-select').forEach(sel => {
        sel.addEventListener('change', (e) => {
            const sp = ensureSetPieces();
            sp[e.target.dataset.kind] = e.target.value || null;
            saveGame();
            const p = e.target.value ? GameState.players.find(x => x.id === e.target.value) : null;
            setStatus(`${SET_PIECE_KINDS[e.target.dataset.kind].label}: ${p ? p.name : 'automatisch'}`);
            if (rerender) rerender();
        });
    });
}

// Bonus durch festgelegte Spezialisten (ersetzt die alte Pauschale "jeder Spezialist in der Startelf")
function getSetPieceGoalMult() {
    const fk = getSetPieceTaker('fk'), pen = getSetPieceTaker('pen');
    let m = 0;
    if (fk && hasSkill(fk, 'freistoss')) m += 0.03;
    if (pen && hasSkill(pen, 'elfmeter')) m += 0.02;
    const cornerHeaders = getOnPitchPlayers().filter(p => hasSkill(p, 'kopfball')).length;
    m += Math.min(0.02, cornerHeaders * 0.01);
    return 1 + m;
}

// ---------- Elfmeterschießen: Schützenwahl ----------
function getUserPenaltyCandidates() {
    return getOnPitchPlayers();
}
function coachPenaltyOrder() {
    const on = getUserPenaltyCandidates();
    const sp = ensureSetPieces();
    const sorted = [...on].sort((a, b) => setPieceScore(b, 'pen') - setPieceScore(a, 'pen'));
    // festgelegter Elfmeterschütze schießt als Erster (Co-Trainer respektiert die Taktik)
    const fixed = sp.pen ? sorted.find(p => p.id === sp.pen) : null;
    const order = fixed ? [fixed, ...sorted.filter(p => p !== fixed)] : sorted;
    return order.map(p => p.id);
}

// Wird vor dem ersten Elfmeter aufgerufen: eigene Schützenliste aus Auswahl bzw. Co-Trainer
function applyUserPenaltyOrder() {
    const st = liveMatchState;
    const ps = st && st.penState;
    if (!ps || ps.orderApplied) return;
    const on = getUserPenaltyCandidates();
    const coach = coachPenaltyOrder();
    let ids = (ps.userPick && ps.userPick.filter(Boolean).length) ? ps.userPick.filter(Boolean) : coach.slice(0, 5);
    ids = [...new Set(ids)].filter(id => on.some(p => p.id === id));
    coach.forEach(id => { if (!ids.includes(id)) ids.push(id); });           // danach alle übrigen (Sudden Death)
    const takers = ids.map(id => on.find(p => p.id === id)).filter(Boolean)
        .map(p => ({ id: p.id, name: p.name, bonus: (hasSkill(p, 'elfmeter') ? 0.06 : 0) + Math.max(-0.05, Math.min(0.04, (setPieceScore(p, 'pen') - 7) * 0.02)) }));
    const um = st.userMatch;
    if (um.homeId === GameState.activeClubId) ps.takersH = takers; else ps.takersA = takers;
    ps.orderApplied = true;
    const names = takers.slice(0, 5).map((t, i) => `${i + 1}. ${t.name}`).join(', ');
    addLiveTickerEntry("🎯", "system", "halftime", `📝 ${ps.userPick && ps.userPick.filter(Boolean).length ? 'Deine Schützen' : 'Der Co-Trainer hat die Schützen bestimmt'}: ${names}`);
}

function buildPenaltyPickHtml() {
    const st = liveMatchState;
    const ps = st.penState;
    const on = getUserPenaltyCandidates();
    const coach = coachPenaltyOrder();
    const pick = ps.userPick || coach.slice(0, 5);
    const sel = (i) => `<select class="bmh-select pen-pick" data-idx="${i}" style="margin-bottom:3px; font-size:0.7rem; padding:3px;">
            ${on.map(p => `<option value="${p.id}" ${pick[i] === p.id ? 'selected' : ''}>${i + 1}. ${escHtml(getAbbrevName(p.name))} (${p.pos})${hasSkill(p, 'elfmeter') ? ' 🥅' : ''} – Schuss ${(getPlayerAttr(p, 'shoot') || p.rating).toFixed(1)}</option>`).join('')}
        </select>`;
    const dup = new Set(pick.filter(Boolean)).size < pick.filter(Boolean).length;
    return `
        <p style="font-size:0.64rem; color:var(--ic-mint); margin:4px 0;">Wähle deine 5 Schützen in der Reihenfolge – oder überlasse es dem Co-Trainer. Steht es nach 5 Schützen unentschieden, schießen die übrigen Spieler weiter.</p>
        <div style="display:grid; grid-template-columns:1fr; gap:2px;">${[0, 1, 2, 3, 4].map(sel).join('')}</div>
        ${dup ? '<p style="font-size:0.62rem; color:#ffb3b3;">⚠️ Ein Spieler steht doppelt in der Liste – er schießt nur einmal, die Lücke füllt der Co-Trainer.</p>' : ''}
        <button id="btn-pen-coach" type="button" class="bmh-btn small-btn" style="width:100%; margin:4px 0;">🧑‍🏫 CO-TRAINER WÄHLT DIE SCHÜTZEN</button>`;
}

function bindPenaltyPick(rerender) {
    const st = liveMatchState;
    if (!st || !st.penState) return;
    document.querySelectorAll('.pen-pick').forEach(s => s.addEventListener('change', (e) => {
        const ps = st.penState;
        if (!ps.userPick) ps.userPick = coachPenaltyOrder().slice(0, 5);
        ps.userPick[parseInt(e.target.dataset.idx, 10)] = e.target.value;
        rerender();
    }));
    const c = document.getElementById('btn-pen-coach');
    if (c) c.addEventListener('click', () => { st.penState.userPick = null; setStatus('Der Co-Trainer bestimmt die Schützen.'); rerender(); });
}

// ---------- Pausenbildschirm in der Verlängerung / vor dem Elfmeterschießen ----------
function buildExtraTimeBreakHtml() {
    const st = liveMatchState;
    if (!st || !st.etBreak || !st.isPaused || st.phase !== 'SECOND_HALF') return '';
    const um = st.userMatch;
    const title = st.etBreak === 'start' ? '⏱️ VERLÄNGERUNG – PAUSE NACH 90 MINUTEN'
        : (st.etBreak === 'half' ? '⏸ HALBZEIT IN DER VERLÄNGERUNG (105.)' : '🎯 PAUSE VOR DEM ELFMETERSCHIESSEN');
    const next = st.etBreak === 'start' ? "▶ ANPFIFF VERLÄNGERUNG (91')" : (st.etBreak === 'half' ? "▶ ANPFIFF 2. HÄLFTE DER VERLÄNGERUNG (106')" : '▶ ELFMETERSCHIESSEN STARTEN');
    const talk = st.etBreak !== 'pens' ? `
        <div class="teamtalk-grid" style="gap:4px; margin-bottom:6px;">
            ${ET_TALKS.map(t => `<button type="button" class="teamtalk-btn btn-et-talk ${st.etTalk === t.id ? 'selected' : ''}" data-talk="${t.id}" style="padding:4px 6px;"><strong style="font-size:0.68rem;">${t.icon} ${t.title}</strong><span style="display:block; font-size:0.58rem; color:var(--ic-mint);">${t.desc}</span></button>`).join('')}
        </div>` : buildPenaltyPickHtml();
    return `
        <div class="negotiation-box" style="padding:8px; margin-bottom:6px;">
            <h3 style="font-size:0.78rem; margin-bottom:2px;">${title}</h3>
            <p style="font-size:0.7rem; margin:2px 0 6px 0;">Stand: <strong>${um.homeName} ${um.homeGoals}:${um.awayGoals} ${um.awayName}</strong> • Wechsel ${st.subsUsed}/${st.maxSubs}</p>
            ${st.etBreak !== 'pens' ? buildHalftimeGradesHtml() : ''}
            ${talk}
            ${st.etBreak !== 'pens' ? '<button id="btn-et-open-tactics" type="button" class="bmh-btn small-btn" style="width:100%; margin-bottom:6px;">📋 TAKTIK, WECHSEL & FORMATION ANPASSEN</button>' : ''}
            <button id="btn-et-continue" class="bmh-btn gold-btn" style="width:100%; padding:9px; font-size:0.80rem;">${next}</button>
        </div>`;
}

// Kurze Ansprachen in der Verlängerung (kleine Wirkung)
const ET_TALKS = [
    { id: 'none', icon: '🤐', title: 'Keine Ansprache', desc: 'Die Spieler wissen, worum es geht.', str: 0, fit: 0 },
    { id: 'push', icon: '🔥', title: 'Letzte Reserven!', desc: 'Mehr Druck – kostet Kraft.', str: 0.10, fit: -4 },
    { id: 'calm', icon: '🧘', title: 'Ruhig bleiben', desc: 'Kräfte einteilen, keine Fehler.', str: 0.03, fit: 3 },
    { id: 'pens', icon: '🎯', title: 'Auf Elfmeter spielen', desc: 'Hinten dicht, notfalls ins Elfmeterschießen.', str: -0.05, fit: 2, def: true }
];

function applyEtTalk(id) {
    const st = liveMatchState;
    const t = ET_TALKS.find(x => x.id === id);
    if (!st || !t) return;
    const prev = ET_TALKS.find(x => x.id === st.etTalk);
    if (prev) st.teamTalkStrengthBonus = (st.teamTalkStrengthBonus || 0) - prev.str;
    st.etTalk = id;
    st.teamTalkStrengthBonus = (st.teamTalkStrengthBonus || 0) + t.str;
    if (t.fit && !prev) getOnPitchPlayers().forEach(p => { p.fit = Math.max(20, Math.min(100, getFitness(p) + t.fit)); });
}

function bindExtraTimeBreak(rerender) {
    const st = liveMatchState;
    if (!st || !st.etBreak) return;
    document.querySelectorAll('.btn-et-talk').forEach(b => b.addEventListener('click', (e) => { applyEtTalk(e.currentTarget.dataset.talk); rerender(); }));
    const tac = document.getElementById('btn-et-open-tactics');
    if (tac) tac.addEventListener('click', () => { st.activeSubTab = 'livetactics'; UI.liveTacticsDisplayMode = 'pitch'; rerender(); });
    const go = document.getElementById('btn-et-continue');
    if (go) go.addEventListener('click', () => { resumeFromEtBreak(); });
    bindPenaltyPick(rerender);
}

function resumeFromEtBreak() {
    const st = liveMatchState;
    if (!st) return;
    if (st.etBreak === 'pens') applyUserPenaltyOrder();
    st.etBreak = null;
    st.etTalk = null;
    st.isPaused = false;
    st.pauseReason = '';
    st.activeSubTab = 'ticker';
    if (SoundFX.playWhistle) SoundFX.playWhistle('kickoff');
    startLiveTickerTimer();
    renderHeader();
    renderView('liveticker');
}

// ---------- Gegner-Aufstellung auf dem Spielfeld ----------
// v1.27: Der Gegner steht nach seiner Formation auf dem Feld (gleiche Koordinaten wie bei deinem Team).
// Jeder Knoten zeigt die Position, auf der er spielt, seine Stärke dort (rot = nicht seine Position)
// und darunter seine Positionen. Darunter folgt die Ersatzbank mit allen Positionen.
function buildOppPitchNodesHtml(list, formation, opts = {}) {
    const coords = FORMATION_COORDS[formation] || FORMATION_COORDS['4-4-2'];
    const sentNames = opts.sentNames || [];
    return list.map((x, i) => {
        const c = coords[typeof x.slot === 'number' ? x.slot : i] || { x: 50, y: 50 };
        const real = x.p || (x.id ? GameState.players.find(pp => pp.id === x.id) : null);
        const sent = sentNames.includes(x.name);
        const kind = real ? positionFitKind(real, x.pos) : 'main';
        const mismatch = kind !== 'main' && kind !== 'second';
        const eff = typeof x.eff === 'number' ? x.eff : (real ? applyPositionPenalty(real.rating, real, x.pos) : null);
        return `<div class="pitch-node opp-node ${sent ? 'empty-slot' : ''} ${mismatch ? 'mismatch' : ''}" style="left:${c.x}%; top:${c.y}%;" title="${escAttr(x.name)}${real ? ` – ${getPlayerPositions(real).join('/')} • ${POSITION_FIT_LABEL[kind]}` : ''}">
                    <div class="pitch-node-top"><span class="pitch-node-pos">${x.pos}</span>${eff !== null ? `<span class="pitch-node-rating">${eff.toFixed(1)}</span>` : ''}</div>
                    ${real ? secondPosHtml(real, x.pos) : ''}
                    <div class="pitch-node-name">${sent ? '🟥 ' : ''}${escHtml(getShortName(x.name))}${real && !opts.noSkills ? ' ' + skillIconsHtml(real) : ''}</div>
                </div>`;
    }).join('');
}
function buildOppBenchHtml(players) {
    if (!players || !players.length) return '';
    return `<div class="opp-bench"><strong>🪑 Bank:</strong> ${players.map(p => `<span class="opp-bench-item">${posListHtml(p)} ${escHtml(getAbbrevName(p.name))} <b>${(p.rating || 0).toFixed(1)}</b></span>`).join('')}</div>`;
}

function buildOpponentPitchHtml() {
    const st = liveMatchState;
    const um = st.userMatch;
    const oppId = um.homeId === GameState.activeClubId ? um.awayId : um.homeId;
    getLiveSideXI(oppId);                                  // legt Aufstellung & Formation fest
    const list = (st.xiCache && st.xiCache[oppId]) || [];
    const formation = (st.oppFormation && st.oppFormation[oppId]) || '4-4-2';
    const benchIds = (st.oppBench && st.oppBench[oppId]) || [];
    const bench = benchIds.map(id => GameState.players.find(p => p.id === id)).filter(Boolean);
    const oppName = getAnyClubName(oppId);
    const off = list.filter(x => x.id && positionFitKind(GameState.players.find(p => p.id === x.id), x.pos) !== 'main' && positionFitKind(GameState.players.find(p => p.id === x.id), x.pos) !== 'second').length;
    return `
        <p style="font-size:0.66rem; margin:2px 0 4px 0;"><strong>👀 ${escHtml(oppName)} • System ${formation}</strong>${(() => { const cs = getAiCoachStyleInfo(oppId); const t = st.aiTac; return cs ? ` • ${cs.icon} ${cs.label}${t && t.mood ? (t.mood > 0 ? ' • <span style="color:#a82424;">⚔️ volles Risiko</span>' : ' • 🧱 mauert') : ''}${t && t.subs ? ` • ${t.subs} Wechsel` : ''}` : ''; })()} • Spielstärke ca. ${calculateLiveClubStrength(oppId, um.homeId === oppId).toFixed(1)}${off ? ` • <span style="color:#a82424;">${off} Spieler auf ungewohnter Position</span>` : ''}${list.some(x => x.id) && getAiLineup(oppId).counter ? ' • 🧠 gezielt gegen dein System gewählt' : ''}<br>Dein System ${escHtml(GameState.tactics.formation === 'custom' ? describeCustomFormation() : GameState.tactics.formation)} gegen ${formation}: ${formationMatchupBadge(getFormationSlots(), FORMATIONS[formation] || FORMATIONS['4-4-2'])}</p>
        <div class="pitch-board live-pitch-board opp-pitch">
            <div class="pitch-halfline"></div><div class="pitch-circle"></div><div class="pitch-box-top"></div><div class="pitch-box-bottom"></div>
            ${buildOppPitchNodesHtml(list, formation, { sentNames: st.oppSentOff || [] })}
        </div>
        ${buildOppBenchHtml(bench)}`;
}
