// ==========================================
// FC MANAGER 27 - MODUL: SPIELABLAUF (v1.24)
// Nächster Termin, Ereignis-Warteschlange (Pokal, Europapokal, Nachholspiele) und Banner „Nächstes Spiel“. Vorher in cups.js.
// ==========================================

// ==========================================
// EREIGNIS-WARTESCHLANGE (Pokal, Europapokal, Nachholspiele)
// ==========================================
function roundInvolvesUser(round) {
    const uid = GameState.activeClubId;
    return round.matches.some(m => !m.played && (m.homeId === uid || m.awayId === uid));
}

function getPendingEvents() {
    const evs = [];
    (GameState.catchUps || []).forEach(cu => {
        evs.push({ type: 'catchup', slot: cu.slot, date: cu.date, ref: cu, user: isUserCatchUp(cu) });
    });
    if (GameState.cups && GameState.cups.season === GameState.meta.season) {
        Object.values(GameState.cups.comps).forEach(comp => {
            comp.rounds.forEach((r, idx) => {
                if (r.drawn && !r.played && r.matches.some(m => !m.played)) {
                    evs.push({ type: 'cup', compId: comp.id, roundIdx: idx, slot: r.slot, date: r.date, user: roundInvolvesUser(r) });
                }
            });
        });
    }
    return evs.sort((a, b) => a.slot - b.slot || a.date.localeCompare(b.date));
}

function isEventDue(ev) {
    const total = getLeagueTotalMatchdays(getUserLeagueId());
    return GameState.meta.matchday > total || ev.slot <= GameState.meta.matchday;
}

// Nächstes eigenes Ereignis: fälliges Pokal-/Nachholspiel – sonst nächster Liga-Spieltag
function getNextUserEvent() {
    if (GameState.meta.phase !== 'season') return null;
    const due = getPendingEvents().filter(isEventDue);
    const firstUser = due.find(e => e.user);
    if (firstUser) return firstUser;
    const lid = getUserLeagueId();
    const total = getLeagueTotalMatchdays(lid);
    if (GameState.meta.matchday <= total) return { type: 'league', slot: GameState.meta.matchday, date: getMatchdayDate(lid, GameState.meta.matchday), user: true };
    return null;
}

// Alle fälligen Ereignisse ohne eigene Beteiligung im Hintergrund abwickeln
function processDueAiEvents() {
    return withClubIndex(() => processDueAiEventsInner());
}

function processDueAiEventsInner() {
    const userLeague = getUserLeagueId();
    const catchUpLines = [];
    let guard = 0;
    while (guard++ < 500) {
        const due = getPendingEvents().filter(isEventDue);
        if (due.length === 0 || due[0].user) break;
        const ev = due[0];
        if (ev.type === 'catchup') {
            const m = resolveCatchUpSilently(ev.ref);
            if (m && ev.ref.leagueId === userLeague) {
                catchUpLines.push(`${getAnyClubName(m.homeId)} ${m.homeGoals}:${m.awayGoals} ${getAnyClubName(m.awayId)} (ST ${ev.ref.md})`);
            }
        } else {
            const comp = GameState.cups.comps[ev.compId];
            comp.rounds[ev.roundIdx].matches.forEach(m => {
                if (!m.played) simulateCupMatchSilently(comp, ev.roundIdx, m);
            });
            completeCupRoundIfDone(comp, ev.roundIdx);
        }
    }
    if (catchUpLines.length > 0) {
        addInbox('📅', 'Nachholspiele ausgetragen', `Folgende abgesagte Partien wurden unter der Woche nachgeholt:\n${catchUpLines.join('\n')}`, 'league');
    }
}

// Sicherheitsnetz am Saisonende: alles Offene still abwickeln
function flushAllPendingEvents() {
    let guard = 0;
    while (guard++ < 500) {
        const evs = getPendingEvents();
        if (evs.length === 0) return true;
        const ev = evs[0];
        if (ev.type === 'catchup') resolveCatchUpSilently(ev.ref);
        else {
            const comp = GameState.cups.comps[ev.compId];
            comp.rounds[ev.roundIdx].matches.forEach(m => { if (!m.played) simulateCupMatchSilently(comp, ev.roundIdx, m); });
            completeCupRoundIfDone(comp, ev.roundIdx);
        }
    }
    return getPendingEvents().length === 0;
}

// Ist ein Verein in einem Slot (Woche) durch Pokal/Europapokal belegt?
function isClubInCupSlot(clubId, slot) {
    if (!GameState.cups || GameState.cups.season !== GameState.meta.season) return false;
    return Object.values(GameState.cups.comps).some(comp => {
        if (!comp.alive[clubId]) return false;
        return comp.rounds.some(r => !r.played && r.slot === slot && (!r.drawn || r.matches.some(m => m.homeId === clubId || m.awayId === clubId)));
    });
}

// Beschreibung eines eigenen Ereignisses (für Banner, Header, Kalender)
function describeUserEvent(ev) {
    const uid = GameState.activeClubId;
    if (!ev) return null;
    if (ev.type === 'league') {
        const lid = getUserLeagueId();
        const md = GameState.schedule[lid]?.matchdays.find(x => x.matchday === ev.slot);
        const m = md?.matches.find(x => x.homeId === uid || x.awayId === uid);
        if (!m) return { short: `ST ${ev.slot}`, title: `${ev.slot}. Spieltag (spielfrei)`, date: ev.date, opp: null, isHome: null };
        return { short: `ST ${ev.slot}`, title: `${ev.slot}. Spieltag`, date: ev.date, time: m.kickoffTime, opp: getAnyClubName(m.homeId === uid ? m.awayId : m.homeId), isHome: m.homeId === uid };
    }
    if (ev.type === 'catchup') {
        const cu = ev.ref;
        return { short: 'NACHHOL.', title: `Nachholspiel (ST ${cu.md})`, date: cu.date, time: cu.kickoffTime, opp: getAnyClubName(cu.homeId === uid ? cu.awayId : cu.homeId), isHome: cu.homeId === uid };
    }
    const comp = GameState.cups.comps[ev.compId];
    const r = comp.rounds[ev.roundIdx];
    const m = r.matches.find(x => x.homeId === uid || x.awayId === uid);
    return {
        short: comp.short,
        title: `${comp.name} – ${r.name}`,
        date: r.date,
        time: m?.kickoffTime,
        opp: m ? getAnyClubName(m.homeId === uid ? m.awayId : m.homeId) : null,
        isHome: m ? (m.neutral ? null : m.homeId === uid) : null,
        icon: comp.icon
    };
}

// Status des eigenen Vereins in einem Wettbewerb
function getUserCompStatus(comp) {
    const uid = GameState.activeClubId;
    if (!comp.teams.includes(uid)) return { inComp: false, text: 'Nicht qualifiziert' };
    if (comp.winner === uid) return { inComp: true, text: '🏆 SIEGER!' };
    if (!comp.alive[uid]) {
        let lastRound = null;
        comp.rounds.forEach(r => { if (r.matches.some(m => m.homeId === uid || m.awayId === uid)) lastRound = r; });
        return { inComp: true, text: `Ausgeschieden (${lastRound ? lastRound.name.replace(/ \((Hin|Rück)spiel\)/, '') : '-'})` };
    }
    const nextR = comp.rounds.find(r => !r.played && r.matches.some(m => !m.played && (m.homeId === uid || m.awayId === uid)));
    if (comp.type === 'euro' && comp.rounds[0] && !comp.rounds[comp.lpRounds - 1].played) {
        const t = computeEuroTable(comp);
        const rank = t.findIndex(r => r.clubId === uid) + 1;
        return { inComp: true, text: `Ligaphase: Platz ${rank}`, next: nextR };
    }
    return { inComp: true, text: nextR ? `Dabei: ${nextR.name.replace(/ \((Hin|Rück)spiel\)/, '')}` : 'Dabei', next: nextR };
}

// ==========================================
// BANNER "NÄCHSTES SPIEL" (Liga-Ansicht & Büro)
// ==========================================
function isSeasonComplete() {
    const total = getLeagueTotalMatchdays(getUserLeagueId());
    return GameState.meta.phase === 'season' && GameState.meta.matchday > total && getPendingEvents().length === 0;
}

// Nächste eigene Termine (Liga + Pokal + Nachholspiele), chronologisch
function getUpcomingUserFixtures(limit = 3) {
    const uid = GameState.activeClubId;
    const lid = getUserLeagueId();
    const list = [];
    const sched = GameState.schedule[lid];
    if (sched) {
        sched.matchdays.filter(md => md.matchday >= GameState.meta.matchday).forEach(md => {
            const m = md.matches.find(x => (x.homeId === uid || x.awayId === uid) && x.homeGoals === null && !x.postponed);
            if (m) list.push({ date: md.date, label: `ST ${md.matchday}`, opp: getAnyClubName(m.homeId === uid ? m.awayId : m.homeId), isHome: m.homeId === uid, icon: '⚽' });
        });
    }
    (GameState.catchUps || []).filter(isUserCatchUp).forEach(cu => {
        list.push({ date: cu.date, label: `Nachholspiel ST ${cu.md}`, opp: getAnyClubName(cu.homeId === uid ? cu.awayId : cu.homeId), isHome: cu.homeId === uid, icon: '📅' });
    });
    getUserCupCalendarEntries().forEach(e => {
        if (e.match && e.match.played) return;
        if (!e.match && !e.comp.alive[uid]) return;
        list.push({ date: e.date, label: `${e.comp.short} ${e.round.name.replace(/ \((Hin|Rück)spiel\)/, (x) => x.includes('Hin') ? ' (H)' : ' (R)')}`, opp: e.opp || 'Gegner offen', isHome: e.isHome, icon: e.comp.icon });
    });
    return list.sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
}

function buildNextEventBannerHtml(showUpcoming = true) {
    // v1.29: wartende Länderspiele stehen im 🔔 HANDLUNGSBEDARF (Menü & Büro) und im Nationalteam
    return buildNextEventBannerHtmlInner(showUpcoming);
}
function buildNextEventBannerHtmlInner(showUpcoming = true) {
    const phase = GameState.meta.phase;
    if (phase === 'preseason') {
        return `
            <div class="open-window-banner">
                <div data-ui="show-flex justify-space-between items-center gap-6">
                    <div>
                        <strong>🗓️ SAISONVORBEREITUNG (WOCHE ${GameState.meta.preseasonWeek}/4)</strong><br>
                        <span data-ui="text-caption">Der 1. Spieltag beginnt nach den 4 Vorbereitungswochen.</span>
                    </div>
                    <button id="btn-banner-calendar" type="button" class="bmh-btn primary small-btn"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#calendar"/></svg> KALENDER</button>
                </div>
            </div>
        `;
    }
    if (phase === 'winter') {
        const wb = GameState.winterBreak;
        return `
            <div class="open-window-banner">
                <div data-ui="show-flex justify-space-between items-center gap-6">
                    <div>
                        <strong>❄️ WINTERPAUSE (WOCHE ${wb ? wb.currentWeek : 1}/${wb ? wb.totalWeeks : 1})</strong><br>
                        <span data-ui="text-caption">Rückrundenstart: ${formatGameDate(getMatchdayDate(getUserLeagueId(), GameState.meta.matchday), true)}</span>
                    </div>
                    <button id="btn-banner-calendar" type="button" class="bmh-btn primary small-btn"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#calendar"/></svg> KALENDER</button>
                </div>
            </div>
        `;
    }
    if (isSeasonComplete()) {
        return `
            <div class="bmh-box" data-ui="p-10 bg-surface fg-ink border-color-line-strong align-center">
                <p data-ui="text-table-text fg-warn weight-bold">🏆 SAISON ${GameState.meta.season} BEENDET!</p>
                <p data-ui="text-caption margin-4-0-8-0">Alle Liga- und Pokalspiele sind absolviert. Jetzt Stärkeentwicklung & Saisonübergang starten!</p>
                ${buildIntlSeasonEndHintHtml()}
                <button id="btn-finish-season" type="button" class="bmh-btn" data-ui="width-100pct bg-warn fg-ink"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#cups"/></svg> SAISON ABSCHLIESSEN</button>
            </div>
        `;
    }
    const ev = getNextUserEvent();
    const d = describeUserEvent(ev);
    const upcoming = showUpcoming ? getUpcomingUserFixtures(4).filter(u => !d || u.date !== d.date).slice(0, 3) : [];
    const englishWeek = upcoming.length > 0 && d && (fromISODate(upcoming[0].date) - fromISODate(d.date)) / 86400000 <= 4;
    const opponent = d && d.opp ? Object.values(GameState.clubs).find(c => c.name === d.opp) : null;
    if (d && d.opp && !showUpcoming) {
        const own=GameState.clubs[GameState.activeClubId];
        const rival=opponent || {id:d.opp,name:d.opp};
        const teams=d.isHome===false?[rival,own]:[own,rival];
        return `<section class="retro-match"><small>NÄCHSTES SPIEL · ${escHtml(formatGameDate(d.date))} · ${escHtml(d.title||'')}</small><div class="retro-versus">${teams.map(c=>`<div><img alt="" src="${clubCrestSource(c)}"><strong>${escHtml(c?.name||'–')}</strong></div>`).join('<b>VS</b>')}</div><button id="btn-banner-play" type="button" class="bmh-btn primary"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#tactics"/></svg> SPIELEN</button></section>`;
    }
    const mainHtml = d ? `
        <div data-ui="text-caption">
            ${typeof clubCrestHtml === "function" ? clubCrestHtml(opponent) : ""}<span data-ui="text-caption weight-bold fg-ink">NÄCHSTES SPIEL • ${formatGameDate(d.date)}${englishWeek ? ' • 🔁 ENGLISCHE WOCHE' : ''}</span><br>
            <strong>${d.icon ? d.icon + ' ' : ''}${d.title}</strong><br>
            ${d.opp ? `${d.isHome === null ? '🏟️ NEUTRAL' : (d.isHome ? '🏟️ HEIM' : '🚌 AUSWÄRTS')} vs. <strong>${d.opp}</strong>` : 'spielfrei'}
        </div>
    ` : `<div data-ui="text-caption"><strong><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#calendar"/></svg> Restliche Pokal-/Nachholspiele anderer Vereine</strong><br>Erst danach ist die Saison abgeschlossen.</div>`;
    return `
        <div class="bmh-box" data-ui="p-8 bg-subtle border-color-line">
            <div data-ui="show-flex justify-space-between items-center gap-6">
                ${mainHtml}
                <button id="btn-banner-play" type="button" class="bmh-btn primary small-btn"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#tactics"/></svg> ${d ? 'SPIELEN' : 'WEITER'}</button>
            </div>
            ${upcoming.length > 0 ? `
                <div data-ui="mt-6 border-top-1-dashed-line padding-top-4 text-caption fg-ink">
                    ${upcoming.map(u => `${u.icon} ${formatGameDate(u.date)} • ${u.label}: ${u.isHome === null ? '' : (u.isHome ? 'H ' : 'A ')}${u.opp}`).join('<br>')}
                </div>
            ` : ''}
        </div>
    `;
}

function bindNextEventBanner() {
    bindNatLiveBanner();
    const cal = document.getElementById('btn-banner-calendar');
    if (cal) cal.addEventListener('click', () => switchToView('calendar'));
    const play = document.getElementById('btn-banner-play');
    if (play) play.addEventListener('click', () => startLiveMatchday());
    const fin = document.getElementById('btn-finish-season');
    if (fin) fin.addEventListener('click', () => finishSeasonAndAdvance());
    const tourBtn = document.getElementById('btn-goto-tour');
    if (tourBtn) tourBtn.addEventListener('click', () => { UI.intlSubTab = 'tour'; switchToView('intl'); });
}

