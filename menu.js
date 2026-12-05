// ==========================================
// FC MANAGER 27 - MODUL: HAUPTMENÜ (große Kacheln)
// Zentrale Seite, von der aus alle Bereiche erreichbar sind. Über 🏠 MENÜ unten kommt man jederzeit zurück.
// ==========================================

function buildMenuTiles() {
    const club = GameState.clubs[GameState.activeClubId];
    const squad = getClubPlayers();
    const seasonEnd = getCurrentSeasonEndYear();
    const phase = GameState.meta.phase;
    const unread = getUnreadInboxCount();
    const ls = getLineupStatus();
    const expiring = squad.filter(p => (p.contractUntil || seasonEnd) <= seasonEnd && !p.loanFrom).length;
    const st = club ? computeLeagueStandings(club.leagueId) : [];
    const rank = club ? st.findIndex(r => r.clubId === club.id) + 1 : 0;
    const t = ensureTrainingInitialized();
    const c = ensureCareerInitialized();
    const titles = c.titles.filter(x => x.type !== 'promo').length;
    const ev = phase === 'season' ? describeUserEvent(getNextUserEvent()) : null;
    const openSponsors = ['main', 'boards', 'kit', 'naming'].filter(k => !GameState.sponsors[k]).length;
    const myComps = GameState.cups ? Object.values(GameState.cups.comps).filter(x => x.teams.includes(GameState.activeClubId)) : [];
    const aliveComps = myComps.filter(x => x.alive[GameState.activeClubId] || x.winner === GameState.activeClubId).length;
    const proj = GameState.stadiumProject;
    return [
        { view: 'office', icon: '🏢', title: 'BÜRO', sub: unread ? `📬 ${unread} neue Nachrichten` : 'Postfach & Finanzen', badge: unread, warn: false },
        { view: 'calendar', icon: '📅', title: 'KALENDER', sub: phase === 'preseason' ? `Vorbereitung W${GameState.meta.preseasonWeek}/4` : (phase === 'winter' ? '❄️ Winterpause' : (ev ? `${ev.short} • ${formatGameDate(ev.date)}` : 'Saisonende')) },
        { view: 'training', icon: '🏋️', title: 'TRAINING', sub: `${t.mode === 'co' ? '🧑‍🏫 Co-Trainer' : '✍️ eigener Plan'} • 🔋 ${getTeamFreshness()}%`, warn: getTeamFreshness() < 70 },
        { view: 'squad', icon: '👥', title: 'KADER', sub: `${squad.length}/${MAX_SQUAD_USER} Spieler • Ø ${calculateTeamStrength()}` },
        { view: 'tactics', icon: '📋', title: 'TAKTIK', sub: ls.ok ? `${GameState.tactics.formation === 'custom' ? describeCustomFormation() : GameState.tactics.formation} • Startelf ✅` : `⚠️ Startelf ${ls.onPitch}/${ls.required}`, warn: !ls.ok },
        { view: 'contracts', icon: '✍️', title: 'VERTRÄGE', sub: expiring ? `⚠️ ${expiring} laufen aus` : 'Spieler & Stab', warn: expiring > 0 },
        { view: 'intl', icon: '🌍', title: 'NATIONALTEAM', sub: (() => { const it = GameState.intl; if (!it) return ''; if (natLiveHasPending()) return `🔴 Länderspiel: ${natLivePendingLabel()}`; if (it.user) return `${natFlagSvg(it.user.nat, 10)} ${natName(it.user.nat)}${it.tour && !it.tour.done && it.tour.teams.includes(it.user.nat) ? ' • ' + it.tour.short : ''}`; if (it.offers.length) return `📨 ${it.offers.length} Angebot${it.offers.length > 1 ? 'e' : ''}!`; const w = it.windows.find(x => !x.done); return w ? `Länderspiele ${formatGameDate(w.d[0])}` : (it.tour && !it.tour.done ? it.tour.short : 'EM & WM'); })(), badge: GameState.intl ? GameState.intl.offers.length + natLiveQueue().length : 0, warn: Boolean(GameState.intl && (GameState.intl.offers.length || natLiveQueue().length)) },
        { view: 'trainer', icon: '🎓', title: 'TRAINER', sub: `🏆 ${titles} Titel • Vertrag bis ${ensureCoachInitialized().untilYear}` },
        { view: 'sponsors', icon: '💼', title: 'SPONSOREN', sub: openSponsors ? `${openSponsors} Platz${openSponsors === 1 ? '' : 'e'} frei` : 'alle Verträge stehen', warn: openSponsors > 0 && phase === 'preseason' },
        { view: 'stadium', icon: '🏟️', title: 'STADION', sub: proj ? `🏗️ ${proj.title}` : `${((club && club.stadium && club.stadium.capacity) || 0).toLocaleString('de-DE')} Plätze` },
        { view: 'league', icon: '📊', title: 'TABELLE', sub: rank > 0 && phase !== 'preseason' ? `${rank}. Platz • ${st[rank - 1].points} Pkt.` : (club && GameState.leagues[club.leagueId] ? GameState.leagues[club.leagueId].name : '') },
        { view: 'cups', icon: '🏆', title: 'POKAL & EUROPA', sub: myComps.length ? `${aliveComps}/${myComps.length} Wettbewerbe dabei` : 'Wettbewerbe' },
        { view: 'admin', icon: '⚙️', title: 'EINSTELLUNGEN', sub: `v${GAME_VERSION}` }
    ];
}

// ==========================================
// v1.29: HANDLUNGSBEDARF – alles, was gerade zu tun ist, an EINER Stelle (Menü & Büro)
// ==========================================
function buildActionItems() {
    const items = [];
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return items;
    const phase = GameState.meta.phase;
    const seasonEnd = getCurrentSeasonEndYear();
    const squad = getClubPlayers();
    if (natLiveHasPending()) items.push({ sev: 3, icon: '🌍', text: `Länderspiel wartet: <strong>${natLivePendingLabel()}</strong> – Aufstellung festlegen`, act: 'natlive' });
    if (phase === 'season' && isSeasonComplete() && !getNextUserEvent()) items.push({ sev: 3, icon: '🏆', text: '<strong>Saison beendet</strong> – jetzt abschließen', act: 'finishseason' });
    const ls = getLineupStatus();
    if (phase === 'season' && !ls.ok) items.push({ sev: 3, icon: '📋', text: `Startelf unvollständig (<strong>${ls.onPitch}/${ls.required}</strong>)`, goto: 'tactics' });
    const offers = (GameState.transferOffers || []).filter(o => o.status === 'open');
    if (offers.length) items.push({ sev: 2, icon: '💰', text: `<strong>${offers.length}</strong> Angebot${offers.length > 1 ? 'e' : ''} für deine Spieler offen`, goto: 'office', filter: 'important' });
    if (GameState.intl && GameState.intl.offers && GameState.intl.offers.length) items.push({ sev: 2, icon: '📨', text: `Angebot als <strong>Nationaltrainer</strong>`, goto: 'intl' });
    const expiring = squad.filter(p => (p.contractUntil || seasonEnd) <= seasonEnd && !p.loanFrom && !p.pendingMove).length;
    if (expiring) items.push({ sev: phase === 'season' && GameState.meta.matchday > getFirstHalfLastMatchday(club.leagueId) ? 2 : 1, icon: '✍️', text: `<strong>${expiring}</strong> Vertr${expiring > 1 ? 'äge laufen' : 'ag läuft'} zum Saisonende aus`, goto: 'contracts', cfilter: 'EXPIRING' });
    const openSp = ['main', 'boards', 'kit'].filter(k => !GameState.sponsors[k]).length;
    if (openSp) items.push({ sev: phase === 'preseason' ? 2 : 1, icon: '💼', text: `<strong>${openSp}</strong> ${openSp > 1 ? 'Sponsorplätze' : 'Sponsorplatz'} frei`, goto: 'sponsors' });
    if (!GameState.staff || !GameState.staff.co) items.push({ sev: 1, icon: '🧑‍🏫', text: 'Kein <strong>Co-Trainer</strong> – Training wirkt schwächer', goto: 'contracts', sub: 'staff' });
    if (squad.length < 18) items.push({ sev: 2, icon: '👥', text: `Kader zu klein (<strong>${squad.length}</strong> Spieler)`, goto: 'squadmarket' });
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const soon = ensureAgenda().filter(a => !a.done && a.iso >= today && a.iso <= toISODate(addDaysDate(fromISODate(today), 3)));
    if (soon.length) items.push({ sev: 0, icon: '📅', text: `${soon.length === 1 ? 'Termin' : soon.length + ' Termine'}: ${soon.slice(0, 2).map(a => `${formatGameDate(a.iso)} ${escHtml(a.title)}`).join(' • ')}`, goto: 'calendar' });
    if (typeof getFanMood === 'function' && getFanMood() < 45) items.push({ sev: 1, icon: '📣', text: `Fan-Stimmung niedrig (<strong>${Math.round(getFanMood())}%</strong>) – Fan-Termin planen`, act: 'agenda', group: 'fans' });
    const unreadImp = (GameState.inbox || []).filter(m => !m.read && isInboxImportant(m) && !(m.action && m.action.type === 'transferOffer')).length;
    if (unreadImp) items.push({ sev: 1, icon: '⭐', text: `<strong>${unreadImp}</strong> wichtige Nachricht${unreadImp > 1 ? 'en' : ''} ungelesen`, goto: 'office', filter: 'important' });
    if (needsBackupReminder()) items.push({ sev: 0, icon: '💾', text: `Backup fällig (seit ${GameState.meta.roundsSinceBackup} Spielen)`, act: 'backup' });
    return items.sort((a, b) => b.sev - a.sev);
}
function buildActionBoxHtml(max = 6) {
    const items = buildActionItems();
    if (!items.length) return `<div class="action-box ok">✅ <strong>Alles erledigt</strong> – nichts Dringendes zu tun.</div>`;
    const shown = UI.actionBoxAll ? items : items.slice(0, max);
    return `<div class="action-box">
        <div class="action-head">🔔 HANDLUNGSBEDARF <span class="action-count">${items.length}</span></div>
        ${shown.map((it, i) => `<button type="button" class="action-row sev${it.sev}" data-ai="${items.indexOf(it)}"><span class="ai-ic">${it.icon}</span><span class="ai-tx">${it.text}</span><span class="ai-go">›</span></button>`).join('')}
        ${items.length > max ? `<button type="button" class="action-more" id="btn-action-more">${UI.actionBoxAll ? '▴ weniger' : `▾ alle ${items.length} anzeigen`}</button>` : ''}
    </div>`;
}
function openAgendaDialog(group) {
    const days = getFreeAgendaDays('press', 1);
    UI.agendaSelectedDay = days[0] || null;
    UI.agendaDialog = days[0] ? { iso: days[0] } : null;
    UI.agendaGroup = group || 'talks';
    switchToView('calendar');
}
function bindActionBox(rerender) {
    const items = buildActionItems();
    document.querySelectorAll('.action-row').forEach(b => b.addEventListener('click', (e) => {
        const it = items[parseInt(e.currentTarget.dataset.ai, 10)];
        if (!it) return;
        if (it.act === 'natlive') { natLiveOpenNext(); return; }
        if (it.act === 'finishseason') { finishSeasonAndAdvance(); return; }
        if (it.act === 'backup') { exportCurrentBackup().then(() => rerender()); return; }
        if (it.act === 'agenda') { openAgendaDialog(it.group); return; }
        if (it.filter) UI.inboxFilter = it.filter;
        if (it.cfilter) UI.contractFilter = it.cfilter;
        if (it.sub) UI.contractsSubTab = it.sub;
        if (it.goto === 'squadmarket') { UI.squadSubTab = 'market'; switchToView('squad'); return; }
        switchToView(it.goto);
    }));
    const more = document.getElementById('btn-action-more');
    if (more) more.addEventListener('click', () => { UI.actionBoxAll = !UI.actionBoxAll; rerender(); });
}

// ---------- Hauptmenü: kompakte Kacheln in vier Gruppen ----------
const MENU_GROUPS = [
    { label: 'MANNSCHAFT', views: ['squad', 'tactics', 'training'] },
    { label: 'TERMINE & WETTBEWERBE', views: ['calendar', 'league', 'cups', 'intl'] },
    { label: 'VEREIN & KARRIERE', views: ['office', 'contracts', 'finance', 'sponsors', 'stadium', 'trainer'] }
];
function renderMenuView(viewport) {
    ensureCompetitionsInitialized();
    const club = GameState.clubs[GameState.activeClubId];
    const tiles = buildMenuTiles();
    const f = ensureFinanceLedger();
    const total = Object.values(f.items || {}).reduce((a, b) => a + b, 0);
    tiles.push({ view: 'finance', icon: '💶', title: 'FINANZEN', sub: `${total >= 0 ? '+' : ''}${formatMoneyShort(total)} Saison`, warn: club && club.budget < 0 });
    const byView = new Map(tiles.map(t => [t.view, t]));
    const tileHtml = (tl) => `
        <button type="button" class="menu-tile ${tl.warn ? 'warn' : ''}" data-mview="${tl.view}">
            ${tl.badge ? `<span class="menu-badge">${tl.badge > 9 ? '9+' : tl.badge}</span>` : ''}
            <span class="menu-icon">${tl.icon}</span>
            <span class="menu-title">${tl.title}</span>
            <span class="menu-sub">${tl.sub}</span>
        </button>`;
    viewport.innerHTML = `
        <h2 class="section-title">🏠 ${club ? club.name.toUpperCase() : 'HAUPTMENÜ'}</h2>
        ${buildNextEventBannerHtml(false)}
        ${buildActionBoxHtml(5)}
        ${MENU_GROUPS.map(g => `<div class="menu-group-label">${g.label}</div><div class="menu-grid compact ${g.views.length === 4 ? 'cols4' : ''}">${g.views.map(v => byView.get(v)).filter(Boolean).map(tileHtml).join('')}</div>`).join('')}`;
    bindNextEventBanner();
    bindActionBox(() => renderMenuView(viewport));
    viewport.querySelectorAll('.menu-tile').forEach(b => b.addEventListener('click', (e) => switchToView(e.currentTarget.dataset.mview)));
}

// „TERMIN PLANEN“-Knöpfe (Stab, Trainer, Sponsoren …) öffnen den Termin-Dialog im Kalender
document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('.btn-open-agenda') : null;
    if (!b || liveMatchState || GameState.natCtx) return;
    openAgendaDialog(b.dataset.grp || 'talks');
});
