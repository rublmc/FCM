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
        <div data-ui="show-flex justify-space-between items-center mb-4 gap-6">
            <strong data-ui="text-caption fg-warn"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#matchprep"/></svg> ${title}${rep.date ? ' • ' + formatGameDate(rep.date) : ''}</strong>
            <span data-ui="show-flex items-center gap-6">
                ${typeof rep.netBalance === 'number' ? `<span style="font-size:var(--caption); font-weight:bold; color:${rep.netBalance >= 0 ? 'var(--good)' : 'var(--bad)'};">${sign}${formatMoneyShort(rep.netBalance)}</span>` : ''}
                ${closeBtnId ? `<button id="${closeBtnId}" type="button" class="bmh-btn danger small-btn" data-ui="p-1-6">✕</button>` : ''}
            </span>
        </div>
    `;
    if (!rep.match) {
        const c = rep.cancelled;
        return `
            <div class="match-report-card">
                ${header}
                <p data-ui="text-caption weight-bold">${c ? `${c.icon} SPIEL ABGESAGT: ${c.line}` : 'Spielfrei'}</p>
                ${c ? `<p data-ui="text-caption fg-muted">Grund: ${c.label} • Nachholtermin: ${c.catchUpDate ? formatGameDate(c.catchUpDate, true) : 'offen'}</p>` : ''}
                <p data-ui="text-caption fg-muted mt-4">Gehälter & Stab: -${formatMoneyShort(rep.salaryCost)}</p>
            </div>
        `;
    }
    const m = rep.match;
    const w = m.weather ? getWeather(m.weather) : null;
    const hl = Array.isArray(rep.highlights) ? rep.highlights.filter(h => h.type !== 'goal' && h.type !== 'opp-goal') : [];
    const iconFor = (t) => ({ 'card-yellow': '🟨', 'card-red': '🟥', 'injury': '🚑', 'sub': '🔄' })[t] || '•';
    const finance = [];
    if (m.neutral) finance.push('⚖️ Neutraler Ort');
    else if (m.isHome === true) {
        finance.push(rep.visitors ? `👥 ${rep.visitors.toLocaleString('de-DE')} Zuschauer (+${formatMoneyShort(rep.ticketIncome)})` : '🏟️ Heimspiel');
    } else if (m.isHome === false) finance.push('🚌 Auswärtsspiel');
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
                <span class="match-report-team">${escHtml(m.homeName)}</span>
                <span class="match-report-result">${m.homeGoals} : ${m.awayGoals}</span>
                <span class="match-report-team away">${escHtml(m.awayName)}</span>
            </div>
            ${matchReportScorersHtml(m, rep.highlights)}
            ${matchReportDecisionHtml(m)}
            ${classicMatchStatisticsHtml(rep.stats, rep.analysis?.metrics)}
            ${rep.analysis ? buildMatchAnalysisHtml(rep.analysis) : ''}
            <div class="match-events-list">
                <strong data-ui="fg-warn">BESONDERE VORKOMMNISSE</strong><br>
                ${hl.length ? hl.map(h => `${iconFor(h.type)} <strong>${h.min}</strong> ${h.text.replace(/^[🟨🟥🚑🔄⚽]\uFE0F?\s*/u, '')}`).join('<br>') : 'Keine Karten, Verletzungen oder Wechsel.'}
${rep.preTalk ? `<br>🗣️ Vor dem Spiel: ${rep.preTalk}` : ''}
                  ${rep.teamTalk ? `<br>🗣️ Halbzeit: ${rep.teamTalk}` : ''}
            </div>
            ${buildGradesReportHtml(rep.grades)}
            ${rep.repDelta ? `<div class="rep-line">🏛️ Präsidium <strong class="${rep.repDelta.b >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.b >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.b).replace('.', ',')}</strong> • 📣 Fans <strong class="${rep.repDelta.f >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.f >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.f).replace('.', ',')}</strong> • 📰 Presse <strong class="${rep.repDelta.p >= 0 ? 'rep-up' : 'rep-down'}">${rep.repDelta.p >= 0 ? '▲ +' : '▼ '}${String(rep.repDelta.p).replace('.', ',')}</strong><br><span data-ui="text-caption fg-muted">Erwartet waren ca. ${rep.repDelta.exp}% der möglichen Punkte</span></div>` : ''}
            <div class="finance-recap">
                ${w ? `${w.icon} ${w.label} • ` : ''}${finance.join(' • ')}
            </div>
        </div>
    `;
}

function buildInboxActionHtml(msg) {
    if (msg.action && msg.action.type === 'newspaper') return buildNewspaperHtml(msg.action, msg.date);
    if (msg.action && msg.action.type === 'intlOffer') return buildIntlInboxActionHtml(msg);
    if (msg.action && msg.action.type === 'agendaGo') {
        const lbl = { bid: '💼 GESPRÄCH FÜHREN', staff: '🧑‍🏫 ZUM TRAINERSTAB', coach: '🎓 VERTRAG BESPRECHEN', sponsors: '💼 ZU DEN SPONSOREN' }[msg.action.kind] || '▶ ÖFFNEN';
        return `<button type="button" class="bmh-btn primary small-btn btn-ago" data-kind="${msg.action.kind}" data-pid="${msg.action.pid || ''}" data-ui="width-100pct mt-6">${lbl}</button>`;
    }
    if (!msg.action || msg.action.type !== 'transferOffer') return '';
    const off = (GameState.transferOffers || []).find(o => o.id === msg.action.offerId);
    if (!off || off.status !== 'open') return `<p data-ui="mt-4 fg-muted"><em>Dieses Angebot ist nicht mehr aktiv.</em></p>`;
    return `
        <div data-ui="show-flex gap-6 mt-6">
            <button type="button" class="bmh-btn primary small-btn btn-offer-negotiate" data-oid="${off.id}" data-ui="flex-2"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#jobs"/></svg> IN VERHANDLUNG EINSTEIGEN</button>
            <button type="button" class="bmh-btn danger small-btn btn-offer-reject" data-oid="${off.id}" data-ui="flex-1">ABLEHNEN</button>
        </div>`;
}

function buildInboxHtml() {
    const all = GameState.inbox || [];
    const unread = getUnreadInboxCount();
    const flt = UI.inboxFilter && INBOX_GROUPS[UI.inboxFilter] ? UI.inboxFilter : 'all';
    // Wichtige ungelesene Nachrichten mit Handlung stehen immer oben
    const pinned = all.filter(m => !m.read && m.action && m.action.type !== 'newspaper');
    const sorted = pinned.concat(all.filter(m => !pinned.includes(m)));
    const inbox = flt === 'all' ? sorted : sorted.filter(m => inboxGroupOf(m) === flt);
    const cnt = (g) => all.filter(m => !m.read && inboxGroupOf(m) === g).length;
    const tabs = `<div class="inbox-filter">${[['all', '📬', 'ALLE', unread]].concat(Object.keys(INBOX_GROUPS).map(g => [g, INBOX_GROUPS[g].icon, INBOX_GROUPS[g].label, cnt(g)])).map(([k, ic, lb, n]) => `<button type="button" class="sort-btn ${flt === k ? 'active' : ''}" data-ifilter="${k}">${lb}${n ? ` <b>${n}</b>` : ''}</button>`).join('')}</div>`;
    const list = UI.inboxShowAll ? inbox : inbox.slice(0, 10);
    return `
        <div class="bmh-box inbox-panel" data-ui="p-8">
            <div class="inbox-toolbar">
                <strong>Nachrichten verwalten</strong>
                <div data-ui="show-flex gap-4">
                    <button id="btn-inbox-readall" type="button" class="sort-btn" data-ui="p-3-6" ${unread === 0 ? 'disabled' : ''}>Alle als gelesen markieren</button>
                    <button id="btn-inbox-clear" type="button" class="sort-btn" data-ui="p-3-6">Gelesene löschen</button>
                </div>
            </div>
            ${tabs}
            ${list.length === 0 ? '<p data-ui="text-caption fg-muted">Keine Nachrichten.</p>' : list.map(msg => {
                const open = UI.openInboxMsgId === msg.id;
                return `
                    <div class="inbox-item ${msg.read ? '' : 'unread'} ${open ? 'open' : ''} ${pinned.includes(msg) ? 'pinned' : ''}" data-mid="${msg.id}" role="button" tabindex="0">
                        <div class="inbox-head" role="presentation">
                            <span class="inbox-icon">${msg.icon}</span>
                            <span class="inbox-title">${msg.title}</span>
                            <time class="inbox-date">${formatGameDate(msg.date)}</time>
                        </div>
                        ${open ? `<div class="inbox-text">${msg.action && msg.action.type === 'newspaper' ? '' : String(msg.text).replace(/\n/g, '<br>')}${buildInboxActionHtml(msg)}</div>` : ''}
                    </div>
                `;
            }).join('')}
            ${inbox.length > 10 ? `<button id="btn-inbox-more" type="button" class="sort-btn" data-ui="width-100pct mt-4">${UI.inboxShowAll ? '▴ WENIGER ANZEIGEN' : `▾ ALLE ${inbox.length} NACHRICHTEN`}</button>` : ''}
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
        return `<tr><td>${cat.icon} ${cat.label}</td><td style="text-align:right; color:${v >= 0 ? 'var(--ink)' : 'var(--bad)'}; font-weight:bold;">${v >= 0 ? '+' : ''}${formatMoneyShort(v)}</td></tr>`;
    };
    const prev = f.lastSeason;
    return `
        <div class="bmh-box" data-ui="p-8">
            <h3 data-ui="text-table-text mb-6"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#finance"/></svg> KONTOSTAND & FINANZEN SAISON ${f.season}</h3>
            <div class="sheet-scroll"><table class="bmh-table finance-table">
                <tbody>
                    <tr><td><strong><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#finance"/></svg> Kontostand zu Saisonbeginn</strong></td><td data-ui="align-right"><strong>${formatMoneyShort(opening)}</strong></td></tr>
                    <tr class="fin-head"><td colspan="2">EINNAHMEN</td></tr>
                    ${income.map(row).join('') || '<tr><td colspan="2">Noch keine Einnahmen.</td></tr>'}
                    <tr class="fin-sum"><td>Summe Einnahmen</td><td data-ui="align-right">+${formatMoneyShort(sumIn)}</td></tr>
                    <tr class="fin-head"><td colspan="2">AUSGABEN</td></tr>
                    ${expense.map(row).join('') || '<tr><td colspan="2">Noch keine Ausgaben.</td></tr>'}
                    <tr class="fin-sum"><td>Summe Ausgaben</td><td data-ui="align-right fg-bad">${formatMoneyShort(sumOut)}</td></tr>
                    <tr class="fin-sum"><td>Saldo Saison bisher</td><td style="text-align:right; color:${sumIn + sumOut >= 0 ? 'var(--ink)' : 'var(--bad)'};">${sumIn + sumOut >= 0 ? '+' : ''}${formatMoneyShort(sumIn + sumOut)}</td></tr>
                    <tr class="fin-total"><td>🏦 AKTUELLER KONTOSTAND</td><td style="text-align:right; color:${club.budget >= 0 ? 'var(--ink)' : 'var(--bad)'};">${formatMoneyShort(club.budget)}</td></tr>
                </tbody>
            </table></div>
            ${club.budget < 0 ? '<p data-ui="text-caption fg-bad mt-4"><strong><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#warn"/></svg> Konto im Minus!</strong> Verkaufe Spieler oder senke Kosten.</p>' : ''}
            ${prev ? `<p data-ui="text-caption fg-muted mt-4">Vorsaison ${prev.season}: Saldo ${sumFinanceItems(prev.items) >= 0 ? '+' : ''}${formatMoneyShort(sumFinanceItems(prev.items))}</p>` : ''}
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
    const bar = (v) => `<div class="progress-bar-wrap" data-ui="margin-2-0-4-0"><div class="progress-bar-fill" style="width:${Math.round(v)}%; background:${v >= 60 ? 'var(--good)' : (v >= 40 ? 'var(--warn)' : 'var(--bad)')};"></div></div>`;
    const logRows = (arr) => arr.length ? arr.slice(0, 5).map(l => `<tr><td>${l.reason}</td><td style="text-align:right; font-weight:bold; color:${l.d >= 0 ? 'var(--ink)' : 'var(--bad)'};">${l.d >= 0 ? '+' : ''}${l.d}</td></tr>`).join('') : '<tr><td>Noch keine Veränderungen.</td></tr>';
    return `
        <div class="bmh-box" data-ui="p-8">
            <header class="panel-heading"><h3 data-ui="text-table-text mb-4">🏛️ PRÄSIDIUM: ${Math.round(bm.mood)}% (${getBoardMoodInfo().label})</h3></header>
            ${bar(bm.mood)}
            <div class="sheet-scroll"><table class="bmh-table finance-table"><tbody>${logRows(bm.log)}</tbody></table></div>
            <h3 data-ui="text-table-text margin-8-0-4-0">${getPressMoodInfo().icon} ÖFFENTLICHKEIT: ${Math.round(pm.mood)}% (${getPressMoodInfo().label})</h3>
            ${bar(pm.mood)}
            <p data-ui="text-caption fg-muted mb-2">Wirkung: Fanartikel ×${getPressMerchMult().toFixed(2)}, Verhandlungsklima. Beeinflusst durch Interviews, Siege und Auftritte.</p>
            <div class="sheet-scroll"><table class="bmh-table finance-table"><tbody>${logRows(pm.log)}</tbody></table></div>
        </div>
        <div class="bmh-box" data-ui="p-8">
            <header class="panel-heading"><h3 data-ui="text-table-text mb-4">${getFanMoodInfo().icon} FAN-STIMMUNG: ${Math.round(f.mood)}% (${getFanMoodInfo().label})</h3></header>
            <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${Math.round(f.mood)}%; background:${f.mood >= 68 ? 'var(--good)' : (f.mood >= 50 ? 'var(--warn)' : 'var(--bad)')};"></div></div>
            <p data-ui="text-caption fg-muted margin-4-0">Wirkung: Zuschauer ${getFanOccupancyBonus() >= 0 ? '+' : ''}${Math.round(getFanOccupancyBonus() * 100)}% • Fanartikel ×${getFanMerchMult().toFixed(2)} • Heimstärke ${getFanHomeBonus() >= 0 ? '+' : ''}${getFanHomeBonus().toFixed(2)}</p>
            ${tips.length ? `<p data-ui="text-caption fg-bad mb-4">${tips.join('<br>')}</p>` : ''}
            <div class="sheet-scroll"><table class="bmh-table finance-table"><tbody>
                ${f.log.length ? f.log.map(l => `<tr><td>${l.reason}</td><td style="text-align:right; font-weight:bold; color:${l.d >= 0 ? 'var(--ink)' : 'var(--bad)'};">${l.d >= 0 ? '+' : ''}${l.d}</td></tr>`).join('') : '<tr><td>Noch keine Veränderungen.</td></tr>'}
            </tbody></table></div>
        </div>`;
}

function buildOfficeOverviewHtml() {
    const club = GameState.clubs[GameState.activeClubId];
    ensureClubStadiumInitialized();
    ensureCompetitionsInitialized();
    const squad = getClubPlayers();
    const standings = computeLeagueStandings(club.leagueId);
    const rank = standings.findIndex(row=>row.clubId===club.id)+1;
    const pointTotal = standings[rank-1]?.points;
    const transfer=getBoardBudgetStatus();
    const motivation = squad.length ? Math.round(squad.reduce((sum,p)=>sum+(p.motivation ?? 78),0)/squad.length) : null;
    const form = getRecentFormList(5);
    const events = getUpcomingOverview();
    const injured = squad.filter(isPlayerInjured).length;
    const suspended = squad.filter(isPlayerSuspended).length;
    const offers = (GameState.transferOffers || []).filter(o=>o.status==='open').length;
    const date = GameState.meta.currentDate || getCurrentGameDate();
    const kpi = (target,label,value) => `<button type="button" class="kpi-card clickable" data-goto="${target}">
        <span class="kpi-label">${navigationIcon(target)}${label}</span><strong class="kpi-value">${value}</strong></button>`;

    const schedule = GameState.schedule[club.leagueId]?.matchdays || [];
    const played = standings[rank-1]?.played ?? 0;
    const league = GameState.leagues[club.leagueId]?.name || '';
    const first = Math.max(0,Math.min(rank-3,standings.length-5));
    const headlines = (GameState.inbox || []).slice(0,4);
    return `
        <div class="office-overview ng-dashboard">
            <section class="ng-club-card" aria-label="Dein Verein">
                ${stadiumVisualHtml(club,{compact:true, caption:getStadiumDisplayName(club)})}
                <div class="ng-club-identity">
                    <div class="office-badge">${navigationIcon('trainer')}<p><b>${escHtml(GameState.meta.managerName || club.name)}</b> · ${escHtml(league)}</p></div>
                    <time datetime="${escAttr(date)}">${formatGameDate(date)}</time>
                </div>
            </section>
            <div class="round-desk">${buildFreshMatchPreview()}
            <div class="ng-dashboard-strip">
                ${kpi('league','Saison',schedule.length ? `${played}/${schedule.length}` : '–')}
                ${kpi('finance',transfer?'Transferbudget':'Kontostand',formatMoneyShort(transfer?transfer.left:club.budget))}
                <button type="button" class="kpi-card clickable" data-goto="reports">
                    <span class="kpi-label">Form</span>
                    <span class="ng-form-dots">${form.map(f=>`<i class="${f.res}" title="${f.txt}">${f.res}</i>`).join('') || '–'}</span>
                </button>
            </div>
            </div>
            <div class="classic-pair">
                <section class="classic-panel"><h3><button data-standard-view="league">Tabellenstand ${navigationIcon('league')}</button></h3>
                    <div class="sheet-scroll"><table class="classic-league"><thead><tr><th>Pl.</th><th>Verein</th><th>Sp.</th><th>Tore</th><th>Pkt.</th></tr></thead>
                    <tbody>${standings.slice(first,first+5).map((row,i)=>`<tr class="${row.clubId===club.id?'user-row':''}">
                        <td>${first+i+1}</td><td><span>${clubCrestHtml(GameState.clubs[row.clubId])}${escHtml(row.name)}</span></td>
                        <td>${row.played}</td><td>${row.gf}:${row.ga}</td><td><b>${row.points}</b></td></tr>`).join('')}</tbody></table></div>
                </section>
                <section class="classic-panel news"><h3><button data-standard-view="inbox">Vereinsnews ${navigationIcon('inbox')}</button></h3>
                    ${headlines.map(msg=>`<button type="button" data-standard-view="inbox" class="news-line${msg.read?'':' unread'}">${escHtml(String(msg.title || 'Nachricht').replace(/<[^>]*>/g,''))}</button>`).join('') || '<p>Keine neuen Nachrichten.</p>'}
                </section>
            </div>

            <div class="fcm-layout-grid" data-layout-region="office">
            <section class="fcm-layout-section" data-layout-section="tasks" data-layout-label="Offene Aufgaben">${buildActionBoxHtml(6)}</section>
            <section class="fcm-layout-section" data-layout-section="overview" data-layout-label="Mannschaft und Tabelle">
                <div class="kpi-grid office-kpis">
                    ${kpi('league','Tabellenplatz',rank && GameState.meta.phase!=='preseason' ? `${rank}. Platz · ${pointTotal} Pkt.` : 'Vorbereitung')}
                    ${kpi('training','Teamfitness',`${getTeamFreshness()} %`)}
                    ${kpi('squad','Mannschaftsstimmung',motivation===null ? '–' : `${motivation} %`)}
                    ${kpi('squad','Nicht einsatzbereit',`${injured} verletzt · ${suspended} gesperrt`)}
                </div>
                ${standardShortcutsHtml()}
            </section>
            <section class="fcm-layout-section" data-layout-section="form" data-layout-label="Ergebnisse" data-layout-fold data-layout-half><section class="bmh-box office-section">
                <header class="panel-heading"><h3>Form und Ergebnisse</h3></header>
                <div class="office-form">${form.map(f=>`<span class="dash-form ${f.res}" aria-label="${f.res==='S'?'Sieg':f.res==='N'?'Niederlage':'Unentschieden'} ${f.txt}">${f.res} · ${f.txt}</span>`).join('') || '<span>Für diesen Verein sind noch keine Ergebnisse erfasst.</span>'}</div>
            </section>
            </section><section class="fcm-layout-section" data-layout-section="report" data-layout-label="Spielbericht" data-layout-half>${buildCollapsibleLastReportHtml()}</section>
            <section class="fcm-layout-section" data-layout-section="dates" data-layout-label="Termine" data-layout-fold data-layout-half><section class="bmh-box office-section">
                <header class="panel-heading"><h3>Anstehende Termine</h3></header>
                ${events.length ? `<ul class="office-events">${events.map(e=>`<li><time datetime="${e.iso}">${formatGameDate(e.iso)}</time><span>${escHtml(e.text)}</span></li>`).join('')}</ul>` : '<p class="empty-note">Keine Termine in den nächsten drei Wochen.</p>'}
                <button type="button" class="bmh-btn small-btn clickable" data-goto="calendar">Kalender öffnen</button>
            </section>
            </section><section class="fcm-layout-section" data-layout-section="club" data-layout-label="Vereinsinformationen" data-layout-half><details class="bmh-box office-section" ${UI.officeFansOpen ? "open" : ""} id="office-fans-detail">
                <summary>Vereinsinformationen</summary>
                ${buildFanDetailHtml()}
                <ul class="office-events">
                    <li><span>Kader</span><strong>${squad.length}/${MAX_SQUAD_USER} · ${injured} verletzt · ${suspended} gesperrt</strong></li>
                    <li><span>Transferfenster</span><strong>${isTransferWindowOpen()?'offen':'geschlossen'} · ${offers} Angebote</strong></li>
                    <li><span>Finanzlage</span><strong>${getFinanceStatus().label}</strong></li>
                    <li><span>Fan-Stimmung</span><strong>${Math.round(getFanMood())} %</strong></li>
                    <li><span>Präsidium</span><strong>${Math.round(GameState.board.mood)} %</strong></li>
                </ul>
                ${(() => { const np=getLatestUnreadNewspaper(); return np ? `<button type="button" class="bmh-btn small-btn" id="btn-office-newspaper">${navigationIcon('inbox')} ${escHtml(np.action?.headline || np.title)}</button>` : ''; })()}
            </details></section></div>
        </div>
    `;
}

function renderOfficeView(viewport) {
    const inbox = UI.currentView === 'inbox';
    viewport.innerHTML = inbox ? `
        ${sectionHeaderHtml('Postfach','inbox',getUnreadInboxCount() ? getUnreadInboxCount()+' ungelesen' : '')}
        ${activeNegotiation?.kind === 'sale' ? buildSaleNegotiationHtml() : ''}
        ${buildInboxHtml()}
    ` : buildOfficeOverviewHtml();

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    if (!inbox) {
        bind('btn-dashboard-advance', () => document.getElementById('btn-next-day').click());
        syncDashboardAdvance();
    }
    const repToggle = document.getElementById('btn-office-report-toggle');
    if (repToggle) {
        const flip = () => { UI.officeReportOpen = !UI.officeReportOpen; renderOfficeView(viewport); };
        repToggle.addEventListener('click', flip);
        repToggle.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(); } });
    }
    bind('btn-office-newspaper',()=>{
        const paper=getLatestUnreadNewspaper();
        if (paper) {
            UI.inboxFilter='all';
            UI.openInboxMsgId=paper.id;
            UI.inboxShowAll=true;
            switchToView('inbox');
            [...viewport.querySelectorAll('.inbox-item')].find(el=>el.dataset.mid===paper.id)?.scrollIntoView({block:'nearest'});
        }
    });
    if (!inbox) bindActionBox(() => renderOfficeView(viewport));
    viewport.querySelectorAll('[data-ifilter]').forEach(b => b.addEventListener('click', (e) => { UI.inboxFilter = e.currentTarget.dataset.ifilter; UI.inboxShowAll = false; renderOfficeView(viewport); }));
    viewport.querySelectorAll('.btn-ago').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const d = e.currentTarget.dataset;
        if (d.kind === 'bid') { UI.squadSubTab = 'deals'; switchToView('squad'); startBidForPlayer(d.pid, () => renderView('squad')); return; }
        if (d.kind === 'staff') { UI.contractsSubTab = 'staff'; switchToView('contracts'); return; }
        if (d.kind === 'coach') { switchToView('trainer'); return; }
        if (d.kind === 'sponsors') { switchToView('sponsors'); return; }
    }));
    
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
    // Kacheln & Zeilen: Direkt ins jeweilige Modul springen
    viewport.querySelectorAll('.clickable[data-goto]').forEach(el => {
        const go = () => {
            const target = el.dataset.goto;
            if (target === 'important') { UI.inboxFilter = 'important'; switchToView('inbox'); return; }
            if (target === 'finance') { switchToView('finance'); return; }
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
        if (el.tagName !== 'BUTTON') el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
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



// ==========================================
// v1.29: FINANZEN als eigene Ansicht (vorher im Büro versteckt)
// ==========================================
function buildFinancePlanHtml() {
    const [base, cautious] = buildClubFinancePlan();
    return `
        <div class="bmh-box" data-ui="p-8">
            <header class="panel-heading"><h3 data-ui="text-table-text">Finanzplanung über drei Spielzeiten</h3></header>
            <p data-ui="text-caption">Prognose ab heute bei gleicher Liga und heutigen Kader- und Stabskosten.
                Pokalspiele, Transfers, Ausbau und unbestätigte Sponsorverträge sind nicht eingerechnet.
                Das vorsichtige Szenario kalkuliert mit 10 % weniger Stadionnachfrage, drei Plätzen weniger beim TV-Geld und 30 % Siegen statt 40 %.</p>
            ${base.map((row, i) => `
                <details data-ui="mt-7">
                    <summary>${row.end - 1}/${String(row.end).slice(-2)} · <strong>${formatMoneyShort(row.cash)}</strong> · vorsichtig ${formatMoneyShort(cautious[i].cash)}</summary>
                    <div class="sheet-scroll"><table class="bmh-table finance-table">
                        <tbody>
                            <tr><td>Stadion · ${row.home} von ${row.games} Ligaspielen</td><td>${formatMoneyShort(row.tickets)}</td></tr>
                            <tr><td>Sponsoren · Fixum und geschätzte Siegprämien</td><td>${formatMoneyShort(row.sponsors)}</td></tr>
                            <tr><td>TV und Fanartikel · Platz ${row.seasonRank}</td><td>${formatMoneyShort(row.tvAndMerch)}</td></tr>
                            <tr><td>Gehälter, Betrieb und NLZ</td><td>${formatMoneyShort(-row.fixed)}</td></tr>
                            <tr><td>Spieltag, Reise und Prämien</td><td>${formatMoneyShort(-row.matchCosts)}</td></tr>
                            <tr><td>Kreditraten und geschätzte Zinsen</td><td>${formatMoneyShort(-row.debtService)}</td></tr>
                            <tr class="fin-sum"><td>Erwarteter Saldo</td><td>${formatMoneyShort(row.net)}</td></tr>
                        </tbody>
                    </table></div>
                </details>`).join('')}
        </div>`;
}

function renderFinanceView(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    const f = ensureFinanceLedger();
    const total = sumFinanceItems(f.items);
    const payroll = getUserPayroll();
    const staffCost = getStaffAnnualCost();
    viewport.innerHTML = `
        ${sectionHeaderHtml('Finanzen','finance','Saison '+GameState.meta.season)}
        ${(() => { const fs = getFinanceStatus(); return `<div class="bmh-box fin-status ${fs.key}" data-ui="text-caption">${fs.icon} <strong>Finanzlage: ${fs.label}</strong>${fs.lim ? `<br><span data-ui="text-caption">Angespannt unter ${formatMoneyShort(fs.lim.warn)} • Transfersperre unter ${formatMoneyShort(fs.lim.embargo)}${club.budget < 0 ? ' • Im Minus fallen Zinsen an (8 % p. a.)' : ''}</span>` : ''}</div>`; })()}
        <div class="fcm-layout-grid" data-layout-region="finance"><section class="fcm-layout-section" data-layout-section="accounts" data-layout-label="Konten und Gehälter">        <div class="kpi-grid ng-account-summary">
            <div class="kpi-card ng-account-balance"><span class="kpi-label">KONTOSTAND</span><span class="kpi-value ${club.budget < 0 ? 'warn' : ''}">${formatMoneyShort(club.budget)}</span></div>
            <div class="kpi-card"><span class="kpi-label">BILANZ SAISON</span><span class="kpi-value ${total < 0 ? 'warn' : ''}">${total >= 0 ? '+' : ''}${formatMoneyShort(total)}</span></div>
            <div class="kpi-card clickable" data-fgo="contracts"><span class="kpi-label">GEHÄLTER SPIELER ›</span><span class="kpi-value">${formatMoneyShort(payroll)}/J.</span></div>
            <div class="kpi-card clickable" data-fgo="staff"><span class="kpi-label">STAB & MITARBEITER ›</span><span class="kpi-value">${formatMoneyShort(staffCost)}/J.</span></div>
        </div>
</section><section class="fcm-layout-section" data-layout-section="budget" data-layout-label="Budgetvorgabe">${buildBoardBudgetHtml()}</section>
        <section class="fcm-layout-section" data-layout-section="ledger" data-layout-label="Saisonbilanz" data-layout-fold>${buildFinanceDetailHtml()}</section>
        <section class="fcm-layout-section" data-layout-section="forecast" data-layout-label="Finanzplanung" data-layout-fold>${buildFinancePlanHtml()}</section>
        <section class="fcm-layout-section" data-layout-section="academy" data-layout-label="Nachwuchsleistungszentrum" data-layout-fold data-layout-half>${buildNlzBoxHtml()}</section>
        <section class="fcm-layout-section" data-layout-section="credit" data-layout-label="Kredit" data-layout-fold data-layout-half>${buildCreditBoxHtml()}</section>
        <section class="fcm-layout-section" data-layout-section="links" data-layout-label="Finanzbezogene Bereiche" data-layout-fold><div class="bmh-box" data-ui="text-caption">
            <p class="clickable" data-fgo="sponsors">💼 <strong>Sponsoren ›</strong> ${['main', 'boards', 'kit', 'naming'].map(k => GameState.sponsors[k] ? escHtml(GameState.sponsors[k].name) : null).filter(Boolean).join(', ') || 'keine Verträge'}</p>
            <p class="clickable" data-fgo="stadium" data-ui="mt-4">🏟️ <strong>Stadion ›</strong> ${escHtml((club.stadium && club.stadium.name) || '-')} (${((club.stadium && club.stadium.capacity) || 0).toLocaleString('de-DE')} Plätze)</p>
            <p class="clickable" data-fgo="squadmarket" data-ui="mt-4">🔄 <strong>Transferfenster ›</strong> ${getTransferWindow().open ? 'offen' : 'geschlossen'}${isTransferEmbargo() ? ' • 🔴 TRANSFERSPERRE' : ''}</p>
        </div></section></div>`;
    bindFinanceExtras(() => renderFinanceView(viewport));
    viewport.querySelectorAll('[data-fgo]').forEach(el => el.addEventListener('click', () => {
        const g = el.dataset.fgo;
        if (g === 'staff') { UI.contractsSubTab = 'staff'; switchToView('contracts'); return; }
        if (g === 'squadmarket') { UI.squadSubTab = 'market'; switchToView('squad'); return; }
        switchToView(g);
    }));
}
