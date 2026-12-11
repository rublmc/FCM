// ==========================================
// FC MANAGER 27 - MODUL: MANNSCHAFTSKAPITÄN (v1.32)
// • Zwei Wege: Du bestimmst Kapitän & Stellvertreter selbst – oder die Mannschaft wählt (Abstimmung mit Stimmen je Spieler).
// • Die Mannschaft stimmt nach Persönlichkeit, Erfahrung, Alter, Stammplatz und Vereinszugehörigkeit ab.
// • Wirkung: Steht der Kapitän (bzw. Stellvertreter) auf dem Platz, gibt es einen kleinen Stärke- und Motivationsschub.
//   Ein Führungsspieler (👑) als Kapitän wirkt stärker, eine Diva oder ein Hitzkopf etwas schwächer.
// • Folgen: Übergehst du den Wunschkandidaten der Mannschaft oder setzt den Kapitän ab, kostet das Stimmung.
// • Verlässt der Kapitän den Verein, rückt der Stellvertreter nach (bzw. die Mannschaft wählt neu).
// Gespeichert in GameState.captain = { mode, captainId, viceId, vote, since, history }
// ==========================================

const CAPTAIN_TRAIT_SCORE = { leader: 3.0, pro: 1.4, loyal: 1.1, clutch: 0.4, normal: 0, fragile: -0.2, lazy: -1.6, hothead: -1.4, diva: -1.2 };

function ensureCaptain() {
    if (!GameState.captain || typeof GameState.captain !== 'object') {
        GameState.captain = { mode: 'team', captainId: null, viceId: null, vote: null, since: null, history: [] };
    }
    const c = GameState.captain;
    if (!Array.isArray(c.history)) c.history = [];
    const ids = new Set(getClubPlayers().map(p => p.id));
    // Kapitän oder Stellvertreter nicht mehr im Verein (Verkauf, Vertragsende, Leihe beendet)
    if (c.captainId && !ids.has(c.captainId)) captainLeft('captain');
    if (c.viceId && !ids.has(c.viceId)) c.viceId = null;
    if (!c.captainId && getClubPlayers().length >= 11) {
        // Neuer Spielstand oder Verein: Die Mannschaft wählt still einen Kapitän
        const res = runCaptainVote(true);
        c.captainId = res.ranking[0] ? res.ranking[0].id : null;
        c.viceId = res.ranking[1] ? res.ranking[1].id : null;
        c.vote = res;
        c.since = GameState.meta.season;
    }
    return c;
}

function getCaptain() {
    const c = ensureCaptain();
    return c.captainId ? GameState.players.find(p => p.id === c.captainId) || null : null;
}
function getViceCaptain() {
    const c = ensureCaptain();
    return c.viceId ? GameState.players.find(p => p.id === c.viceId) || null : null;
}

// Wer trägt heute die Binde? Kapitän, sonst Stellvertreter, sonst der erfahrenste Spieler in der Startelf
function getArmbandId(lineup = GameState.tactics.lineup) {
    if (GameState.natCtx) return null;
    const c = GameState.captain || {};
    const on = new Set((lineup || []).filter(Boolean));
    if (c.captainId && on.has(c.captainId)) return c.captainId;
    if (c.viceId && on.has(c.viceId)) return c.viceId;
    const xi = getClubPlayers().filter(p => on.has(p.id));
    if (!xi.length) return null;
    return [...xi].sort((a, b) => captainCandidateScore(b) - captainCandidateScore(a))[0].id;
}

// Ansehen eines Spielers in der Kabine (Grundlage der Abstimmung)
function captainCandidateScore(p) {
    let s = 0;
    s += CAPTAIN_TRAIT_SCORE[getPlayerTrait(p)] || 0;
    s += clampNum(((p.age || 25) - 21) * 0.22, -0.8, 2.4);                 // Erfahrung
    s += Math.min(2.0, (p.clubApps || 0) * 0.025);                         // Spiele für den Verein
    const since = parseInt(String(p.clubSince || '').slice(0, 4), 10);
    const nowY = parseInt(String(GameState.meta.season || '').slice(0, 4), 10);
    if (since && nowY) s += Math.min(1.6, Math.max(0, nowY - since) * 0.4); // Vereinszugehörigkeit
    s += Math.min(1.2, (p.seasonApps || 0) * 0.05);                         // Stammspieler
    s += (p.rating - 6.5) * 0.5;                                            // sportlicher Stellenwert
    s += ((p.motivation || 78) - 75) * 0.02;
    if (p.pos === 'TW') s -= 0.3;
    if (p.loanFrom) s -= 3;                                                 // Leihspieler werden selten Kapitän
    if (p.wantsOut) s -= 2;
    return s;
}

// Abstimmung: Jeder Spieler gibt eine Stimme (nie für sich selbst). silent = ohne Zufallsrauschen bei Erstvergabe
function runCaptainVote(silent = false) {
    const squad = getClubPlayers().filter(p => !p.loanFrom || getClubPlayers().length < 14);
    const base = new Map(squad.map(p => [p.id, captainCandidateScore(p)]));
    const votes = {};
    squad.forEach(voter => {
        let best = null, bestS = -Infinity;
        squad.forEach(c => {
            if (c.id === voter.id) return;
            let s = base.get(c.id) + gaussRandom() * (silent ? 0.6 : 0.9);
            if (c.pos && voter.pos && POS_GROUP_OF && POS_GROUP_OF[c.pos] === POS_GROUP_OF[voter.pos]) s += 0.35;   // Nebenleute kennen sich
            if (hasTrait(voter, 'diva') && hasTrait(c, 'leader')) s -= 0.6;
            if (s > bestS) { bestS = s; best = c.id; }
        });
        if (best) votes[best] = (votes[best] || 0) + 1;
    });
    const ranking = Object.keys(votes).map(id => ({ id, votes: votes[id], name: (squad.find(p => p.id === id) || {}).name || '?' }))
        .sort((a, b) => b.votes - a.votes || base.get(b.id) - base.get(a.id));
    return { season: GameState.meta.season, date: GameState.meta.currentDate || null, total: squad.length, ranking };
}

// Spieler wird Kapitän (role = 'captain' | 'vice'); Folgen für Stimmung
function setCaptain(pid, role = 'captain', opts = {}) {
    const c = ensureCaptain();
    const squad = getClubPlayers();
    const p = squad.find(x => x.id === pid);
    if (!p) return false;
    const voteWinner = c.vote && c.vote.ranking && c.vote.ranking[0] ? c.vote.ranking[0].id : null;
    const lines = [];
    if (role === 'vice') {
        if (pid === c.captainId) return false;
        c.viceId = pid;
        adjustPlayerMotivation(p, 3);
        addInbox('🎗️', `Neuer Vize-Kapitän: ${p.name}`, `${p.name} ist ab sofort Stellvertreter von ${(getCaptain() || {}).name || 'unserem Kapitän'}. (+3 % Motivation)`, 'squad');
        saveGame();
        return true;
    }
    const old = getCaptain();
    if (old && old.id === pid) return false;
    if (old) {
        // Absetzen eines Kapitäns: Enttäuschung, Diven und Führungsspieler trifft es besonders
        const hit = opts.fromVote ? -3 : (hasTrait(old, 'diva') ? -12 : (hasTrait(old, 'leader') ? -9 : -7));
        adjustPlayerMotivation(old, hit);
        lines.push(`${old.name} gibt die Binde ab (${hit} % Motivation).`);
        if (!opts.fromVote && hasTrait(old, 'leader')) getClubPlayers().forEach(x => { if (x.id !== old.id) adjustPlayerMotivation(x, -1); });
        c.history.unshift({ id: old.id, name: old.name, until: GameState.meta.season });
        if (c.history.length > 10) c.history.length = 10;
    }
    if (c.viceId === pid) c.viceId = old ? old.id : null;
    c.captainId = pid;
    c.since = GameState.meta.season;
    adjustPlayerMotivation(p, 6);
    lines.push(`${p.name} ist neuer Kapitän (+6 % Motivation).`);
    // Eigene Wahl gegen das Votum der Mannschaft
    if (!opts.fromVote && voteWinner && voteWinner !== pid && c.vote && c.vote.season === GameState.meta.season) {
        const w = squad.find(x => x.id === voteWinner);
        squad.forEach(x => adjustPlayerMotivation(x, -2));
        if (w) adjustPlayerMotivation(w, -5);
        c.overrode = { capName: p.name, winnerName: w ? w.name : 'einen anderen Spieler', tick: GameState.meta.tick || 0, asked: false };
        lines.push(`Die Mannschaft hatte ${w ? w.name : 'einen anderen Spieler'} gewählt – dein Alleingang kostet Stimmung (−2 % für alle${w ? `, ${w.name} −5 %` : ''}).`);
    } else if (opts.fromVote) {
        squad.forEach(x => adjustPlayerMotivation(x, 1));
        lines.push('Die Mannschaft freut sich, dass ihr Votum zählt (+1 % für alle).');
    }
    c.mode = opts.fromVote ? 'team' : 'own';
    addInbox('©️', `Neuer Kapitän: ${p.name}`, lines.join('\n'), 'squad');
    saveGame();
    return true;
}

// Kapitän verlässt den Verein
function captainLeft() {
    const c = GameState.captain;
    if (!c) return;
    const goneName = (GameState.players.find(p => p.id === c.captainId) || {}).name || 'Der Kapitän';
    c.history.unshift({ id: c.captainId, name: goneName, until: GameState.meta.season });
    if (c.history.length > 10) c.history.length = 10;
    const ids = new Set(getClubPlayers().map(p => p.id));
    if (c.viceId && ids.has(c.viceId) && c.mode === 'own') {
        c.captainId = c.viceId;
        c.viceId = null;
        const p = GameState.players.find(x => x.id === c.captainId);
        if (p) adjustPlayerMotivation(p, 5);
        addInbox('©️', `${p ? p.name : 'Der Vize'} übernimmt die Binde`, `${goneName} hat den Verein verlassen. Vize-Kapitän ${p ? p.name : ''} ist jetzt Kapitän. Bestimme unter 📋 TAKTIK einen neuen Stellvertreter.`, 'squad');
    } else if (getClubPlayers().length >= 11) {
        const res = runCaptainVote(false);
        c.vote = res;
        c.captainId = res.ranking[0] ? res.ranking[0].id : null;
        c.viceId = res.ranking[1] ? res.ranking[1].id : null;
        c.since = GameState.meta.season;
        addInbox('🗳️', 'Mannschaft wählt neuen Kapitän', `${goneName} hat den Verein verlassen. Die Mannschaft hat abgestimmt:\n${res.ranking.slice(0, 4).map((r, i) => `${i + 1}. ${r.name} – ${r.votes} ${r.votes === 1 ? 'Stimme' : 'Stimmen'}`).join('\n')}\nNeuer Kapitän: ${res.ranking[0] ? res.ranking[0].name : '–'}.`, 'squad');
    } else {
        c.captainId = null;
    }
}

// Stärkebonus: Kapitän auf dem Platz (in getLeaderStrengthBonus eingerechnet)
function getCaptainStrengthBonus() {
    if (GameState.natCtx) return 0;
    const id = getArmbandId();
    if (!id) return 0;
    const c = GameState.captain || {};
    const p = GameState.players.find(x => x.id === id);
    if (!p) return 0;
    let b = id === c.captainId ? 0.03 : (id === c.viceId ? 0.02 : 0.01);
    if (hasTrait(p, 'leader')) b += 0.03;
    if (hasTrait(p, 'diva') || hasTrait(p, 'hothead')) b -= 0.015;
    return b;
}

// Nach jedem Pflichtspiel: Kapitän reißt mit / hält zusammen (kleiner Motivationseffekt)
function captainAfterMatch(minMap, won, lost) {
    const c = ensureCaptain();
    const cap = getCaptain();
    if (!cap) return;
    const played = (minMap[cap.id] || 0) > 0;
    if (played && won) getClubPlayers().forEach(p => { if ((minMap[p.id] || 0) > 0 && p.id !== cap.id) adjustPlayerMotivation(p, 0.5); });
    if (played && lost && (hasTrait(cap, 'leader') || hasTrait(cap, 'pro'))) getClubPlayers().forEach(p => { if ((p.motivation || 78) < 65) adjustPlayerMotivation(p, 0.5); });
    // Kapitän dauerhaft auf der Bank? Unmut wächst
    c.benchRun = played ? 0 : (c.benchRun || 0) + 1;
    if (c.benchRun === 4) {
        adjustPlayerMotivation(cap, -6);
        addInbox('©️', `Kapitän ${cap.name} unzufrieden`, `${cap.name} hat seit vier Spielen nicht gespielt. Ein Kapitän auf der Bank sorgt für Unruhe in der Kabine – setze ihn ein oder übergib die Binde.`, 'squad');
    }
}

// ---------- Oberfläche (📋 TAKTIK) ----------
function buildCaptainBoxHtml() {
    if (GameState.natCtx) return '';
    const c = ensureCaptain();
    const squad = getClubPlayers();
    const cap = getCaptain(), vice = getViceCaptain();
    const armId = getArmbandId();
    const arm = armId ? squad.find(p => p.id === armId) : null;
    const t = (p) => { const tr = PLAYER_TRAITS[getPlayerTrait(p)]; return tr && tr.icon ? ` ${tr.icon}` : ''; };
    const opts = [...squad].sort((a, b) => captainCandidateScore(b) - captainCandidateScore(a))
        .map(p => `<option value="${p.id}">${escHtml(getAbbrevName(p.name))} (${p.pos}, ${p.age} J.)${t(p)}</option>`).join('');
    const vote = c.vote && c.vote.ranking && c.vote.ranking.length ? c.vote : null;
    const voteHtml = UI.captainShowVote && vote ? `
        <div class="captain-vote">
            <strong style="font-size:0.66rem;">🗳️ ABSTIMMUNG ${vote.season}${vote.date ? ` (${formatGameDate(vote.date)})` : ''} • ${vote.total} Spieler</strong>
            ${vote.ranking.slice(0, 5).map((r, i) => `<div class="cv-row"><span>${i + 1}. ${escHtml(r.name)}</span><span class="cv-bar"><i style="width:${Math.round(r.votes / Math.max(1, vote.total) * 100)}%;"></i></span><span>${r.votes}</span></div>`).join('')}
        </div>` : '';
    return `
        <div class="bmh-box captain-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <strong style="font-size:0.78rem;">©️ KAPITÄN</strong>
                <span style="font-size:0.6rem; color:#555;">${c.mode === 'team' ? '🗳️ von der Mannschaft gewählt' : '👔 vom Trainer bestimmt'}</span>
            </div>
            <p style="font-size:0.7rem; margin:4px 0;">
                ©️ <strong>${cap ? escHtml(cap.name) + t(cap) : '–'}</strong> • Vize: <strong>${vice ? escHtml(vice.name) + t(vice) : '–'}</strong>
                ${arm && cap && arm.id !== cap.id ? `<br><span style="font-size:0.62rem; color:#a82424;">Der Kapitän steht nicht in der Startelf – die Binde trägt ${escHtml(arm.name)}.</span>` : ''}
            </p>
            <div style="display:grid; grid-template-columns: 1fr auto; gap:4px; align-items:center;">
                <select id="cap-pick" class="bmh-select" style="margin:0; font-size:0.68rem; padding:3px;">${opts}</select>
                <span style="display:flex; gap:3px;">
                    <button type="button" id="btn-cap-set" class="sort-btn" style="padding:3px 6px;">©️ KAPITÄN</button>
                    <button type="button" id="btn-vice-set" class="sort-btn" style="padding:3px 6px;">VIZE</button>
                </span>
            </div>
            <div style="display:flex; gap:4px; margin-top:5px;">
                <button type="button" id="btn-cap-vote" class="bmh-btn small-btn" style="flex:2;">🗳️ MANNSCHAFT WÄHLEN LASSEN</button>
                ${vote ? `<button type="button" id="btn-cap-showvote" class="bmh-btn small-btn" style="flex:1;">${UI.captainShowVote ? '▴ ERGEBNIS' : '▾ ERGEBNIS'}</button>` : ''}
            </div>
            ${voteHtml}
            <p style="font-size:0.58rem; color:#555; margin-top:4px;">Kapitän auf dem Platz: kleiner Stärke-Bonus, ein 👑 Führungsspieler wirkt doppelt. Gegen das Votum der Mannschaft zu entscheiden oder einen Kapitän abzusetzen kostet Stimmung. Höchstens eine Abstimmung pro Saisonhälfte.</p>
        </div>`;
}

function bindCaptainBox(rerender) {
    const pick = document.getElementById('cap-pick');
    const setBtn = document.getElementById('btn-cap-set');
    if (setBtn && pick) setBtn.addEventListener('click', () => {
        const p = getClubPlayers().find(x => x.id === pick.value);
        const cap = getCaptain();
        if (!p || (cap && cap.id === p.id)) return;
        const c = ensureCaptain();
        const winner = c.vote && c.vote.season === GameState.meta.season && c.vote.ranking[0] ? c.vote.ranking[0] : null;
        const warn = [];
        if (cap) warn.push(`${cap.name} verliert die Binde und wird enttäuscht sein.`);
        if (winner && winner.id !== p.id) warn.push(`Die Mannschaft hat ${winner.name} gewählt – sie wird deine Entscheidung nicht gut finden.`);
        if (warn.length && !confirm(`${p.name} zum Kapitän machen?\n\n${warn.join('\n')}`)) return;
        setCaptain(p.id, 'captain');
        renderHeader();
        rerender();
    });
    const viceBtn = document.getElementById('btn-vice-set');
    if (viceBtn && pick) viceBtn.addEventListener('click', () => {
        if (!setCaptain(pick.value, 'vice')) { setStatus('Der Kapitän kann nicht gleichzeitig Vize sein.'); return; }
        rerender();
    });
    const voteBtn = document.getElementById('btn-cap-vote');
    if (voteBtn) voteBtn.addEventListener('click', () => {
        const c = ensureCaptain();
        const half = GameState.meta.phase === 'preseason' ? 'A' : (GameState.meta.matchday <= getFirstHalfLastMatchday(getUserLeagueId()) ? 'A' : 'B');
        const key = `${GameState.meta.season}:${half}`;
        if (c.lastVoteKey === key && c.vote && c.vote.date) { alert('In dieser Saisonhälfte hat die Mannschaft schon abgestimmt. Die nächste Wahl ist zur Winterpause bzw. zur neuen Saison möglich.'); return; }
        if (!confirm('Die Mannschaft wählt ihren Kapitän selbst. Das Ergebnis gilt sofort – auch wenn ein anderer Spieler gewinnt als der bisherige Kapitän. Abstimmung starten?')) return;
        const res = runCaptainVote(false);
        res.date = GameState.meta.currentDate || null;
        c.vote = res;
        c.lastVoteKey = key;
        const win = res.ranking[0], second = res.ranking[1];
        if (win) setCaptain(win.id, 'captain', { fromVote: true });
        if (second && second.id !== c.captainId) c.viceId = second.id;
        c.mode = 'team';
        UI.captainShowVote = true;
        addInbox('🗳️', `Kapitänswahl: ${win ? win.name : '–'}`, `Ergebnis der Abstimmung (${res.total} Spieler):\n${res.ranking.slice(0, 5).map((r, i) => `${i + 1}. ${r.name} – ${r.votes} ${r.votes === 1 ? 'Stimme' : 'Stimmen'}`).join('\n')}\n\nKapitän: ${win ? win.name : '–'} • Vize: ${second ? second.name : '–'}`, 'squad');
        saveGame();
        renderHeader();
        rerender();
    });
    const sv = document.getElementById('btn-cap-showvote');
    if (sv) sv.addEventListener('click', () => { UI.captainShowVote = !UI.captainShowVote; rerender(); });
}
