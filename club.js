// ==========================================
// FC MANAGER 27 - MODUL: MANAGER-BÜRO (Übersicht, Postfach, Spielbericht, Finanzen)
// ==========================================
// ==========================================
// MODUL: MANAGER-BÜRO (ÜBERSICHT, POSTFACH, SPIELBERICHT & FINANZEN)
// ==========================================
function buildLastMatchReportHtml(rep = GameState.lastMatchReport, closeBtnId = null) {
    if (!rep) return "";
    const sign = rep.netBalance >= 0 ? '+' : '';
    const title = rep.mode === 'cup' ? (rep.label || 'POKALSPIEL') : ((rep.isCatchUp || rep.mode === 'catchup') ? `NACHHOLSPIEL (ST ${rep.matchday})` : `${rep.matchday}. SPIELTAG`);
    const header = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:6px;">
            <strong style="font-size:0.72rem; color:var(--ic-gold);">📋 ${title}${rep.date ? ' • ' + formatGameDate(rep.date) : ''}</strong>
            <span style="display:flex; align-items:center; gap:6px;">
                ${typeof rep.netBalance === 'number' ? `<span style="font-size:0.72rem; font-weight:bold; color:${rep.netBalance >= 0 ? 'var(--ic-lime)' : '#ff8787'};">${sign}${formatMoneyShort(rep.netBalance)}</span>` : ''}
                ${closeBtnId ? `<button id="${closeBtnId}" type="button" class="bmh-btn danger small-btn" style="padding:1px 6px;">✕</button>` : ''}
            </span>
        </div>
    `;
    if (!rep.match) {
        const c = rep.cancelled;
        return `
            <div class="match-report-card">
                ${header}
                <p style="font-size:0.78rem; font-weight:bold;">${c ? `${c.icon} SPIEL ABGESAGT: ${c.line}` : 'Spielfrei'}</p>
                ${c ? `<p style="font-size:0.68rem; color:var(--ic-mint);">Grund: ${c.label} • Nachholtermin: ${c.catchUpDate ? formatGameDate(c.catchUpDate, true) : 'offen'}</p>` : ''}
                <p style="font-size:0.66rem; color:var(--ic-mint); margin-top:4px;">Gehälter & Stab: -${formatMoneyShort(rep.salaryCost)}</p>
            </div>
        `;
    }
    const m = rep.match;
    const w = m.weather ? getWeather(m.weather) : null;
    const goals = (m.events || []).filter(ev => ev.type === 'goal').sort((a, b) => a.minute - b.minute);
    const homeGoals = goals.filter(g => g.side === 'home').map(g => `${g.minute}' ${g.playerName}`);
    const awayGoals = goals.filter(g => g.side === 'away').map(g => `${g.minute}' ${g.playerName}`);
    const hl = Array.isArray(rep.highlights) ? rep.highlights.filter(h => h.type !== 'goal' && h.type !== 'opp-goal') : [];
    const iconFor = (t) => ({ 'card-yellow': '🟨', 'card-red': '🟥', 'injury': '🚑', 'sub': '🔄' })[t] || '•';
    const stats = rep.stats || null;
    const possH = stats ? stats.homePossession : null;
    const finance = [];
    if (m.isHome && !m.neutral && rep.visitors) finance.push(`👥 ${rep.visitors.toLocaleString('de-DE')} Zuschauer (+${formatMoneyShort(rep.ticketIncome)})`);
    else finance.push(m.neutral ? '⚖️ Neutraler Ort' : '🚌 Auswärtsspiel');
    if (rep.sponsorIncome) finance.push(`Sponsoren +${formatMoneyShort(rep.sponsorIncome)}`);
    if (rep.prizeIncome) finance.push(`Prämie +${formatMoneyShort(rep.prizeIncome)}`);
    if (rep.tvIncome) finance.push(`TV +${formatMoneyShort(rep.tvIncome)}`);
    if (rep.merchIncome) finance.push(`Vermarktung +${formatMoneyShort(rep.merchIncome)}`);
    if (rep.salaryCost) finance.push(`Gehälter & Stab -${formatMoneyShort(rep.salaryCost)}`);
    if (rep.opsCost) finance.push(`Betriebskosten -${formatMoneyShort(rep.opsCost)}`);
    if (rep.bonusCost) finance.push(`Prämien -${formatMoneyShort(rep.bonusCost)}`);
    if (rep.matchopsCost) finance.push(`Spieltagskosten -${formatMoneyShort(rep.matchopsCost)}`);
    if (rep.travelCost) finance.push(`Reise -${formatMoneyShort(rep.travelCost)}`);
    if (rep.interestCost) finance.push(`Zinsen -${formatMoneyShort(rep.interestCost)}`);
    return `
        <div class="match-report-card">
            ${header}
            <div class="match-report-score">
                <span class="match-report-team">${m.homeName}</span>
                <span class="match-report-result">${m.homeGoals} : ${m.awayGoals}</span>
                <span class="match-report-team away">${m.awayName}</span>
            </div>
            ${m.pens || m.et ? `<p style="text-align:center; font-size:0.68rem; color:var(--ic-yellow); margin:-2px 0 4px 0;">${m.pens ? 'nach Elfmeterschießen ' + m.pens : 'nach Verlängerung'}</p>` : ''}
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; font-size:0.66rem; color:var(--ic-mint); margin-bottom:4px;">
                <div>${homeGoals.length ? homeGoals.map(g => '⚽ ' + g).join('<br>') : '–'}</div>
                <div style="text-align:right;">${awayGoals.length ? awayGoals.map(g => g + ' ⚽').join('<br>') : '–'}</div>
            </div>
            ${stats ? `
                <div style="display:flex; justify-content:space-around; background:var(--ib-dark3); border:1px solid var(--ibd-green2); padding:3px; font-size:0.62rem; margin:4px 0;">
                    <span>Ballbesitz <strong>${possH}:${100 - possH}%</strong></span>
                    <span>Schüsse <strong>${stats.homeShots}:${stats.awayShots}</strong></span>
                    <span>Ecken <strong>${stats.homeCorners}:${stats.awayCorners}</strong></span>
                    <span>🟨 <strong>${stats.homeYellows}:${stats.awayYellows}</strong></span>
                </div>
            ` : ''}
            <div class="match-events-list">
                <strong style="color:var(--ic-gold);">BESONDERE VORKOMMNISSE</strong><br>
                ${hl.length ? hl.map(h => `${iconFor(h.type)} <strong>${h.min}</strong> ${h.text.replace(/^[🟨🟥🚑🔄⚽]\uFE0F?\s*/u, '')}`).join('<br>') : 'Keine Karten, Verletzungen oder Wechsel.'}
${rep.preTalk ? `<br>🗣️ Vor dem Spiel: ${rep.preTalk}` : ''}
                  ${rep.teamTalk ? `<br>🗣️ Halbzeit: ${rep.teamTalk}` : ''}
            </div>
            ${buildGradesReportHtml(rep.grades)}
            ${rep.repDelta ? `<div class="rep-line">🏛️ Präsidium <strong class="${rep.repDelta.b >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.b >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.b).replace('.', ',')}</strong> • 📣 Fans <strong class="${rep.repDelta.f >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.f >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.f).replace('.', ',')}</strong> • 📰 Presse <strong class="${rep.repDelta.p >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.p >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.p).replace('.', ',')}</strong><br><span style="font-size:0.58rem; color:var(--ic-sage);">Erwartet waren ca. ${rep.repDelta.exp}% der möglichen Punkte</span></div>` : ''}
            <div class="finance-recap">
                ${w ? `${w.icon} ${w.label} • ` : ''}${finance.join(' • ')}
            </div>
        </div>
    `;
}

function buildInboxActionHtml(msg) {
    if (msg.action && msg.action.type === 'newspaper') return buildNewspaperHtml(msg.action, msg.date);
    if (msg.action && msg.action.type === 'intlOffer') return buildIntlInboxActionHtml(msg);
    if (!msg.action || msg.action.type !== 'transferOffer') return '';
    const off = (GameState.transferOffers || []).find(o => o.id === msg.action.offerId);
    if (!off || off.status !== 'open') return `<p style="margin-top:4px; color:#555;"><em>Dieses Angebot ist nicht mehr aktiv.</em></p>`;
    return `
        <div style="display:flex; gap:6px; margin-top:6px;">
            <button type="button" class="bmh-btn primary small-btn btn-offer-negotiate" data-oid="${off.id}" style="flex:2;">💼 IN VERHANDLUNG EINSTEIGEN</button>
            <button type="button" class="bmh-btn danger small-btn btn-offer-reject" data-oid="${off.id}" style="flex:1;">ABLEHNEN</button>
        </div>`;
}

function buildInboxHtml() {
    const inbox = GameState.inbox || [];
    const unread = getUnreadInboxCount();
    const list = UI.inboxShowAll ? inbox : inbox.slice(0, 10);
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                <h3 style="font-size:0.84rem; color:var(--ic-green); margin:0;">📬 POSTFACH ${unread > 0 ? `<span class="inbox-unread-pill">${unread} NEU</span>` : ''}</h3>
                <div style="display:flex; gap:4px;">
                    <button id="btn-inbox-readall" type="button" class="sort-btn" style="padding:3px 6px;" ${unread === 0 ? 'disabled' : ''}>✓ ALLE GELESEN</button>
                    <button id="btn-inbox-clear" type="button" class="sort-btn" style="padding:3px 6px;">🗑️ GELESENE</button>
                </div>
            </div>
            ${list.length === 0 ? '<p style="font-size:0.72rem; color:#444;">Keine Nachrichten.</p>' : list.map(msg => {
                const open = UI.openInboxMsgId === msg.id;
                return `
                    <div class="inbox-item ${msg.read ? '' : 'unread'} ${open ? 'open' : ''}" data-mid="${msg.id}" role="button" tabindex="0">
                        <div class="inbox-head">
                            <span class="inbox-icon">${msg.icon}</span>
                            <span class="inbox-title">${msg.title}</span>
                            <span class="inbox-date">${formatGameDate(msg.date)}</span>
                        </div>
                        ${open ? `<div class="inbox-text">${msg.action && msg.action.type === 'newspaper' ? '' : String(msg.text).replace(/\n/g, '<br>')}${buildInboxActionHtml(msg)}</div>` : ''}
                    </div>
                `;
            }).join('')}
            ${inbox.length > 10 ? `<button id="btn-inbox-more" type="button" class="sort-btn" style="width:100%; margin-top:4px;">${UI.inboxShowAll ? '▴ WENIGER ANZEIGEN' : `▾ ALLE ${inbox.length} NACHRICHTEN`}</button>` : ''}
        </div>
    `;
}

function sumFinanceItems(items) {
    return Object.values(items || {}).reduce((s, v) => s + v, 0);
}

function buildFinanceDetailHtml() {
    const f = ensureFinanceLedger();
    const club = GameState.clubs[GameState.activeClubId];
    const items = f.items || {};
    const keys = Object.keys(FINANCE_CATEGORIES);
    const income = keys.filter(k => (items[k] || 0) > 0);
    const expense = keys.filter(k => (items[k] || 0) < 0);
    const sumIn = income.reduce((s, k) => s + items[k], 0);
    const sumOut = expense.reduce((s, k) => s + items[k], 0);
    const opening = typeof f.openingBalance === 'number' ? f.openingBalance : club.budget - (sumIn + sumOut);
    const row = (k) => {
        const v = items[k];
        const cat = FINANCE_CATEGORIES[k];
        return `<tr><td>${cat.icon} ${cat.label}</td><td style="text-align:right; color:${v >= 0 ? 'var(--ic-green)' : '#a82424'}; font-weight:bold;">${v >= 0 ? '+' : ''}${formatMoneyShort(v)}</td></tr>`;
    };
    const squad = getClubPlayers();
    const mds = getLeagueTotalMatchdays(club.leagueId);
    const salaryYear = getUserPayroll() + getStaffAnnualCost();
    const homeGames = Math.ceil(mds / 2);
    const forecast = calculateStadiumForecast(club);
    const sp = (GameState.sponsors.main ? GameState.sponsors.main.perMatch * mds : 0) + (GameState.sponsors.boards ? GameState.sponsors.boards.perMatch * homeGames : 0) + (GameState.sponsors.kit ? GameState.sponsors.kit.perMatch * mds : 0);
    const rank = Math.max(1, computeLeagueStandings(club.leagueId).findIndex(r => r.clubId === club.id) + 1);
    const extraCosts = estimateUserSeasonMatchCosts(salaryYear - getStaffAnnualCost(), forecast.totalVisitors);
    const projected = homeGames * forecast.totalMatchRevenue + sp + getAnnualTvMoney(club.leagueId, rank, club.id) + getAnnualMerchMoney(club.id) - salaryYear - getAnnualOperatingCosts(club.id) - extraCosts;
    const prev = f.lastSeason;
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:6px;">💶 KONTOSTAND & FINANZEN SAISON ${f.season}</h3>
            <table class="bmh-table finance-table">
                <tbody>
                    <tr><td><strong>🏦 Kontostand zu Saisonbeginn</strong></td><td style="text-align:right;"><strong>${formatMoneyShort(opening)}</strong></td></tr>
                    <tr class="fin-head"><td colspan="2">EINNAHMEN</td></tr>
                    ${income.map(row).join('') || '<tr><td colspan="2">Noch keine Einnahmen.</td></tr>'}
                    <tr class="fin-sum"><td>Summe Einnahmen</td><td style="text-align:right; color:var(--ic-green);">+${formatMoneyShort(sumIn)}</td></tr>
                    <tr class="fin-head"><td colspan="2">AUSGABEN</td></tr>
                    ${expense.map(row).join('') || '<tr><td colspan="2">Noch keine Ausgaben.</td></tr>'}
                    <tr class="fin-sum"><td>Summe Ausgaben</td><td style="text-align:right; color:#a82424;">${formatMoneyShort(sumOut)}</td></tr>
                    <tr class="fin-sum"><td>Saldo Saison bisher</td><td style="text-align:right; color:${sumIn + sumOut >= 0 ? 'var(--ic-green)' : '#a82424'};">${sumIn + sumOut >= 0 ? '+' : ''}${formatMoneyShort(sumIn + sumOut)}</td></tr>
                    <tr class="fin-total"><td>🏦 AKTUELLER KONTOSTAND</td><td style="text-align:right; color:${club.budget >= 0 ? 'var(--ic-green)' : '#a82424'};">${formatMoneyShort(club.budget)}</td></tr>
                </tbody>
            </table>
            ${club.budget < 0 ? '<p style="font-size:0.66rem; color:#a82424; margin-top:4px;"><strong>⚠️ Konto im Minus!</strong> Verkaufe Spieler oder senke Kosten.</p>' : ''}
            <p style="font-size:0.66rem; color:#333; margin-top:6px;"><strong>Prognose ganze Saison (Liga, ohne Transfers & Prämien):</strong> ${projected >= 0 ? '+' : ''}${formatMoneyShort(projected)}<br>
                🎟️ ${homeGames} Heimspiele × ${formatMoneyShort(forecast.totalMatchRevenue)} • 💼 Sponsoren-Fixum ${formatMoneyShort(sp)} • 📺 TV ${formatMoneyShort(getAnnualTvMoney(club.leagueId, rank, club.id))} (Platz ${rank}) • 👕 Vermarktung ${formatMoneyShort(getAnnualMerchMoney(club.id))}<br>
💶 Gehälter −${formatMoneyShort(salaryYear)} • 🏢 Betriebskosten −${formatMoneyShort(getAnnualOperatingCosts(club.id))} • 🏅🦺🚌 Prämien, Spieltags- & Reisekosten ca. −${formatMoneyShort(extraCosts)}
            </p>
            ${prev ? `<p style="font-size:0.62rem; color:#555; margin-top:4px;">Vorsaison ${prev.season}: Saldo ${sumFinanceItems(prev.items) >= 0 ? '+' : ''}${formatMoneyShort(sumFinanceItems(prev.items))}</p>` : ''}
        </div>
    `;
}

// Einklappbarer Kopf für den letzten Spielbericht
function buildCollapsibleLastReportHtml() {
    const rep = GameState.lastMatchReport;
    if (!rep) return '';
    const title = rep.mode === 'cup' ? (rep.label || 'POKALSPIEL') : ((rep.isCatchUp || rep.mode === 'catchup') ? `NACHHOLSPIEL (ST ${rep.matchday})` : `${rep.matchday}. SPIELTAG`);
    let summary;
    if (rep.match) {
        const m = rep.match;
        const uid = GameState.activeClubId;
        const my = m.isHome ? m.homeGoals : m.awayGoals, th = m.isHome ? m.awayGoals : m.homeGoals;
        const res = (m.pens || m.et) ? (m.pens ? 'i. E.' : 'n. V.') : '';
        const outcome = my > th ? '✅' : (my < th ? '❌' : '➖');
        summary = `${outcome} ${m.homeName} <strong>${m.homeGoals}:${m.awayGoals}</strong> ${m.awayName}${res ? ' ' + res : ''}`;
    } else {
        summary = rep.cancelled ? `${rep.cancelled.icon} Spiel abgesagt` : 'Spielfrei';
    }
    return `
        <div id="btn-office-report-toggle" class="report-toggle" role="button" tabindex="0" aria-expanded="${UI.officeReportOpen}">
            <span class="rt-title">📋 LETZTES SPIEL • ${title}${rep.date ? ' • ' + formatGameDate(rep.date) : ''}</span>
            <span class="rt-sum">${summary}</span>
            <span class="rt-hint">${UI.officeReportOpen ? '▴ ZUKLAPPEN' : '▾ AUFKLAPPEN'}</span>
        </div>
        ${UI.officeReportOpen ? buildLastMatchReportHtml() : ''}`;
}

function buildFanDetailHtml() {
    const f = ensureFans();
    const club = GameState.clubs[GameState.activeClubId];
    const ideal = getIdealTicketPrice(club);
    const price = club.stadium?.ticketPrice || 24;
    const tips = [];
    if (price > ideal + 2) tips.push(`🎟️ Ticketpreis ${price} € liegt über dem fairen Preis von ca. ${ideal} € – senken bringt Sympathien.`);
    if ((GameState.meta.tick || 0) - (f.lastEventTick || 0) > 6) tips.push('📣 Lange keine Fan-Veranstaltung – buche eine Aktion im Kalender.');
    if (!GameState.staff.fanrep) tips.push('📣 Ein Fan-Beauftragter (✍️ VERTRÄGE → STAB) verbessert die Stimmung jede Woche.');
    ensureBoardPress();
    const bm = GameState.board, pm = GameState.press;
    const bar = (v) => `<div class="progress-bar-wrap" style="margin:2px 0 4px 0;"><div class="progress-bar-fill" style="width:${Math.round(v)}%; background:${v >= 60 ? '#246b35' : (v >= 40 ? 'var(--ib-gold)' : '#a82424')};"></div></div>`;
    const logRows = (arr) => arr.length ? arr.slice(0, 5).map(l => `<tr><td>${l.reason}</td><td style="text-align:right; font-weight:bold; color:${l.d >= 0 ? 'var(--ic-green)' : '#a82424'};">${l.d >= 0 ? '+' : ''}${l.d}</td></tr>`).join('') : '<tr><td>Noch keine Veränderungen.</td></tr>';
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">🏛️ PRÄSIDIUM: ${Math.round(bm.mood)}% (${getBoardMoodInfo().label})</h3>
            ${bar(bm.mood)}
            <table class="bmh-table finance-table"><tbody>${logRows(bm.log)}</tbody></table>
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin:8px 0 4px 0;">${getPressMoodInfo().icon} ÖFFENTLICHKEIT: ${Math.round(pm.mood)}% (${getPressMoodInfo().label})</h3>
            ${bar(pm.mood)}
            <p style="font-size:0.62rem; color:#444; margin-bottom:2px;">Wirkung: Fanartikel ×${getPressMerchMult().toFixed(2)}, Verhandlungsklima. Beeinflusst durch Interviews, Siege und Auftritte.</p>
            <table class="bmh-table finance-table"><tbody>${logRows(pm.log)}</tbody></table>
        </div>
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">${getFanMoodInfo().icon} FAN-STIMMUNG: ${Math.round(f.mood)}% (${getFanMoodInfo().label})</h3>
            <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${Math.round(f.mood)}%; background:${f.mood >= 68 ? '#246b35' : (f.mood >= 50 ? 'var(--ib-gold)' : '#a82424')};"></div></div>
            <p style="font-size:0.64rem; color:#333; margin:4px 0;">Wirkung: Zuschauer ${getFanOccupancyBonus() >= 0 ? '+' : ''}${Math.round(getFanOccupancyBonus() * 100)}% • Fanartikel ×${getFanMerchMult().toFixed(2)} • Heimstärke ${getFanHomeBonus() >= 0 ? '+' : ''}${getFanHomeBonus().toFixed(2)}</p>
            ${tips.length ? `<p style="font-size:0.64rem; color:#a82424; margin-bottom:4px;">${tips.join('<br>')}</p>` : ''}
            <table class="bmh-table finance-table"><tbody>
                ${f.log.length ? f.log.map(l => `<tr><td>${l.reason}</td><td style="text-align:right; font-weight:bold; color:${l.d >= 0 ? 'var(--ic-green)' : '#a82424'};">${l.d >= 0 ? '+' : ''}${l.d}</td></tr>`).join('') : '<tr><td>Noch keine Veränderungen.</td></tr>'}
            </tbody></table>
        </div>`;
}

function renderOfficeView(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    ensureClubStadiumInitialized();
    ensureCompetitionsInitialized();
    const squad = getClubPlayers();
    const seasonEnd = getCurrentSeasonEndYear();
    const totalSalary = getUserPayroll();
    const expiringCount = squad.filter(p => (p.contractUntil || seasonEnd) <= seasonEnd).length;
    const forecast = club ? calculateStadiumForecast(club) : { occupancyPct: 0, totalMatchRevenue: 0 };
    const avgMotivation = squad.length > 0 ? Math.round(squad.reduce((s, p) => s + (p.motivation || 78), 0) / squad.length) : 78;
    const phase = GameState.meta.phase;
    const isPreseason = phase === 'preseason';
    const isWinter = phase === 'winter';
    const standings = club ? computeLeagueStandings(club.leagueId) : [];
    const myRank = club ? (standings.findIndex(r => r.clubId === club.id) + 1) : 0;
    const myPoints = myRank > 0 ? standings[myRank - 1].points : 0;
    const unavailable = squad.filter(p => isPlayerUnavailable(p));
    const ls = getLineupStatus();
    const staffCount = Object.values(GameState.staff || {}).filter(Boolean).length;
    const dateISO = GameState.meta.currentDate || getCurrentGameDate();
    const f = ensureFinanceLedger();
    const financeTotal = sumFinanceItems(f.items);

    const myComps = GameState.cups ? Object.values(GameState.cups.comps).filter(c => c.teams.includes(GameState.activeClubId)) : [];
    const compText = myComps.length ? myComps.map(c => `${c.icon} ${getUserCompStatus(c).text.replace('Dabei: ', '')}`).join('<br>') : '–';

    const kpi = (goto, label, value, cls = '', extra = '') => `
        <div class="kpi-card clickable" data-goto="${goto}" ${extra} role="button" tabindex="0" title="Öffnen">
            <span class="kpi-label">${label} ›</span>
            <span class="kpi-value ${cls}">${value}</span>
        </div>`;

    viewport.innerHTML = `
        <h2 class="section-title">🏢 MANAGER-BÜRO • ${formatGameDate(dateISO, true).toUpperCase()}</h2>
        <div class="bmh-box clickable" data-goto="league" role="button" tabindex="0">
            <p><strong>Willkommen im Chefbüro, ${GameState.meta.managerName}!</strong></p>
            <p style="font-size:0.76rem; color:#333; margin-top:2px;">
                ${club ? club.name : '-'} • ${club && GameState.leagues[club.leagueId] ? GameState.leagues[club.leagueId].name : '-'}
                ${isPreseason ? `• <strong>Vorbereitung W${GameState.meta.preseasonWeek}/4</strong>` : (isWinter ? `• <strong>❄️ Winterpause</strong>` : '')}
                ${!isPreseason && myRank > 0 ? `• <strong>${myRank}. Platz (${myPoints} Pkt) ›</strong>` : ''}
            </p>
        </div>
        ${(!ls.ok && phase === 'season') ? `
            <div class="locked-banner">
                <strong>⚠️ STARTELF UNVOLLSTÄNDIG (${ls.onPitch}/${ls.required})</strong>
                <p style="font-size:0.7rem; margin:2px 0 6px 0;">${unavailable.length > 0 ? unavailable.map(p => `${p.name}: ${getUnavailableLabel(p)}`).join(' • ') : 'Es fehlen Spieler in der Startelf.'}</p>
                <button id="btn-office-tactics" type="button" class="bmh-btn danger small-btn" style="width:100%;">📋 ZUR AUFSTELLUNG</button>
            </div>
        ` : ''}
        ${buildBackupReminderHtml()}
        ${buildNextEventBannerHtml(true)}
        ${!isPreseason ? buildCollapsibleLastReportHtml() : ''}
        ${(isPreseason || isWinter) ? `
            <div class="open-window-banner">
                <strong>${isWinter ? `❄️ WINTERPAUSE (WOCHE ${GameState.winterBreak.currentWeek}/${GameState.winterBreak.totalWeeks})` : `🗓️ SAISONVORBEREITUNG LÄUFT (WOCHE ${GameState.meta.preseasonWeek}/4)`}</strong>
                <p style="font-size:0.7rem; margin:3px 0 6px 0;">${isWinter ? 'Buche ein Wintertrainingslager oder Testspiele für die Rückrunde!' : 'Buche Testspiele, Trainingslager & Events, verhandle Sponsoren und stelle deinen Trainerstab ein!'}</p>
                <div style="display:flex; gap:6px;">
                    <button id="btn-office-cal" type="button" class="bmh-btn primary small-btn" style="flex:1;">📅 KALENDER</button>
                    ${isPreseason ? `<button id="btn-office-spons" type="button" class="bmh-btn gold-btn small-btn" style="flex:1;">💼 SPONSOREN</button>
                    <button id="btn-office-staff" type="button" class="bmh-btn small-btn" style="flex:1;">🧑‍🏫 STAB</button>` : ''}
                </div>
            </div>
        ` : ''}
        ${(() => { const np = getLatestUnreadNewspaper(); return np ? `<div class="np-office">${buildNewspaperHtml(np.action, np.date)}<button id="btn-np-read" type="button" data-mid="${np.id}" class="bmh-btn small-btn" style="width:100%; margin-top:4px;">✓ GELESEN</button></div>` : ''; })()}
        ${activeNegotiation && activeNegotiation.kind === 'sale' ? buildSaleNegotiationHtml() : ''}
        ${buildInboxHtml()}
        <div class="kpi-grid">
            ${kpi('squad', 'KADER & TEAM-Ø',`${squad.length}/${MAX_SQUAD_USER} • Ø ${calculateTeamStrength()}`)}
            ${kpi('squad', 'STIMMUNG / MOTIVATION', `${getMotivationIcon(avgMotivation)} ${avgMotivation}%`)}
            ${kpi('contracts', `VERTRÄGE '${String(seasonEnd).slice(-2)}`, expiringCount > 0 ? '⚠️ ' + expiringCount + ' laufen aus' : '✅ Alle gesichert', expiringCount > 0 ? 'warn' : '', 'data-cfilter="EXPIRING"')}
            ${kpi('tactics', 'VERLETZT / GESPERRT', unavailable.length > 0 ? `🚑 ${unavailable.filter(isPlayerInjured).length} • 🟥 ${unavailable.filter(isPlayerSuspended).length}` : '✅ Alle fit', unavailable.length > 0 ? 'warn' : '')}
            ${kpi('stadium', 'STADION-PROGNOSE', `${forecast.occupancyPct}% (${formatMoneyShort(forecast.totalMatchRevenue)})`)}
            ${kpi('fans', 'FAN-STIMMUNG', `${getFanMoodInfo().icon} ${Math.round(getFanMood())}% <span style="font-size:0.62rem;">${getFanMoodInfo().label} ${UI.officeFansOpen ? '▴' : '▾'}</span>`, getFanMoodInfo().cls)}
            ${kpi('fans', 'PRÄSIDIUM / PRESSE', `${getBoardMoodInfo().icon} ${Math.round(GameState.board.mood)}% • ${getPressMoodInfo().icon} ${Math.round(GameState.press.mood)}%`, (getBoardMoodInfo().cls || getPressMoodInfo().cls))}
            ${kpi('staff', 'STAB & MITARBEITER', `${staffCount}/${Object.keys(STAFF_ROLES).length} besetzt`, staffCount === 0 ? 'warn' : '')}
            ${kpi('cups', 'POKAL & EUROPA', `<span style="font-size:0.68rem;">${compText}</span>`)}
            ${kpi('finance', 'KONTOSTAND', `${formatMoneyShort(club.budget)} <span style="font-size:0.62rem;">(${financeTotal >= 0 ? '+' : ''}${formatMoneyShort(financeTotal)}) ${UI.officeFinanceOpen ? '▴' : '▾'}</span>`, club.budget < 0 ? 'warn' : '')}
        </div>
        ${UI.officeFinanceOpen ? buildFinanceDetailHtml() : ''}
        ${UI.officeFansOpen ? buildFanDetailHtml() : ''}
        <div class="bmh-box" style="font-size:0.78rem;">
            <p class="clickable" data-goto="sponsors" role="button" tabindex="0"><strong>💼 Trikotsponsor ›</strong> ${GameState.sponsors.main ? `${GameState.sponsors.main.name} (${formatMoneyShort(GameState.sponsors.main.perMatch)}/ST)` : `<span style="color:#a82424;">Noch kein Partner! ${isPreseason ? '(Jetzt verhandelbar)' : '(Fenster geschlossen)'}</span>`}</p>
            <p class="clickable" data-goto="sponsors" role="button" tabindex="0" style="margin-top:4px;"><strong>👕 Ausrüster ›</strong> ${GameState.sponsors.kit ? `${GameState.sponsors.kit.name} (${formatMoneyShort(GameState.sponsors.kit.perMatch)}/ST • ${Math.round((GameState.sponsors.kit.share || 0) * 100)}% Fanartikel)` : `<span style="color:#a82424;">Noch kein Ausrüster! ${isPreseason ? '(Jetzt verhandelbar)' : '(Fenster geschlossen)'}</span>`}</p>
            <p class="clickable" data-goto="sponsors" role="button" tabindex="0" style="margin-top:4px;"><strong>📺 Bandenwerbung ›</strong> ${GameState.sponsors.boards ? `${GameState.sponsors.boards.name} (${formatMoneyShort(GameState.sponsors.boards.perMatch)}/HS)` : `<span style="color:#a82424;">Noch kein Partner! ${isPreseason ? '(Jetzt verhandelbar)' : '(Fenster geschlossen)'}</span>`}</p>
            <p class="clickable" data-goto="stadium" role="button" tabindex="0" style="margin-top:4px;"><strong>🏟️ Stadion ›</strong> ${club?.stadium?.name || '-'} (${(club?.stadium?.capacity || 0).toLocaleString('de-DE')} Plätze • Ticket ${club?.stadium?.ticketPrice || 24} €${club?.stadium?.heating ? ' • 🔥 Rasenheizung' : ''})</p>
            <p class="clickable" data-goto="squadmarket" role="button" tabindex="0" style="margin-top:4px;"><strong>🔄 Transferfenster ›</strong> ${getTransferWindow().open ? `<span style="color:var(--ic-green);">offen bis ${formatGameDate(getTransferWindow().closesISO)}</span>` : `<span style="color:#a82424;">geschlossen – öffnet ${formatGameDate(getTransferWindow().nextOpenISO)}</span>`}${getPendingTransfers().length ? ` • ⏳ ${getPendingTransfers().length} vereinbart` : ''}</p>
            <p class="clickable" data-goto="contracts" role="button" tabindex="0" style="margin-top:4px;"><strong>💶 Gehälter / Saison ›</strong> ${formatMoneyShort(totalSalary)} Spieler + ${formatMoneyShort(getStaffAnnualCost())} Stab & Trainer</p>
            <p class="clickable" data-goto="coach" role="button" tabindex="0" style="margin-top:4px;"><strong>🎓 Trainervertrag ›</strong> ${(() => { const c = ensureCoachInitialized(); const left = c.untilYear - getCurrentSeasonEndYear(); return `bis ${c.untilYear} • ${formatMoneyShort(c.salary)}/J.${left <= 0 ? ' <span style="color:#a82424; font-weight:bold;">⚠️ läuft aus</span>' : ''}`; })()}</p>
${GameState.stadiumProject ? (() => { const pi = getStadiumProjectInfo(GameState.stadiumProject); return `<p class="clickable" data-goto="stadium" role="button" tabindex="0" style="margin-top:4px; color:var(--ic-green);"><strong>🏗️ Baustelle ›</strong> ${GameState.stadiumProject.title} (noch ${pi.remainingDays} Tage • ca. ${formatGameDate(pi.etaISO)})</p>`; })() : ''}
        </div>
                <p style="font-size:0.60rem; color:#555; text-align:center; margin:4px 0 8px 0;">⚙️ Sound, Design & Backup findest du jetzt unter 🏠 MENÜ → EINSTELLUNGEN.</p>
    `;

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    bindNextEventBanner();
    const repToggle = document.getElementById('btn-office-report-toggle');
    if (repToggle) {
        const flip = () => { UI.officeReportOpen = !UI.officeReportOpen; renderOfficeView(viewport); };
        repToggle.addEventListener('click', flip);
        repToggle.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(); } });
    }
    bindBackupReminder(() => renderOfficeView(viewport));
    bind('btn-office-cal', () => switchToView('calendar'));
    bind('btn-office-spons', () => switchToView('sponsors'));
    bind('btn-office-staff', () => { UI.contractsSubTab = 'staff'; switchToView('contracts'); });
    bind('btn-office-tactics', () => switchToView('tactics'));
    
    bind('btn-inbox-readall', () => {
        GameState.inbox.forEach(m => { m.read = true; });
        saveGame();
        renderHeader();
        renderOfficeView(viewport);
    });
    bind('btn-inbox-clear', () => {
        GameState.inbox = GameState.inbox.filter(m => !m.read);
        UI.openInboxMsgId = null;
        saveGame();
        renderOfficeView(viewport);
    });
    bind('btn-inbox-more', () => { UI.inboxShowAll = !UI.inboxShowAll; renderOfficeView(viewport); });
    const npBtn = document.getElementById('btn-np-read');
    if (npBtn) npBtn.addEventListener('click', () => {
        const m = GameState.inbox.find(x => x.id === npBtn.dataset.mid);
        if (m) m.read = true;
        saveGame();
        renderHeader();
        renderOfficeView(viewport);
    });

    // Kacheln & Zeilen: Direkt ins jeweilige Modul springen
    viewport.querySelectorAll('.clickable[data-goto]').forEach(el => {
        const go = () => {
            const target = el.dataset.goto;
            if (target === 'finance') {
                UI.officeFinanceOpen = !UI.officeFinanceOpen;
                renderOfficeView(viewport);
                return;
            }
            if (target === 'fans') {
                UI.officeFansOpen = !UI.officeFansOpen;
                renderOfficeView(viewport);
                return;
            }
            if (target === 'staff') {
                UI.contractsSubTab = 'staff';
                switchToView('contracts');
                return;
            }
                        if (target === 'coach') {
                UI.trainerSubTab = 'contract';
                switchToView('trainer');
                return;
            }
            if (target === 'contracts') {
                UI.contractsSubTab = 'players';
                UI.contractFilter = el.dataset.cfilter || 'ALL';
            }
            if (target === 'squad') UI.squadSubTab = 'roster';
            if (target === 'squadmarket') { UI.squadSubTab = 'market'; switchToView('squad'); return; }
            switchToView(target);
        };
        el.addEventListener('click', go);
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });

    bindTransferOfferButtons(viewport, () => renderOfficeView(viewport));
    bindIntlOfferButtons(viewport, () => renderOfficeView(viewport));
    if (activeNegotiation && activeNegotiation.kind === 'sale') bindSaleNegotiation(() => renderOfficeView(viewport));

    viewport.querySelectorAll('.inbox-item').forEach(el => {
        const toggle = () => {
            const mid = el.dataset.mid;
            UI.openInboxMsgId = UI.openInboxMsgId === mid ? null : mid;
            const msg = GameState.inbox.find(m => m.id === mid);
            if (msg && !msg.read) {
                msg.read = true;
                saveGame();
                renderHeader();
            }
            renderOfficeView(viewport);
        };
        el.querySelector('.inbox-head').addEventListener('click', toggle);
        el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
    });
}

window.FCM_APP_LOADED = true;
