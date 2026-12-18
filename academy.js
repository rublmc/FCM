// ==========================================
// FC MANAGER 27 - MODUL: SCOUTING, NACHWUCHSLEISTUNGSZENTRUM, LEGENDEN, KREDIT & BUDGETVORGABE (v1.35 – Paket 3)
// • Scouting: Fremde Spieler sind nicht vollständig bekannt. Potenzial, Talent und Charakter werden erst durch
//   Beobachtung genau. Einzelaufträge („Spieler beobachten“) und Suchaufträge (Position, Alter, Ablöse, Region)
//   dauern einige Tage, kosten Geld und hängen von der Qualität des Chefscouts ab.
// • Nachwuchsleistungszentrum (NLZ) Stufe 1–5: Ausbau kostet Geld und Zeit, laufende Kosten monatlich.
//   Höhere Stufe = größerer Jahrgang, bessere Talente, schnellere Entwicklung der Eigengewächse.
// • Weg zur Vereinslegende: Fortschritt auf der Spielerkarte (Spiele, Tore, Jahre, Eigengewächs) –
//   wer die Schwelle erreicht, wird gefeiert (Chronik, Fans, Motivation).
// • KI-Kaderplanung mit Obergrenzen je Position (kein Horten von Topstürmern) – siehe transfers.js.
// • Bankkredit als kalkuliertes Risiko: Auszahlung sofort, monatliche Rate (Zins + Tilgung), vorzeitige Rückzahlung.
// • Budgetvorgabe des Präsidiums je Saison: Transferbudget (netto) und Gehaltsobergrenze – mit Folgen.
// ==========================================

// ---------- Hilfen ----------
function acMonthKey(iso) { return String(iso || '').slice(0, 7); }
function acMonthsBetween(oldISO, newISO) {
    const out = [];
    if (!oldISO || !newISO || newISO <= oldISO) return out;
    let d = fromISODate(oldISO.slice(0, 7) + '-01');
    const end = acMonthKey(newISO);
    for (let g = 0; g < 40; g++) {
        d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        const k = toISODate(d).slice(0, 7);
        if (k > end) break;
        out.push(k);
    }
    return out;
}
function acTier() {
    const club = GameState.clubs[GameState.activeClubId];
    return (club && GameState.leagues[club.leagueId] && GameState.leagues[club.leagueId].tier) || 1;
}

// ==========================================
// 1. SCOUTING
// ==========================================
const SCOUT_LEVEL_LABEL = ['unbekannt', 'beobachtet', 'gescoutet', 'genau bekannt'];
const SCOUT_SPREAD = [0.8, 0.45, 0.18, 0];

function ensureScouting() {
    if (!GameState.scouting || typeof GameState.scouting !== 'object') GameState.scouting = {};
    const s = GameState.scouting;
    if (!s.known || typeof s.known !== 'object') s.known = {};
    if (!Array.isArray(s.jobs)) s.jobs = [];
    if (!s.reports || typeof s.reports !== 'object') s.reports = {};
    if (!Array.isArray(s.results)) s.results = [];
    if (!s.shortlists || typeof s.shortlists!=='object' || Array.isArray(s.shortlists)) s.shortlists={};
    return s;
}
// v1.49: Merkliste je betreutem Verein, alte Spielstände erhalten leere Listen.
function getScoutShortlist() {
    const s=ensureScouting(),uid=GameState.activeClubId;
    if(!Array.isArray(s.shortlists[uid]))s.shortlists[uid]=[];
    const valid=new Set(GameState.players.filter(p=>p.clubId!==uid&&!p.virtual).map(p=>p.id));
    s.shortlists[uid]=[...new Set(s.shortlists[uid])].filter(id=>valid.has(id)).slice(0,30);
    return s.shortlists[uid];
}
function toggleScoutShortlist(pid) {
    const list=getScoutShortlist(),i=list.indexOf(pid);
    if(i>=0){list.splice(i,1);return true;}
    const p=GameState.players.find(x=>x.id===pid);
    if(!p||p.clubId===GameState.activeClubId||p.virtual||list.length>=30)return false;
    list.push(pid);return true;
}
function scoutSquadFit(p,squad=getClubPlayers()) {
    const group=POS_GROUP_OF[p.pos]||'MID',need=GROUP_STARTERS[group]||2;
    const groupPlayers=squad.filter(x=>(POS_GROUP_OF[x.pos]||'MID')===group).sort((a,b)=>b.rating-a.rating);
    const bar=groupPlayers[need-1]?.rating;
    const missing=Math.max(0,need+1-groupPlayers.length);
    return Math.max(-1,Math.min(1.5,(bar===undefined?0.5:(p.rating-bar)*0.35)+missing*0.35));
}
// Wissensstand über einen Spieler: 0 unbekannt • 1 beobachtet • 2 gescoutet • 3 genau (eigene/ehemalige Spieler)
function getScoutLevel(p) {
    if (!p) return 0;
    const uid = GameState.activeClubId;
    if (p.clubId === uid || p.loanFrom === uid) return 3;
    const ch = GameState.chronicles && GameState.chronicles[uid];
    if (ch && ch.players && ch.players[p.id]) return 3;                 // ehemaliger eigener Spieler
    const s = ensureScouting();
    const k = s.known[p.id] || 0;
    const club = GameState.clubs[uid];
    const sameLeague = club && GameState.clubs[p.clubId] && GameState.clubs[p.clubId].leagueId === club.leagueId;
    return Math.max(k, sameLeague ? 1 : 0);
}
function setScoutLevel(pid, lvl) {
    const s = ensureScouting();
    s.known[pid] = Math.max(s.known[pid] || 0, lvl);
}
// Potenzial-Schätzung abhängig vom Wissensstand (ersetzt die feste ±0,3-Schätzung)
function getScoutedPotential(p) {
    const pot = getPotential(p);
    const lvl = getScoutLevel(p);
    if (lvl >= 3) return { lo: pot, hi: pot, lvl };
    const spread = SCOUT_SPREAD[lvl];
    const off = (((hashString(p.id + 'pot' + lvl) % 9) - 4) / 4) * spread * 0.6;   // je Spieler und Stufe fest
    const mid = clampNum(pot + off, 1, 9.9);
    return { lo: Math.max(getBaseRating(p), mid - spread), hi: Math.min(9.9, mid + spread), lvl };
}
function scoutTalentStarsHtml(p) {
    const lvl = getScoutLevel(p);
    if (lvl === 0) return '<span title="Talent unbekannt – Spieler beobachten lassen">❔❔❔</span>';
    return '★'.repeat(p.talent || 3) + '☆'.repeat(Math.max(0, 5 - (p.talent || 3)));
}
function scoutBadgeHtml(p) {
    const lvl = getScoutLevel(p);
    const s = ensureScouting();
    if (s.jobs.some(j => j.type === 'player' && j.pid === p.id)) return '<span class="scout-badge run" title="Scout ist unterwegs">🔭…</span>';
    if (lvl >= 2 && lvl < 3) return '<span class="scout-badge ok" title="Scout-Bericht liegt vor">🔭</span>';
    return '';
}

// Chefscout: Qualität 0 (keiner) – 5
function scoutQuality() { return getStaffQuality('scout'); }
function scoutMaxJobs() { return 2 + Math.floor(scoutQuality() / 2); }
function scoutPlayerCost(p) {
    const club = GameState.clubs[GameState.activeClubId];
    const abroad = club && p.clubId !== 'free' && GameState.clubs[p.clubId] && getLeagueCountry(GameState.clubs[p.clubId].leagueId) !== getLeagueCountry(club.leagueId);
    const tier = acTier();
    return Math.round((abroad ? 45000 : 18000) * (tier === 1 ? 1 : (tier === 2 ? 0.6 : 0.4)) / 1000) * 1000;
}
function scoutPlayerDays(p) {
    const club = GameState.clubs[GameState.activeClubId];
    const abroad = club && p.clubId !== 'free' && GameState.clubs[p.clubId] && getLeagueCountry(GameState.clubs[p.clubId].leagueId) !== getLeagueCountry(club.leagueId);
    return Math.max(3, Math.round(10 - scoutQuality() * 1.2 + (abroad ? 4 : 0)));
}
function startScoutPlayer(pid) {
    const p = GameState.players.find(x => x.id === pid);
    if (!p) return false;
    const s = ensureScouting();
    if (getScoutLevel(p) >= 2) { alert(`Über ${p.name} liegt bereits ein Scout-Bericht vor.`); return false; }
    if (s.jobs.some(j => j.type === 'player' && j.pid === pid)) { alert(`Der Scout beobachtet ${p.name} bereits.`); return false; }
    if (s.jobs.length >= scoutMaxJobs()) { alert(`Deine Scouts sind ausgelastet (${s.jobs.length}/${scoutMaxJobs()} Aufträge). Ein besserer Chefscout schafft mehr gleichzeitig.`); return false; }
    const cost = scoutPlayerCost(p), days = scoutPlayerDays(p);
    const club = GameState.clubs[GameState.activeClubId];
    if (club.budget < cost) { alert(`Nicht genug Geld für die Reise des Scouts (${formatMoneyShort(cost)}).`); return false; }
    bookMoney('youth', -cost);
    const today = GameState.meta.currentDate || getCurrentGameDate();
    s.jobs.push({ id: `sj_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4)}`, type: 'player', pid, name: p.name, startISO: today, doneISO: toISODate(addDaysDate(fromISODate(today), days)), cost });
    setStatus(`🔭 Scout beobachtet ${p.name} – Bericht in ca. ${days} Tagen (${formatMoneyShort(cost)}).`);
    saveGame();
    return true;
}

// Suchauftrag: crit { pos ('ALL' | Position), maxAge, maxFee (€), region ('ALL' | Land) }
function scoutSearchCost(crit) {
    const tier = acTier();
    return Math.round((crit.region === 'ALL' ? 120000 : 60000) * (tier === 1 ? 1 : (tier === 2 ? 0.6 : 0.4)) / 1000) * 1000;
}
function startScoutSearch(crit) {
    const s = ensureScouting();
    if (s.jobs.length >= scoutMaxJobs()) { alert(`Deine Scouts sind ausgelastet (${s.jobs.length}/${scoutMaxJobs()} Aufträge).`); return false; }
    const cost = scoutSearchCost(crit);
    const club = GameState.clubs[GameState.activeClubId];
    if (club.budget < cost) { alert(`Nicht genug Geld für den Suchauftrag (${formatMoneyShort(cost)}).`); return false; }
    bookMoney('youth', -cost);
    const days = Math.max(5, Math.round(15 - scoutQuality() * 1.5 + (crit.region === 'ALL' ? 3 : 0)));
    const today = GameState.meta.currentDate || getCurrentGameDate();
    s.jobs.push({ id: `sj_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4)}`, type: 'search', crit: { ...crit }, startISO: today, doneISO: toISODate(addDaysDate(fromISODate(today), days)), cost });
    setStatus(`🔭 Suchauftrag gestartet – Ergebnisse in ca. ${days} Tagen (${formatMoneyShort(cost)}).`);
    saveGame();
    return true;
}
function describeScoutCrit(c) {
    return `${c.pos === 'ALL' ? 'alle Positionen' : c.pos} • bis ${c.maxAge} J. • Ablöse bis ${c.maxFee > 0 ? formatMoneyShort(c.maxFee) : 'egal'} • ${c.region === 'ALL' ? 'weltweit' : (COUNTRY_LABELS[c.region] || c.region)}`;
}

// Bericht erstellen (Stufe 2): Potenzial, Charakter, Einschätzung
function buildScoutReport(p) {
    const uid = GameState.activeClubId;
    const pe = getScoutedPotential(p);
    const trait = PLAYER_TRAITS[getPlayerTrait(p)] || {};
    const mySq = getClubPlayers(uid);
    const g = POS_GROUP_OF[p.pos] || 'MID';
    const inG = mySq.filter(x => (POS_GROUP_OF[x.pos] || 'MID') === g).sort((a, b) => b.rating - a.rating);
    const need = GROUP_STARTERS[g] || 2;
    const starterBar = (inG[need - 1] || {}).rating || 0;
    const fit = p.rating > starterBar + 0.1 ? 'wäre sofort Stammspieler' : (pe.hi > starterBar + 0.3 && (p.age || 25) <= 23 ? 'Perspektivspieler – kann Stammspieler werden' : 'eher Ergänzungsspieler');
    const club = GameState.clubs[uid];
    const tierMe = (GameState.leagues[club.leagueId] || {}).tier || 1;
    const tierHim = p.clubId === 'free' ? 9 : ((GameState.leagues[(GameState.clubs[p.clubId] || {}).leagueId] || {}).tier || 1);
    const avgMe = getClubAverageRating(uid), avgHim = p.clubId === 'free' ? 0 : getClubAverageRating(p.clubId);
    let will = 'offen für Gespräche';
    if (p.clubId === 'free') will = 'vereinslos – sofort verfügbar';
    else if (tierMe < tierHim || avgMe > avgHim + 0.3) will = 'würde gern zu einem größeren Verein wechseln';
    else if (tierMe > tierHim || avgMe < avgHim - 0.4) will = 'Wechsel wäre ein Rückschritt – schwer zu überzeugen';
    const fee = calculateTransferFee(p);
    const outlook=getTransferOutlook(p,uid),priority=getTransferPriority(p);
    return {
        date: GameState.meta.currentDate || null,
        lines: [
            `📈 Potenzial: ${pe.lo.toFixed(1)}–${pe.hi.toFixed(1)} (Talent ${'★'.repeat(p.talent || 3)})`,
            `${trait.icon || '🙂'} Charakter: ${trait.label || 'normal'}${trait.desc ? ' – ' + trait.desc : ''}`,
            `🧩 Rolle bei uns: ${fit}`,
            `🤝 Wechselbereitschaft: ${will}`,
            `🎯 Wechselpriorität: ${priority.label} • ${outlook.playtime>0?'gute Chancen auf Einsatzzeiten':outlook.playtime<0?'starke Konkurrenz auf der Position':'offene Rollenverteilung'}`,
            `💼 Budget: ${getSigningTotalCost(fee,0)<=club.budget?'Ablöse inkl. Beraterhonorar derzeit finanzierbar':'Ablöse inkl. Beraterhonorar über aktuellem Budget'} (Gehalt separat)`,
            `💶 Gehaltsforderung ca. ${formatMoneyShort(calculateExpectedSalary(p))}/J.${fee > 0 ? ` • Ablöse ca. ${formatMoneyShort(fee)}` : ''}`
        ],
        rec: p.rating > starterBar + 0.1 || (pe.hi > starterBar + 0.4 && (p.age || 25) <= 22) ? 'Empfehlung: verpflichten' : (getPlayerTrait(p) === 'lazy' || getPlayerTrait(p) === 'diva' ? 'Vorsicht: schwieriger Charakter' : 'Beobachten')
    };
}

function runScoutSearch(job) {
    const c = job.crit;
    const uid = GameState.activeClubId;
    const q = scoutQuality();
    const cands = [],squad=getClubPlayers(uid);
    GameState.players.forEach(p => {
        if (!p.clubId || p.clubId === uid || p.virtual || p.pendingMove || p.loanFrom) return;
        if (c.pos !== 'ALL' && p.pos !== c.pos) return;
        if ((p.age || 25) > c.maxAge) return;
        if (c.region !== 'ALL') {
            const cl = GameState.clubs[p.clubId];
            const land = cl ? getLeagueCountry(cl.leagueId) : getPlayerNat(p);
            if (land !== c.region) return;
        }
        const fee = calculateTransferFee(p);
        if (c.maxFee > 0 && fee > c.maxFee) return;
        // Bewertung: echtes Potenzial + aktuelle Stärke – je schlechter der Scout, desto mehr Zufall
        const score = getPotential(p) * 0.55 + p.rating * 0.35 + scoutSquadFit(p,squad)*0.35 + gaussRandom() * (0.55 - q * 0.08) - fee / 60000000;
        cands.push({ p, score, fee });
    });
    cands.sort((a, b) => b.score - a.score);
    const picks = cands.slice(0, Math.min(5, cands.length));
    picks.forEach((x, i) => {
        setScoutLevel(x.p.id, i === 0 && q >= 3 ? 2 : 1);
        if (i === 0 && q >= 3) ensureScouting().reports[x.p.id] = buildScoutReport(x.p);
    });
    return picks.map(x => x.p.id);
}

// Täglich (aus syncGameClock): fertige Aufträge abschließen
function processScoutJobs(newISO) {
    const s = ensureScouting();
    const done = s.jobs.filter(j => j.doneISO <= newISO);
    if (!done.length) return;
    s.jobs = s.jobs.filter(j => j.doneISO > newISO);
    done.forEach(j => {
        if (j.type === 'player') {
            const p = GameState.players.find(x => x.id === j.pid);
            if (!p) return;
            setScoutLevel(p.id, 2);
            const rep = buildScoutReport(p);
            s.reports[p.id] = rep;
            addInbox('🔭', `Scout-Bericht: ${p.name}`, `${p.name} (${p.pos}, ${p.age} J., ${p.rating.toFixed(1)}, ${p.clubId === 'free' ? 'vereinslos' : getAnyClubName(p.clubId)})\n${rep.lines.join('\n')}\n➡️ ${rep.rec}`, 'transfer', newISO, { type: 'player', pid: p.id });
        } else {
            const ids = runScoutSearch(j);
            s.results.unshift({ id: j.id, date: newISO, crit: j.crit, ids });
            if (s.results.length > 12) s.results.length = 12;
            const ps = ids.map(id => GameState.players.find(x => x.id === id)).filter(Boolean);
            addInbox('🔭', `Suchauftrag erledigt: ${ps.length} Kandidaten`, `Suche: ${describeScoutCrit(j.crit)}\n${ps.length ? ps.map(p => `• ${p.name} (${p.pos}, ${p.age} J., ${p.rating.toFixed(1)}) – ${p.clubId === 'free' ? 'vereinslos' : getAnyClubName(p.clubId)}`).join('\n') : 'Leider niemand gefunden, der passt. Kriterien lockern?'}\nZu finden unter 👥 KADER → 🔭 SCOUTING.`, 'transfer', newISO);
        }
    });
}

function buildScoutingTabHtml() {
    const s = ensureScouting();
    const q = scoutQuality();
    const ui = UI.scoutCrit || (UI.scoutCrit = { pos: 'ALL', maxAge: 21, maxFee: 0, region: 'ALL' });
    const club = GameState.clubs[GameState.activeClubId];
    const countries = [...new Set(Object.values(GameState.leagues).map(l => l.country || 'DE'))].sort();
    const posOpts = ['ALL', ...Object.keys(POS_ORDER).sort((a, b) => POS_ORDER[a] - POS_ORDER[b])];
    const sel = (id, val, opts) => `<select id="${id}" class="bmh-select" style="margin:0; font-size:0.7rem; padding:3px;">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${escHtml(l)}</option>`).join('')}</select>`;
    const row = (p) => {
        const pe = getScoutedPotential(p);
        const fee = calculateTransferFee(p);
        return `<tr class="mkt-row scout-row" data-pid="${p.id}" style="cursor:pointer;">
            <td><strong>${p.pos}</strong></td>
            <td>${natFlagHtml(p, 10)} <strong>${escHtml(getAbbrevName(p.name))}</strong> ${scoutBadgeHtml(p)}<br><span style="font-size:0.6rem; color:#444;">${p.clubId === 'free' ? 'vereinslos' : escHtml(getAnyClubName(p.clubId))}</span></td>
            <td>${p.age}</td><td><strong>${p.rating.toFixed(1)}</strong></td>
            <td title="geschätztes Potenzial (${SCOUT_LEVEL_LABEL[pe.lvl]})">${pe.lo.toFixed(1)}–${pe.hi.toFixed(1)}</td>
            <td>${fee ? formatMoneyShort(fee) : 'FREI'}</td></tr>`;
    };
    const latest = s.results.slice(0, 4);
    const shortlist=getScoutShortlist().map(id=>GameState.players.find(p=>p.id===id)).filter(Boolean);
    const reported = Object.keys(s.reports).map(id => GameState.players.find(p => p.id === id)).filter(p => p && p.clubId !== GameState.activeClubId).slice(-10).reverse();
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <h3 style="font-size:0.84rem; color:var(--ic-green);">🔭 SCOUTING</h3>
                <span style="font-size:0.62rem;">Chefscout: ${q ? '★'.repeat(q) : '<span style="color:#a82424;">keiner</span>'} • Aufträge ${s.jobs.length}/${scoutMaxJobs()}</span>
            </div>
            <p style="font-size:0.62rem; color:#444; margin:3px 0 6px 0;">Fremde Spieler kennst du nicht genau: Potenzial, Talent und Charakter werden erst durch Beobachtung sicher. Spieler deiner Liga sind „beobachtet“, ein Scout-Bericht macht sie „gescoutet“. ${q ? '' : 'Ohne Chefscout dauert alles länger und die Suche trifft öfter daneben (✍️ VERTRÄGE → STAB).'}</p>
            <strong style="font-size:0.72rem;">🎯 SUCHAUFTRAG</strong>
            <div class="market-filter-grid">
                <label>POSITION${sel('sc-pos', ui.pos, posOpts.map(p => [p, p === 'ALL' ? 'alle' : p]))}</label>
                <label>ALTER BIS${sel('sc-age', ui.maxAge, [[19, '19'], [21, '21'], [23, '23'], [26, '26'], [30, '30'], [40, 'egal']])}</label>
                <label>ABLÖSE BIS${sel('sc-fee', ui.maxFee, [[0, 'egal'], [500000, '500k'], [1000000, '1 Mio'], [3000000, '3 Mio'], [8000000, '8 Mio'], [20000000, '20 Mio']])}</label>
                <label>REGION${sel('sc-reg', ui.region, [['ALL', 'weltweit'], ...countries.map(c => [c, COUNTRY_LABELS[c] || c])])}</label>
            </div>
            <button type="button" id="btn-sc-search" class="bmh-btn primary small-btn" style="width:100%;">🔭 SUCHAUFTRAG STARTEN (${formatMoneyShort(scoutSearchCost(ui))})</button>
            ${s.jobs.length ? `<div style="margin-top:6px; font-size:0.66rem;"><strong>⏳ LAUFENDE AUFTRÄGE</strong>${s.jobs.map(j => `<div class="wp-rot">${j.type === 'player' ? `👤 ${escHtml(j.name)}` : `🎯 ${escHtml(describeScoutCrit(j.crit))}`} • fertig am ${formatGameDate(j.doneISO)}</div>`).join('')}</div>` : ''}
        </div>
        ${UI.viewedPlayerId && GameState.players.some(p => p.id === UI.viewedPlayerId) ? buildOtherPlayerCardHtml(GameState.players.find(p => p.id === UI.viewedPlayerId)) : ''}
        <div class="bmh-box" style="padding:6px;"><strong style="font-size:0.72rem;">⭐ MERKLISTE (${shortlist.length}/30)</strong>
        ${shortlist.length?shortlist.map(p=>`<div class="fixture-row" style="font-size:0.68rem;gap:4px;"><button type="button" class="mini-action-btn scout-short-open" data-pid="${escAttr(p.id)}" style="flex:1;text-align:left;">${escHtml(p.name)} • ${p.pos} • ${p.rating.toFixed(1)}</button><button type="button" class="mini-action-btn btn-scout-shortlist" data-pid="${escAttr(p.id)}" style="width:auto;">✕</button></div>`).join(''):'<p style="font-size:0.66rem;">Merke interessante Spieler auf ihrer Spielerkarte.</p>'}</div>
        ${latest.map(r => {
            const ps = r.ids.map(id => GameState.players.find(p => p.id === id)).filter(Boolean);
            return `<div class="bmh-box" style="padding:6px;">
                <strong style="font-size:0.7rem;">🎯 ${escHtml(describeScoutCrit(r.crit))} • ${formatGameDate(r.date)}</strong>
                ${ps.length ? `<table class="bmh-table" style="margin-top:3px;"><thead><tr><th style="width:10%;">POS</th><th>SPIELER</th><th style="width:9%;">ALT</th><th style="width:10%;">STÄ</th><th style="width:19%;">POTENZIAL</th><th style="width:17%;">ABLÖSE</th></tr></thead><tbody>${ps.map(row).join('')}</tbody></table>` : '<p style="font-size:0.66rem;">Keine passenden Spieler gefunden.</p>'}
            </div>`;
        }).join('')}
        ${reported.length ? `<div class="bmh-box" style="padding:6px;"><strong style="font-size:0.7rem;">📁 SCOUT-BERICHTE</strong><table class="bmh-table" style="margin-top:3px;"><thead><tr><th style="width:10%;">POS</th><th>SPIELER</th><th style="width:9%;">ALT</th><th style="width:10%;">STÄ</th><th style="width:19%;">POTENZIAL</th><th style="width:17%;">ABLÖSE</th></tr></thead><tbody>${reported.map(row).join('')}</tbody></table></div>` : ''}
        <p style="font-size:0.6rem; color:#444;">👆 Tippe auf einen Spieler für Spielerkarte, Scout-Bericht und Angebot. Einzelne Spieler kannst du auch direkt auf ihrer Spielerkarte beobachten lassen.</p>`;
}

function bindScoutingTab(viewport, rerender) {
    const ui = UI.scoutCrit;
    [['sc-pos', 'pos', v => v], ['sc-age', 'maxAge', v => parseInt(v, 10)], ['sc-fee', 'maxFee', v => parseInt(v, 10)], ['sc-reg', 'region', v => v]].forEach(([id, k, conv]) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => { ui[k] = conv(el.value); rerender(); });
    });
    const b = document.getElementById('btn-sc-search');
    if (b) b.addEventListener('click', () => { if (startScoutSearch(ui)) { renderHeader(); rerender(); } });
    viewport.querySelectorAll('.scout-row').forEach(r => r.addEventListener('click', () => {
        UI.viewedPlayerId = UI.viewedPlayerId === r.dataset.pid ? null : r.dataset.pid;
        rerender();
        document.getElementById('main-viewport').scrollTop = 0;
    }));
    viewport.querySelectorAll('.scout-short-open').forEach(btn=>btn.addEventListener('click',()=>{UI.viewedPlayerId=btn.dataset.pid;rerender();}));
    bindOtherPlayerCard(viewport, rerender);
}

// Block auf der Spielerkarte fremder Spieler
function buildScoutCardBlockHtml(p) {
    if (!p || p.clubId === GameState.activeClubId) return '';
    const s = ensureScouting();
    const lvl = getScoutLevel(p);
    const rep = s.reports[p.id];
    const running = s.jobs.find(j => j.type === 'player' && j.pid === p.id);
    const traitLine = lvl >= 2 ? '' : '<br><span style="font-size:0.62rem;">Charakter: ❔ unbekannt – erst ein Scout-Bericht zeigt, wie der Spieler tickt.</span>';
    return `<div class="pc-trait scout-block">
        <strong>🔭 Wissensstand: ${SCOUT_LEVEL_LABEL[lvl]}</strong>${traitLine}
        <button type="button" class="bmh-btn small-btn btn-scout-shortlist" data-pid="${escAttr(p.id)}" style="width:100%;margin-top:4px;">${getScoutShortlist().includes(p.id)?'★ VON MERKLISTE ENTFERNEN':'☆ AUF MERKLISTE'}</button>
        ${rep ? `<div style="font-size:0.64rem; margin-top:3px; line-height:1.4;">${rep.lines.map(l => escHtml(l)).join('<br>')}<br><strong>➡️ ${escHtml(rep.rec)}</strong> <span style="color:#666;">(${rep.date ? formatGameDate(rep.date) : ''})</span></div>` : ''}
        ${lvl < 2 ? (running ? `<p style="font-size:0.64rem; margin-top:3px;">⏳ Scout ist unterwegs – Bericht am ${formatGameDate(running.doneISO)}.</p>` : `<button type="button" class="bmh-btn small-btn btn-scout-player" data-pid="${p.id}" style="width:100%; margin-top:4px;">🔭 BEOBACHTEN LASSEN (${formatMoneyShort(scoutPlayerCost(p))}, ca. ${scoutPlayerDays(p)} Tage)</button>`) : ''}
    </div>`;
}

// ==========================================
// 2. NACHWUCHSLEISTUNGSZENTRUM (NLZ)
// ==========================================
const NLZ_LEVELS = [
    null,
    { label: 'Jugendabteilung', intake: 4, quality: 0.0, dev: 0.00, potBonus: 0.0, cost: 0, monthly: 15000, days: 0 },
    { label: 'Nachwuchsbereich', intake: 5, quality: 0.15, dev: 0.02, potBonus: 0.15, cost: 1500000, monthly: 35000, days: 90 },
    { label: 'Nachwuchsleistungszentrum', intake: 6, quality: 0.30, dev: 0.04, potBonus: 0.30, cost: 4000000, monthly: 70000, days: 120 },
    { label: 'NLZ Premium', intake: 7, quality: 0.45, dev: 0.06, potBonus: 0.45, cost: 9000000, monthly: 120000, days: 150 },
    { label: 'Elite-Akademie', intake: 8, quality: 0.60, dev: 0.08, potBonus: 0.60, cost: 18000000, monthly: 200000, days: 180 }
];
function ensureNlz() {
    if (!GameState.nlz || typeof GameState.nlz !== 'object' || GameState.nlz.clubId !== GameState.activeClubId) {
        const tier = acTier();
        GameState.nlz = { clubId: GameState.activeClubId, level: tier === 1 ? 3 : (tier === 2 ? 2 : 1), build: null, lastMonth: null };
    }
    return GameState.nlz;
}
function getNlzLevel() { return ensureNlz().level || 1; }
function getNlzInfo(l = getNlzLevel()) { return NLZ_LEVELS[Math.max(1, Math.min(5, l))]; }
function startNlzUpgrade() {
    const n = ensureNlz();
    if (n.build) { alert('Der Ausbau läuft bereits.'); return false; }
    if (n.level >= 5) { alert('Dein NLZ hat bereits die höchste Stufe.'); return false; }
    const next = NLZ_LEVELS[n.level + 1];
    const club = GameState.clubs[GameState.activeClubId];
    if (isTransferEmbargo()) { alert('Bei kritischer Finanzlage genehmigt das Präsidium keinen Ausbau.'); return false; }
    if (club.budget < next.cost) { alert(`Nicht genug Geld: Der Ausbau kostet ${formatMoneyShort(next.cost)}. Tipp: Ein Bankkredit (💶 FINANZEN) kann eine Investition vorfinanzieren.`); return false; }
    if (!confirm(`NLZ ausbauen auf Stufe ${n.level + 1} „${next.label}“?\n\nKosten: ${formatMoneyShort(next.cost)} • Bauzeit ${next.days} Tage\nLaufende Kosten danach: ${formatMoneyShort(next.monthly)} pro Monat (bisher ${formatMoneyShort(getNlzInfo().monthly)})`)) return false;
    bookMoney('youth', -next.cost);
    const today = GameState.meta.currentDate || getCurrentGameDate();
    n.build = { to: n.level + 1, doneISO: toISODate(addDaysDate(fromISODate(today), next.days)) };
    changeBoardMood(1, 'Investition in den Nachwuchs');
    addInbox('🏗️', `NLZ-Ausbau gestartet`, `Der Ausbau zur Stufe ${n.level + 1} „${next.label}“ hat begonnen (${formatMoneyShort(next.cost)}). Fertigstellung am ${formatGameDate(n.build.doneISO)}.`, 'youth');
    saveGame();
    return true;
}
function processNlz(oldISO, newISO) {
    const n = ensureNlz();
    if (n.build && n.build.doneISO <= newISO) {
        n.level = n.build.to;
        n.build = null;
        const info = getNlzInfo();
        addInbox('🌱', `NLZ fertig: ${info.label}`, `Dein Nachwuchsleistungszentrum hat jetzt Stufe ${n.level}. Jahrgang ab der nächsten Saison: ${info.intake} Talente, bessere Qualität und schnellere Entwicklung der Eigengewächse.`, 'youth', newISO);
        if (typeof addStory === 'function') addStory('🌱', `Neues NLZ: ${info.label}`, `Der Verein investiert in die Zukunft – das Nachwuchsleistungszentrum erreicht Stufe ${n.level}.`, { inbox: false });
        changeFanMood(3, 'Investition in den Nachwuchs');
    }
    // Laufende Kosten: monatlich
    acMonthsBetween(oldISO, newISO).forEach(m => {
        if (n.lastMonth === m) return;
        n.lastMonth = m;
        bookMoney('youth', -getNlzInfo().monthly);
    });
}
// Alle weiterhin spielberechtigten Jahrgänge bleiben im Verein.
function nlzSeasonIntake() {
    ensureYouthPool();
    const academy = GameState.youthAcademy;
    if (academy.intakeSeason === GameState.meta.season) return;
    const info = getNlzInfo();
    const previous = academy.league?.season;
    const previousPlace = previous ? getYouthStandings(academy.league).findIndex(r => r.clubId === academy.clubId) + 1 : 0;
    const graduates = academy.players.filter(y => y.age >= 19);
    academy.players = academy.players.filter(y => y.age < 19);
    academy.players.forEach(y => {
        if (previous) y.history = [...y.history, { season: previous, rating: y.rating, apps: y.apps, minutes: y.minutes }].slice(-3);
        y.age++;
        y.apps = 0;
        y.minutes = 0;
        y.startRating = y.rating;
    });
    const fresh = populateYouthRoster(Math.max(info.intake, YOUTH_TEAM_MIN - academy.players.length), 16);
    const previousResult = previousPlace ? ` Die U19 beendete ${previous} auf Platz ${previousPlace}.` : '';
    academy.league = null;
    academy.intakeSeason = GameState.meta.season;
    addInbox('🌱', `Neuer Jahrgang im ${info.label}`, `${fresh.length} neue Talente verstärken die U19. ${graduates.length} haben die Altersgrenze erreicht.${previousResult} Kader und Förderpläne findest du unter Kader → Jugend.`, 'youth');
}
// Entwicklungsbonus der Eigengewächse (Saisonende) – NLZ-Stufe
function getNlzDevBonus(p) {
    if (!p || !p.isYouthProduct || (p.age || 25) > 21) return 0;
    return getNlzInfo().dev;
}

function buildNlzBoxHtml() {
    const n = ensureNlz();
    const info = getNlzInfo();
    const next = n.level < 5 ? NLZ_LEVELS[n.level + 1] : null;
    return `
        <div class="bmh-box nlz-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <strong style="font-size:0.78rem;">🏫 ${escHtml(info.label)} • Stufe ${n.level}/5</strong>
                <span class="nlz-stars">${'■'.repeat(n.level)}${'□'.repeat(5 - n.level)}</span>
            </div>
            <p style="font-size:0.64rem; margin:3px 0;">Jahrgang: <strong>${info.intake} Talente</strong> je Saison • Qualität +${info.quality.toFixed(2)} • Entwicklung der Eigengewächse bis 21 J. +${info.dev.toFixed(2)}/Saison • Kosten ${formatMoneyShort(info.monthly)}/Monat</p>
            ${n.build ? `<p style="font-size:0.66rem; color:var(--ic-green);">🏗️ Ausbau auf Stufe ${n.build.to} läuft – fertig am ${formatGameDate(n.build.doneISO)}.</p>`
                : (next ? `<button type="button" id="btn-nlz-up" class="bmh-btn small-btn" style="width:100%;">🏗️ AUSBAUEN AUF STUFE ${n.level + 1} „${escHtml(next.label)}“ (${formatMoneyShort(next.cost)}, ${next.days} Tage)</button>` : '<p style="font-size:0.64rem;">🏆 Höchste Ausbaustufe erreicht.</p>')}
        </div>`;
}

// ==========================================
// 3. WEG ZUR VEREINSLEGENDE
// ==========================================
function legendTargets(p) {
    return p.isYouthProduct ? { a: 80, g: 60 } : { a: 150, g: 60 };
}
function isClubLegend(p) {
    const t = legendTargets(p);
    return (p.clubApps || 0) >= t.a || (p.clubGoals || 0) >= t.g;
}
function getLegendStage(p) {
    const t = legendTargets(p);
    const share = Math.max((p.clubApps || 0) / t.a, (p.clubGoals || 0) / t.g);
    if (share >= 1) return { icon: '👑', label: 'Vereinslegende' };
    if (share >= 0.66) return { icon: '💚', label: 'Publikumsliebling' };
    if (share >= 0.33) return { icon: '🔷', label: 'Leistungsträger' };
    if ((p.clubApps || 0) >= 10) return { icon: '🔹', label: 'Stammkraft im Aufbau' };
    return { icon: '·', label: 'Neu im Verein' };
}
function buildLegendPathHtml(p) {
    if (!p || p.clubId !== GameState.activeClubId || p.loanFrom) return '';
    const t = legendTargets(p);
    const st = getLegendStage(p);
    const bar = (v, max) => `<span class="lg-bar"><i style="width:${Math.min(100, Math.round(v / max * 100))}%;"></i></span>`;
    const since = parseInt(String(p.clubSince || GameState.meta.season).slice(0, 4), 10);
    const nowY = parseInt(String(GameState.meta.season).slice(0, 4), 10);
    return `<div class="pc-trait legend-path">
        <strong>${st.icon} Weg zur Vereinslegende: ${st.label}</strong>${p.isYouthProduct ? ' <span class="youth-badge">🌱 Eigengewächs</span>' : ''}
        <div class="lg-row"><span>Spiele</span>${bar(p.clubApps || 0, t.a)}<b>${p.clubApps || 0}/${t.a}</b></div>
        <div class="lg-row"><span>Tore</span>${bar(p.clubGoals || 0, t.g)}<b>${p.clubGoals || 0}/${t.g}</b></div>
        <span style="font-size:0.6rem; color:#555;">${Math.max(0, nowY - since)} Jahre im Verein • Legende wird man mit ${t.a} Pflichtspielen oder ${t.g} Toren${p.isYouthProduct ? ' (Eigengewächse schneller)' : ''}.</span>
    </div>`;
}
// Nach jedem Pflichtspiel: neue Legenden feiern (einmalig)
function checkNewLegends() {
    getClubPlayers().forEach(p => {
        if (p.legendOf === GameState.activeClubId || p.loanFrom || !isClubLegend(p)) return;
        p.legendOf = GameState.activeClubId;
        adjustPlayerMotivation(p, 8);
        changeFanMood(4, `${p.name} ist Vereinslegende`);
        if (typeof addStory === 'function') addStory('👑', `Vereinslegende: ${p.name}`, `${p.name} hat es geschafft: ${p.clubApps || 0} Pflichtspiele und ${p.clubGoals || 0} Tore für den Verein${p.isYouthProduct ? ' – als Eigengewächs aus dem eigenen Nachwuchs' : ''}. Die Fans feiern ihn als Vereinslegende!`, { big: true });
    });
}

// ==========================================
// 4. KI-KADERPLANUNG: OBERGRENZEN JE POSITION
// ==========================================
const AI_POS_CAP = { TW: 3, IV: 5, LV: 3, RV: 3, DM: 3, ZM: 4, OM: 3, LM: 3, RM: 3, LA: 3, RA: 3, ST: 4 };
const AI_STAR_CAP = { TW: 1, DEF: 4, MID: 4, FWD: 3 };
// Darf ein KI-Verein diesen Spieler noch holen?
function aiPositionAllows(squad, p, teamAvg) {
    const same = squad.filter(x => x.pos === p.pos).length;
    if (same >= (AI_POS_CAP[p.pos] || 4)) return false;
    if (p.rating >= teamAvg + 0.3) {
        const g = POS_GROUP_OF[p.pos] || 'MID';
        const stars = squad.filter(x => (POS_GROUP_OF[x.pos] || 'MID') === g && x.rating >= teamAvg + 0.3).length;
        if (stars >= (AI_STAR_CAP[g] || 3)) return false;
    }
    return true;
}
// Überzählige Spieler auf einer Position (schwächste zuerst abgeben)
function aiIsSurplus(squad, p) {
    const same = squad.filter(x => x.pos === p.pos).sort((a, b) => b.rating - a.rating);
    return same.length > (AI_POS_CAP[p.pos] || 4) && same.indexOf(p) >= (AI_POS_CAP[p.pos] || 4);
}
// Diagnose (für Tests): Vereine mit überladenen Positionen
function aiHoardingReport() {
    const out = { clubs: 0, overCap: 0, starHoard: 0 };
    Object.values(GameState.clubs).forEach(c => {
        if (c.id === GameState.activeClubId || c.id.startsWith('NAT_')) return;
        const sq = getClubPlayers(c.id);
        if (!sq.length) return;
        out.clubs++;
        const avg = getClubAverageRating(c.id);
        if (Object.keys(AI_POS_CAP).some(pos => sq.filter(x => x.pos === pos).length > AI_POS_CAP[pos])) out.overCap++;
        if (sq.filter(x => (POS_GROUP_OF[x.pos] || 'MID') === 'FWD' && x.rating >= avg + 0.3).length > AI_STAR_CAP.FWD) out.starHoard++;
    });
    return out;
}

// ==========================================
// 5. BANKKREDIT
// ==========================================
function ensureCredit() {
    if (!GameState.credit || typeof GameState.credit !== 'object') GameState.credit = { active: null, history: [] };
    if (!Array.isArray(GameState.credit.history)) GameState.credit.history = [];
    return GameState.credit;
}
function getCreditLimit() {
    const tier = acTier();
    const base = tier === 1 ? 25000000 : (tier === 2 ? 6000000 : 2000000);
    const club = GameState.clubs[GameState.activeClubId];
    const cap = (club && club.stadium && club.stadium.capacity) || 20000;
    const ref = tier === 1 ? 45000 : (tier === 2 ? 22000 : 10000);
    return Math.round(base * clampNum(cap / ref, 0.6, 1.6) / 100000) * 100000;
}
function getCreditRate() {
    const club = GameState.clubs[GameState.activeClubId];
    let r = 0.05 + (acTier() > 1 ? 0.01 : 0);
    if (club && club.budget < 0) r += 0.03;
    const st = getFinanceStatus().key;
    if (st === 'warn') r += 0.02;
    const bm = (GameState.board && typeof GameState.board.mood === 'number') ? GameState.board.mood : 60;
    if (bm < 35) r += 0.01;
    return parseFloat(r.toFixed(3));
}
function creditInstallment(amount, rate, months) {
    const i = rate / 12;
    return Math.round(amount * i / (1 - Math.pow(1 + i, -months)));
}
function takeCredit(amount, years) {
    const c = ensureCredit();
    if (c.active) { alert('Du hast bereits einen laufenden Kredit. Zahle ihn zuerst zurück.'); return false; }
    if (isTransferEmbargo()) { alert('Bei kritischer Finanzlage (Transfersperre) gibt die Bank keinen Kredit.'); return false; }
    const limit = getCreditLimit();
    if (amount <= 0 || amount > limit) { alert(`Der Kreditrahmen liegt bei ${formatMoneyShort(limit)}.`); return false; }
    const rate = getCreditRate(), months = years * 12;
    const inst = creditInstallment(amount, rate, months);
    if (!confirm(`Kredit über ${formatMoneyShort(amount)} aufnehmen?\n\nZins ${(rate * 100).toFixed(1)} % p. a. • Laufzeit ${years} ${years === 1 ? 'Jahr' : 'Jahre'}\nMonatliche Rate: ${formatMoneyShort(inst)} (gesamt ${formatMoneyShort(inst * months)})\n\nDie Rate wird jeden Monat automatisch abgebucht – auch wenn das Konto im Minus ist.`)) return false;
    const today = GameState.meta.currentDate || getCurrentGameDate();
    c.active = { amount, rate, months, inst, remaining: amount, paidMonths: 0, interestPaid: 0, startISO: today, lastMonth: acMonthKey(today) };
    bookMoney('credit', amount);
    changeBoardMood(amount > limit * 0.5 ? -3 : -1, 'Bankkredit aufgenommen');
    addInbox('🏦', `Kredit aufgenommen: ${formatMoneyShort(amount)}`, `Laufzeit ${years} ${years === 1 ? 'Jahr' : 'Jahre'}, ${(rate * 100).toFixed(1)} % Zinsen. Monatliche Rate ${formatMoneyShort(inst)}. Das Präsidium beobachtet die Verschuldung genau.`, 'board');
    saveGame();
    return true;
}
function repayCreditEarly() {
    const c = ensureCredit();
    const a = c.active;
    if (!a) return false;
    const fee = Math.round(a.remaining * 0.01);
    const club = GameState.clubs[GameState.activeClubId];
    if (club.budget < a.remaining + fee) { alert(`Für die Sondertilgung brauchst du ${formatMoneyShort(a.remaining + fee)} (Restschuld + 1 % Gebühr).`); return false; }
    if (!confirm(`Kredit vorzeitig zurückzahlen?\n\nRestschuld ${formatMoneyShort(a.remaining)} + 1 % Gebühr (${formatMoneyShort(fee)})`)) return false;
    bookMoney('credit', -a.remaining);
    bookMoney('interest', -fee);
    c.history.unshift({ amount: a.amount, start: a.startISO, end: GameState.meta.currentDate, interest: a.interestPaid + fee, early: true });
    c.active = null;
    changeBoardMood(2, 'Kredit getilgt');
    addInbox('🏦', 'Kredit vollständig getilgt', 'Der Verein ist schuldenfrei bei der Bank. Das Präsidium ist erleichtert.', 'board');
    saveGame();
    return true;
}
function processCredit(oldISO, newISO) {
    const c = ensureCredit();
    const a = c.active;
    if (!a) return;
    acMonthsBetween(oldISO, newISO).forEach(m => {
        if (!c.active || m <= a.lastMonth) return;
        a.lastMonth = m;
        const interest = Math.round(a.remaining * a.rate / 12);
        const principal = Math.min(a.remaining, a.inst - interest);
        bookMoney('interest', -interest);
        bookMoney('credit', -principal);
        a.remaining = Math.max(0, a.remaining - principal);
        a.interestPaid += interest;
        a.paidMonths++;
        if (a.remaining <= 0 || a.paidMonths >= a.months) {
            if (a.remaining > 0) { bookMoney('credit', -a.remaining); a.remaining = 0; }
            c.history.unshift({ amount: a.amount, start: a.startISO, end: newISO, interest: a.interestPaid });
            c.active = null;
            addInbox('🏦', 'Kredit abbezahlt', `Die letzte Rate ist bezahlt. Zinsen insgesamt: ${formatMoneyShort(a.interestPaid)}.`, 'board', newISO);
        }
    });
}
function buildCreditBoxHtml() {
    const c = ensureCredit();
    const a = c.active;
    const limit = getCreditLimit(), rate = getCreditRate();
    const ui = UI.creditForm || (UI.creditForm = { amount: Math.round(limit * 0.4 / 100000) * 100000, years: 2 });
    if (ui.amount > limit) ui.amount = limit;
    const amounts = [0.1, 0.2, 0.3, 0.5, 0.75, 1].map(f => Math.round(limit * f / 100000) * 100000).filter((v, i, arr) => v > 0 && arr.indexOf(v) === i);
    if (!amounts.includes(ui.amount)) ui.amount = amounts[Math.min(2, amounts.length - 1)];
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">🏦 BANKKREDIT</h3>
            ${a ? `<p style="font-size:0.7rem; line-height:1.45;">Laufender Kredit: <strong>${formatMoneyShort(a.amount)}</strong> zu ${(a.rate * 100).toFixed(1)} %<br>
                Restschuld <strong>${formatMoneyShort(a.remaining)}</strong> • Rate ${formatMoneyShort(a.inst)}/Monat • ${a.months - a.paidMonths} Raten offen • bisher ${formatMoneyShort(a.interestPaid)} Zinsen</p>
                <span class="lg-bar" style="width:100%;"><i style="width:${Math.round((1 - a.remaining / a.amount) * 100)}%;"></i></span>
                <button type="button" id="btn-credit-repay" class="bmh-btn small-btn" style="width:100%; margin-top:5px;">💶 VORZEITIG TILGEN (${formatMoneyShort(a.remaining + Math.round(a.remaining * 0.01))})</button>`
            : `<p style="font-size:0.64rem; color:#444;">Ein Kredit kann einen Aufstiegskampf, einen Stadion- oder NLZ-Ausbau vorfinanzieren – die monatliche Rate belastet aber jede Saison. Rahmen <strong>${formatMoneyShort(limit)}</strong> • Zins aktuell <strong>${(rate * 100).toFixed(1)} %</strong> p. a.</p>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:4px;">
                    <label style="font-size:0.62rem;">BETRAG<select id="cr-amount" class="bmh-select" style="margin:0; font-size:0.7rem; padding:3px;">${amounts.map(v => `<option value="${v}" ${v === ui.amount ? 'selected' : ''}>${formatMoneyShort(v)}</option>`).join('')}</select></label>
                    <label style="font-size:0.62rem;">LAUFZEIT<select id="cr-years" class="bmh-select" style="margin:0; font-size:0.7rem; padding:3px;">${[1, 2, 3, 4].map(y => `<option value="${y}" ${y === ui.years ? 'selected' : ''}>${y} ${y === 1 ? 'Jahr' : 'Jahre'}</option>`).join('')}</select></label>
                </div>
                <p style="font-size:0.64rem; margin-top:4px;">Rate: <strong>${formatMoneyShort(creditInstallment(ui.amount, rate, ui.years * 12))}/Monat</strong> • Zinsen gesamt ca. ${formatMoneyShort(creditInstallment(ui.amount, rate, ui.years * 12) * ui.years * 12 - ui.amount)}</p>
                <button type="button" id="btn-credit-take" class="bmh-btn primary small-btn" style="width:100%;" ${isTransferEmbargo() ? 'disabled' : ''}>🏦 KREDIT AUFNEHMEN</button>`}
            ${c.history.length ? `<p style="font-size:0.6rem; color:#555; margin-top:4px;">Frühere Kredite: ${c.history.slice(0, 3).map(h => `${formatMoneyShort(h.amount)} (Zinsen ${formatMoneyShort(h.interest)})`).join(', ')}</p>` : ''}
        </div>`;
}

// ==========================================
// 6. BUDGETVORGABE DES PRÄSIDIUMS
// ==========================================
function getSeasonNetTransferSpend() {
    const it = ensureFinanceLedger().items || {};
    return -((it.transfersOut || 0) + (it.agents || 0) + (it.transfersIn || 0));
}
function setBoardBudgetForSeason(force = false) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return null;
    if (!force && GameState.boardBudget && GameState.boardBudget.season === GameState.meta.season && GameState.boardBudget.clubId === club.id) return GameState.boardBudget;
    const bm = (GameState.board && typeof GameState.board.mood === 'number') ? GameState.board.mood : 60;
    const share = clampNum(0.35 + (bm - 50) / 400, 0.2, 0.5);
    const tier = acTier();
    const minT = tier === 1 ? 3000000 : (tier === 2 ? 600000 : 150000);
    const transfer = Math.round(Math.max(minT, Math.max(0, club.budget) * share) / 100000) * 100000;
    const payroll = getUserPayroll();
    const cap = Math.round(payroll * (club.budget > 0 ? 1.10 : 1.03) / 100000) * 100000;
    GameState.boardBudget = { season: GameState.meta.season, clubId: club.id, transfer, payrollCap: cap, warnedT: 0, warnedP: false };
    addInbox('📋', `Budgetvorgabe ${GameState.meta.season}`, `Das Präsidium gibt für die Saison vor:\n• Transferbudget (Einkäufe minus Verkäufe): ${formatMoneyShort(transfer)}\n• Gehaltsobergrenze Kader: ${formatMoneyShort(cap)}/Jahr (aktuell ${formatMoneyShort(payroll)})\nWer sich daran hält, gewinnt Vertrauen – Überschreitungen kosten Rückhalt. Verkäufe erhöhen den Spielraum.`, 'board');
    return GameState.boardBudget;
}
function getBoardBudgetStatus() {
    const b = GameState.boardBudget;
    if (!b || b.season !== GameState.meta.season) return null;
    const spent = getSeasonNetTransferSpend();
    const payroll = getUserPayroll();
    return { ...b, spent, left: b.transfer - spent, payroll, overT: spent > b.transfer, overP: payroll > b.payrollCap };
}
function processBoardBudget(newISO) {
    const s = getBoardBudgetStatus();
    if (!s) return;
    const b = GameState.boardBudget;
    if (s.spent > s.transfer && b.warnedT < 1) {
        b.warnedT = 1;
        changeBoardMood(-2, 'Transferbudget überschritten');
        addInbox('⚠️', 'Transferbudget überschritten', `Netto-Transferausgaben ${formatMoneyShort(s.spent)} – erlaubt waren ${formatMoneyShort(s.transfer)}. Das Präsidium ist verärgert. Verkäufe können das ausgleichen.`, 'board', newISO);
    } else if (s.spent > s.transfer * 1.3 + 500000 && b.warnedT < 2) {
        b.warnedT = 2;
        changeBoardMood(-4, 'Transferbudget deutlich überschritten');
        addInbox('🚨', 'Präsidium stellt dich zur Rede', `Mit ${formatMoneyShort(s.spent)} hast du das Transferbudget (${formatMoneyShort(s.transfer)}) um mehr als 30 % überzogen. So geht es nicht weiter!`, 'board', newISO);
    }
    if (s.overP && !b.warnedP) {
        b.warnedP = true;
        changeBoardMood(-2, 'Gehaltsobergrenze überschritten');
        addInbox('⚠️', 'Gehaltsobergrenze überschritten', `Die Kadergehälter (${formatMoneyShort(s.payroll)}/J.) liegen über der Vorgabe von ${formatMoneyShort(s.payrollCap)}. Abgänge oder Leihen schaffen Luft.`, 'board', newISO);
    } else if (!s.overP && b.warnedP) b.warnedP = false;
}
// Saisonende (vor dem Saisonwechsel): Abrechnung
function evaluateBoardBudgetAtSeasonEnd() {
    const s = getBoardBudgetStatus();
    if (!s) return;
    if (!s.overT && !s.overP) {
        changeBoardMood(3, 'Budgetvorgabe eingehalten');
        addInbox('✅', 'Budgetvorgabe eingehalten', `Transfers netto ${formatMoneyShort(s.spent)} (erlaubt ${formatMoneyShort(s.transfer)}), Gehälter im Rahmen. Das Präsidium schätzt deine Disziplin.`, 'board');
    } else {
        const pen = (s.overT ? (s.spent > s.transfer * 1.3 ? 5 : 3) : 0) + (s.overP ? 2 : 0);
        changeBoardMood(-pen, 'Budgetvorgabe verfehlt');
        addInbox('❌', 'Budgetvorgabe verfehlt', `${s.overT ? `Transfers netto ${formatMoneyShort(s.spent)} statt höchstens ${formatMoneyShort(s.transfer)}. ` : ''}${s.overP ? `Gehälter ${formatMoneyShort(s.payroll)} statt höchstens ${formatMoneyShort(s.payrollCap)}. ` : ''}Das Präsidium zieht Vertrauen ab (−${pen}).`, 'board');
    }
}
// Vor einem Kauf: Hinweis, wenn die Ablöse das Budget sprengt (blockiert nicht)
function confirmBoardBudgetForFee(fee, what) {
    const s = getBoardBudgetStatus();
    if (!s || fee <= 0 || fee <= s.left) return true;
    return confirm(`📋 Budgetvorgabe des Präsidiums\n\n${what}: ca. ${formatMoneyShort(fee)} – verbleibendes Transferbudget nur ${formatMoneyShort(Math.max(0, s.left))}.\nÜberschreitungen kosten Rückhalt im Präsidium. Trotzdem verhandeln?`);
}
function buildBoardBudgetHtml() {
    const s = getBoardBudgetStatus();
    if (!s) return '';
    const pctT = s.transfer > 0 ? Math.round(Math.max(0, s.spent) / s.transfer * 100) : 0;
    const pctP = s.payrollCap > 0 ? Math.round(s.payroll / s.payrollCap * 100) : 0;
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">📋 BUDGETVORGABE DES PRÄSIDIUMS ${s.season}</h3>
            <div class="lg-row"><span>Transfers netto</span><span class="lg-bar ${s.overT ? 'over' : ''}"><i style="width:${Math.min(100, pctT)}%;"></i></span><b>${formatMoneyShort(s.spent)} / ${formatMoneyShort(s.transfer)}</b></div>
            <div class="lg-row"><span>Gehälter</span><span class="lg-bar ${s.overP ? 'over' : ''}"><i style="width:${Math.min(100, pctP)}%;"></i></span><b>${formatMoneyShort(s.payroll)} / ${formatMoneyShort(s.payrollCap)}</b></div>
            <p style="font-size:0.6rem; color:#555; margin-top:3px;">${s.overT || s.overP ? '⚠️ Vorgabe überschritten – das kostet Rückhalt im Präsidium.' : `Noch ${formatMoneyShort(Math.max(0, s.left))} Transferspielraum. Verkäufe erhöhen ihn.`}</p>
        </div>`;
}
function bindFinanceExtras(rerender) {
    const up = document.getElementById('btn-nlz-up');
    if (up) up.addEventListener('click', () => { if (startNlzUpgrade()) { renderHeader(); rerender(); } });
    const am = document.getElementById('cr-amount');
    if (am) am.addEventListener('change', () => { UI.creditForm.amount = parseInt(am.value, 10); rerender(); });
    const yr = document.getElementById('cr-years');
    if (yr) yr.addEventListener('change', () => { UI.creditForm.years = parseInt(yr.value, 10); rerender(); });
    const tk = document.getElementById('btn-credit-take');
    if (tk) tk.addEventListener('click', () => { if (takeCredit(UI.creditForm.amount, UI.creditForm.years)) { renderHeader(); rerender(); } });
    const rp = document.getElementById('btn-credit-repay');
    if (rp) rp.addEventListener('click', () => { if (repayCreditEarly()) { renderHeader(); rerender(); } });
}

// ==========================================
// TAGES-HOOK (aus syncGameClock)
// ==========================================
function processAcademyDaily(oldISO, newISO) {
    if (!GameState.activeClubId) return;
    processScoutJobs(newISO);
    processNlz(oldISO, newISO);
    advanceYouthLeague(newISO, oldISO);
    processCredit(oldISO, newISO);
    if (GameState.meta.phase === 'season' || GameState.meta.phase === 'winter') processBoardBudget(newISO);
}

// Nachwuchsliga des geführten Vereins. Gegner werden als Mannschaften simuliert,
// damit in großen Welten nur der eigene Nachwuchskader Spielerobjekte benötigt.
const YOUTH_TEAM_MIN = 16;
const YOUTH_TEAM_MAX = 20;
const YOUTH_PLAN_LABELS = {
    team: 'Mannschaftstraining',
    minutes: 'Mehr Spielpraxis',
    firstTeam: 'Anschluss an die Profis'
};

function prepareYouthProspect(y) {
    y.pot = Math.max(y.rating, Number.isFinite(y.pot) ? y.pot : Math.min(9.4, y.rating + 0.6));
    if (!Object.hasOwn(YOUTH_PLAN_LABELS, y.plan)) y.plan = 'team';
    if (!Array.isArray(y.history)) y.history = [];
    if (!Number.isFinite(y.minutes)) y.minutes = 0;
    if (!Number.isFinite(y.apps)) y.apps = 0;
    if (!Number.isFinite(y.startRating)) y.startRating = y.rating;
    return y;
}

function ensureYouthLeague(today = GameState.meta.currentDate || getCurrentGameDate()) {
    const academy = GameState.youthAcademy;
    const uid = GameState.activeClubId;
    if (academy.league?.season === GameState.meta.season) return academy.league;
    const club = GameState.clubs[uid];
    const country = getLeagueCountry(club.leagueId);
    const tier = GameState.leagues[club.leagueId]?.tier || 1;
    const candidates = Object.values(GameState.clubs).filter(c => c.id !== uid);
    const proximity = c => (getLeagueCountry(c.leagueId) === country ? 0 : 10) +
        Math.abs((GameState.leagues[c.leagueId]?.tier || 1) - tier);
    candidates.sort((a, b) => proximity(a) - proximity(b) || a.id.localeCompare(b.id));
    const opponents = candidates.slice(0, 7);
    const teams = [club, ...opponents];
    const ratings = Object.fromEntries(opponents.map(c => [
        c.id, Math.max(4.0, Math.min(6.7, getClubTop11Strength(c.id) - 0.9))
    ]));
    const rotation = teams.map(c => c.id);
    if (rotation.length % 2) rotation.push(null);
    const rounds = [];
    for (let i = 0; i < rotation.length - 1; i++) {
        const games = [];
        for (let j = 0; j < rotation.length / 2; j++) {
            const a = rotation[j], b = rotation[rotation.length - 1 - j];
            if (a && b) games.push({ home: i % 2 ? b : a, away: i % 2 ? a : b });
        }
        rounds.push(games);
        rotation.splice(1, 0, rotation.pop());
    }
    const start = fromISODate(`${getCurrentSeasonEndYear() - 1}-08-15`);
    const matchdays = [...rounds, ...rounds.map(games => games.map(m => ({ home: m.away, away: m.home })))]
        .map((games, i) => ({ date: toISODate(addDaysDate(start, i * 14)), games }));
    academy.league = { season: GameState.meta.season, country, teams: teams.map(c => c.id), ratings, matchdays, played: 0, developmentFrom: today };
    return academy.league;
}

function getYouthMatchSelection(players) {
    const priority = y => y.rating - y.apps * 0.17 + (y.plan === 'minutes' ? 0.50 : 0);
    const ordered = [...players].sort((a, b) => priority(b) - priority(a) || a.id.localeCompare(b.id));
    const starters = [];
    const positions = [['TW', 1], ['DEF', 4], ['MID', 4], ['FWD', 2]];
    positions.forEach(([group, count]) => {
        starters.push(...ordered.filter(y => (POS_GROUP_OF[y.pos] || 'MID') === group).slice(0, count));
    });
    starters.push(...ordered.filter(y => !starters.includes(y)).slice(0, 11 - starters.length));
    const reserves = ordered.filter(y => !starters.includes(y));
    const bench = reserves.filter(y => y.pos !== 'TW').concat(reserves.filter(y => y.pos === 'TW')).slice(0, MAX_BENCH_SIZE);
    return { starters, bench };
}

function advanceYouthLeague(today, startDate = today) {
    const uid = GameState.activeClubId;
    if (!uid || !today) return;
    const league = ensureYouthLeague(startDate);
    const roster = GameState.youthAcademy.players;
    while (league.played < league.matchdays.length && league.matchdays[league.played].date <= today) {
        const round = league.matchdays[league.played];
        const userMatch = round.games.some(m => m.home === uid || m.away === uid);
        const { starters, bench } = getYouthMatchSelection(roster);
        const userRating = starters.reduce((sum, p) => sum + p.rating, 0) / Math.max(1, starters.length) -
            Math.max(0, 11 - starters.length) * 0.35 - (starters.some(y => y.pos === 'TW') ? 0 : 0.30);
        const seed = `${league.season}|${uid}|${round.date}`.split('').reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 0);
        const rng = seededRng(seed >>> 0);
        const goals = (attack, defence, home) => {
            const chance = Math.max(0.06, Math.min(0.52, 0.19 + (attack - defence) * 0.083 + (home ? 0.035 : 0)));
            return Array.from({ length: 8 }, () => rng() < chance ? 1 : 0).reduce((a, b) => a + b, 0);
        };
        round.games.forEach(match => {
            const home = match.home === uid ? userRating : league.ratings[match.home];
            const away = match.away === uid ? userRating : league.ratings[match.away];
            match.hg = goals(home, away, true);
            match.ag = goals(away, home, false);
        });
        if (userMatch && round.date >= league.developmentFrom) {
            const quality = getStaffQuality('youth');
            const development = getNlzInfo().dev;
            const professionals = getClubPlayers();
            // Die Jugend-Simulation berechnet weiterhin höchstens vier Wechsel.
            const introduced = bench.filter(y => y.pos !== 'TW').slice(0, 4);
            const replaced = [...starters].reverse().filter(y => y.pos !== 'TW').slice(0, introduced.length);
            roster.forEach(y => {
                const minutes = introduced.includes(y) ? 25 : replaced.includes(y) ? 65 : starters.includes(y) ? 90 : 0;
                y.minutes += minutes;
                y.apps += Number(minutes > 0);
                const mentor = y.plan === 'firstTeam' && professionals.some(p => p.pos === y.pos && p.age >= 26);
                const growth = (0.008 + quality * 0.004 + development * 0.15 + minutes / 5000 + (mentor ? 0.007 : 0)) *
                    (y.age <= 17 ? 1.1 : 1);
                y.rating = Math.min(y.pot, Math.round((y.rating + growth) * 1000) / 1000);
            });
        }
        league.played++;
    }
}

function getYouthStandings(league) {
    const table = Object.fromEntries(league.teams.map(id => [id, newTableRow(id, getAnyClubName(id))]));
    league.matchdays.slice(0, league.played).forEach(round => {
        round.games.forEach(m => tableAddResult(table, m.home, m.away, m.hg, m.ag));
    });
    return finishTable(table);
}

function buildYouthLeagueHtml() {
    const league = ensureYouthLeague();
    const uid = GameState.activeClubId;
    const next = league.matchdays.slice(league.played).find(r => r.games.some(m => m.home === uid || m.away === uid));
    const last = league.matchdays.slice(0, league.played).reverse().find(r => r.games.some(m => m.home === uid || m.away === uid));
    const ownGame = r => r.games.find(m => m.home === uid || m.away === uid);
    const opponent = r => {
        const match = ownGame(r);
        return escHtml(getAnyClubName(match.home === uid ? match.away : match.home));
    };
    const game = last && ownGame(last);
    const staff = GameState.staff?.youth;
    return `
        <details class="bmh-box" style="padding:8px; margin-bottom:8px;" open>
            <summary><strong>U19-Nachwuchsliga • ${league.played}/${league.matchdays.length} Spieltage</strong></summary>
            <p style="font-size:0.72rem;">${next ? `Nächstes Spiel ${formatGameDate(next.date)} gegen ${opponent(next)}` : 'Die Saison ist abgeschlossen.'}
                ${last ? `<br>Letztes Spiel gegen ${opponent(last)}: ${game.home === uid ? game.hg : game.ag}:${game.home === uid ? game.ag : game.hg}` : ''}
                <br>Jugendtrainer: ${staff ? escHtml(staff.name) : 'unbesetzt'} • NLZ: ${formatMoneyShort(getNlzInfo().monthly)}/Monat</p>
            <table class="bmh-table">
                <thead><tr><th>MANNSCHAFT</th><th>SP</th><th>TORE</th><th>PKT</th></tr></thead>
                <tbody>${getYouthStandings(league).map(r => `
                    <tr${r.clubId === uid ? ' style="font-weight:bold;"' : ''}>
                        <td>${escHtml(r.name)} U19</td><td>${r.played}</td><td>${r.gf}:${r.ga}</td><td>${r.points}</td>
                    </tr>`).join('')}</tbody>
            </table>
        </details>`;
}

function buildYouthHistoryHtml(history) {
    if (!history?.length) return '';
    return `<details><summary>Jugend-Spielzeiten</summary><ul>${history.map(h =>
        `<li>${escHtml(h.season)} · Stärke ${h.rating.toFixed(2)} · ${h.apps} Einsätze · ${h.minutes} Min.</li>`).join('')}</ul></details>`;
}

function buildYouthDevelopmentHtml(y) {
    return `
        <div class="bmh-box" style="font-size:0.72rem;">
            <label for="youth-plan"><strong>Förderplan</strong></label>
            <select id="youth-plan" data-yid="${escAttr(y.id)}">
                ${Object.entries(YOUTH_PLAN_LABELS).map(([key, label]) =>
                    `<option value="${key}"${y.plan === key ? ' selected' : ''}>${label}</option>`).join('')}
            </select>
            <p>${y.apps} Einsätze · ${y.minutes} Min. · Stärke ${y.startRating.toFixed(2)} → ${y.rating.toFixed(2)}</p>
            <p>Spielpraxis erhöht die Einsatzchance. Beim Anschluss an die Profis hilft ein erfahrener Spieler ab 26 auf derselben Position.</p>
            ${buildYouthHistoryHtml(y.history)}
        </div>`;
}
