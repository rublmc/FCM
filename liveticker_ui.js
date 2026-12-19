// ==========================================
// FC MANAGER 27 - MODUL: LIVE-TICKER & KONFERENZ UI
// ==========================================
// ==========================================
// MODUL: LIVE-TICKER, KONFERENZ & HALBZEIT UI (v1.0)
// ==========================================
// Vereinsname zu einer Ticker-Aktion (Karten, Verletzungen, Wechsel, Tore …)
function getTickerClubLabel(item, st) {
    const um = st.userMatch;
    if (!um || item.type === 'halftime' || item.side === 'system' || item.side === 'neutral') return null;
    const uid = GameState.activeClubId;
    let clubId = null;
    if (item.side === 'user') clubId = uid;
    else if (item.side === 'home') clubId = um.homeId;
    else if (item.side === 'away') clubId = um.awayId;
    if (!clubId) return null;
    return { name: getAnyClubName(clubId), own: clubId === uid };
}

// ==========================================
// v1.23: SPARSAME AKTUALISIERUNG WÄHREND DES SPIELS
// Nicht jede Spielminute baut die ganze Ansicht neu: In TAKTIK und TABELLE wird nur bei wichtigen
// Ereignissen neu gezeichnet – sonst laufen nur Uhr und Spielstand weiter (Auswahllisten bleiben offen).
// ==========================================
const LIVE_MAJOR_TYPES = new Set(['goal', 'opp-goal', 'card-red', 'card-yellow', 'injury', 'sub', 'halftime', 'opp-sub', 'opp-tactic', 'opp-injury', 'drama']);
const LIVE_TICKER_MAX_ROWS = 60;
let liveLastRenderedAlert = null;

function getLiveClockInfo(st) {
    let clockDisplay = `${st.minute}'`;
    let pillClass = "";
    if (st.phase === 'PREMATCH') {
        clockDisplay = "VOR ANPFIFF";
        pillClass = "paused";
    } else if (st.phase === 'HALFTIME') {
        clockDisplay = "HALBZEIT";
        pillClass = "paused";
    } else if (st.phase === 'FULLTIME') {
        clockDisplay = "ABPFIFF";
        pillClass = "fulltime";
    } else if (st.penState) {
        clockDisplay = `🎯 ELFMETER ${st.penState.h}:${st.penState.a}`;
        pillClass = "paused";
    } else if (st.etStage) {
        clockDisplay = st.isPaused && st.minute === 90 ? "VERLÄNGERUNG" : `${st.minute}' n.V.${st.isPaused ? ' PAUSE' : ''}`;
        if (st.isPaused) pillClass = "paused";
    } else if (st.stoppageElapsed > 0) {
        const baseMin = st.phase === 'FIRST_HALF' ? 45 : 90;
        clockDisplay = `${baseMin}+${st.stoppageElapsed}'`;
        if (st.isPaused) pillClass = "paused";
    } else if (st.isPaused) {
        clockDisplay = `${st.minute}' PAUSE`;
        pillClass = "paused";
    }

    return { clockDisplay, pillClass };
}

function updateLiveClockOnly() {
    const st = liveMatchState;
    const vp = document.getElementById('main-viewport');
    const pill = vp ? vp.querySelector('.live-minute-pill') : null;
    if (!st || !pill) { renderHeader(); renderView('liveticker'); return; }
    const c = getLiveClockInfo(st);
    pill.textContent = c.clockDisplay;
    pill.className = 'live-minute-pill ' + c.pillClass;
    const sc = vp.querySelector('.live-score-digits');
    if (sc && st.userMatch) sc.textContent = `${st.userMatch.homeGoals} : ${st.userMatch.awayGoals}`;
    const mps = vp.querySelector('#live-pressure-slot');            // v1.33: Kompakte Druckleiste jede Minute
    if (mps && st.userMatch) mps.innerHTML = buildLivePressureHtml(st);
}

function renderLiveAfterTick(logBefore) {
    const st = liveMatchState;
    if (!st) return;
    const fresh = st.tickerLog.slice(0, Math.max(0, st.tickerLog.length - logBefore));
    const major = fresh.some(e => LIVE_MAJOR_TYPES.has(e.type)) || st.isPaused || (st.inAppAlert && st.inAppAlert !== liveLastRenderedAlert);
    let full = true;
    if (st.activeSubTab === 'livetactics') full = major;
    else if (st.activeSubTab === 'livetable') full = major || st.minute % 5 === 0;
    if (full) {
        renderHeader();
        renderView('liveticker');
    } else {
        updateLiveClockOnly();
    }
}

function renderLiveTickerView(viewport) {
    SoundFX.syncAmbience();
    if (!liveMatchState) {
        switchToView('league');
        return;
    }

    const st = liveMatchState;
    const um = st.userMatch;
    const leagueName = st.mode === 'intl' ? 'Länderspiele' : (st.mode === 'friendly' ? 'Testspiel' : (GameState.leagues[st.userLeagueId]?.name || "Liga"));
    const isCup = st.mode === 'cup';

    // Spieluhr-Anzeige
    const { clockDisplay, pillClass } = getLiveClockInfo(st);
    liveLastRenderedAlert = st.inAppAlert || null;

    // 1. Kompaktes Scoreboard + Tempo-Steuerung (aufgeräumt)
    const scoreboardHtml = `
        <div class="live-scoreboard-card ${st.phase!=='FULLTIME' && !st.inAppAlert ? 'fresh-live-sticky' : ''}" style="padding:7px 9px; margin-bottom:6px;">
            <div class="live-clock-bar" style="margin-bottom:4px;">
                <span style="color:var(--ic-sage); font-weight:bold; font-size:0.68rem;">${(st.label || leagueName).toUpperCase()}</span>
                <span class="live-minute-pill ${pillClass}">${clockDisplay}</span>
            </div>

            ${um ? `
                <div class="live-teams-row" style="padding:6px;">
                    <span class="live-team-name" title="${um.homeName}">${um.homeName}</span>
                    <span class="live-score-digits">${um.homeGoals} : ${um.awayGoals}</span>
                    <span class="live-team-name away" title="${um.awayName}">${um.awayName}</span>
                </div>
            ` : ''}
        </div>
        <div class="live-scoreboard-card fresh-live-control" style="padding:7px 9px;">
            ${um ? `
                ${matchReportDecisionHtml(um)}
                <div style="display:flex; justify-content:space-between; font-size:0.62rem; color:var(--ic-sage2); margin-top:3px;">
                    <span>📅 ${formatGameDate(st.dateISO, true)}</span>
                    <span>${getWeather(um.weather).icon} ${getWeather(um.weather).label}</span>
                </div>
                <div id="live-pressure-slot">${buildLivePressureHtml(st)}</div>
            ` : ''}
            ${st.userCancelled ? `
                <div style="background:#4a0d0d; border:1px solid #ff6b6b; padding:6px; margin-top:4px; font-size:0.70rem;">
                    <strong>${st.userCancelled.icon} DEIN SPIEL WURDE ABGESAGT (${st.userCancelled.label})</strong><br>
                    ${st.userCancelled.line} • Nachholtermin: ${st.userCancelled.catchUpDate ? formatGameDate(st.userCancelled.catchUpDate, true) : 'offen'}
                </div>
            ` : ''}

            ${st.phase !== 'FULLTIME' && st.phase !== 'PREMATCH' ? `
                <div class="live-controls-bar" style="margin-top:6px;">
                    <button id="btn-live-pause" class="speed-btn ${st.isPaused ? 'pause-active' : ''}">
                        ${st.phase === 'HALFTIME' ? (st.teamTalkApplied ? '▶ 2. HZ' : '🔒 PAUSE') : (st.isPaused ? '▶ WEITER' : '⏸ PAUSE')}
                    </button>
                    <button class="speed-btn btn-live-speed ${!st.isPaused && st.speed === 1 ? 'active' : ''}" data-spd="1">1x</button>
                    <button class="speed-btn btn-live-speed ${!st.isPaused && st.speed === 2 ? 'active' : ''}" data-spd="2">2x</button>
                    <button class="speed-btn btn-live-speed ${!st.isPaused && st.speed === 4 ? 'active' : ''}" data-spd="4">4x</button>
                    <button id="btn-live-skip" class="speed-btn">Bis zur Pause</button>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px; font-size:0.62rem; color:var(--ic-sage2);">
                    <button id="btn-toggle-autopause" class="sort-btn" style="padding:2px 6px; font-size:0.60rem;">
                        ${st.autoPause ? '⏸ Auto-Stopp (Verl./Rot): AN' : '▶️ Auto-Stopp: AUS'}
                    </button>
                    <span>Wechsel ${st.subsUsed}/${st.maxSubs} • 🟨 ${st.yellowCardIds.length} • 🟥 ${st.sentOffIds.length}</span>
                </div>
            ` : ''}
        </div>
    `;

    // 2. Prominente In-App-Benachrichtigung bei Roter / Gelb-Roter Karte oder Verletzung
    let inAppAlertHtml = "";
    if (st.inAppAlert && st.phase !== 'FULLTIME') {
        const al = st.inAppAlert;
        const isInjury = al.type === 'injury';
        const cardStyle = isInjury
            ? 'background:#3b2004; border:2px solid #f59f00; color:#fff;'
            : 'background:#4a0d0d; border:2px solid #ff6b6b; color:#fff;';
        const badgeStyle = isInjury
            ? 'background:#f59f00; color:#111;'
            : 'background:#e03131; color:#fff;';

        inAppAlertHtml = `
            <div id="live-inapp-toast" class="live-inapp-toast" style="${cardStyle}">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                    <span style="${badgeStyle} font-weight:bold; font-size:0.68rem; padding:2px 6px;">${al.minute} • ${al.title}</span>
                    <button id="btn-dismiss-inapp-alert" class="bmh-btn small-btn" style="padding:1px 6px; font-size:0.66rem; background:rgba(255,255,255,0.18); color:#fff; border-color:rgba(255,255,255,0.4);">✕</button>
                </div>
                <div style="font-weight:bold; font-size:0.80rem; color:var(--ic-yellow); margin-bottom:2px;">${al.headline}</div>
                <div style="font-size:0.69rem; color:#f8f9fa; line-height:1.25; margin-bottom:6px;">${al.detail}</div>
                <div style="display:flex; gap:6px;">
                    ${al.slotIdx !== null && al.slotIdx !== undefined ? `
                        <button id="btn-alert-sub-now" data-slot="${al.slotIdx}" class="bmh-btn gold-btn small-btn" style="flex:2;">🔄 ERSATZ EINWECHSELN</button>
                    ` : ''}
                    <button id="btn-alert-ack-resume" class="bmh-btn primary small-btn" style="flex:1;">
                        ${st.isPaused ? `▶ WEITERSPIELEN (${st.speed}x)` : '✓ VERSTANDEN'}
                    </button>
                </div>
            </div>
        `;
    }

    // 2b. Kompaktes Unterbrechungs-Banner (nur bei manueller Pause ohne In-App-Alert)
    let interruptionHtml = "";
    if (!inAppAlertHtml && st.isPaused && !st.etBreak && st.phase !== 'HALFTIME' && st.phase !== 'FULLTIME' && st.phase !== 'PREMATCH') {
        interruptionHtml = `
            <div class="live-pause-banner" style="padding:7px 9px; margin-bottom:6px;">
                <div style="font-weight:bold; font-size:0.74rem; margin-bottom:4px;">${st.pauseReason || '⏸ PAUSE'}</div>
                <div style="display:flex; gap:6px;">
                    <button id="btn-resume-from-banner" class="bmh-btn primary small-btn" style="flex:2;">▶ WEITER (${st.speed}x)</button>
                    <button id="btn-open-live-tactics" class="bmh-btn gold-btn small-btn" style="flex:1;">📋 WECHSEL</button>
                </div>
            </div>
        `;
    }

    // 2c. Vor dem Anpfiff: Ansprache (überspringbar)
    let prematchHtml = "";
    if (st.phase === 'PREMATCH') {
        const pc = getPreMatchContext();
        const pt = st.preTalk;
        const fitHint = (id) => {
            const f = preTalkFit(id, pc);
            return f >= 0.55 ? '<span style="color:#9be9a8; font-weight:bold;"> 👍 passt zur Lage</span>' : (f < 0 ? '<span style="color:#ffb3b3; font-weight:bold;"> ⚠️ riskant in dieser Lage</span>' : '');
        };
        const sg = (v, d = 0) => (v >= 0 ? '+' : '') + (d ? v.toFixed(d).replace('.', ',') : v);
        const resultHtml = pt ? `
            <div class="nego-result ${pt.result === 'good' ? 'success' : (pt.result === 'meh' ? 'neutral' : 'fail')}">
                ${pt.icon} ${pt.short}: ${pt.text}
            </div>
            <p style="font-size:0.64rem; color:var(--ic-mint); margin:5px 0 3px 0;">
                Wirkung: Motivation Kader <strong>${sg(pt.mot)}%</strong> • Spielstärke <strong>${sg(pt.str, 2)}</strong> • Kartenrisiko <strong>${pt.card > 1.02 ? 'erhöht' : (pt.card < 0.98 ? 'gesenkt' : 'normal')}</strong>
            </p>
            ${pt.reactions.map(r => `<p style="font-size:0.64rem; color:#fff; margin:2px 0;">${r.text}</p>`).join('')}` : `
            <p style="font-size:0.65rem; color:var(--ic-mint); margin:4px 0 6px 0;">Wähle eine Ansprache – oder pfeife direkt an. Eine Ansprache kann wirken, verpuffen oder nach hinten losgehen.</p>
            <div class="teamtalk-grid" style="gap:4px; margin-bottom:8px;">
                ${PRE_TALK_OPTIONS.map(t => `
                    <button type="button" class="teamtalk-btn btn-select-pretalk" data-talk="${t.id}" ${st.halfAudioWaiting?'disabled':''} style="padding:5px 7px;">
                        <strong style="font-size:0.71rem;">${t.icon} ${t.title}</strong>${fitHint(t.id)}
                        <span style="display:block; font-size:0.60rem; color:var(--ic-mint);">${t.desc}</span>
                    </button>`).join('')}
            </div>`;
        prematchHtml = `
            <div class="negotiation-box" style="padding:8px; margin-bottom:6px;">
                <h3 style="font-size:0.78rem; margin-bottom:4px;">🗣️ ANSPRACHE VOR DEM SPIEL</h3>
                <div style="font-size:0.66rem; color:#f4f4f4; line-height:1.4; margin-bottom:2px;">${pc.lines.map(l => `<div>${l}</div>`).join('')}</div>
                ${resultHtml}
                <button id="btn-prematch-tactics" type="button" class="bmh-btn small-btn" style="width:100%; margin:6px 0;">📋 AUFSTELLUNG & TAKTIK NOCH ANPASSEN</button>
                <button id="btn-start-match" type="button" class="bmh-btn gold-btn" style="width:100%; padding:9px; font-size:0.80rem;">
                    ${pt ? '▶ ANPFIFF' : '⏭ OHNE ANSPRACHE ANPFEIFEN'}
                </button>
            </div>`;
    }
    // 3. Halbzeit-Pause: Schlanke Kabinen-Ansprache (inkl. "Keine Ansprache") -> erst danach 2. Halbzeit
    let halftimeHtml = "";
    if (st.phase === 'HALFTIME') {
        halftimeHtml = `
            <div class="negotiation-box" style="padding:8px; margin-bottom:6px;">
                <h3 style="font-size:0.78rem; margin-bottom:2px;">🗣️ HALBZEIT-ANSPRACHE</h3>
                ${um ? buildHalftimeGradesHtml() : ''}
                <p style="font-size:0.65rem; color:var(--ic-mint); margin-bottom:6px;">Wähle eine Option (oder „Keine Ansprache“), um die 2. Halbzeit freizuschalten:</p>

                <div class="teamtalk-grid" style="gap:4px; margin-bottom:8px;">
                    ${TEAM_TALK_OPTIONS.map(t => `
                        <button class="teamtalk-btn btn-select-teamtalk ${st.teamTalkId === t.id ? 'selected' : ''}" data-talk="${t.id}" ${st.halfAudioWaiting?'disabled':''} style="padding:5px 7px;">
                            <strong style="font-size:0.71rem;">${t.icon} ${t.title}</strong>
                            <span style="display:block; font-size:0.60rem; color:var(--ic-mint);">${t.desc}</span>
                        </button>
                    `).join('')}
                </div>

                <button id="btn-ht-open-tactics" type="button" class="bmh-btn small-btn" style="width:100%; margin-bottom:6px;">Taktik, WECHSEL & FORMATION ANPASSEN</button>
                ${st.halfAudioWaiting?'<button id="btn-skip-half-audio" type="button" class="bmh-btn">Ansprache überspringen</button>':''}
                <button id="btn-start-second-half" ${st.halfAudioWaiting?'disabled':''} class="bmh-btn gold-btn" style="width:100%; padding:9px; font-size:0.80rem; ${!st.teamTalkApplied ? 'opacity:0.55;' : ''}">
                    ${st.teamTalkApplied ? "▶ ANPFIFF 2. HALBZEIT (46')" : "🔒 ZUERST ANSPRACHE WÄHLEN"}
                </button>
            </div>
        `;
    }

    // 4. Abpfiff-Banner -> Direkt zurück ins Büro
    let fulltimeHtml = "";
    if (st.phase === 'FULLTIME') {
        fulltimeHtml = `
            <div class="bmh-box" style="background:var(--ib-green); color:#fff; border-color:var(--ibd-gold); text-align:center; padding:9px; margin-bottom:6px;">
                <p style="font-size:0.82rem; color:var(--ic-gold); font-weight:bold;">🏁 SCHLUSSPFIFF • ${st.mode === 'league' ? st.matchday + '. SPIELTAG' : (st.mode === 'friendly' ? 'TESTSPIEL' : 'SPIEL')} BEENDET</p>
                <p style="font-size:0.68rem; margin:3px 0 7px 0;">
                    Wechsel: ${st.subsUsed}/${st.maxSubs} • Verletzungen: ${st.injuredIds.length} • Platzverweise: ${st.sentOffIds.length}
                </p>
                ${st.userMatch ? classicMatchStatisticsHtml(st.stats, st.metrics) : ''}
                ${st.userMatch && st.mp ? `<div style="text-align:left;">${buildMatchAnalysisHtml(buildMatchAnalysis(st))}</div>` : ''}
                <button id="btn-finalize-live-md" class="bmh-btn gold-btn" style="width:100%; padding:9px; font-size:0.82rem;">
                    ${st.mode === 'intl' ? '🌍 ERGEBNIS ÜBERNEHMEN ▶' : (st.mode === 'friendly' ? '📅 TESTSPIEL ABSCHLIESSEN & ZUM KALENDER ▶' : '🏢 SPIELTAG BEENDEN & INS BÜRO ▶')}
                </button>
            </div>
        `;
    }

    // 5. Sub-Tabs Inhalt (Ticker | Konferenz | Live-Tabelle | Live-Taktik)
    let subContentHtml = "";
    if (st.activeSubTab === 'ticker') {
        subContentHtml = `
            ${st.phase==='FULLTIME' ? '' : `<details id="fresh-live-stats" class="bmh-box fresh-live-info" ${UI.freshLiveStatsOpen?'open':''}>
                <summary>Spielstatistik</summary>${classicMatchStatisticsHtml(st.stats,st.metrics)}</details>`}
            <div class="ticker-feed-box">
                ${st.tickerLog.slice(0, LIVE_TICKER_MAX_ROWS).map(item => {
                    const clubLabel = getTickerClubLabel(item, st);
                    return `
                    <div class="ticker-item ${item.type}">
                        <span class="ticker-min">${item.minLabel}</span>
                        <span style="flex:1;">${clubLabel ? `<span class="ticker-club ${clubLabel.own ? 'own' : 'opp'}">${clubLabel.name}</span> ` : ''}${item.text}</span>
                    </div>`;
                }).join('')}
                ${st.tickerLog.length > LIVE_TICKER_MAX_ROWS ? `<div class="ticker-item info"><span class="ticker-min">…</span><span style="flex:1;">${st.tickerLog.length - LIVE_TICKER_MAX_ROWS} ältere Einträge ausgeblendet.</span></div>` : ''}
            </div>
        `;
    } else if (st.activeSubTab === 'conference') {
        subContentHtml = buildConferenceHtml(st, leagueName);
    } else if (st.activeSubTab === 'livetable' && st.mode === 'friendly') {
        subContentHtml = `<div class="bmh-box" style="font-size:0.74rem;">⚽ Testspiel – es gibt keine Tabelle. Ergebnisse, Karten und Noten zählen nicht für die Saison; Verletzungen und Müdigkeit schon.</div>`;
    } else if (st.activeSubTab === 'livetable' && st.mode === 'intl') {
        subContentHtml = buildIntlLiveTableHtml(st);
    } else if (st.activeSubTab === 'livetable' && isCup) {
        const comp = GameState.cups.comps[st.cupCtx.compId];
        const round = comp.rounds[st.cupCtx.roundIdx];
        if (round.stage === 'league') {
            const t = computeEuroTable(comp, st.leaguesMatches[comp.id]);
            subContentHtml = `
                <div class="bmh-box" style="padding:6px;">
                    <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:6px;">📊 LIVE-TABELLE LIGAPHASE (${comp.short})</h3>
                    <table class="bmh-table"><thead><tr><th style="width:14%;">PL</th><th style="width:56%;">VEREIN</th><th style="width:15%;">DIFF</th><th style="width:15%;">PKT</th></tr></thead><tbody>
                    ${t.map((r, i) => `<tr class="${r.clubId === GameState.activeClubId ? 'table-row-user' : ''}"><td><span class="rank-badge ${i < 8 ? 'cl' : (i < 24 ? 'el' : 'down')}">${i + 1}</span></td><td>${r.name}</td><td>${r.gd > 0 ? '+' + r.gd : r.gd}</td><td><strong>${r.points}</strong></td></tr>`).join('')}
                    </tbody></table>
                </div>`;
        } else {
            subContentHtml = `<div class="bmh-box" style="font-size:0.74rem;">K.o.-Runde – keine Tabelle. Das Weiterkommen entscheidet sich ${round.stage === 'leg1' ? 'im Rückspiel' : 'heute (ggf. Verlängerung & Elfmeterschießen)'}.</div>`;
        }
    } else if (st.activeSubTab === 'livetable') {
        const blitz = computeLiveBlitzStandings(st.userLeagueId);
        const league = GameState.leagues[st.userLeagueId];
        const isTopTier = !league || (league.tier || 1) === 1;

        subContentHtml = `
            <div class="bmh-box" style="padding:6px;">
                <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:6px;">📊 LIVE-BLITZTABELLE (${leagueName})</h3>
                <table class="bmh-table">
                    <thead>
                        <tr>
                            <th style="width:15%;">PL</th>
                            <th style="width:39%;">VEREIN</th>
                            <th style="width:9%;">SP</th>
                            <th style="width:13%;">DIFF</th>
                            <th style="width:12%;">TORE</th>
                            <th style="width:12%;">PKT</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${blitz.map((row, idx) => {
                            const rank = idx + 1;
                            const oldRank = st.baseRanks[row.clubId] || rank;
                            const diffRank = oldRank - rank;
                            let moveHtml = `<span class="rank-move-same">•</span>`;
                            if (diffRank > 0) moveHtml = `<span class="rank-move-up">▲${diffRank}</span>`;
                            else if (diffRank < 0) moveHtml = `<span class="rank-move-down">▼${Math.abs(diffRank)}</span>`;

                            const isUser = row.clubId === GameState.activeClubId;
                            const badgeClass = getRankZone(st.userLeagueId, rank, blitz.length);
                            return `
                                <tr class="${isUser ? 'table-row-user' : ''}">
                                    <td><span class="rank-badge ${badgeClass}">${rank}</span> ${moveHtml}</td>
                                    <td title="${row.name}">${row.name}</td>
                                    <td>${row.played}</td>
                                    <td>${row.gd > 0 ? '+' + row.gd : row.gd}</td>
                                    <td style="font-size:0.66rem;">${row.gf}:${row.ga}</td>
                                    <td><strong>${row.points}</strong></td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } else {
        // LIVE-TAKTIK & AUSWECHSLUNGEN (Standard: Spielfeld + Umschalter auf Liste)
        const squad = getClubPlayers();
        const formation = GameState.tactics.formation || "4-4-2";
        const slots = getFormationSlots(formation);
        const coords = getFormationCoords(formation);
        const formationOptions = buildFormationOptionsHtml(formation);

        const availableBench = getActiveBench().map(pid => {
            if (!pid || st.injuredIds.includes(pid) || st.sentOffIds.includes(pid) || st.subbedOutIds.includes(pid)) return null;
            return squad.find(p => p.id === pid) || null;
        });

        const currentOnPitch = GameState.tactics.lineup.filter(Boolean).length;
        const maxAllowedOnPitch = Math.max(0, 11 - st.sentOffIds.length);
        const selHasPlayer = UI.liveSelectedPitchSlot !== null && Boolean(GameState.tactics.lineup[UI.liveSelectedPitchSlot]);
        const selIsRedLocked = UI.liveSelectedPitchSlot !== null && st.lockedRedSlots.includes(UI.liveSelectedPitchSlot);
        const canSubOntoSelected = UI.liveSelectedPitchSlot !== null && st.subsUsed < st.maxSubs && !selIsRedLocked && (selHasPlayer || currentOnPitch < maxAllowedOnPitch);

        const selectedSlotPos = UI.liveSelectedPitchSlot !== null ? slots[UI.liveSelectedPitchSlot] : null;
        const selectedSlotPlayer = UI.liveSelectedPitchSlot !== null
            ? squad.find(pl => pl.id === GameState.tactics.lineup[UI.liveSelectedPitchSlot])
            : null;

        let selectionBarHtml = "";
        if (UI.liveSelectedPitchSlot !== null) {
            const selLabel = selectedSlotPlayer
                ? `${selectedSlotPos} • ${selectedSlotPlayer.name}`
                : (selIsRedLocked ? `${selectedSlotPos} • 🟥 Unterzahl` : `${selectedSlotPos} • Freier Platz`);
            selectionBarHtml = `
                <div class="swap-banner" style="margin-bottom:6px; padding:5px 8px;">
                    <span style="font-size:0.69rem;">🎯 <strong>${selLabel}</strong> gewählt – anderes Feld antippen (Tausch) oder Bankspieler einwechseln!</span>
                    <button id="btn-clear-live-slot" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button>
                </div>
            `;
        }

        const redHintHtml = selIsRedLocked ? `
            <p style="font-size:0.65rem; color:#a82424; background:#ffe3e3; border:1px solid #a82424; padding:4px 6px; margin:4px 0;">
                ℹ️ Unterzahl-Slot gewählt: Tippe auf einen Feldspieler, um ihn auf diese Position zu verschieben (kein Bank-Wechsel auf diesen Platz möglich).
            </p>
        ` : '';

        let pitchOrListHtml = "";
        if (UI.liveTacticsDisplayMode === 'list' || !UI.liveTacticsDisplayMode) UI.liveTacticsDisplayMode = 'pitch';     // v1.29: Listenansicht entfällt
        if (UI.liveTacticsDisplayMode === 'pitch') {
            const formEdit = UI.liveFormationEditMode && st.phase !== 'FULLTIME';
            const liveGrades = getLiveGrades();
            const livePitchNodesHtml = slots.map((slotPos, idx) => {
                const isRedLocked = st.lockedRedSlots.includes(idx);
                const pid = GameState.tactics.lineup[idx];
                const player = squad.find(pl => pl.id === pid);
                const posCoord = coords[idx] || { x: 50, y: 50 };
                const effRating = player ? calculateSlotEffectiveRating(player, slotPos) : 0;
                const isMismatch = player && !playsPosition(player, slotPos);
                const isSelected = UI.liveSelectedPitchSlot === idx;
                const hasYellow = player && st.yellowCardIds.includes(player.id);
                const labelText = player
                    ? `${getShortName(player.name)}${hasYellow ? ' 🟨' : ''}`
                    : (isRedLocked ? '🟥 ROT' : '+ FREI');

                const editCls = formEdit ? ('edit-node' + (idx === 0 ? ' locked' : '')) : 'btn-pick-live-pitch';
                return `
                    <div class="pitch-node ${editCls} ${!player ? 'empty-slot' : ''} ${isMismatch ? 'mismatch' : ''} ${isSelected && !formEdit ? 'selected-swap' : ''}"
                         style="left:${posCoord.x}%; top:${posCoord.y}%; ${isRedLocked && !player ? 'border-color:#ff6b6b; background:rgba(168,36,36,0.88); color:#fff;' : ''}"
                         data-slot="${idx}" data-index="${idx}">
                        <div class="pitch-node-top">
                            <span class="pitch-node-pos">${slotPos}</span>
                            <span class="pitch-node-form">${player ? getFormArrow(player) : ''}</span>
                            <span class="pitch-node-rating">${player ? effRating.toFixed(1) : '--'}</span>
                        </div>
                        ${player ? secondPosHtml(player, slotPos) : ''}
                        <div class="pitch-node-name">${labelText}</div>
                        ${player && typeof liveGrades[player.id] === 'number' ? `<div class="pitch-node-grade ${gradeClass(liveGrades[player.id])}">Note ${gradeLabel(liveGrades[player.id])}</div>` : ''}
                        ${player && st.phase !== 'PREMATCH' ? (() => { const f = Math.round(getLiveStamina(player.id)); return `<div class="pitch-node-stam ${f < 45 ? 'crit' : (f < 60 ? 'low' : (f < 75 ? 'mid' : ''))}" title="Kondition im Spiel"><i style="width:${f}%;"></i><span>🔋${f}</span></div>`; })() : ''}
                    </div>
                `;
            }).join('');

            pitchOrListHtml = `
                ${formEdit ? `<div class="swap-banner"><span>✏️<strong>${st.phase === 'HALFTIME' ? 'HALBZEIT-FORMATION' : (st.phase === 'PREMATCH' ? 'FORMATION VOR DEM ANPFIFF' : 'FORMATION ANPASSEN (Spiel pausiert)')}:</strong> Ziehe die Positionen an die gewünschte Stelle. Die Rolle passt sich automatisch an, der Torwart bleibt fix. Mit „FORMATION FERTIG“ läuft das Spiel weiter.</span></div>` : ''}
                <div class="pitch-board live-pitch-board ${formEdit ? 'edit-mode' : ''}">
                    <div class="pitch-halfline"></div>
                    <div class="pitch-circle"></div>
                    <div class="pitch-box-top"></div>
                    <div class="pitch-box-bottom"></div>
                    ${livePitchNodesHtml}
                </div>
                ${redHintHtml}
            `;
        } else if (UI.liveTacticsDisplayMode === 'opp') {
            pitchOrListHtml = buildOpponentPitchHtml();
        } else if (UI.liveTacticsDisplayMode === 'grades') {
            const gr = getGradeRows(getLiveGrades());
            pitchOrListHtml = `
                <div class="bmh-box" style="padding:6px; margin:0 0 6px 0;">
                    <p style="font-size:0.62rem; color:#444; margin-bottom:4px;">📝 Noten (1,0 = Weltklasse • 6,0 = ungenügend). Ab 15 Spielminuten gibt es eine Note. Wer unter 4,0 liegt, ist ein Wechselkandidat.</p>
                    ${gr.length === 0 ? '<p style="font-size:0.7rem;">Noch keine Noten – das Spiel läuft erst kurz.</p>' : `
                    <table class="bmh-table">
                        <thead><tr><th style="width:12%;">POS</th><th style="width:48%;">SPIELER</th><th style="width:20%;">MIN</th><th style="width:20%;">NOTE</th></tr></thead>
                        <tbody>${gr.map(r => `<tr><td><strong>${r.pos}</strong></td><td>${r.name}${st.subbedOutIds.includes(r.id) ? ' 🔄' : ''}${st.sentOffIds.includes(r.id) ? ' 🟥' : ''}</td><td>${r.mins}'</td><td>${gradeBadgeHtml(r.grade)}</td></tr>`).join('')}</tbody>
                    </table>`}
                </div>`;
        } else {
            const liveGradesList = getLiveGrades();
            const slotRowsHtml = slots.map((slotPos, idx) => {
                const isRedLocked = st.lockedRedSlots.includes(idx);
                const pid = GameState.tactics.lineup[idx];
                const p = squad.find(pl => pl.id === pid);
                const isSel = UI.liveSelectedPitchSlot === idx;
                const hasYellow = p && st.yellowCardIds.includes(p.id);

                return `
                    <div class="live-sub-row ${(!p && isRedLocked) ? 'sent-off' : ''}" style="${isSel ? 'border:2px solid var(--ibd-gold); background:#fff3bf;' : ''}">
                        <span style="width:14%; font-weight:bold; color:var(--ic-green);">${slotPos}</span>
                        <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                          ${p ? `${natFlagHtml(p, 9)} <strong title="${escAttr(p.name)}">${getAbbrevName(p.name)}</strong> ${hasYellow ? '🟨' : ''} (${calculateSlotEffectiveRating(p, slotPos).toFixed(1)}) ${typeof liveGradesList[p.id] === 'number' ? gradeBadgeHtml(liveGradesList[p.id]) : ''}` : (isRedLocked ? '🟥 UNTERZAHL (Position frei)' : '— Freier Platz —')}
                        </span>
                        <button class="mini-action-btn btn-pick-live-pitch" data-slot="${idx}" style="width:auto; padding:3px 7px;">
                            ${isSel ? '✓ GEWÄHLT' : 'WÄHLEN'}
                        </button>
                    </div>
                `;
            }).join('');

            pitchOrListHtml = `${slotRowsHtml}${redHintHtml}`;
        }

        const benchHtml = availableBench.map((player, benchIdx) => {
            if (!player) return `<div class="player-chip empty-bench">Platz ${benchIdx + 1} frei</div>`;
            const fit = selectedSlotPos ? positionFitKind(player, selectedSlotPos) : null;
            return `
                <div class="player-chip live-bench-slot">
                    <strong class="chip-name" title="${escAttr(player.name)}">${natFlagHtml(player, 9)} ${getAbbrevName(player.name)}</strong>
                    <span>${posListHtml(player, selectedSlotPos)} · <b>${player.rating.toFixed(1)}</b> · ⚡${Math.round(getFitness(player))}%</span>
                    ${fit ? `<span title="${escAttr(POSITION_FIT_LABEL[fit])}">Als ${selectedSlotPos} <b class="${fit === 'main' || fit === 'second' ? '' : 'live-bench-mismatch'}">${calculateSlotEffectiveRating(player, selectedSlotPos).toFixed(1)}</b></span>` : ''}
                    <button type="button" class="mini-action-btn youth btn-exec-live-sub" data-bidx="${benchIdx}"
                            ${!canSubOntoSelected ? 'disabled' : ''}>
                        Einwechseln
                    </button>
                </div>
            `;
        }).join('');

        subContentHtml = `
            <div class="bmh-box" style="padding:8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                    <h3 style="font-size:0.82rem; color:var(--ic-green); margin:0;">📋 LIVE-TAKTIK & WECHSEL (${st.subsUsed}/${st.maxSubs})</h3>
                    <div style="display:flex; gap:4px;">
                        <button type="button" class="sort-btn btn-live-tac-mode ${UI.liveTacticsDisplayMode === 'pitch' ? 'active' : ''}" data-mode="pitch" style="padding:2px 7px; font-size:0.64rem;">⚽ SPIELFELD</button>
                        <button type="button" class="sort-btn btn-live-tac-mode ${UI.liveTacticsDisplayMode === 'grades' ? 'active' : ''}" data-mode="grades" style="padding:2px 7px; font-size:0.64rem;">📝 NOTEN</button>
                        <button type="button" class="sort-btn btn-live-tac-mode ${UI.liveTacticsDisplayMode === 'opp' ? 'active' : ''}" data-mode="opp" style="padding:2px 7px; font-size:0.64rem;">👀 GEGNER</button>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; margin-bottom:6px;">
                    <select id="live-formation" class="bmh-select" style="margin-bottom:0; font-size:0.68rem; padding:4px;">
                        ${formationOptions}
                    </select>
                    <select id="live-mentality" class="bmh-select" style="margin-bottom:0; font-size:0.68rem; padding:4px;">
                        <option value="ultra_def" ${GameState.tactics.mentality === 'ultra_def' ? 'selected' : ''}>Riegel</option>
                        <option value="defensive" ${GameState.tactics.mentality === 'defensive' ? 'selected' : ''}>Defensiv</option>
                        <option value="normal" ${GameState.tactics.mentality === 'normal' ? 'selected' : ''}>Normal</option>
                        <option value="offensive" ${GameState.tactics.mentality === 'offensive' ? 'selected' : ''}>Offensiv</option>
                        <option value="all_out" ${GameState.tactics.mentality === 'all_out' ? 'selected' : ''}>Brechst.</option>
                    </select>
                    <select id="live-aggression" class="bmh-select" style="margin-bottom:0; font-size:0.68rem; padding:4px;">
                        <option value="soft" ${GameState.tactics.aggression === 'soft' ? 'selected' : ''}>Schonen</option>
                        <option value="normal" ${GameState.tactics.aggression === 'normal' ? 'selected' : ''}>Normal</option>
                        <option value="hard" ${GameState.tactics.aggression === 'hard' ? 'selected' : ''}>Hart</option>
                    </select>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; margin:-2px 0 6px 0; align-items:center;">
                    <select id="live-pressing" class="bmh-select" style="margin-bottom:0; font-size:0.68rem; padding:4px;">${pressingOptionsHtml(getPressing())}</select>
                    <span style="font-size:0.6rem; color:#444;">🔋 Ø Kondition <strong>${Math.round(getUserAbsStamina())} %</strong> • Gegner ca. <strong>${Math.round(st.mp ? st.mp.oppStam : 100)} %</strong></span>
                </div>

                ${st.phase !== 'FULLTIME' ? `<div class="tactical-grid live-orders">
                    <label>Spieltempo<select id="live-tempo" class="bmh-select">${tacticSelect(TACTICAL_FIELDS.tempo[1],tacticalPlan().tempo)}</select></label>
                    ${Object.keys(GameState.tactics.presets || {}).length ? `<label>Vorlage<select id="live-tactic-preset" class="bmh-select">
                        <option value="">Vorlage auswählen</option>${Object.keys(GameState.tactics.presets).map(i=>`<option value="${Number(i)}">${TACTIC_PRESET_NAMES[i]}</option>`).join('')}</select></label>` : ''}
                </div>` : ''}

                ${st.phase !== 'FULLTIME' ? `
                    <div style="display:flex; gap:6px; margin-bottom:6px;">
                        <button id="btn-live-edit-formation" type="button" class="bmh-btn ${UI.liveFormationEditMode ? 'gold-btn' : ''} small-btn" style="flex:1;">${UI.liveFormationEditMode ? '✅ FORMATION FERTIG' : '✏️ EIGENE FORMATION'}</button>
                        ${GameState.tactics.formation === 'custom' ? `<button id="btn-live-reset-formation" type="button" class="bmh-btn small-btn" style="flex:1;">↩ ZURÜCK ZU ${GameState.tactics.lastStandardFormation || '4-4-2'}</button>` : ''}
                    </div>
${!UI.liveFormationEditMode && st.phase !== 'HALFTIME' && st.phase !== 'PREMATCH' ? '<p style="font-size:0.58rem; color:#555; margin:-3px 0 4px 0;">Beim Anpassen pausiert das Spiel automatisch.</p>' : ''}
                ` : ''}
                ${selectionBarHtml}
                ${pitchOrListHtml}

                <h4 style="font-size:0.78rem; color:var(--ic-green); margin:8px 0 4px 0;">🪑 ERSATZBANK (${availableBench.filter(Boolean).length}/${MAX_BENCH_SIZE} verfügbar)</h4>
                <div class="bench-grid match-bench-grid live-bench-grid">${benchHtml}</div>
            </div>
        `;
    }

    viewport.innerHTML = `
        ${inAppAlertHtml}
        ${scoreboardHtml}
        ${um && st.phase==='FULLTIME' ? matchReportScorersHtml(um,st.tickerLog) :
            um && (um.homeGoals || um.awayGoals) ? `<details id="fresh-live-scorers" class="bmh-box fresh-live-info" ${UI.freshLiveScorersOpen?'open':''}>
                <summary>Torschützen</summary>${matchReportScorersHtml(um,st.tickerLog)}</details>` : ''}
        ${interruptionHtml}
        ${inAppAlertHtml ? '' : buildExtraTimeBreakHtml()}
        ${prematchHtml}
        ${halftimeHtml}
        ${fulltimeHtml}

        <div class="sub-tab-bar" style="grid-template-columns: repeat(4, 1fr);">
            <button class="sub-tab-btn ${st.activeSubTab === 'ticker' ? 'active' : ''}" data-livetab="ticker">Ticker</button>
            <button class="sub-tab-btn ${st.activeSubTab === 'conference' ? 'active' : ''}" data-livetab="conference">Konferenz</button>
            <button class="sub-tab-btn ${st.activeSubTab === 'livetable' ? 'active' : ''}" data-livetab="livetable">Tabelle</button>
            <button class="sub-tab-btn ${st.activeSubTab === 'livetactics' ? 'active' : ''}" data-livetab="livetactics">Taktik</button>
        </div>

        ${subContentHtml}
    `;

    for (const [id,key] of [['fresh-live-stats','freshLiveStatsOpen'],['fresh-live-scorers','freshLiveScorersOpen']]) {
        const panel=viewport.querySelector('#'+id);
        panel?.addEventListener('toggle',()=>{if(panel.isConnected) UI[key]=panel.open;});
    }
    // Event-Handler binden
    const pauseBtn = document.getElementById('btn-live-pause');
    if (pauseBtn) pauseBtn.addEventListener('click', () => toggleLivePause());

    document.querySelectorAll('.btn-live-speed').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const spd = parseInt(e.currentTarget.dataset.spd, 10) || 1;
            setLiveSpeed(spd);
        });
    });

    const skipBtn = document.getElementById('btn-live-skip');
    if (skipBtn) skipBtn.addEventListener('click', () => skipLiveToNextBreak());

    const autoPauseBtn = document.getElementById('btn-toggle-autopause');
    if (autoPauseBtn) {
        autoPauseBtn.addEventListener('click', () => {
            st.autoPause = !st.autoPause;
            renderLiveTickerView(viewport);
        });
    }

    const dismissAlertBtn = document.getElementById('btn-dismiss-inapp-alert');
    if (dismissAlertBtn) {
        dismissAlertBtn.addEventListener('click', () => {
            dismissLiveInAppAlert();
            renderLiveTickerView(viewport);
        });
    }

    const alertSubNowBtn = document.getElementById('btn-alert-sub-now');
    if (alertSubNowBtn) {
        alertSubNowBtn.addEventListener('click', (e) => {
            const targetSlot = parseInt(e.currentTarget.dataset.slot, 10);
            if (!Number.isNaN(targetSlot)) {
                UI.liveSelectedPitchSlot = targetSlot;
            }
            dismissLiveInAppAlert();
            st.activeSubTab = 'livetactics';
            renderLiveTickerView(viewport);
        });
    }

    const alertAckBtn = document.getElementById('btn-alert-ack-resume');
    if (alertAckBtn) {
        alertAckBtn.addEventListener('click', () => {
            dismissLiveInAppAlert();
            if (st.isPaused) {
                toggleLivePause();
            } else {
                renderLiveTickerView(viewport);
            }
        });
    }

    bindExtraTimeBreak(() => renderLiveTickerView(viewport));
    const resumeBannerBtn = document.getElementById('btn-resume-from-banner');
    if (resumeBannerBtn) resumeBannerBtn.addEventListener('click', () => toggleLivePause());

    const openTacBannerBtn = document.getElementById('btn-open-live-tactics');
    if (openTacBannerBtn) {
        openTacBannerBtn.addEventListener('click', () => {
            st.activeSubTab = 'livetactics';
            renderLiveTickerView(viewport);
        });
    }

    // Ansprache vor dem Spiel
    document.querySelectorAll('.btn-select-pretalk').forEach(btn => {
        btn.addEventListener('click', (e) => applyPreMatchTalk(e.currentTarget.dataset.talk));
    });
    const startMatchBtn = document.getElementById('btn-start-match');
    if (startMatchBtn) startMatchBtn.addEventListener('click', () => startMatchFromPrematch());
    const preTacBtn = document.getElementById('btn-prematch-tactics');
    if (preTacBtn) preTacBtn.addEventListener('click', () => { st.activeSubTab = 'livetactics'; UI.liveTacticsDisplayMode = 'pitch'; renderLiveTickerView(viewport); });
    // Halbzeit Kabinen-Ansprache & Taktik
    document.querySelectorAll('.btn-select-teamtalk').forEach(btn => {
        btn.addEventListener('click', (e) => {
            applyHalfTimeTeamTalk(e.currentTarget.dataset.talk);
        });
    });

    document.getElementById('btn-skip-half-audio')?.addEventListener('click', PackageAudio.skipHalf);
    const start2ndBtn = document.getElementById('btn-start-second-half');
    if (start2ndBtn) {
        start2ndBtn.addEventListener('click', () => startSecondHalf());
    }

    const finBtn = document.getElementById('btn-finalize-live-md');
    if (finBtn) {
        finBtn.addEventListener('click', () => finalizeLiveMatchday());
    }

    // Sub-Tabs
    document.querySelectorAll('[data-livetab]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            st.activeSubTab = e.currentTarget.dataset.livetab;
            renderLiveTickerView(viewport);
        });
    });

    // Live-Taktik & Wechsel (Spielfeld / Liste Umschalter)
    document.querySelectorAll('.btn-live-tac-mode').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const m = e.currentTarget.dataset.mode;
            if (m === 'pitch' || m === 'list' || m === 'grades' || m === 'opp') {
                UI.liveTacticsDisplayMode = m;
                renderLiveTickerView(viewport);
            }
        });
    });

    const confSel = document.getElementById('live-conf-league');
    if (confSel) confSel.addEventListener('change', (ev) => { UI.liveConfLeagueId = ev.currentTarget.value; UI.liveConfOpenKey = null; renderLiveTickerView(viewport); });
    viewport.querySelectorAll('.conf-row[data-ckey]').forEach(row => {
        row.addEventListener('click', () => {
            UI.liveConfOpenKey = UI.liveConfOpenKey === row.dataset.ckey ? null : row.dataset.ckey;
            renderLiveTickerView(viewport);
        });
    });

    const clearLiveSlotBtn = document.getElementById('btn-clear-live-slot');
    if (clearLiveSlotBtn) {
        clearLiveSlotBtn.addEventListener('click', () => {
            UI.liveSelectedPitchSlot = null;
            renderLiveTickerView(viewport);
        });
    }

    const liveForm = document.getElementById('live-formation');
    if (liveForm) {
        liveForm.addEventListener('change', (e) => {
            GameState.tactics.formation = e.currentTarget.value;
            if (e.currentTarget.value !== 'custom') GameState.tactics.lastStandardFormation = e.currentTarget.value;
            UI.liveFormationEditMode = false;
            renderLiveTickerView(viewport);
        });
    }
    const htTacBtn = document.getElementById('btn-ht-open-tactics');
    if (htTacBtn) htTacBtn.addEventListener('click', () => { st.activeSubTab = 'livetactics'; UI.liveTacticsDisplayMode = 'pitch'; renderLiveTickerView(viewport); });
    const liveEditBtn = document.getElementById('btn-live-edit-formation');
    if (liveEditBtn) {
        liveEditBtn.addEventListener('click', () => {
            if (!UI.liveFormationEditMode) {
                beginLiveFormationEdit();
            } else {
                endLiveFormationEdit(true);
            }
            renderLiveTickerView(viewport);
        });
    }
    const liveResetBtn = document.getElementById('btn-live-reset-formation');
    if (liveResetBtn) {
        liveResetBtn.addEventListener('click', () => {
            resetToStandardFormation();
            endLiveFormationEdit(false);
            setStatus(`Zurück zur Formation ${GameState.tactics.formation}.`);
            renderLiveTickerView(viewport);
        });
    }
    if (UI.liveFormationEditMode && st.phase !== 'FULLTIME' && st.activeSubTab === 'livetactics') {
        bindFormationDrag(viewport.querySelector('.live-pitch-board'), viewport.querySelectorAll('.live-pitch-board .pitch-node.edit-node'), () => renderLiveTickerView(viewport));
    }
    const liveMent = document.getElementById('live-mentality');
    if (liveMent) {
        liveMent.addEventListener('change', (e) => {
            GameState.tactics.mentality = e.currentTarget.value;
            renderLiveTickerView(viewport);
        });
    }
    const livePress = document.getElementById('live-pressing');
    if (livePress) livePress.addEventListener('change', (e) => {
        GameState.tactics.pressing = e.currentTarget.value;
        addLiveTickerEntry(`${st.minute || 0}'`, 'system', 'coach', `📋 Umstellung: ${PRESSING_LEVELS[getPressing()].icon} Pressing ${PRESSING_LEVELS[getPressing()].label}.`);
        renderLiveTickerView(viewport);
    });
    viewport.querySelector('#live-tempo')?.addEventListener('change', event => {
        setTacticalField('tempo',event.target.value);
        addLiveTickerEntry(`${st.minute || 0}'`,'system','coach',`Spieltempo geändert: ${TACTICAL_FIELDS.tempo[1][event.target.value]}.`);
        renderLiveTickerView(viewport);
    });
    viewport.querySelector('#live-tactic-preset')?.addEventListener('change', event => {
        if (event.target.value === '') return;
        const slot = Number(event.target.value);
        if (!loadTacticPreset(slot,true)) return;
        addLiveTickerEntry(`${st.minute || 0}'`,'system','coach',`Taktikvorlage übernommen: ${TACTIC_PRESET_NAMES[slot]}.`);
        renderLiveTickerView(viewport);
    });
    const liveAggr = document.getElementById('live-aggression');
    if (liveAggr) {
        liveAggr.addEventListener('change', (e) => {
            GameState.tactics.aggression = e.currentTarget.value;
            renderLiveTickerView(viewport);
        });
    }

    document.querySelectorAll('.btn-pick-live-pitch').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const clickedSlot = parseInt(e.currentTarget.dataset.slot, 10);
            if (UI.liveSelectedPitchSlot === null) {
                UI.liveSelectedPitchSlot = clickedSlot;
            } else if (UI.liveSelectedPitchSlot === clickedSlot) {
                UI.liveSelectedPitchSlot = null;
            } else {
                // Zwei Feldspieler intern auf dem Platz tauschen (kostet keinen Wechsel!)
                const tmp = GameState.tactics.lineup[UI.liveSelectedPitchSlot];
                GameState.tactics.lineup[UI.liveSelectedPitchSlot] = GameState.tactics.lineup[clickedSlot];
                GameState.tactics.lineup[clickedSlot] = tmp;

                // Unterzahl-Markierung mitverschieben, falls ein leerer Platzverweis-Slot getauscht wurde
                const srcWasRed = st.lockedRedSlots.includes(UI.liveSelectedPitchSlot);
                const tgtWasRed = st.lockedRedSlots.includes(clickedSlot);
                if (srcWasRed !== tgtWasRed) {
                    st.lockedRedSlots = st.lockedRedSlots.filter(i => i !== UI.liveSelectedPitchSlot && i !== clickedSlot);
                    st.lockedRedSlots.push(srcWasRed ? clickedSlot : UI.liveSelectedPitchSlot);
                }

                UI.liveSelectedPitchSlot = null;
                setStatus("Positionswechsel auf dem Platz durchgeführt.");
            }
            renderLiveTickerView(viewport);
        });
    });

    document.querySelectorAll('.btn-exec-live-sub').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (UI.liveSelectedPitchSlot === null) return;
            const bIdx = parseInt(e.currentTarget.dataset.bidx, 10);
            performManualLiveSub(UI.liveSelectedPitchSlot, bIdx);
        });
    });
}

// ==========================================
// KONFERENZ: alle Spiele mit Torschützen, Karten, Wechseln & Aufstellungen
// ==========================================
function getConfCurrentMinute(st) {
    if (st.phase === 'FULLTIME') return 999;
    if (st.phase === 'HALFTIME') return 45;
    return st.minute;
}

function getConfScore(m, cur) {
    if (!m.instant) return { h: m.homeGoals, a: m.awayGoals };
    let h = 0, a = 0;
    (m.events || []).forEach(ev => {
        if (ev.type === 'goal' && ev.minute <= cur) { if (ev.side === 'home') h++; else a++; }
    });
    return { h, a };
}

const CONF_FALLBACK_POS = ['TW', 'LV', 'IV', 'IV', 'RV', 'LM', 'ZM', 'ZM', 'RM', 'ST', 'ST'];

// Aufstellung, Bank, Wechsel & Karten eines fremden Spiels (Live-Konferenz und nach dem Spiel)
function buildMatchDetail(homeId, awayId, seedKey, events) {
    const rng = seededRng(hashSeed32(seedKey));
    const rint = (n) => Math.floor(rng() * n);
    const scorersOf = (side) => (events || []).filter(ev => ev.type === 'goal' && ev.side === side).map(ev => ev.playerName);
    const buildSide = (cid, side) => {
        let xi = [], bench = [];
        const sq = getClubPlayers(cid).filter(p => !isPlayerUnavailable(p)).sort((a, b) => (b.rating - a.rating) || (a.id < b.id ? -1 : 1));
        if (isExtClub(cid) || sq.length < 11) {
            // Die Konferenzdarstellung verwendet für nicht modellierte Kader eindeutige Platzhalternamen.
            const names = new Set(scorersOf(side));
            const placeholder = pos => {
                const surname = FOREIGN_SURNAMES[rint(FOREIGN_SURNAMES.length)];
                let name = surname, number = 1;
                while (names.has(name)) name = `${surname} ${++number}`;
                names.add(name);
                return { name, pos };
            };
            xi = CONF_FALLBACK_POS.map(placeholder);
            bench = Array.from({ length: MAX_BENCH_SIZE }, () => placeholder('ZM'));
        } else {
            // v1.27: gleiche Aufstellung (Formation) wie in der Spielberechnung
            const lu = getAiLineup(cid);
            xi = lu.xi.filter(x => x.p).map(x => ({ name: x.p.name, pos: x.pos }));
            bench = lu.bench.map(p => ({ name: p.name, pos: p.pos }));
            if (xi.length < 11) { xi = sq.slice(0, 11).map(p => ({ name: p.name, pos: p.pos })); bench = sq.slice(11, 11 + MAX_BENCH_SIZE).map(p => ({ name: p.name, pos: p.pos })); }
        }
        // Torschützen müssen auf dem Platz gestanden haben
        const protect = new Set(scorersOf(side));
        scorersOf(side).forEach(nm => {
            if (xi.some(p => p.name === nm)) return;
            let idx = -1;
            for (let i = xi.length - 1; i >= 1; i--) { if (!protect.has(xi[i].name)) { idx = i; break; } }
            if (idx < 0) return;
            const bi = bench.findIndex(p => p.name === nm);
            const entry = bi >= 0 ? bench.splice(bi, 1)[0] : { name: nm, pos: 'ST' };
            if (bench.length === MAX_BENCH_SIZE) bench.pop();
            bench.push(xi[idx]);
            xi[idx] = entry;
        });
                // Letzte Torminute je Spieler: Wer später noch trifft, kann vorher weder ausgewechselt noch vom Platz gestellt werden
        const lastGoal = {};
        (events || []).filter(ev => ev.type === 'goal' && ev.side === side).forEach(ev => { lastGoal[ev.playerName] = Math.max(lastGoal[ev.playerName] || 0, ev.minute); });
        const freeAfter = (nm, minute) => (lastGoal[nm] || 0) <= minute;
        const subs = [];
        const usedOut = new Set();
        const usedIn = new Set();
        const n = Math.min(bench.length, 2 + rint(3));
        const minutes = Array.from({ length: n }, () => 55 + rint(34)).sort((x, y) => x - y);
        minutes.forEach(minute => {
            const outs = xi.filter(p => p.pos !== 'TW' && !usedOut.has(p.name) && freeAfter(p.name, minute));
            const ins = bench.filter(p => !usedIn.has(p.name) && p.pos !== 'TW');
            if (!outs.length || !ins.length) return;
            const out = outs[rint(outs.length)];
            const same = ins.filter(p => (POS_GROUP_OF[p.pos] || 'MID') === (POS_GROUP_OF[out.pos] || 'MID'));
            const pool = same.length ? same : ins;
            const inn = pool[rint(pool.length)];
            usedOut.add(out.name);
            usedIn.add(inn.name);
            subs.push({ minute, side, out: out.name, inn: inn.name });
        });
        const cards = [];
        const nCards = Math.floor(rng() * 3.2);
        for (let i = 0; i < nCards; i++) {
            const pl = xi[1 + rint(10)];
            cards.push({ minute: 8 + rint(82), side, name: pl.name, red: false });
        }
                if (rng() < 0.04) {
            const minute = 30 + rint(58);
            const cand = xi.slice(1).filter(p => freeAfter(p.name, minute) && !subs.some(x => x.out === p.name));
            if (cand.length) cards.push({ minute, side, name: cand[rint(cand.length)].name, red: true });
        }
        return { xi, bench, subs, cards };
    };
    return { home: buildSide(homeId, 'home'), away: buildSide(awayId, 'away') };
}

function ensureMatchDetail(m) {
    const seed = m.detailSeed || `${m.homeId}|${m.awayId}|${liveMatchState ? liveMatchState.dateISO : ''}`;
    return buildMatchDetail(m.homeId, m.awayId, seed, m.events);
}

// Torschützen, Karten, Wechsel und Aufstellungen eines Spiels (cur = bis zu welcher Minute)
function buildMatchDetailHtml(m, cur, opts = {}) {
    const goals = opts.scorerSummary ? [] : (m.events || []).filter(ev => ev.type === 'goal' && ev.minute <= cur);
    const lines = goals.map(ev => ({ min: ev.minute, text: `⚽ <strong>${ev.minute}'</strong> ${ev.playerName} <span style="color:#555;">(${ev.side === 'home' ? m.homeName : m.awayName})</span>` }));
    let lineupHtml = '';
    if (!m.isUserMatch) {
        const d = ensureMatchDetail(m);
        ['home', 'away'].forEach(side => {
            d[side].subs.filter(x => x.minute <= cur).forEach(x => lines.push({ min: x.minute, text: `🔄 <strong>${x.minute}'</strong> ${side === 'home' ? m.homeName : m.awayName}: <span style="color:var(--ic-green);">${x.inn}</span> für <span style="color:#a82424;">${x.out}</span>` }));
            d[side].cards.filter(x => x.minute <= cur).forEach(x => lines.push({ min: x.minute, text: `${x.red ? '🟥' : '🟨'} <strong>${x.minute}'</strong> ${x.name} <span style="color:#555;">(${side === 'home' ? m.homeName : m.awayName})</span>` }));
        });
        const col = (side, name) => `
            <div style="flex:1; min-width:0;">
                <strong style="font-size:0.64rem;">${name}</strong><br>
                ${d[side].xi.map(p => `<span style="font-size:0.60rem;"><em>${p.pos}</em> ${p.name}</span>`).join('<br>')}
                <br><span style="font-size:0.56rem; color:#555;">Bank: ${d[side].bench.map(p => p.name).join(', ')}</span>
            </div>`;
        lineupHtml = `<div style="display:flex; gap:8px; margin-top:6px; border-top:1px dashed #b5bab7; padding-top:4px;">${col('home', m.homeName)}${col('away', m.awayName)}</div>`;
    } else {
        lineupHtml = `<p style="font-size:0.60rem; color:#555; margin-top:4px;">${opts.userNote || 'Dein Spiel – alle Details findest du im Ticker und unter Taktik.'}</p>`;
    }
    lines.sort((a, b) => a.min - b.min);
    return `
        <div class="conf-detail">
            ${opts.headline ? `<div style="font-size:0.66rem; font-weight:bold; margin-bottom:3px;">${opts.headline}</div>` : ''}
            ${opts.scorerSummary || ''}
            ${lines.length ? lines.map(l => `<div style="font-size:0.66rem;">${l.text}</div>`).join('') : `<div style="font-size:0.64rem; color:#555;">${opts.noEvents || 'Noch keine Ereignisse.'}</div>`}
            ${opts.note ? `<div style="font-size:0.58rem; color:#777; margin-top:3px;">${opts.note}</div>` : ''}
            ${lineupHtml}
        </div>`;
}

// Beendetes Spiel (Tabelle / Pokal): m = Spielplan- oder Pokalspiel mit homeId, awayId, Toren & Ereignissen
function buildFinishedMatchDetailHtml(m, seedKey, reportKey) {
    const uid = GameState.activeClubId;
    const isUser = m.homeId === uid || m.awayId === uid;
    if (isUser) {
        const rep = (GameState.matchReports || []).find(r => r.key === reportKey);
        if (rep) return `<div class="cal-report">${buildLastMatchReportHtml(rep)}</div>`;
    }
    const wrap = { ...m, homeName: getAnyClubName(m.homeId), awayName: getAnyClubName(m.awayId), isUserMatch: isUser, detailSeed: seedKey };
    return buildMatchDetailHtml(wrap, 999, {
        headline: `${escHtml(wrap.homeName)} ${m.homeGoals}:${m.awayGoals} ${escHtml(wrap.awayName)}`,
        scorerSummary: matchReportScorersHtml(wrap) + matchReportDecisionHtml(wrap),
        noEvents: 'Keine weiteren Ereignisse.',
        userNote: 'Der Spielbericht dieses Spiels ist nicht mehr gespeichert.'
    });
}

function buildConferenceHtml(st, leagueName) {
    const keys = Object.keys(st.leaguesMatches).filter(k => (st.leaguesMatches[k] || []).length > 0);
    if (!UI.liveConfLeagueId || !st.leaguesMatches[UI.liveConfLeagueId]) UI.liveConfLeagueId = st.confKey || st.userLeagueId;
    const nameOf = (k) => k === FRIENDLY_LIVE_KEY ? `⚽ ${st.label}` : k === NAT_LEAGUE_KEY ? `🌍 ${st.label}` : (GameState.leagues[k] ? `${COUNTRY_FLAGS[GameState.leagues[k].country || 'DE'] || ''} ${GameState.leagues[k].name}` : (GameState.cups && GameState.cups.comps[k] ? `${GameState.cups.comps[k].icon} ${GameState.cups.comps[k].name}` : k));
    const cur = getConfCurrentMinute(st);
    const matches = st.leaguesMatches[UI.liveConfLeagueId] || [];
    const goalsTotal = matches.reduce((s, m) => { const sc = getConfScore(m, cur); return s + sc.h + sc.a; }, 0);
    const rows = matches.map((m, idx) => {
        const key = `${UI.liveConfLeagueId}:${idx}`;
        const sc = getConfScore(m, cur);
        const open = UI.liveConfOpenKey === key;
        const detailHtml = open ? buildMatchDetailHtml(m, cur) : '';
        return `
            <div class="fixture-row conf-row ${m.isUserMatch ? 'user-match' : ''}" data-ckey="${key}" style="flex-direction:column; align-items:stretch; gap:2px; cursor:pointer;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                    <span class="fixture-team" title="${m.homeName}">${m.homeName}</span>
                    <span class="fixture-score">${sc.h} : ${sc.a}</span>
                    <span class="fixture-team away" title="${m.awayName}">${m.awayName}</span>
                    <span style="font-size:0.62rem; color:#777;">${open ? '▴' : '▾'}</span>
                </div>
                ${detailHtml}
            </div>`;
    }).join('');
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.82rem; color:var(--ic-green); margin-bottom:4px;">📻 KONFERENZ • ${goalsTotal} Tore</h3>
            ${keys.length > 1 ? `<select id="live-conf-league" class="bmh-select" style="margin-bottom:6px;">${keys.map(k => `<option value="${k}" ${k === UI.liveConfLeagueId ? 'selected' : ''}>${nameOf(k)} (${st.leaguesMatches[k].length})</option>`).join('')}</select>` : ''}
            <p style="font-size:0.60rem; color:#444; margin-bottom:4px;">👆 Tippe auf ein Spiel: Torschützen, Karten, Wechsel und Aufstellungen.</p>
            ${rows || '<p style="font-size:0.72rem;">Keine Spiele.</p>'}
        </div>`;
}
