// ==========================================
// FC MANAGER 27 - MODUL: HAUPTMENÜ (große Kacheln)
// Zentrale Seite, von der aus alle Bereiche erreichbar sind. Über 🏠 MENÜ unten kommt man jederzeit zurück.
// ==========================================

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
    if (offers.length) items.push({ sev: 2, icon: '💰', text: `<strong>${offers.length}</strong> Angebot${offers.length > 1 ? 'e' : ''} für deine Spieler offen`, goto: 'inbox', filter: 'important' });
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
    if (unreadImp) items.push({ sev: 1, icon: '⭐', text: `<strong>${unreadImp}</strong> wichtige Nachricht${unreadImp > 1 ? 'en' : ''} ungelesen`, goto: 'inbox', filter: 'important' });
    if (needsBackupReminder()) items.push({ sev: 0, icon: '💾', text: `Backup fällig (seit ${GameState.meta.roundsSinceBackup} Spielen)`, act: 'backup' });
    return items.sort((a, b) => b.sev - a.sev);
}
function buildActionBoxHtml(max = 6) {
    const items = buildActionItems();
    if (!items.length) return `<div class="action-box ok">✅ <strong>Alles erledigt</strong> – nichts Dringendes zu tun.</div>`;
    const shown = UI.actionBoxAll ? items : items.slice(0, max);
    return `<div class="action-box">
        <div class="action-head">${navigationIcon('matchprep')} Aufgaben <span class="action-count">${items.length}</span></div>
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
        if (it.goto === 'squadmarket') { openNavigationItem('market'); return; }
        switchToView(it.goto);
    }));
    const more = document.getElementById('btn-action-more');
    if (more) more.addEventListener('click', () => { UI.actionBoxAll = !UI.actionBoxAll; rerender(); });
}

// ==========================================
// v1.31: LAGEBERICHT – das Wichtigste auf einen Blick (Tabelle, Form, Fitness, Ausfälle, Finanzen, Verhandlungen, Termine, News)
// ==========================================
function getRecentFormList(n = 5) {
    const uid = GameState.activeClubId;
    return (GameState.matchReports || []).filter(r => r && r.match && r.mode !== 'friendly' && !r.cancelled)
        .slice(-n).map(r => {
            const m = r.match;
            const home = typeof m.isHome === 'boolean' ? m.isHome : m.homeId === uid;
            const gf = home ? m.homeGoals : m.awayGoals, ga = home ? m.awayGoals : m.homeGoals;
            const pensWon = m.pens && (home ? m.pens.h > m.pens.a : m.pens.a > m.pens.h);
            const res = gf > ga ? 'S' : (gf < ga ? 'N' : (m.pens ? (pensWon ? 'S' : 'N') : 'U'));
            return { res, txt: `${gf}:${ga}` };
        });
}
function getUpcomingOverview(days = 21, max = 5) {
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const end = toISODate(addDaysDate(fromISODate(today), days));
    const list = [];
    const matches = getUserMatchDates(today, end);
    Object.keys(matches).forEach(iso => list.push({ iso, icon: matches[iso].icon, text: matches[iso].text }));
    ensureAgenda().filter(a => !a.done && a.iso >= today && a.iso <= end).forEach(a => list.push({ iso: a.iso, icon: (AGENDA_TYPES[a.type] || {}).icon || '📅', text: a.title }));
    getAllActiveCamps().filter(c => c.status !== 'done' && c.status !== 'cancelled' && c.startISO <= end && c.endISO >= today)
        .forEach(c => list.push({ iso: c.startISO < today ? today : c.startISO, icon: c.icon || '🏔️', text: `Trainingslager bis ${formatGameDate(c.endISO)}` }));
    const ph = GameState.meta.phase;
    if (ph === 'preseason' || ph === 'winter') {
        const brk = getActiveBreak();
        (brk.data.weeks || []).forEach(w => {
            if (!w.booking || w.completed || w.booking.played) return;
            const iso = toISODate(addDaysDate(fromISODate(getBreakWeekStartISO(brk, w.week)), w.booking.dow || 3));
            if (iso >= today && iso <= end) list.push({ iso, icon: w.booking.icon || '📅', text: w.booking.title });
        });
    }
    const iw = GameState.intl && Array.isArray(GameState.intl.windows) ? GameState.intl.windows.find(w => w.d && w.d[0] >= today && w.d[0] <= end) : null;
    if (iw) list.push({ iso: iw.d[0], icon: '🌍', text: 'Länderspielpause beginnt' });
    return list.sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, max);
}
function renderMenuView(viewport) {
    const preference = getSetting('menuGroups');
    const groups = Array.isArray(preference) ? preference : ['team','planning'];
    viewport.innerHTML = `
        <div class="manager-menu clean-menu">
            <section class="manager-heading">
                <h2>Manager-Menü</h2>
                <p>Saison ${escHtml(GameState.meta.season)}</p>
            </section>
            <div class="fcm-layout-grid" data-layout-region="menu">
            ${ManagerLayout.menuGroups(NAV_GROUPS).map(([key,label,icon,items])=>`
                <section class="fcm-layout-section" data-layout-section="${key}" data-layout-label="${label}">
                <details class="menu-section" data-menu-group="${key}" ${groups.includes(key) ? 'open' : ''}>
                    <summary>${navigationIcon(icon)}<span>${label}</span><small aria-label="${items.length} Einträge">${items.length}</small><i aria-hidden="true"></i></summary>
                    <div class="menu-grid">${items.map(id=>`
                        <div class="fcm-menu-tile" data-layout-tile="${id}" data-layout-label="${escAttr(NAV_ITEMS[id][0])}"><button type="button" class="menu-tile" data-mview="${id}">
                            <span class="menu-icon">${navigationIcon(id)}</span>
                            <span class="menu-title">${MENU_LABELS[id] || navigationLabel(id)}</span>
                        </button></div>`).join('')}</div>
                </details></section>`).join('')}
            </div>
        </div>`;
    viewport.querySelectorAll('[data-mview]').forEach(button=>button.addEventListener('click',()=>openNavigationItem(button.dataset.mview)));
    const sections = [...viewport.querySelectorAll('[data-menu-group]')];
    sections.forEach(section => section.addEventListener('toggle', () => {
        if (!section.isConnected || ManagerLayout.editing()) return;
        const open = sections.filter(group=>group.open).map(group=>group.dataset.menuGroup);
        const saved = getSetting('menuGroups');
        const previous = Array.isArray(saved) ? saved : ['team','planning'];
        if (open.length !== previous.length || open.some(id=>!previous.includes(id))) setSetting('menuGroups',open);
    }));
}

// „TERMIN PLANEN“-Knöpfe (Stab, Trainer, Sponsoren …) öffnen den Termin-Dialog im Kalender
document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('.btn-open-agenda') : null;
    if (!b || liveMatchState || GameState.natCtx) return;
    openAgendaDialog(b.dataset.grp || 'talks');
});
