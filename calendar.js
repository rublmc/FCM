// ==========================================
// FC MANAGER 27 - MODUL: KALENDER, SAISONVORBEREITUNG & WINTERPAUSE
// ==========================================

function ensurePreseasonInitialized(forceReset = false) {
    if (!forceReset && GameState.preseason && Array.isArray(GameState.preseason.weeks) && GameState.preseason.weeks.length === 4) {
        return;
    }
    const start = getPreseasonStartDate();
    const phaseNames = ["Trainingsauftakt", "Aufbauphase", "Feinschliff", "Generalprobe"];
    GameState.preseason = {
        weeks: phaseNames.map((name, idx) => ({
            week: idx + 1,
            label: `KW ${getIsoWeek(addDaysDate(start, 7 * idx))} • Vorbereitung Woche ${idx + 1} (${name})`,
            booking: null,
            completed: false,
            summary: ""
        })),
        fanBonus: 0,
        sponsorBonusMult: 1.0
    };
}

function getActiveBreak() {
    if (GameState.meta.phase === 'winter' && GameState.winterBreak) {
        ensureBreakCamps(GameState.winterBreak, 'winter');
        return {
            key: 'winter',
            data: GameState.winterBreak,
            curWeek: GameState.winterBreak.currentWeek || 1,
            total: GameState.winterBreak.totalWeeks || GameState.winterBreak.weeks.length,
            allowedCats: ['friendly', 'camp', 'event']
        };
    }
    ensurePreseasonInitialized(false);
    ensureBreakCamps(GameState.preseason, 'preseason');
    return {
        key: 'preseason',
        data: GameState.preseason,
        curWeek: GameState.meta.preseasonWeek || 1,
        total: 4,
        allowedCats: ['friendly', 'camp', 'event']
    };
}

function startWinterBreakIfNeeded() {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const lid = club.leagueId;
    const realWeeks = getWinterBreakWeeks(lid);
    const country = getLeagueCountry(lid);
    runSeasonFanEvents('winter');
    if (realWeeks <= 0) {
        applyWinterDevelopment();
        addInbox('🎄', 'Keine Winterpause', `In ${COUNTRY_LABELS[country] || country} gibt es keine Winterpause – der Spielbetrieb läuft über die Feiertage durch. Achte auf die Belastung deiner Spieler!`, 'calendar');
        return;
    }
    if (GameState.winterBreak && GameState.winterBreak.season === GameState.meta.season) return;
    const n = Math.min(4, realWeeks);
    const halfDate = fromISODate(getMatchdayDate(lid, getFirstHalfLastMatchday(lid)));
    const start = addDaysDate(halfDate, 2);
    GameState.winterBreak = {
        season: GameState.meta.season,
        startISO: toISODate(start),
        currentWeek: 1,
        totalWeeks: n,
        done: false,
        weeks: Array.from({ length: n }, (_, i) => ({
            week: i + 1,
            label: `KW ${getIsoWeek(addDaysDate(start, 7 * i))} • Winterpause Woche ${i + 1}`,
            booking: null,
            completed: false,
            summary: ""
        }))
    };
    GameState.meta.phase = 'winter';
    UI.calendarSubTab = 'preseason';
    UI.bookingDialogState = null;
    const seasonEnd = getCurrentSeasonEndYear();
    applyWinterDevelopment();
    const expiring = getClubPlayers().filter(p => (p.contractUntil || seasonEnd) <= seasonEnd).length;
    addInbox('❄️', 'Winterpause beginnt', `Die Hinrunde ist beendet. Die ${GameState.leagues[lid]?.name || 'Liga'} pausiert ${realWeeks} ${realWeeks === 1 ? 'Woche' : 'Wochen'}. Rückrundenstart: ${formatGameDate(getMatchdayDate(lid, GameState.meta.matchday), true)}. Buche jetzt im Kalender ein Wintertrainingslager oder Testspiele!${expiring > 0 ? ` Hinweis: ${expiring} Verträge laufen zum Saisonende aus.` : ''}`, 'calendar');
}

function getFriendlyOptionsForClub(isWinter = false) {
    const club = GameState.clubs[GameState.activeClubId];
    const myName = club ? club.name : "";
    const regional = GameState.referenceData?.REGIONAL_FRIENDLY_CLUBS || REGIONAL_FRIENDLY_CLUBS;
    const regPool = regional.filter(c => c.name !== myName);
    const regOpp = regPool[Math.floor(Math.random() * regPool.length)] || regional[0];
    const otherClubs = Object.values(GameState.clubs).filter(c => c.id !== GameState.activeClubId);
    let leagueOppName = "Fortuna Düsseldorf";
    let leagueOppStr = 6.5;
    if (otherClubs.length > 0) {
        const picked = otherClubs[Math.floor(Math.random() * otherClubs.length)];
        leagueOppName = picked.name;
        const sq = getClubPlayers(picked.id);
        leagueOppStr = sq.length > 0 ? parseFloat((sq.reduce((s, p) => s + p.rating, 0) / sq.length).toFixed(1)) : 6.5;
    }
    const international = GameState.referenceData?.INTERNATIONAL_TOP_CLUBS || INTERNATIONAL_TOP_CLUBS;
    const topPool = international.filter(c => c.name !== myName);
    const topOpp = topPool[Math.floor(Math.random() * topPool.length)] || international[0];
    const estTopTicketRev = club ? Math.round((calculateStadiumForecast(club).totalMatchRevenue * 0.65) / 10000) * 10000 : 450000;
    const venue = isWinter ? "im Trainingslager" : "(Heim)";
    const revMult = isWinter ? 0.35 : 1.0;
    return [
        {
            id: "fr_local", category: "friendly", icon: "⚽",
            title: `Testspiel vs. ${regOpp.name} ${venue}`,
            oppName: regOpp.name, oppStrength: regOpp.strength,
            desc: "Aufbaugegner zum Einspielen & Selbstvertrauen tanken.",
            cost: 0, revenue: Math.round(120000 * revMult), motivationDelta: 6, devBonus: 0.05
        },
        {
            id: "fr_league", category: "friendly", icon: "⚽",
            title: `Härtetest vs. ${leagueOppName} ${venue}`,
            oppName: leagueOppName, oppStrength: leagueOppStr,
            desc: "Echter Formtest auf Augenhöhe.",
            cost: 0, revenue: Math.round(280000 * revMult), motivationDelta: 9, devBonus: 0.10
        },
        {
            id: "fr_top", category: "friendly", icon: "🌟",
            title: `Gala-Testspiel vs. ${topOpp.name} ${venue}`,
            oppName: topOpp.name, oppStrength: topOpp.strength,
            desc: `Antrittsgage 350k €, ca. +${formatMoneyShort(Math.round(estTopTicketRev * revMult))} Erlös & Top-Lerneffekt!`,
            cost: 350000, revenue: Math.round(estTopTicketRev * revMult), motivationDelta: 13, devBonus: 0.18
        }
    ];
}

// v1.22: Termin in der Pause auf einen bestimmten Tag legen (1 = 2. Tag der Woche … 6 = letzter Tag)
function breakWeekDayOptions(brk, week, selected) {
    const start = fromISODate(brk.key === 'winter' ? getWinterWeekDate(week) : getPreseasonWeekDate(week));
    const out = [];
    for (let d = 1; d <= 6; d++) {
        const day = addDaysDate(start, d);
        out.push(`<option value="${d}" ${d === selected ? 'selected' : ''}>${WEEKDAY_LONG[day.getDay()]}, ${formatGameDate(toISODate(day))}</option>`);
    }
    return out.join('');
}
function breakBookingDateLabel(brk, week, dow) {
    const start = fromISODate(brk.key === 'winter' ? getWinterWeekDate(week) : getPreseasonWeekDate(week));
    const day = addDaysDate(start, dow || 3);
    return `${WEEKDAY_LONG[day.getDay()]}, ${formatGameDate(toISODate(day))}`;
}

function bookPreseasonActivity(weekNum, item) {
    const brk = getActiveBreak();
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const weekObj = brk.data.weeks.find(w => w.week === weekNum);
    if (!weekObj || weekObj.completed) {
        alert("Diese Woche ist bereits abgeschlossen!");
        return;
    }
    // v1.30: Eine bestehende Buchung wird nie stillschweigend überschrieben (sonst wären bezahlte Kosten verloren)
    if (weekObj.booking) {
        alert(`In Woche ${weekNum} ist bereits „${weekObj.booking.title}“ gebucht. Bitte zuerst stornieren.`);
        return;
    }
    if (item.category === 'camp') return;               // Trainingslager werden über bookCamp() gebucht
    const dayISO = campAddDays(getBreakWeekStartISO(brk, weekNum), item.dow || 3);
    if (dayISO <= (GameState.meta.currentDate || '')) {
        alert('Dieser Tag liegt bereits in der Vergangenheit – bitte einen späteren Tag wählen.');
        return;
    }
    const campThen = getCampForDate(dayISO);
    if (item.category === 'event' && campThen) {
        alert(`Am ${formatGameDate(dayISO)} ist die Mannschaft im Trainingslager (${campThen.title}). Veranstaltungen finden zu Hause statt.`);
        return;
    }
    if (item.category === 'friendly') {
        item = { ...item, venue: campThen ? 'camp' : (item.venue || 'home'), live: item.live !== false, played: false };
    }
    if (item.cost > 0 && club.budget < item.cost) {
        alert(`Nicht genügend Budget! Benötigt werden ${formatMoneyShort(item.cost)}.`);
        return;
    }
    if (item.cost > 0) bookMoney('preseason', -item.cost);
    weekObj.booking = { ...item };
    UI.bookingDialogState = null;
    saveGame();
    renderHeader();
    setStatus(`📅 Woche ${weekNum} gebucht: ${item.title}`);
    renderView('calendar');
}

function cancelPreseasonBooking(weekNum) {
    const brk = getActiveBreak();
    const club = GameState.clubs[GameState.activeClubId];
    const weekObj = brk.data.weeks.find(w => w.week === weekNum);
    if (!club || !weekObj || weekObj.completed || !weekObj.booking) return;
    if (weekObj.booking.played) { alert('Das Testspiel wurde bereits gespielt und kann nicht mehr storniert werden.'); return; }
    if (weekObj.booking.cost > 0) bookMoney('preseason', weekObj.booking.cost);
    const oldTitle = weekObj.booking.title;
    weekObj.booking = null;
    saveGame();
    renderHeader();
    setStatus(`❌ Storniert: ${oldTitle} (Kosten erstattet)`);
    renderView('calendar');
}

function autoPlanPreseason() {
    const brk = getActiveBreak();
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const isWinter = brk.key === 'winter';
    const friendlies = getFriendlyOptionsForClub(isWinter);
    const planTemplates = isWinter
        ? [WINTER_CAMPS[0], friendlies[1], friendlies[0], friendlies[1]]
        : [friendlies[0], TRAINING_CAMPS[0], CLUB_EVENTS[0], friendlies[1]];
    let bookedCount = 0;
    const camps = ensureBreakCamps(brk.data, brk.key);
    brk.data.weeks.forEach((w, idx) => {
        if (!w.completed && !w.booking && w.week >= brk.curWeek) {
            const candidate = planTemplates[idx];
            if (!candidate) return;
            if (candidate.category === 'camp') {
                // v1.30: echtes 7-Tage-Lager ab Dienstag der Woche (sofern Zeit, Budget und keine Überschneidung)
                const startISO = campAddDays(getBreakWeekStartISO(brk, w.week), 1);
                const cost = Math.round(((candidate.cost || 0)) / 10000) * 10000;
                if (camps.some(c => c.status !== 'cancelled') || validateCampBooking(brk, startISO, 7) || club.budget < cost) return;
                if (cost > 0) bookMoney('preseason', -cost);
                const camp = buildCampObject(candidate, startISO, 7, 'kondition', 'normal', cost, w.week);
                camp.trainingMinutesWeek = candidate.trainingMinutes || 180;
                camps.push(camp);
                bookedCount++;
                return;
            }
            const dow = candidate.category === 'friendly' ? 5 : 3;
            const dayISO = campAddDays(getBreakWeekStartISO(brk, w.week), dow);
            if (dayISO <= (GameState.meta.currentDate || '')) return;
            if (candidate.category === 'event' && getCampForDate(dayISO)) return;
            if (club.budget >= (candidate.cost || 0)) {
                if (candidate.cost > 0) bookMoney('preseason', -candidate.cost);
                w.booking = { ...candidate, dow };
                if (candidate.category === 'friendly') Object.assign(w.booking, { venue: getCampForDate(dayISO) ? 'camp' : 'home', live: true, played: false });
                bookedCount++;
            }
        }
    });
    UI.bookingDialogState = null;
    saveGame();
    renderHeader();
    setStatus(`⚡ ${bookedCount} Termine automatisch geplant!`);
    renderView('calendar');
}

// Eine Woche der aktuellen Pause (Vorbereitung ODER Winterpause) durchführen
function advanceBreakWeek() {
    if (GameState.meta.phase==='preseason' && (GameState.meta.preseasonWeek||1)===1 &&
        GameState.career?.dismissal?.clubId===GameState.activeClubId && !careerSwitchBlockReason() && getCareerContractOffers().length) {
        alert('Dein Vertrag wurde nicht regulär verlängert. Wähle in der Trainerbörse einen neuen Verein. Deine Karriere wird fortgesetzt.');
        UI.trainerSubTab='market';switchToView('trainer');return;
    }
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const brk = getActiveBreak();
    ensurePlayerStatsInitialized();
    ensureValidSquadAssignment();
    const curWeekNum = brk.curWeek;
    const weekObj = brk.data.weeks.find(w => w.week === curWeekNum);
    // v1.30: Ein gebuchtes Testspiel dieser Woche wird zuerst LIVE gespielt (wie ein Pflichtspiel im Ticker).
    // Danach schließt ein weiterer Klick auf WEITER die Woche ab.
    if (weekObj && !weekObj.completed && weekObj.booking && weekObj.booking.category === 'friendly'
        && !weekObj.booking.played && weekObj.booking.live !== false && !liveMatchState) {
        if (startBreakFriendlyLive(brk, weekObj)) return;
    }
    const campsThisWeek = getCampsInWeek(brk, curWeekNum);
    const squad = getClubPlayers();
    const breakName = brk.key === 'winter' ? 'WINTERPAUSE' : 'VORBEREITUNG';
    let reportTitle = `WOCHE ${curWeekNum} / ${brk.total} ABGESCHLOSSEN`;
    const details = [];
    let netFinance = 0;

    if (weekObj && weekObj.booking) {
        const b = weekObj.booking;
        if (b.category === 'friendly' && b.played && b.result) {
            const r = b.result;
            netFinance = r.rev || 0;
            reportTitle = `⚽ TESTSPIEL: ${club.name} ${r.gf}:${r.ga} ${r.oppName}`;
            details.push(r.scorers && r.scorers.length ? `Torschützen: ${r.scorers.join(', ')}` : 'Keine eigenen Tore im Testspiel');
            if (r.rev > 0) details.push(`Zuschauer- & Antrittserlös: +${formatMoneyShort(r.rev)}`);
            details.push(`Live gespielt • ${r.subs || 0} Wechsel • Motivation der Spieler mit Einsatz ${r.motDelta >= 0 ? '+' : ''}${r.motDelta}%`);
            if (r.injuries && r.injuries.length) details.push(`🚑 Verletzt: ${r.injuries.join(', ')}`);
            weekObj.summary = `✅ ${r.gf}:${r.ga} vs. ${r.oppName}${r.rev > 0 ? ` (+${formatMoneyShort(r.rev)})` : ''}`;
        } else if (b.category === 'friendly') {
            const myStr = calculateClubMatchStrength(club.id, true);
            const oppStr = b.oppStrength || 6.0;
            const rt = getGoalRates(myStr - oppStr + gaussRandom() * 0.38);
            const myGoals = poissonSample(rt.lh * 1.07);
            const oppGoals = poissonSample(rt.la * 0.96);
            const goalLines = [];
            for (let g = 0; g < myGoals; g++) {
                const sc = pickScorerForClub(club.id);
                const min = 5 + Math.floor(Math.random() * 84);
                if (sc) goalLines.push(`⚽ ${min}' ${sc.name}`);
            }
            const winBonusMot = myGoals > oppGoals ? 4 : (myGoals === oppGoals ? 1 : -2);
            const totalMotDelta = (b.motivationDelta || 6) + winBonusMot;
            const lineupSet = new Set(GameState.tactics.lineup.filter(Boolean));
            const benchSet = new Set(getActiveBench().filter(Boolean));
            squad.forEach(p => {
                if (lineupSet.has(p.id)) {
                    p.seasonMinutes = (p.seasonMinutes || 0) + 90;
                    p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + (b.devBonus || 0.06));
                    adjustPlayerMotivation(p, totalMotDelta);
                } else if (benchSet.has(p.id)) {
                    p.seasonMinutes = (p.seasonMinutes || 0) + 35;
                    p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + (b.devBonus || 0.06) * 0.6);
                    adjustPlayerMotivation(p, Math.round(totalMotDelta * 0.7));
                } else {
                    adjustPlayerMotivation(p, 2);
                }
            });
            const rev = friendlyRevenue(b);
            bookMoney('preseason', rev);
            netFinance = rev - (b.cost || 0);
            b.played = true;
            b.result = { gf: myGoals, ga: oppGoals, oppName: b.oppName, rev, scorers: goalLines, motDelta: totalMotDelta, injuries: [], subs: 0 };
            const campF = getCampForDate(getBreakFriendlyDateISO(brk, curWeekNum, b));
            if (campF) campF.stats.friendlies.push(`${myGoals}:${oppGoals} vs. ${b.oppName}`);
            reportTitle = `⚽ TESTSPIEL: ${club.name} ${myGoals}:${oppGoals} ${b.oppName}`;
            details.push(goalLines.length > 0 ? `Torschützen: ${goalLines.join(', ')}` : 'Keine eigenen Tore im Testspiel');
            if (rev > 0) details.push(`Zuschauer- & Antrittserlös: +${formatMoneyShort(rev)}`);
            details.push(`Spielpraxis (+90 Min Startelf / +35 Min Bank) & Motivation (${totalMotDelta >= 0 ? '+' : ''}${totalMotDelta}%)`);
            weekObj.summary = `✅ ${myGoals}:${oppGoals} vs. ${b.oppName}${rev > 0 ? ` (+${formatMoneyShort(rev)})` : ''}`;
        } else if (b.category === 'camp') {
            let u26Boosted = 0;
            squad.forEach(p => {
                p.seasonMinutes = (p.seasonMinutes || 0) + (b.trainingMinutes || 180);
                p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + (b.devBonus || 0.12));
                adjustPlayerMotivation(p, b.motivationDelta || 10);
                if (b.u26Boost && (p.age || 25) <= 25 && p.rating < 9.5) {
                    setBaseRating(p, getBaseRating(p) + 0.1);
                    u26Boosted++;
                }
            });
            netFinance = -(b.cost || 0);
            reportTitle = `${b.icon} ${b.title.toUpperCase()} ABSOLVIERT`;
            details.push(`Team-Motivation im gesamten Kader um +${b.motivationDelta}% gestiegen!`);
            details.push(`Trainings-Entwicklungsbonus (+${b.devBonus.toFixed(2)}) & +${b.trainingMinutes} Trainingsminuten gesammelt.`);
            if (u26Boosted > 0) details.push(`🌟 Elite-Effekt: ${u26Boosted} U26-Spieler haben sofort +0,1 Stärke zugelegt!`);
            weekObj.summary = `✅ ${b.title} (+${b.motivationDelta}% Mot.)`;
        } else if (b.category === 'event') {
            squad.forEach(p => adjustPlayerMotivation(p, b.motivationDelta || 8));
            if (b.fanMood) changeFanMood(b.fanMood, b.title);
            markFanEventHeld();
            if (b.fanBonus && GameState.preseason) {
                GameState.preseason.fanBonus = Math.min(0.18, (GameState.preseason.fanBonus || 0) + b.fanBonus);
            }
            if (b.sponsorMultAdd) {
                GameState.preseason.sponsorBonusMult = (GameState.preseason.sponsorBonusMult || 1.0) + b.sponsorMultAdd;
                ['offersMain', 'offersBoards'].forEach(key => {
                    if (Array.isArray(GameState.sponsors[key])) {
                        GameState.sponsors[key] = GameState.sponsors[key].map(o => ({
                            ...o,
                            signOnBonus: Math.round((o.signOnBonus * (1 + b.sponsorMultAdd)) / 5000) * 5000,
                            perMatch: Math.round((o.perMatch * (1 + b.sponsorMultAdd)) / 5000) * 5000,
                            winBonus: Math.round((o.winBonus * (1 + b.sponsorMultAdd)) / 5000) * 5000
                        }));
                    }
                });
            }
            if (b.revenue > 0) bookMoney('preseason', b.revenue);
            if (b.youthScout) ensureYouthPool(true);
            netFinance = (b.revenue || 0) - (b.cost || 0);
            reportTitle = `${b.icon} ${b.title.toUpperCase()}`;
            details.push(`Kader-Motivation um +${b.motivationDelta}% gesteigert!`);
            if (b.fanBonus) details.push(`Stadion-Auslastung dauerhaft um +${Math.round(b.fanBonus * 100)}% gestiegen.`);
            if (b.fanMood) details.push(`Fan-Stimmung +${b.fanMood} (jetzt ${Math.round(getFanMood())}%).`);
            if (b.sponsorMultAdd) details.push(`Alle Sponsoren-Angebote um +${Math.round(b.sponsorMultAdd * 100)}% aufgewertet!`);
            if (b.revenue > 0) details.push(`Event-Einnahmen verbucht: +${formatMoneyShort(b.revenue)}`);
            if (b.youthScout) details.push(`🌱 Neue Top-Jugendtalente im Nachwuchs-Camp entdeckt!`);
            weekObj.summary = `✅ ${b.title}`;
        }
    } else if (campsThisWeek.length) {
        const c = campsThisWeek[0];
        reportTitle = `${c.icon} TRAININGSLAGER: ${c.title.toUpperCase()}`;
        if (weekObj) weekObj.summary = `✅ ${c.icon} Trainingslager (${CAMP_FOCUS[c.focus].label})`;
    } else {
        squad.forEach(p => {
            p.seasonMinutes = (p.seasonMinutes || 0) + 90;
            p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + 0.03);
            adjustPlayerMotivation(p, 3);
        });
        reportTitle = `🏃 STANDARD-TRAININGSWOCHE (WOCHE ${curWeekNum})`;
        details.push(`Grundlagen-Training absolviert: +3% Motivation & +90 Trainingsminuten für alle Spieler.`);
        if (weekObj) weekObj.summary = `✅ Standard-Training (+3% Mot.)`;
    }
    if (weekObj) weekObj.completed = true;
    recoverFitnessBreakWeek();
    healInjuriesOneStep();
    generateRoutineEvents();
    // Transferfenster: KI-Vereine kaufen ein (Sommer stärker als Winter)
runAiTransferRound(brk.key === 'winter' ? 'winter' : 'summer', brk.key === 'winter' ? 0.15 : 0.35);
    processTransferListOffers();
    GameState.meta.tick = (GameState.meta.tick || 0) + 1;

    const nextWeek = curWeekNum + 1;
    let seasonStartedMsg = "";
    if (brk.key === 'preseason') {
        if (nextWeek > 4) {
            GameState.meta.phase = "season";
            GameState.meta.preseasonWeek = 4;
            GameState.meta.matchday = 1;
            UI.calendarSubTab = 'season_cal';
            UI.preseasonCollapsedInSeason = true;
            seasonStartedMsg = "🚨 SAISONSTART! Die Vorbereitung ist beendet – freie Sponsorenplätze und Stab-Stellen kannst du auch in der Saison besetzen. Als Nächstes folgt Spieltag 1!";
            addInbox('🚨', 'Saisonstart', `Die Vorbereitung ist abgeschlossen. Spieltag 1 steigt am ${formatGameDate(getMatchdayDate(club.leagueId, 1), true)}. Prüfe vorher deine Aufstellung!`, 'calendar');
        } else {
            GameState.meta.preseasonWeek = nextWeek;
        }
    } else {
        if (nextWeek > brk.total) {
            GameState.meta.phase = "season";
            GameState.winterBreak.done = true;
            GameState.winterBreak.currentWeek = brk.total;
            UI.calendarSubTab = 'season_cal';
            seasonStartedMsg = "🚨 RÜCKRUNDENSTART! Die Winterpause ist vorbei – weiter mit dem nächsten Spieltag.";
            addInbox('🚨', 'Rückrundenstart', `Die Winterpause ist vorbei. Spieltag ${GameState.meta.matchday} steigt am ${formatGameDate(getMatchdayDate(club.leagueId, GameState.meta.matchday), true)}.`, 'calendar');
        } else {
            GameState.winterBreak.currentWeek = nextWeek;
        }
    }

    GameState.lastBreakReport = {
        breakKey: brk.key,
        week: curWeekNum,
        title: reportTitle,
        details,
        netFinance,
        seasonStartedMsg,
        showUntilMd: GameState.meta.matchday
    };
    syncGameClock();
    // v1.30: Fortschritt/Abschluss der Trainingslager dieser Woche (Training läuft taggenau in syncGameClock)
    campsThisWeek.forEach(c => {
        if (c.status === 'done' && c.report && !c.reportShown) {
            c.reportShown = true;
            GameState.lastBreakReport.details.push(`🏁 ABSCHLUSSBERICHT „${c.title}“:`, ...c.report);
        } else if (c.status === 'running') {
            GameState.lastBreakReport.details.push(`${c.icon} Trainingslager läuft: Tag ${c.stats.daysDone}/${c.days} • ${CAMP_FOCUS[c.focus].label} • ${CAMP_INTENSITY[c.intensity].label} • Fitness jetzt ${getTeamFreshness()}%`);
        }
    });
    autosaveAfterRound(`${breakName === 'WINTERPAUSE' ? 'Winterpause' : 'Vorbereitung'} Woche ${curWeekNum}`);
    renderHeader();
    if (GameState.meta.phase === 'season') {
        setStatus(seasonStartedMsg ? seasonStartedMsg.replace('🚨 ', '').split('!')[0] + '!' : 'Weiter geht es!');
    } else {
        setStatus(`${breakName}: Woche ${curWeekNum} beendet – jetzt Woche ${nextWeek}/${brk.total} • 💾 gespeichert`);
    }
    switchToView('calendar');
}

// ==========================================
// KALENDER-ANSICHT
// ==========================================
function buildBreakWeeksHtml(brk, isActive) {
    const catLabel = { friendly: 'TESTSPIEL', camp: 'TRAININGSLAGER', event: 'EVENT' };
    const title = brk.key === 'winter'
        ? `❄️ TERMINPLAN WINTERPAUSE (${GameState.meta.season})`
        : `🗓️ TERMINPLAN SAISONVORBEREITUNG (${GameState.meta.season})`;
    const weekDate = (w) => getBreakWeekStartISO(brk, w);
    const camps = ensureBreakCamps(brk.data, brk.key).filter(c => c.status !== 'cancelled');
    const statusLbl = { booked: 'GEBUCHT', running: 'LÄUFT', done: 'BEENDET' };
    // v1.30: Trainingslager als eigener Block (mehrtägig, über Wochengrenzen hinweg)
    const campsHtml = `
        <div class="camp-block">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                <strong style="font-size:0.76rem;">🏔️ TRAININGSLAGER</strong>
                ${isActive ? `<button type="button" class="bmh-btn small-btn btn-open-booking" data-week="${brk.curWeek}" data-cat="camp" style="background:#2b6cb0; color:#fff;">＋ LAGER PLANEN</button>` : ''}
            </div>
            ${camps.length === 0 ? `<p style="font-size:0.66rem; color:#555;">Noch kein Trainingslager geplant. Dauer 3–21 Tage, mit Schwerpunkt und Intensität – Testspiele im Lager sind möglich.</p>` : camps.map(c => `
                <div class="camp-card ${c.status}">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
                        <div style="min-width:0;">
                            <strong>${c.icon} ${escHtml(c.title)}</strong>
                            <span class="cal-badge camp" style="margin-left:4px;">${statusLbl[c.status] || ''}</span><br>
                            <span style="font-size:0.64rem;">📅 ${formatGameDate(c.startISO, true)} – ${formatGameDate(c.endISO, true)} • <strong>${c.days} Tage</strong></span><br>
                            <span style="font-size:0.64rem;">${CAMP_FOCUS[c.focus].icon} ${CAMP_FOCUS[c.focus].label} • Intensität ${CAMP_INTENSITY[c.intensity].label} • ${formatMoneyShort(c.cost || 0)}${c.status !== 'booked' ? ` • Tag ${Math.min(c.days, c.stats.daysDone || 0)}/${c.days}` : ''}</span>
                        </div>
                        ${isActive && c.status === 'booked' ? `<button type="button" class="bmh-btn danger small-btn btn-cancel-camp" data-cid="${c.id}" style="padding:3px 6px;" title="Stornieren (Kosten werden erstattet)">✕</button>` : ''}
                    </div>
                    ${c.status === 'done' && c.report ? `<details style="margin-top:3px;"><summary style="font-size:0.64rem; cursor:pointer;">📋 Abschlussbericht</summary><div style="font-size:0.62rem; line-height:1.35;">${c.report.map(l => escHtml(l)).join('<br>')}</div></details>` : ''}
                </div>`).join('')}
        </div>`;
    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.84rem; color:var(--ic-green); margin-bottom:6px;">${title}</h3>
            ${campsHtml}
            ${brk.data.weeks.map(w => {
                const isCurrent = isActive && w.week === brk.curWeek && !w.completed;
                const isBooked = Boolean(w.booking);
                const cardCls = w.completed ? 'done-week' : (isCurrent ? 'current-week' : (isBooked ? 'booked-week' : ''));
                const b = w.booking;
                const wCamps = getCampsInWeek(brk, w.week);
                const campLine = wCamps.length ? `<p style="font-size:0.64rem; color:#2b6cb0; font-weight:bold; margin:2px 0;">🏔️ ${wCamps.map(c => `${escHtml(c.title)} (${formatGameDate(c.startISO)} – ${formatGameDate(c.endISO)})`).join(' • ')}</p>` : '';
                const venueTxt = b && b.category === 'friendly' ? (b.venue === 'camp' ? ' • im Trainingslager' : (b.venue === 'away' ? ' • auswärts' : ' • Heimspiel')) : '';
                return `
                    <div class="calendar-week-card ${cardCls}">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:4px;">
                            <strong>${w.label}<br><span style="font-size:0.62rem; font-weight:normal;">ab ${formatGameDate(weekDate(w.week), true)}</span></strong>
                            ${w.completed
                                ? '<span class="cal-badge friendly">ERLEDIGT</span>'
                                : (isCurrent ? '<span class="cal-badge event">AKTUELL</span>' : '<span class="cal-badge open">GEPLANT</span>')}
                        </div>
                        ${campLine}
                        ${w.completed ? `
                            <p style="font-size:0.72rem; color:var(--ic-green);">${w.summary || '✅ Abgeschlossen'}</p>
                        ` : isBooked ? `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px;">
                                <div>
                                    <span class="cal-badge ${b.category}">${catLabel[b.category]}</span>
                                    <strong style="margin-left:4px;">${b.icon} ${b.title}</strong>
                                    <span style="display:block; font-size:0.62rem; color:var(--ic-green); font-weight:bold;">📅 ${breakBookingDateLabel(brk, w.week, b.dow)}${venueTxt}${b.category === 'friendly' ? (b.played ? ` • ✅ ${b.result ? b.result.gf + ':' + b.result.ga : 'gespielt'}` : (b.live === false ? ' • ⏩ nur Ergebnis' : ' • 🔴 LIVE im Ticker')) : ''}</span>
                                    <p style="font-size:0.66rem; color:#333; margin-top:2px;">${b.desc}</p>
                                </div>
                                ${isActive && !b.played ? `<button type="button" class="bmh-btn danger small-btn btn-cancel-booking" data-week="${w.week}" style="padding:3px 6px;">✕</button>` : ''}
                            </div>
                        ` : `
                            <p style="font-size:0.68rem; color:#555; margin-bottom:6px;">${wCamps.length ? 'Lagertraining nach Plan. Ein Testspiel im Lager ist möglich.' : 'Kein Sondertermin gebucht (Standard-Training).'}</p>
                            ${isActive ? `
                                <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:4px;">
                                    <button type="button" class="bmh-btn primary small-btn btn-open-booking" data-week="${w.week}" data-cat="friendly">⚽ TESTSPIEL</button>
                                    ${brk.allowedCats.includes('event') ? `<button type="button" class="bmh-btn gold-btn small-btn btn-open-booking" data-week="${w.week}" data-cat="event">🎪 EVENT</button>` : ''}
                                </div>
                            ` : ''}
                        `}
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Spielbericht für den Kalender: archivierter Bericht oder Kurzbericht aus den Spieldaten
function getCalendarReport(key, match, label, date, mode) {
    const saved = (GameState.matchReports || []).find(r => r.key === key);
    if (saved) return saved;
    if (!match || match.homeGoals === null || match.homeGoals === undefined) return null;
    const uid = GameState.activeClubId;
    return {
        key, mode, label, date, matchday: match.md || '',
        match: {
            homeName: getAnyClubName(match.homeId), awayName: getAnyClubName(match.awayId),
            homeGoals: match.homeGoals, awayGoals: match.awayGoals,
            et: Boolean(match.et), pens: match.pens || null,
            events: match.events || [], isHome: match.homeId === uid, neutral: Boolean(match.neutral), weather: match.weather
        },
        highlights: [], stats: null
    };
}

function calendarReportRow(key, report) {
    if (UI.calendarOpenReportKey !== key || !report) return '';
    return `<div class="cal-report">${buildLastMatchReportHtml(report, 'btn-close-cal-report')}</div>`;
}

// Heim-/Auswärts-Kennzeichnung im Kalender
function venueBadgeHtml(isHome) {
    if (isHome === null || isHome === undefined) return '<span class="venue-badge neutral" title="Neutraler Ort">NEUTRAL</span>';
    return isHome
        ? '<span class="venue-badge home" title="Heimspiel">🏟️ HEIM</span>'
        : '<span class="venue-badge away" title="Auswärtsspiel">🚌 AUSW.</span>';
}

function buildSeasonCalendarHtml(club, isPreseason) {
    const uid = club.id;
    const userSched = GameState.schedule[club.leagueId];
    const mds = userSched ? userSched.matchdays : [];
    const half = getFirstHalfLastMatchday(club.leagueId);
    const wbWeeks = getWinterBreakWeeks(club.leagueId);
    const curWeek = GameState.meta.preseasonWeek || 1;
    const nextEv = getNextUserEvent();
    const nextDate = nextEv ? nextEv.date : null;

    const preseasonWeeksRows = GameState.preseason.weeks.map(w => `
        <div class="fixture-row ${isPreseason && w.week === curWeek ? 'user-match' : ''}">
            <span style="width:24%; font-weight:bold;">Woche ${w.week}</span>
            <span style="flex:1;">${w.booking ? `${w.booking.icon} ${w.booking.title}` : (ensureBreakCamps(GameState.preseason, 'preseason').some(c => c.status !== 'cancelled' && !(c.endISO < getPreseasonWeekDate(w.week) || c.startISO > campAddDays(getPreseasonWeekDate(w.week), 6))) ? '🏔️ Trainingslager' : '🏃 Standard-Training')}</span>
            <span style="font-size:0.64rem; color:var(--ic-green);">${w.completed ? '✅' : '⏳'}</span>
        </div>
    `).join('');
    const preseasonSectionHtml = isPreseason ? `
        <p style="font-size:0.68rem; color:#444; margin-bottom:6px;"><strong>JULI/AUGUST: SAISONVORBEREITUNG & SPONSORENFENSTER</strong></p>
        ${preseasonWeeksRows}
    ` : `
        <div id="btn-toggle-preseason-collapse" style="display:flex; justify-content:space-between; align-items:center; background:var(--ib-light); border:1px solid var(--panel-shadow); padding:5px 7px; margin-bottom:6px; cursor:pointer; font-size:0.68rem;">
            <span><strong>${UI.preseasonCollapsedInSeason ? '▸' : '▾'} 🗓️ Saisonvorbereitung abgeschlossen (4/4 Wochen)</strong></span>
            <span style="color:var(--ic-green); font-weight:bold;">${UI.preseasonCollapsedInSeason ? 'Einblenden' : 'Einklappen'}</span>
        </div>
        ${UI.preseasonCollapsedInSeason ? '' : `<div style="margin-bottom:8px;">${preseasonWeeksRows}</div>`}
    `;

    // Alle Termine sammeln (Liga, Nachholspiele, Pokal & Europapokal) und nach Datum sortieren
    const rows = [];
    const userCatchUps = (GameState.catchUps || []).filter(c => isUserCatchUp(c));
    mds.forEach(md => {
        const idx = md.matches.findIndex(m => m.homeId === uid || m.awayId === uid);
        if (idx === -1) {
            rows.push({ date: md.date, order: 1, html: `<div class="fixture-row"><span style="width:18%; font-weight:bold;">ST ${md.matchday}</span><span style="flex:1; color:#666;">${formatGameDate(md.date)} • spielfrei</span></div>` });
        } else {
            const myMatch = md.matches[idx];
            const isHome = myMatch.homeId === uid;
            const oppName = getAnyClubName(isHome ? myMatch.awayId : myMatch.homeId);
            const isNext = nextDate === md.date && nextEv.type === 'league';
            let resText = (myMatch.homeGoals !== null && myMatch.awayGoals !== null) ? `${myMatch.homeGoals}:${myMatch.awayGoals}` : 'offen';
            let extra = "";
            if (myMatch.postponed) {
                const cu = userCatchUps.find(c => c.md === md.matchday && c.idx === idx);
                resText = 'ABG.';
                extra = `<div style="font-size:0.60rem; color:#a82424;">${getWeather(myMatch.weather).icon} Abgesagt (${getWeather(myMatch.weather).label}) • Nachholtermin ${cu ? formatGameDate(cu.date) : 'offen'}</div>`;
            } else if (myMatch.wasPostponed) {
                extra = `<div style="font-size:0.60rem; color:var(--ic-green);">📅 Nachgeholt</div>`;
            }
            const wIcon = myMatch.weather && !myMatch.postponed ? getWeather(myMatch.weather).icon : '';
            const rKey = `L:${club.leagueId}:${md.matchday}:${idx}`;
            const played = myMatch.homeGoals !== null && myMatch.homeGoals !== undefined;
            const report = played ? getCalendarReport(rKey, { ...myMatch, md: md.matchday }, `${md.matchday}. Spieltag`, md.date, myMatch.wasPostponed ? 'catchup' : 'league') : null;
            rows.push({ date: md.date, order: 1, html: `
                <div class="fixture-row ${isNext ? 'user-match' : ''} ${report ? 'cal-clickable' : ''} ${UI.calendarOpenReportKey === rKey ? 'cal-open' : ''}" ${report ? `data-rkey="${rKey}" role="button" tabindex="0"` : ''} style="flex-wrap:wrap;">
                    <span style="width:18%; font-weight:bold;">ST ${md.matchday}</span>
                    <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                        <span style="font-size:0.62rem; color:#444;">${formatGameDate(md.date)}</span> ${venueBadgeHtml(isHome)} ${oppName}
                    </span>
                    <span style="font-size:0.7rem; width:16px; text-align:center;">${wIcon}</span>
                    <span class="fixture-score ${myMatch.homeGoals === null ? 'unplayed' : ''}">${resText}</span>
                    ${extra ? `<div style="width:100%;">${extra}</div>` : ''}
                </div>
                ${calendarReportRow(rKey, report)}
            ` });
        }
        if (md.matchday === half) {
            const wDate = toISODate(addDaysDate(fromISODate(md.date), 1));
            if (wbWeeks > 0) {
                const wb = GameState.winterBreak && GameState.winterBreak.season === GameState.meta.season ? GameState.winterBreak : null;
                rows.push({ date: wDate, order: 2, html: `
                    <div class="fixture-row" style="background:#dbe4ff; font-weight:bold; flex-wrap:wrap;">
                        <span style="flex:1;">❄️ WINTERPAUSE (${wbWeeks} ${wbWeeks === 1 ? 'Woche' : 'Wochen'})</span>
                        <span style="font-size:0.64rem;">${wb ? (wb.done ? '✅' : '⏳') : ''}</span>
                        ${wb ? `<div style="width:100%; font-size:0.62rem; font-weight:normal;">${wb.weeks.map(w => `W${w.week}: ${w.booking ? w.booking.icon + ' ' + w.booking.title : '🏃 Training'}`).join(' • ')}</div>` : ''}
                    </div>
                ` });
            } else {
                rows.push({ date: wDate, order: 2, html: `<div class="fixture-row" style="background:#fff3bf; font-size:0.66rem;"><span>🎄 Keine Winterpause in ${COUNTRY_LABELS[getLeagueCountry(club.leagueId)] || 'diesem Land'} – Spielbetrieb läuft durch</span></div>` });
            }
        }
    });
    userCatchUps.forEach(cu => {
        const isHome = cu.homeId === uid;
        rows.push({ date: cu.date, order: 0, html: `
            <div class="fixture-row ${nextEv && nextEv.type === 'catchup' && nextEv.ref === cu ? 'user-match' : ''}" style="background:#fff9db;">
                <span style="width:18%; font-weight:bold;">📅 NH</span>
                <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><span style="font-size:0.62rem; color:#444;">${formatGameDate(cu.date)}</span> ${venueBadgeHtml(isHome)} ${getAnyClubName(isHome ? cu.awayId : cu.homeId)} (ST ${cu.md})</span>
                <span class="fixture-score unplayed">offen</span>
            </div>
        ` });
    });
    getUserCupCalendarEntries().forEach(e => {
        const m = e.match;
        const rKey = m ? `C:${e.comp.id}:${e.comp.rounds.indexOf(e.round)}:${e.round.matches.indexOf(m)}` : null;
        const report = m && m.played ? getCalendarReport(rKey, m, `${e.comp.name} – ${e.round.name}`, e.date, 'cup') : null;
        const isNext = nextEv && nextEv.type === 'cup' && nextEv.compId === e.comp.id && nextEv.date === e.date;
        const res = m ? formatCupScore(m) : 'offen';
        const shortRound = e.round.name.replace(' (Hinspiel)', ' (H)').replace(' (Rückspiel)', ' (R)');
        rows.push({ date: e.date, order: 0, html: `
            <div class="fixture-row ${isNext ? 'user-match' : ''} ${report ? 'cal-clickable' : ''} ${UI.calendarOpenReportKey === rKey ? 'cal-open' : ''}" ${report ? `data-rkey="${rKey}" role="button" tabindex="0"` : ''} style="background:#f3f0ff; flex-wrap:wrap;">
                <span style="width:18%; font-weight:bold;">${e.comp.icon} ${e.comp.short}</span>
                <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <span style="font-size:0.62rem; color:#444;">${formatGameDate(e.date)}</span> ${venueBadgeHtml(e.isHome)} ${e.opp || '<em>Auslosung folgt</em>'}
                </span>
                <span class="fixture-score ${!m || !m.played ? 'unplayed' : ''}" style="min-width:44px;">${res}</span>
                <div style="width:100%; font-size:0.58rem; color:#5f3dc4;">${shortRound}</div>
            </div>
            ${calendarReportRow(rKey, report)}
        ` });
    });
    rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

    return `
        <div class="bmh-box" style="padding:8px;">
            <h3 style="font-size:0.84rem; color:var(--ic-green); margin-bottom:6px;">📅 SAISONKALENDER (${GameState.meta.season})</h3>
            ${GameState.meta.harshWinter ? `<p style="font-size:0.64rem; color:#1c4f8a; margin-bottom:4px;">🌨️ Wetterdienst: Für diesen Winter wird ein strenger Winter erwartet – Spielabsagen sind wahrscheinlicher.</p>` : ''}
            <p style="font-size:0.60rem; color:#444; margin-bottom:4px;">${venueBadgeHtml(true)} Heimspiel • ${venueBadgeHtml(false)} Auswärtsspiel<br>📅 Nachholspiel • 🏆 Pokal • ⭐ CL • 🟠 EL • 🟢 ECL • <strong>Gespielte Partien antippen = Spielbericht</strong></p>
            ${preseasonSectionHtml}
            <p style="font-size:0.68rem; color:#444; margin:4px 0 4px 0;"><strong>PFLICHTSPIELE</strong></p>
            ${(() => {
                // v1.29: Vergangenes eingeklappt, von den kommenden Terminen zuerst nur die nächsten 3
                const today = GameState.meta.currentDate || getCurrentGameDate();
                const past = rows.filter(r => r.date < today);
                const next = rows.filter(r => r.date >= today);
                const shownNext = UI.calShowAll ? next : next.slice(0, 3);
                return `${past.length ? `<button type="button" class="cal-fold" id="btn-cal-past">${UI.calShowPast ? '▾' : '▸'} Vergangene Termine (${past.length})</button>${UI.calShowPast ? past.map(r => r.html).join('') : ''}` : ''}
                    ${shownNext.map(r => r.html).join('') || '<p style="font-size:0.7rem;">Keine weiteren Termine.</p>'}
                    ${next.length > 3 ? `<button type="button" class="cal-fold" id="btn-cal-all">${UI.calShowAll ? '▴ Weniger anzeigen' : `▾ Alle kommenden Termine (${next.length})`}</button>` : ''}`;
            })()}
        </div>
    `;
}

function renderCalendarView(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    ensurePreseasonInitialized(false);
    ensureAllSchedulesInitialized(false);
    ensureCompetitionsInitialized();
    const phase = GameState.meta.phase;
    const isPreseason = phase === 'preseason';
    const isWinter = phase === 'winter' && GameState.winterBreak;
    const isBreak = isPreseason || isWinter;
    const brk = isBreak ? getActiveBreak() : null;
    if (!isBreak && UI.calendarSubTab === 'preseason') UI.calendarSubTab = 'season_cal';

    let weekReportHtml = "";
    const rep = GameState.lastBreakReport;
    if (rep && (isBreak || (rep.showUntilMd || 0) >= GameState.meta.matchday)) {
        weekReportHtml = `
            <div class="match-report-card">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="color:var(--ic-gold); font-weight:bold;">📋 BERICHT ${rep.breakKey === 'winter' ? 'WINTERPAUSE' : 'VORBEREITUNG'} W${rep.week}</span>
                    <span style="font-size:0.68rem; color:${rep.netFinance >= 0 ? 'var(--ic-lime)' : '#ff8787'};">${rep.netFinance >= 0 ? '+' : ''}${formatMoneyShort(rep.netFinance)}</span>
                </div>
                <p style="font-weight:bold; margin:4px 0; font-size:0.8rem;">${rep.title}</p>
                <div class="match-events-list">${rep.details.map(d => `• ${d}`).join('<br>')}</div>
                ${rep.seasonStartedMsg ? `<p style="margin-top:6px; color:var(--ic-gold); font-weight:bold;">${rep.seasonStartedMsg}</p>` : ''}
            </div>
        `;
    }

    let devReportHtml = "";
    if (GameState.lastSeasonDevelopmentReport) {
        const dev = GameState.lastSeasonDevelopmentReport;
        devReportHtml = `
            <div class="bmh-box" style="background:var(--ib-dark1); color:#f4f4f4; border-color:var(--ibd-gold);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <strong style="color:var(--ic-gold); font-size:0.82rem;">📊 STÄRKEENTWICKLUNG (${dev.finishedSeason} → ${dev.nextSeason})</strong>
                    <button id="btn-hide-dev-report" type="button" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button>
                </div>
                <p style="font-size:0.7rem; color:var(--ic-mint); margin-bottom:6px;">
                    Abschlussplatz: <strong>${dev.rank}. Platz</strong> • TV-Gelder Saison: <strong>+${formatMoneyShort(dev.tvPrize)}</strong>${dev.promoRelMsg}
                </p>
                <div style="max-height:210px; overflow-y:auto; background:var(--ib-light); color:#111; padding:4px; border:1px solid var(--ibd-green2);">
                    <table class="bmh-table">
                        <thead><tr><th style="width:11%;">POS</th><th style="width:35%;">SPIELER</th><th style="width:20%;">STÄRKE</th><th style="width:34%;">FAKTOREN</th></tr></thead>
                        <tbody>
                            ${dev.players.map(pl => {
                                const cls = pl.delta > 0 ? 'dev-delta-pos' : (pl.delta < 0 ? 'dev-delta-neg' : 'dev-delta-zero');
                                const sign = pl.delta > 0 ? `+${pl.delta.toFixed(1)}` : pl.delta.toFixed(1);
                                const topReason = pl.reasons.length > 0 ? pl.reasons[0] : `${pl.apps} Sp. / ${pl.motivation}% Mot.`;
                                return `
                                <tr>
                                    <td><strong>${pl.pos}</strong></td>
                                    <td title="${pl.name} (${pl.ageAfter} J.)"><strong>${pl.name}</strong> (${pl.ageAfter})</td>
                                    <td>${pl.oldRating.toFixed(1)}→<strong>${pl.newRating.toFixed(1)}</strong> <span class="${cls}">(${sign})</span></td>
                                    <td style="font-size:0.62rem;" title="${pl.reasons.join(' | ')}">${topReason}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    let bookingModalHtml = "";
    if (isBreak && UI.bookingDialogState) {
        const { week, category } = UI.bookingDialogState;
        let options;
        let dialogTitle;
        if (category === 'friendly') {
            options = getFriendlyOptionsForClub(Boolean(isWinter));
            dialogTitle = `⚽ TESTSPIEL BUCHEN (WOCHE ${week})`;
        } else if (category === 'camp') {
            options = isWinter ? WINTER_CAMPS : TRAINING_CAMPS;
            dialogTitle = `${isWinter ? '🌴 WINTER-' : '🏔️ '}TRAININGSLAGER BUCHEN (WOCHE ${week})`;
        } else {
            options = isWinter ? WINTER_EVENTS : CLUB_EVENTS;
            dialogTitle = `🎪 ${isWinter ? 'WINTER-' : 'VEREINS-'}VERANSTALTUNG BUCHEN (WOCHE ${week})`;
        }
        const ds = UI.bookingDialogState;
        let formHtml;
        if (category === 'camp') {
            // v1.30: Dauer, Beginn, Schwerpunkt & Intensität – Kosten und Ende werden live berechnet
            const today = GameState.meta.currentDate || getBreakWeekStartISO(brk, brk.curWeek);
            if (!ds.campStart) ds.campStart = campAddDays(getBreakWeekStartISO(brk, Math.max(brk.curWeek, week)), 1) > today ? campAddDays(getBreakWeekStartISO(brk, Math.max(brk.curWeek, week)), 1) : campAddDays(today, 1);
            if (!ds.campDays) ds.campDays = 7;
            if (!ds.campFocus) ds.campFocus = 'kondition';
            if (!ds.campIntensity) ds.campIntensity = 'normal';
            const endISO = campAddDays(ds.campStart, ds.campDays - 1);
            const err = validateCampBooking(brk, ds.campStart, ds.campDays);
            formHtml = `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                    <label style="font-size:0.64rem;">⏱️ DAUER<select id="camp-days" class="bmh-select" style="font-size:0.72rem;">${CAMP_DURATIONS.map(d => `<option value="${d}" ${d === ds.campDays ? 'selected' : ''}>${d} Tage</option>`).join('')}</select></label>
                    <label style="font-size:0.64rem;">📅 BEGINN<select id="camp-start" class="bmh-select" style="font-size:0.72rem;">${campDateOptionsHtml(brk, ds.campStart)}</select></label>
                    <label style="font-size:0.64rem;">🎯 SCHWERPUNKT<select id="camp-focus" class="bmh-select" style="font-size:0.72rem;">${Object.keys(CAMP_FOCUS).map(k => `<option value="${k}" ${k === ds.campFocus ? 'selected' : ''}>${CAMP_FOCUS[k].icon} ${CAMP_FOCUS[k].label}</option>`).join('')}</select></label>
                    <label style="font-size:0.64rem;">🔥 INTENSITÄT<select id="camp-int" class="bmh-select" style="font-size:0.72rem;">${Object.keys(CAMP_INTENSITY).map(k => `<option value="${k}" ${k === ds.campIntensity ? 'selected' : ''}>${CAMP_INTENSITY[k].label}</option>`).join('')}</select></label>
                </div>
                <p style="font-size:0.66rem; color:var(--ic-mint); margin-bottom:4px;">📅 ${formatGameDate(ds.campStart, true)} bis ${formatGameDate(endISO, true)} • ${CAMP_INTENSITY[ds.campIntensity].desc}</p>
                ${err ? `<p style="font-size:0.66rem; color:#ff8787; font-weight:bold; margin-bottom:4px;">⚠️ ${escHtml(err)}</p>` : ''}`;
        } else {
            formHtml = `
                <label style="font-size:0.64rem; display:block; margin-bottom:2px;">📅 TAG IN DIESER WOCHE</label>
                <select id="booking-dow" class="bmh-select" style="font-size:0.72rem;">${breakWeekDayOptions(brk, week, ds.dow ?? 3)}</select>
                ${category === 'friendly' ? `
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:4px;">
                        <label style="font-size:0.64rem;">🏟️ SPIELORT<select id="booking-venue" class="bmh-select" style="font-size:0.72rem;">
                            <option value="home" ${ds.venue !== 'away' ? 'selected' : ''}>Heimspiel (voller Erlös)</option>
                            <option value="away" ${ds.venue === 'away' ? 'selected' : ''}>Auswärts (Antrittsgeld)</option></select></label>
                        <label style="font-size:0.64rem;">📺 ABLAUF<select id="booking-live" class="bmh-select" style="font-size:0.72rem;">
                            <option value="1" ${ds.live !== false ? 'selected' : ''}>🔴 Live im Ticker</option>
                            <option value="0" ${ds.live === false ? 'selected' : ''}>⏩ Nur Ergebnis</option></select></label>
                    </div>
                    <p style="font-size:0.62rem; color:var(--ic-mint); margin-top:3px;">Live: Aufstellung, bis zu ${FRIENDLY_MAX_SUBS} Wechsel, Taktik & Ansprachen wie im Pflichtspiel. Liegt der Tag in einem Trainingslager, wird dort gespielt.</p>` : ''}`;
        }
        const costOf = (opt) => category === 'camp' ? Math.round(((opt.cost || 0) * ds.campDays / 7) / 10000) * 10000 : (opt.cost || 0);
        const campErr = category === 'camp' ? validateCampBooking(brk, ds.campStart, ds.campDays) : null;
        bookingModalHtml = `
            <div class="negotiation-box">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <h3 style="margin:0;">${dialogTitle}</h3>
                    <button id="btn-close-booking" type="button" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button>
                </div>
                ${formHtml}
                ${options.map((opt, i) => {
                    const cost = costOf(opt);
                    const canAfford = club.budget >= cost;
                    const priceLabel = cost > 0 ? `Kosten: -${formatMoneyShort(cost)}` : (opt.revenue > 0 ? `Erlös: +${formatMoneyShort(opt.revenue)}` : 'Kostenlos');
                    const disabled = !canAfford || Boolean(campErr);
                    return `
                        <div style="background:var(--ib-dark2); border:1px solid var(--ibd-green2); padding:7px; margin-bottom:6px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                                <strong style="color:var(--ic-gold);">${opt.icon} ${opt.title}</strong>
                                <span style="font-size:0.68rem; color:${cost > 0 ? '#ff8787' : 'var(--ic-lime)'};">${priceLabel}</span>
                            </div>
                            <p style="font-size:0.68rem; color:var(--ic-mint); margin:3px 0;">${opt.desc}${category === 'camp' ? ` <em>(Preis für ${ds.campDays} Tage)</em>` : ''}</p>
                            <button type="button" class="bmh-btn primary small-btn btn-confirm-booking" data-idx="${i}" style="width:100%; margin-top:4px;" ${disabled ? 'disabled' : ''}>
                                ${!canAfford ? '❌ BUDGET REICHT NICHT' : (campErr ? '⚠️ ZEITRAUM PRÜFEN' : (category === 'camp' ? `✅ ${ds.campDays}-TAGE-LAGER BUCHEN` : '✅ TERMIN FÜR WOCHE ' + week + ' FIXIEREN'))}
                            </button>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
        UI.bookingDialogState.currentOptions = options;
    }

    let phaseBannerHtml;
    if (isBreak) {
        const title = brk.key === 'winter' ? `❄️ WINTERPAUSE • WOCHE ${brk.curWeek} / ${brk.total}` : `🗓️ SAISONVORBEREITUNG • WOCHE ${brk.curWeek} / 4`;
        const hint = brk.key === 'winter'
            ? `Buche ein Wintertrainingslager oder Testspiele. Rückrundenstart: ${formatGameDate(getMatchdayDate(club.leagueId, GameState.meta.matchday), true)}.`
            : 'Plane Testspiele, Trainingslager & Events, verhandle Sponsoren und stelle deinen Trainerstab ein!';
        phaseBannerHtml = `
            <div class="open-window-banner">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <div><strong>${title}</strong><br><span style="font-size:0.68rem;">${hint}</span></div>
                    <button id="btn-sim-preseason-week" type="button" class="bmh-btn primary small-btn">WOCHE ${brk.curWeek} ▶</button>
                </div>
                <div style="display:flex; gap:6px; margin-top:6px;">
                    ${brk.key === 'preseason' ? `<button id="btn-goto-sponsors-pre" type="button" class="bmh-btn gold-btn small-btn" style="flex:1;">💼 SPONSOREN (${(!GameState.sponsors.main || !GameState.sponsors.boards) ? 'OFFEN!' : '✅'})</button>
                    <button id="btn-goto-staff-pre" type="button" class="bmh-btn small-btn" style="flex:1;">🧑‍🏫 TRAINERSTAB</button>` : ''}
                    <button id="btn-auto-preseason" type="button" class="bmh-btn small-btn" style="flex:1;">⚡ AUTO-PLANEN</button>
                </div>
            </div>
        `;
    } else {
        phaseBannerHtml = buildNextEventBannerHtml(true);
    }

    // v1.29: Fan-Termine laufen jetzt über die Termine pro Tag (🗓️ DIE NÄCHSTEN 14 TAGE → Tag antippen → 🎉 FANS)
    const tabBodyHtml = (isBreak && UI.calendarSubTab === 'preseason') ? buildBreakWeeksHtml(brk, true) : buildSeasonCalendarHtml(club, isPreseason);

    viewport.innerHTML = `
        <h2 class="section-title">Kalender <span>${formatGameDate(GameState.meta.currentDate || getCurrentGameDate(), true)}</span></h2>
        ${phaseBannerHtml}
        ${buildAgendaCalendarHtml()}
        ${buildIntlCalendarHtml()}
        ${devReportHtml}
        ${weekReportHtml}
        ${bookingModalHtml}
        ${isBreak ? `
            <div class="sub-tab-bar two-tabs">
                <button type="button" class="sub-tab-btn ${UI.calendarSubTab === 'preseason' ? 'active' : ''}" data-calsub="preseason">${brk.key === 'winter' ? '❄️ WINTERPAUSE' : '🗓️ VORBEREITUNG'}</button>
                <button type="button" class="sub-tab-btn ${UI.calendarSubTab === 'season_cal' ? 'active' : ''}" data-calsub="season_cal">📅 SAISON-KALENDER</button>
            </div>
        ` : ''}
        ${tabBodyHtml}
    `;

    bindNextEventBanner();
    bindAgendaCalendar(() => renderCalendarView(viewport));
    const cp = document.getElementById('btn-cal-past');
    if (cp) cp.addEventListener('click', () => { UI.calShowPast = !UI.calShowPast; renderCalendarView(viewport); });
    const ca = document.getElementById('btn-cal-all');
    if (ca) ca.addEventListener('click', () => { UI.calShowAll = !UI.calShowAll; renderCalendarView(viewport); });
    const hideDevBtn = document.getElementById('btn-hide-dev-report');
    if (hideDevBtn) hideDevBtn.addEventListener('click', () => { GameState.lastSeasonDevelopmentReport = null; saveGame(); renderCalendarView(viewport); });
    const simPreBtn = document.getElementById('btn-sim-preseason-week');
    if (simPreBtn) simPreBtn.addEventListener('click', () => advanceBreakWeek());
    const gotoSpBtn = document.getElementById('btn-goto-sponsors-pre');
    if (gotoSpBtn) gotoSpBtn.addEventListener('click', () => switchToView('sponsors'));
    const gotoStaffBtn = document.getElementById('btn-goto-staff-pre');
    if (gotoStaffBtn) gotoStaffBtn.addEventListener('click', () => { UI.contractsSubTab = 'staff'; switchToView('contracts'); });
    const autoPreBtn = document.getElementById('btn-auto-preseason');
    if (autoPreBtn) autoPreBtn.addEventListener('click', () => autoPlanPreseason());
    const togglePreCollapse = document.getElementById('btn-toggle-preseason-collapse');
    if (togglePreCollapse) togglePreCollapse.addEventListener('click', () => { UI.preseasonCollapsedInSeason = !UI.preseasonCollapsedInSeason; renderCalendarView(viewport); });
    viewport.querySelectorAll('.cal-clickable[data-rkey]').forEach(row => {
        const toggle = () => {
            UI.calendarOpenReportKey = UI.calendarOpenReportKey === row.dataset.rkey ? null : row.dataset.rkey;
            renderCalendarView(viewport);
        };
        row.addEventListener('click', toggle);
        row.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } });
    });
    const closeRep = document.getElementById('btn-close-cal-report');
    if (closeRep) closeRep.addEventListener('click', (ev) => { ev.stopPropagation(); UI.calendarOpenReportKey = null; renderCalendarView(viewport); });

    viewport.querySelectorAll('[data-calsub]').forEach(btn => {
        btn.addEventListener('click', (e) => { UI.calendarSubTab = e.currentTarget.dataset.calsub; renderCalendarView(viewport); });
    });
    viewport.querySelectorAll('.btn-open-booking').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.bookingDialogState = { week: parseInt(e.currentTarget.dataset.week, 10), category: e.currentTarget.dataset.cat };
            renderCalendarView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    const closeBookBtn = document.getElementById('btn-close-booking');
    if (closeBookBtn) closeBookBtn.addEventListener('click', () => { UI.bookingDialogState = null; renderCalendarView(viewport); });
    viewport.querySelectorAll('.btn-confirm-booking').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (!UI.bookingDialogState || !UI.bookingDialogState.currentOptions) return;
            const chosen = UI.bookingDialogState.currentOptions[parseInt(e.currentTarget.dataset.idx, 10)];
            if (!chosen) return;
            const ds = UI.bookingDialogState;
            if (ds.category === 'camp') { bookCamp(chosen, ds.campStart, ds.campDays, ds.campFocus, ds.campIntensity); return; }
            const dowSel = document.getElementById('booking-dow');
            const venueSel = document.getElementById('booking-venue');
            const liveSel = document.getElementById('booking-live');
            bookPreseasonActivity(ds.week, { ...chosen, dow: dowSel ? parseInt(dowSel.value, 10) || 3 : 3,
                venue: venueSel ? venueSel.value : undefined, live: liveSel ? liveSel.value !== '0' : undefined });
        });
    });
    // v1.30: Lager-Formular – Änderungen sofort übernehmen (Ende, Kosten, Prüfung)
    [['camp-days', 'campDays', v => parseInt(v, 10)], ['camp-start', 'campStart', v => v], ['camp-focus', 'campFocus', v => v], ['camp-int', 'campIntensity', v => v],
     ['booking-dow', 'dow', v => parseInt(v, 10)], ['booking-venue', 'venue', v => v], ['booking-live', 'live', v => v !== '0']].forEach(([id, key, conv]) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => { if (UI.bookingDialogState) { UI.bookingDialogState[key] = conv(el.value); renderCalendarView(viewport); } });
    });
    viewport.querySelectorAll('.btn-cancel-camp').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (!confirm('Trainingslager stornieren? Die Kosten werden erstattet.')) return;
            cancelCamp(e.currentTarget.dataset.cid);
        });
    });
    viewport.querySelectorAll('.btn-cancel-booking').forEach(btn => {
        btn.addEventListener('click', (e) => cancelPreseasonBooking(parseInt(e.currentTarget.dataset.week, 10)));
    });
}

// ==========================================
// v1.30: MEHRTÄGIGE TRAININGSLAGER
// Ein Trainingslager belegt echte Kalendertage (3–21 Tage). An jedem Lagertag ersetzt das Lagerprogramm
// (Schwerpunkt + Intensität) das normale Training in training.js. Die Wirkung entsteht Tag für Tag;
// am Ende gibt es einen Abschlussbericht. Testspiele sind während des Lagers möglich (Woche bleibt buchbar).
// ==========================================
function getBreakWeekStartISO(brk, week) {
    return brk.key === 'winter' ? getWinterWeekDate(week) : getPreseasonWeekDate(week);
}
function getBreakLastDayISO(brk) {
    return toISODate(addDaysDate(fromISODate(getBreakWeekStartISO(brk, 1)), 7 * brk.total - 1));
}
function campAddDays(iso, n) {
    return toISODate(addDaysDate(fromISODate(iso), n));
}

// Liste der Lager einer Pause (Vorbereitung oder Winterpause). Alte Spielstände (Lager = 1 Wochen-Buchung) werden übernommen.
function ensureBreakCamps(data, breakKey) {
    if (!data) return [];
    if (!Array.isArray(data.camps)) data.camps = [];
    if (Array.isArray(data.weeks)) {
        data.weeks.forEach(w => {
            const b = w.booking;
            if (!b || b.category !== 'camp' || w.completed) return;
            // Migration: ehemals 1 Woche gebuchtes Lager → 7-Tage-Lager ab dem gebuchten Tag (Kosten waren bereits bezahlt)
            const weekStart = breakKey === 'winter' && data.startISO
                ? toISODate(addDaysDate(fromISODate(data.startISO), 7 * (w.week - 1)))
                : getPreseasonWeekDate(w.week);
            const startISO = campAddDays(weekStart, Math.max(1, b.dow || 1));
            const lastDay = toISODate(addDaysDate(fromISODate(breakKey === 'winter' && data.startISO ? data.startISO : getPreseasonWeekDate(1)), 7 * data.weeks.length - 1));
            const days = Math.max(3, Math.min(7, Math.round((fromISODate(lastDay) - fromISODate(startISO)) / 86400000) + 1));
            data.camps.push(buildCampObject(b, startISO, days, 'kondition', 'normal', b.cost || 0, w.week));
            w.booking = null;
        });
    }
    return data.camps;
}

function buildCampObject(tpl, startISO, days, focus, intensity, totalCost, startWeek) {
    return {
        id: `camp_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4)}`,
        tplId: tpl.id, icon: tpl.icon || '🏔️', title: tpl.title, desc: tpl.desc || '',
        startISO, endISO: campAddDays(startISO, days - 1), days, startWeek,
        focus: CAMP_FOCUS[focus] ? focus : 'kondition',
        intensity: CAMP_INTENSITY[intensity] ? intensity : 'normal',
        cost: totalCost,
        devBonusWeek: tpl.devBonus || 0.12,           // Entwicklungsbonus je 7 Lagertage (wie bisher je Woche)
        motivationWeek: tpl.motivationDelta || 9,     // Motivation je 7 Lagertage
        u26Boost: Boolean(tpl.u26Boost),
        status: 'booked',                             // booked → running → done
        stats: { daysDone: 0, injuries: [], friendlies: [], fitStart: null, fitMin: null, teamStart: null, trStart: null }
    };
}

function getAllActiveCamps() {
    const out = [];
    if (GameState.preseason && Array.isArray(GameState.preseason.camps)) out.push(...GameState.preseason.camps);
    if (GameState.winterBreak && GameState.winterBreak.season === GameState.meta.season && Array.isArray(GameState.winterBreak.camps)) out.push(...GameState.winterBreak.camps);
    return out;
}

function getCampForDate(iso) {
    if (!iso) return null;
    return getAllActiveCamps().find(c => c.status !== 'cancelled' && iso >= c.startISO && iso <= c.endISO) || null;
}

// Lagerprogramm eines Tages (Vormittag/Nachmittag)
function campUnitsForDay(camp, iso) {
    const idx = Math.round((fromISODate(iso) - fromISODate(camp.startISO)) / 86400000);
    const inten = CAMP_INTENSITY[camp.intensity] || CAMP_INTENSITY.normal;
    const focus = CAMP_FOCUS[camp.focus] || CAMP_FOCUS.kondition;
    if (idx === 0) return { am: 'frei', pm: focus.units[0][1] };                 // Anreise
    if (camp.days >= 4 && idx % inten.restEvery === inten.restEvery - 1) return { am: 'frische', pm: camp.focus === 'zusammenhalt' ? 'spielform' : 'frei' };
    if (idx === camp.days - 1) return { am: 'frische', pm: 'frei' };              // Abreise
    const u = focus.units[idx % focus.units.length];
    return { am: u[0], pm: u[1] };
}

// Wird für jeden Lagertag aus processTrainingDays() aufgerufen (nach den Einheiten)
function applyCampDay(camp, iso, trainedPlayers) {
    if (!camp || camp.status === 'done' || camp.status === 'cancelled') return;
    if (camp.status === 'booked') {
        camp.status = 'running';
        const sq = getClubPlayers();
        camp.stats.fitStart = getTeamFreshness();
        camp.stats.teamStart = { ...getTrainingTeam() };
        camp.stats.trStart = sq.length ? sq.reduce((s, p) => s + getWeightedTrainingState(p), 0) / sq.length : 0;
        addInbox(camp.icon, `Trainingslager beginnt: ${camp.title}`, `Die Mannschaft ist angereist. ${camp.days} Tage • Schwerpunkt ${CAMP_FOCUS[camp.focus].icon} ${CAMP_FOCUS[camp.focus].label} • Intensität ${CAMP_INTENSITY[camp.intensity].label}. Rückkehr am ${formatGameDate(camp.endISO, true)}.`, 'calendar', iso);
    }
    camp.stats.daysDone = (camp.stats.daysDone || 0) + 1;
    const inten = CAMP_INTENSITY[camp.intensity] || CAMP_INTENSITY.normal;
    const focus = CAMP_FOCUS[camp.focus] || CAMP_FOCUS.kondition;
    const devPerDay = (camp.devBonusWeek / 7) * (0.75 + 0.25 * inten.eff / 1.25);
    const motPerDay = (camp.motivationWeek / 7) * (camp.intensity === 'intensiv' ? 0.6 : 1) + (focus.mot || 0);
    trainedPlayers.forEach(p => {
        let dev = devPerDay;
        if (focus.youth && (p.age || 25) <= 21) dev *= focus.youth;
        p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + dev);
        p.seasonMinutes = (p.seasonMinutes || 0) + Math.round(((camp.trainingMinutesWeek || 180) / 7));
        adjustPlayerMotivation(p, motPerDay);
    });
    const fresh = getTeamFreshness();
    camp.stats.fitMin = camp.stats.fitMin === null ? fresh : Math.min(camp.stats.fitMin, fresh);
}

// Lager abschließen, deren letzter Tag vor dem neuen Datum liegt (robust, auch wenn der letzte Tag kein Trainingstag war)
function finalizeDueCamps(newISO) {
    getAllActiveCamps().forEach(camp => {
        if (camp.status === 'done' || camp.status === 'cancelled') return;
        if (camp.endISO >= newISO) return;
        finalizeCamp(camp);
    });
}

function finalizeCamp(camp) {
    const sq = getClubPlayers();
    const team = getTrainingTeam();
    const trEnd = sq.length ? sq.reduce((s, p) => s + getWeightedTrainingState(p), 0) / sq.length : 0;
    let boosted = 0;
    // Elite-Lager: junge Spieler mit Luft nach oben legen leicht zu – nur bei mindestens 7 Tagen, keine Sprünge
    if (camp.u26Boost && (camp.stats.daysDone || 0) >= 7) {
        sq.forEach(p => {
            if ((p.age || 25) <= 25 && p.rating < 9.5 && !isPlayerInjured(p) && Math.random() < 0.6) {
                setBaseRating(p, getBaseRating(p) + 0.1);
                boosted++;
            }
        });
    }
    camp.status = 'done';
    const st = camp.stats;
    const t0 = st.teamStart || team;
    const fmtD = (a, b) => `${Math.round(a)}% → ${Math.round(b)}%`;
    const lines = [
        `📅 ${formatGameDate(camp.startISO)} – ${formatGameDate(camp.endISO)} • ${st.daysDone || 0} von ${camp.days} Tagen absolviert`,
        `🎯 Schwerpunkt: ${CAMP_FOCUS[camp.focus].icon} ${CAMP_FOCUS[camp.focus].label} • Intensität: ${CAMP_INTENSITY[camp.intensity].label}`,
        `🔋 Fitness: ${st.fitStart !== null ? Math.round(st.fitStart) : '–'}% zu Beginn • tiefster Wert ${st.fitMin !== null ? Math.round(st.fitMin) : '–'}% • jetzt ${getTeamFreshness()}%`,
        `🧠 Taktik ${fmtD(t0.tactics, team.tactics)} • ⚡ Pressing ${fmtD(t0.pressing, team.pressing)} • 🚩 Standards ${fmtD(t0.standards, team.standards)}`,
        `📈 Trainingsstand der Mannschaft: ${st.trStart !== null ? (st.trStart >= 0 ? '+' : '') + st.trStart.toFixed(2) : '–'} → ${(trEnd >= 0 ? '+' : '') + trEnd.toFixed(2)}`,
        st.injuries.length ? `🚑 Verletzungen: ${st.injuries.join(', ')}` : '🚑 Keine Verletzungen im Lager',
        st.friendlies.length ? `⚽ Testspiele: ${st.friendlies.join(' • ')}` : '⚽ Keine Testspiele im Lager',
        `💶 Gesamtkosten: ${formatMoneyShort(camp.cost || 0)}`
    ];
    if (boosted > 0) lines.push(`🌟 Elite-Effekt: ${boosted} junge Spieler haben +0,1 Stärke zugelegt.`);
    camp.report = lines;
    addInbox(camp.icon, `Trainingslager beendet: ${camp.title}`, `ABSCHLUSSBERICHT\n${lines.join('\n')}`, 'calendar', camp.endISO);
}

// Prüft, ob ein Lager gebucht werden darf. Rückgabe: Fehlertext oder null
function validateCampBooking(brk, startISO, days, ignoreId = null) {
    const today = GameState.meta.currentDate || getBreakWeekStartISO(brk, brk.curWeek);
    const endISO = campAddDays(startISO, days - 1);
    const lastDay = getBreakLastDayISO(brk);
    if (startISO <= today) return 'Das Trainingslager muss in der Zukunft beginnen (frühestens morgen).';
    if (endISO > lastDay) return `Zu wenig Zeit: ${days} Tage ab ${formatGameDate(startISO)} enden am ${formatGameDate(endISO)} – die ${brk.key === 'winter' ? 'Winterpause' : 'Vorbereitung'} endet am ${formatGameDate(lastDay)}. Wähle einen früheren Beginn oder ein kürzeres Lager.`;
    const camps = ensureBreakCamps(brk.data, brk.key).filter(c => c.status !== 'cancelled' && c.id !== ignoreId);
    const clash = camps.find(c => !(endISO < c.startISO || startISO > c.endISO));
    if (clash) return `Überschneidung mit „${clash.title}“ (${formatGameDate(clash.startISO)} – ${formatGameDate(clash.endISO)}).`;
    // Vereins-Events finden zu Hause statt – nicht während des Lagers
    const evClash = brk.data.weeks.find(w => {
        if (!w.booking || w.booking.category !== 'event' || w.completed) return false;
        const d = campAddDays(getBreakWeekStartISO(brk, w.week), w.booking.dow || 3);
        return d >= startISO && d <= endISO;
    });
    if (evClash) return `In diesen Zeitraum fällt die Veranstaltung „${evClash.booking.title}“ (Woche ${evClash.week}). Bitte zuerst stornieren.`;
    return null;
}

function bookCamp(tpl, startISO, days, focus, intensity) {
    const brk = getActiveBreak();
    const club = GameState.clubs[GameState.activeClubId];
    if (!club || !tpl) return false;
    if (!CAMP_DURATIONS.includes(days)) days = 7;
    const err = validateCampBooking(brk, startISO, days);
    if (err) { alert(err); return false; }
    const cost = Math.round(((tpl.cost || 0) * days / 7) / 10000) * 10000;
    if (cost > 0 && club.budget < cost) { alert(`Nicht genügend Budget! Benötigt werden ${formatMoneyShort(cost)}.`); return false; }
    if (cost > 0) bookMoney('preseason', -cost);
    const weekIdx = brk.data.weeks.find(w => {
        const ws = getBreakWeekStartISO(brk, w.week);
        return startISO >= ws && startISO <= campAddDays(ws, 6);
    });
    const camp = buildCampObject(tpl, startISO, days, focus, intensity, cost, weekIdx ? weekIdx.week : brk.curWeek);
    camp.trainingMinutesWeek = tpl.trainingMinutes || 180;
    ensureBreakCamps(brk.data, brk.key).push(camp);
    UI.bookingDialogState = null;
    saveGame();
    renderHeader();
    setStatus(`🏔️ Trainingslager gebucht: ${days} Tage ab ${formatGameDate(startISO)} (${formatMoneyShort(cost)})`);
    renderView('calendar');
    return true;
}

function cancelCamp(campId) {
    const brk = getActiveBreak();
    const camps = ensureBreakCamps(brk.data, brk.key);
    const camp = camps.find(c => c.id === campId);
    if (!camp) return;
    if (camp.status !== 'booked') { alert('Das Trainingslager läuft bereits und kann nicht mehr storniert werden.'); return; }
    if (camp.cost > 0) bookMoney('preseason', camp.cost);
    camp.status = 'cancelled';
    brk.data.camps = camps.filter(c => c.id !== campId);
    saveGame();
    renderHeader();
    setStatus(`❌ Trainingslager storniert: ${camp.title} (Kosten erstattet)`);
    renderView('calendar');
}

// Alle Lager-Tage einer Woche (für Wochenkarte und Wochenbericht)
function getCampsInWeek(brk, week) {
    const ws = getBreakWeekStartISO(brk, week);
    const we = campAddDays(ws, 6);
    return ensureBreakCamps(brk.data, brk.key).filter(c => c.status !== 'cancelled' && !(c.endISO < ws || c.startISO > we));
}

function campDateOptionsHtml(brk, selISO) {
    const today = GameState.meta.currentDate || getBreakWeekStartISO(brk, brk.curWeek);
    const last = getBreakLastDayISO(brk);
    const out = [];
    for (let iso = campAddDays(today, 1); iso <= campAddDays(last, -2); iso = campAddDays(iso, 1)) {
        const d = fromISODate(iso);
        out.push(`<option value="${iso}" ${iso === selISO ? 'selected' : ''}>${WEEKDAY_LONG[d.getDay()]}, ${formatGameDate(iso)}</option>`);
    }
    return out.join('');
}

// ==========================================
// v1.30: TESTSPIELE IM LIVE-TICKER
// ==========================================
// Gegner eines Testspiels: echter Verein aus der Datenbank oder externer Gegner (Regionalliga, Topclub)
function ensureFriendlyOpponent(b) {
    if (b.oppClubId && GameState.clubs[b.oppClubId] && b.oppClubId !== GameState.activeClubId) return b.oppClubId;
    if (!GameState.friendlyExt || typeof GameState.friendlyExt !== 'object') GameState.friendlyExt = {};
    const id = b.oppExtId || `fr_${slugify(b.oppName || 'gegner')}`;
    GameState.friendlyExt[id] = { id, name: b.oppName || 'Testspielgegner', country: getLeagueCountry(GameState.clubs[GameState.activeClubId]?.leagueId), strength: parseFloat((b.oppStrength || 6.0).toFixed(1)), tier: 4, ext: true };
    b.oppExtId = id;
    return id;
}

function getBreakFriendlyDateISO(brk, week, b) {
    return campAddDays(getBreakWeekStartISO(brk, week), (b && b.dow) || 3);
}

function friendlyRevenue(b) {
    const base = b.revenue || 0;
    if (b.venue === 'away') return Math.round(base * 0.35 / 5000) * 5000;           // Antrittsgeld statt Zuschauererlös
    if (b.venue === 'camp') return Math.round(base * 0.35 / 5000) * 5000;
    return base;
}

// Startet das Testspiel der aktuellen Woche im Live-Ticker. Rückgabe: true, wenn das Spiel gestartet wurde.
function startBreakFriendlyLive(brk, weekObj) {
    const b = weekObj.booking;
    if (!b || b.category !== 'friendly' || b.played || b.live === false) return false;
    ensureValidSquadAssignment();
    if (!checkLineupBeforeKickoff()) return true;              // Hinweis wurde angezeigt – Woche nicht abschließen
    const date = getBreakFriendlyDateISO(brk, weekObj.week, b);
    const camp = getCampForDate(date);
    if (camp && b.venue !== 'camp') b.venue = 'camp';
    startLiveSession({ mode: 'friendly', booking: b, date, breakKey: brk.key, week: weekObj.week });
    return true;
}

function findFriendlyBookingFor(st) {
    const fc = st.friendlyCtx || {};
    const data = fc.breakKey === 'winter' ? GameState.winterBreak : GameState.preseason;
    const w = data && Array.isArray(data.weeks) ? data.weeks.find(x => x.week === fc.week) : null;
    return w && w.booking && w.booking.category === 'friendly' ? w.booking : null;
}

// Abschluss eines Testspiels: Spielpraxis, Müdigkeit, Verletzungen und Erlös – aber KEINE Tabelle, KEINE Sperren,
// KEINE Gelbe-Karten-Zählung und KEIN Einfluss auf den Notenschnitt.
function finalizeFriendlyLive() {
    const st = liveMatchState;
    if (!st) return;
    stopLiveTickerTimer();
    const club = GameState.clubs[GameState.activeClubId];
    const um = st.userMatch;
    const b = findFriendlyBookingFor(st);
    const squad = getClubPlayers();
    const minMap = st.minutesPlayedMap || {};
    const isHome = um.homeId === club.id;
    const gf = isHome ? um.homeGoals : um.awayGoals;
    const ga = isHome ? um.awayGoals : um.homeGoals;
    const oppName = isHome ? um.awayName : um.homeName;
    const resBonus = gf > ga ? 4 : (gf === ga ? 1 : -2);
    const motDelta = ((b && b.motivationDelta) || 6) + resBonus;
    const devBonus = (b && b.devBonus) || 0.06;
    squad.forEach(p => {
        const mins = minMap[p.id] || 0;
        if (mins > 0) {
            const share = Math.min(1, mins / 90);
            p.seasonMinutes = (p.seasonMinutes || 0) + mins;
            p.friendlyMinutes = (p.friendlyMinutes || 0) + mins;
            p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + devBonus * share);
            adjustPlayerMotivation(p, Math.round(motDelta * (0.5 + 0.5 * share)));
        } else {
            adjustPlayerMotivation(p, 1);
        }
    });
    learnPositionsAfterMatch(st.posMinutes || {});            // neue Positionen lernt man auch im Testspiel
    applyFatigueAfterMatch(minMap, st.dateISO);
    chemAfterMatch(st, true);                                // v1.34: Testspiele helfen bei der Eingewöhnung
    // Noten nur für den Bericht – sie zählen nicht für Form und Notenschnitt
    const grades = getLiveGrades();
    const gradeReport = Object.keys(grades).filter(pid => typeof grades[pid] === 'number').map(pid => {
        const p = squad.find(x => x.id === pid);
        return p ? { id: pid, name: p.name, pos: p.pos, grade: parseFloat(grades[pid].toFixed(2)), mins: minMap[pid] || 0 } : null;
    }).filter(Boolean).sort((a, c) => a.grade - c.grade);
    // Verletzungen gelten auch nach Testspielen
    const injLines = [];
    (st.pendingInjuries || []).forEach(inj => {
        const pl = squad.find(p => p.id === inj.playerId);
        if (!pl) return;
        pl.injuredMatches = Math.max(pl.injuredMatches || 0, inj.matches);
        pl.injuryReason = inj.reason;
        injLines.push(pl.name);
        addInbox('🚑', `Verletzung im Testspiel: ${pl.name}`, `${pl.name} (${pl.pos}) hat sich im Testspiel gegen ${oppName} verletzt (${inj.reason}) und fällt voraussichtlich ${inj.matches} ${inj.matches === 1 ? 'Spiel' : 'Spiele'} aus.`, 'injury', st.dateISO);
    });
    const rev = b ? friendlyRevenue(b) : 0;
    if (rev > 0) bookMoney('preseason', rev);
    restoreLineupAfterLive(st, squad);

    const fc = st.friendlyCtx || {};
    const reportKey = `F:${GameState.meta.season}:${fc.breakKey}:${fc.week}`;
    const highlightTypes = new Set(['goal', 'opp-goal', 'card-yellow', 'card-red', 'injury', 'sub']);
    GameState.lastMatchReport = {
        key: reportKey, matchday: 0, mode: 'friendly', isCatchUp: false, label: st.label, date: st.dateISO,
        match: {
            leagueId: FRIENDLY_LIVE_KEY, matchday: 0, homeId: um.homeId, awayId: um.awayId, homeName: um.homeName, awayName: um.awayName,
            homeGoals: um.homeGoals, awayGoals: um.awayGoals, et: false, pens: null,
            events: um.events.map(ev => ({ minute: ev.minute, side: ev.side, type: ev.type, playerName: ev.playerName })),
            isHome, neutral: Boolean(um.neutral), weather: um.weather
        },
        cancelled: null,
        highlights: [...st.tickerLog].reverse().filter(e => highlightTypes.has(e.type) && e.side !== 'system').map(e => ({ min: e.minLabel, type: e.type, text: e.text })),
        stats: { ...st.stats }, analysis: buildMatchAnalysis(st), subsUsed: st.subsUsed, teamTalk: st.teamTalkTitle || '', preTalk: st.preTalk ? st.preTalk.label : '',
        visitors: 0, ticketIncome: rev, sponsorIncome: 0, prizeIncome: 0, tvIncome: 0, merchIncome: 0, salaryCost: 0, opsCost: 0,
        bonusCost: 0, matchopsCost: 0, travelCost: 0, interestCost: 0, grades: gradeReport, netBalance: rev
    };
    if (!Array.isArray(GameState.matchReports)) GameState.matchReports = [];
    GameState.matchReports = GameState.matchReports.filter(r => r.key !== reportKey);
    GameState.matchReports.push(GameState.lastMatchReport);
    if (GameState.matchReports.length > 90) GameState.matchReports.shift();

    const scorers = um.events.filter(ev => ev.type === 'goal' && ev.side === (isHome ? 'home' : 'away')).map(ev => `⚽ ${ev.minute}' ${ev.playerName}`);
    if (b) {
        b.played = true;
        b.result = { gf, ga, oppName, rev, scorers, motDelta, injuries: injLines, subs: st.subsUsed };
    }
    const camp = getCampForDate(st.dateISO);
    if (camp) camp.stats.friendlies.push(`${gf}:${ga} vs. ${oppName}`);
    GameState.meta.tick = (GameState.meta.tick || 0) + 1;
    liveMatchState = null;
    UI.liveSelectedPitchSlot = null;
    autosaveAfterRound(`Testspiel ${gf}:${ga}`, true);
    renderHeader();
    switchToView('calendar');
    setStatus(`⚽ Testspiel: ${um.homeName} ${um.homeGoals}:${um.awayGoals} ${um.awayName} • Mit WEITER schließt du die Woche ab.`);
}
