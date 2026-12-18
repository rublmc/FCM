// ==========================================
// FC MANAGER 27 - MODUL: LIGA, TABELLE & SAISONÜBERGANG
// ==========================================
// ==========================================
// SPIELPLAN, TABELLE & MATCHDAY-SIMULATION
// ==========================================
function ensureAllSchedulesInitialized(forceRegenerate = false) {
    Object.keys(GameState.leagues).forEach(leagueId => {
        ensureLeagueSchedule(leagueId, forceRegenerate);
        ensureScheduleDates(leagueId);
    });
    ensureAiCoachWorld();
}

function ensureLeagueSchedule(leagueId, forceRegenerate = false) {
    // v1.23: zuerst prüfen, ob der Spielplan schon existiert (wird sehr oft aufgerufen) – erst dann die Vereine filtern
    const existing = GameState.schedule[leagueId];
    if (!forceRegenerate && existing && Array.isArray(existing.matchdays) && existing.matchdays.length > 0) {
        return;
    }
    const clubsInLeague = Object.values(GameState.clubs).filter(c => c.leagueId === leagueId);
    if (clubsInLeague.length < 2) return;

    const teamIds = clubsInLeague.map(c => c.id);
    for (let i = teamIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [teamIds[i], teamIds[j]] = [teamIds[j], teamIds[i]];
    }
    if (teamIds.length % 2 !== 0) {
        teamIds.push("BYE");
    }

    const n = teamIds.length;
    const halfRounds = n - 1;
    const matchesPerRound = n / 2;
    const rotation = [...teamIds];
    const firstHalf = [];

    for (let round = 0; round < halfRounds; round++) {
        const roundMatches = [];
        for (let i = 0; i < matchesPerRound; i++) {
            const t1 = rotation[i];
            const t2 = rotation[n - 1 - i];
            if (t1 === "BYE" || t2 === "BYE") continue;

            const isEvenRound = round % 2 === 0;
            const homeId = (i === 0) ? (isEvenRound ? t1 : t2) : (isEvenRound ? t2 : t1);
            const awayId = (homeId === t1) ? t2 : t1;

            roundMatches.push({
                homeId,
                awayId,
                homeGoals: null,
                awayGoals: null,
                events: []
            });
        }
        firstHalf.push({
            matchday: round + 1,
            played: false,
            matches: roundMatches
        });

        const fixed = rotation[0];
        const rest = rotation.slice(1);
        rest.unshift(rest.pop());
        rotation.splice(0, n, fixed, ...rest);
    }

    const secondHalf = firstHalf.map((mdObj, idx) => ({
        matchday: halfRounds + idx + 1,
        played: false,
        matches: mdObj.matches.map(m => ({
            homeId: m.awayId,
            awayId: m.homeId,
            homeGoals: null,
            awayGoals: null,
            events: []
        }))
    }));

    const allMatchdays = [...firstHalf, ...secondHalf];
    GameState.schedule[leagueId] = {
        totalMatchdays: allMatchdays.length,
        matchdays: allMatchdays
    };
}

function getLeagueTotalMatchdays(leagueId) {
    ensureLeagueSchedule(leagueId, false);
    const sched = GameState.schedule[leagueId];
    return sched ? sched.totalMatchdays : 34;
}

function computeLeagueStandings(leagueId, extraMatches = null) {
    ensureLeagueSchedule(leagueId, false);
    const rows = {};
    Object.values(GameState.clubs).forEach(c => { if (c.leagueId === leagueId) rows[c.id] = newTableRow(c.id, c.name); });
    const sched = GameState.schedule[leagueId];
    if (sched && Array.isArray(sched.matchdays)) {
        sched.matchdays.forEach(md => {
            if (md.played) md.matches.forEach(m => tableAddResult(rows, m.homeId, m.awayId, m.homeGoals, m.awayGoals));
        });
    }
    // Live-Blitztabelle: laufende Spiele zusätzlich einrechnen
    if (extraMatches) extraMatches.forEach(m => tableAddResult(rows, m.homeId, m.awayId, m.homeGoals, m.awayGoals));
    return finishTable(rows);
}

function getLeagueTopScorers(leagueId) {
    const clubsInLeague = new Set(
        Object.values(GameState.clubs).filter(c => c.leagueId === leagueId).map(c => c.id)
    );
    const compare = (a,b) => (b.seasonGoals || 0) - (a.seasonGoals || 0) || b.rating - a.rating;
    const top = [];
    for (const p of GameState.players) {
        if (!clubsInLeague.has(p.clubId) || !(p.seasonGoals > 0)) continue;
        if (top.length === 15 && compare(p,top[14]) >= 0) continue;
        let i = top.length;
        while (i > 0 && compare(p,top[i-1]) < 0) i--;
        top.splice(i,0,p);
        if (top.length > 15) top.pop();
    }
    return top;
}

// ==========================================
// TORERWARTUNG (zentral für alle Simulationen)
// Weiche Obergrenze: Auch ein übermächtiges Team gewinnt nicht jedes Spiel, ein Außenseiter trifft immer wieder.
// diff = Stärke Heim (inkl. Heimvorteil) - Stärke Gast
// ==========================================
function getGoalRates(diff) {
    const safeDiff = Number.isFinite(diff) ? diff : 0;
    const d = 2.8 * Math.tanh(safeDiff / 2.8);
    // Moderate strength sensitivity; home advantage is also applied in club strength.
    return { lh: 1.40 * Math.exp(0.28 * d), la: 1.18 * Math.exp(-0.28 * d) };
}

// ==========================================
// GEMEINSAME ZU-/ABSCHLÄGE FÜR DEIN TEAM (Simulation & Live-Ticker)
// ==========================================
// v1.48: Mentalität ändert Chancen und Risiko, nicht die Qualität der Elf.
const MENTALITY_GOAL_MULT = { all_out: 1.32, offensive: 1.15, defensive: 0.85, ultra_def: 0.72 };

function getMentalityGoalMult() {
    return MENTALITY_GOAL_MULT[GameState.tactics.mentality] || 1;
}

// v1.48: Chancen und Risiko getrennt statt ein gemeinsamer Torfaktor.
function matchMentalityFactors(mentality, userHome) {
    const pair = {
        ultra_def: [0.70, 0.65], defensive: [0.88, 0.82],
        normal: [1, 1], offensive: [1.15, 1.18], all_out: [1.30, 1.47]
    }[mentality] || [1, 1];
    return userHome ? { home: pair[0], away: pair[1] } : { home: pair[1], away: pair[0] };
}
function matchUserMentalityFactors(homeId, awayId) {
    const uid = GameState.activeClubId;
    if (homeId !== uid && awayId !== uid) return { home: 1, away: 1 };
    return matchMentalityFactors(GameState.tactics.mentality, homeId === uid);
}

// Gemeinsame Torerwartung für Live-, Schnell-, Pokal- und Play-off-Spiele.
function getTacticalGoalRates(diff, homeId, awayId, duel) {
    const rates = getGoalRates(diff);
    const mentality = matchUserMentalityFactors(homeId, awayId);
    if (duel === undefined && (GameState.tactics.instructions || GameState.tactics.roles)) {
        duel = tacticalDuel(homeId,awayId);
    }
    const home = rates.lh * mentality.home, away = rates.la * mentality.away;
    return duel ? {lh:home*duel.home,la:away*duel.away} : {lh:home,la:away};
}

// Motivation der Startelf, Co-Trainer, Führungsspieler, Training, Spielmacher, Schwierigkeit
function getUserTeamStrengthMods(squad) {
    let s = 0;
    const lineupIds = new Set(GameState.tactics.lineup.filter(Boolean));
    const starters = squad.filter(p => lineupIds.has(p.id));
    if (starters.length > 0) {
        const avgMot = starters.reduce((sum, p) => sum + (p.motivation || 78), 0) / starters.length;
        s += (avgMot - 75) * 0.008;      // leichter Motivations-Einfluss auf die Tagesform
    }
    s += getStaffQuality('co') * 0.04;
    s += getLeaderStrengthBonus();
    s += getTrainingTeamBonus();          // Taktik & Pressing aus dem Training
    s += getSkillTeamBonus();             // Spielmacher in der Startelf
    s += getDifficulty().str;
    s += getChemistryBonus();             // v1.34: Eingespieltheit & Eingewöhnung
    return s;
}

function calculateClubMatchStrength(clubId, isHome) {
    const ext = getExtClub(clubId);
    if (ext) return Math.max(1.0, ext.strength + (isHome ? 0.25 : 0));
    if (clubId === GameState.activeClubId) {
        ensureValidSquadAssignment();
        let str = parseFloat(calculateTeamStrength()) || 6.5;
        str += getUserTeamStrengthMods(getClubPlayers(clubId));
        if (isHome) str += 0.25 + getFanHomeBonus();
        return Math.max(1.0, str);
    }
    let avg = getAiFormationStrength(clubId);
    if (isHome) avg += 0.25;
    return Math.max(1.0, avg);
}

// v1.22: KI-Teams werden wie dein Team formationsgerecht bewertet (Positionen, Nebenpositionen, Fähigkeiten).
// v1.27: Jeder KI-Verein wählt die Formation, die am besten zu seinem Kader passt (4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2).
// Dieselbe Elf wird im Live-Ticker als Gegner-Aufstellung angezeigt. Spieler auf fremden Positionen sind schwächer.
const aiStrCache = new Map();
const aiFormationPick = new Map();     // clubId -> { formation, tick }
let aiStrCacheTick = null;
function getAiLineup(clubId, benchSize = getCompetitionBenchSize('league', GameState.clubs[clubId]?.leagueId)) {
    const tick = (GameState.meta.tick || 0) + ':' + (GameState.meta.currentDate || '');
    if (aiStrCacheTick !== tick) { aiStrCache.clear(); aiStrCacheTick = tick; }
    const vsKey = aiCounterTarget(clubId);
    const cKey = `${clubId}|${benchSize}|${vsKey?.join(',') || ''}`;
    if (aiStrCache.has(cKey)) return aiStrCache.get(cKey);
    const avail = getClubPlayers(clubId).filter(p => !isPlayerUnavailable(p));
    if (avail.length === 0) { const empty = { str: 1.0, formation: '4-4-2', xi: [], bench: [] }; aiStrCache.set(cKey, empty); return empty; }
    // v1.31: Rotation – müde Spieler (Englische Wochen) werden bei der AUSWAHL zurückgestellt;
    // die Spielstärke wird danach mit der echten Fitness berechnet (kein künstlicher Stärkeverlust).
    const prep = prepLineupSquad(avail, p => p.rating - fitnessPenalty(p) - aiRotationPenalty(p));
    // Formation nur alle paar Runden neu wählen (Rechenzeit bei vielen Ligen), dazwischen nur die Elf neu besetzen
    const t0 = GameState.meta.tick || 0;
    const pick = aiFormationPick.get(clubId);
    // v1.28: Gegen DICH stellt der Computer sein System gezielt ein (einmal je Spiel, danach bleibt es)
    const vs = vsKey;
    let best;
    if (vs) {
        const lock = liveMatchState && liveMatchState.aiFormLock && liveMatchState.aiFormLock[clubId];
        if (lock && FORMATIONS[lock]) best = { formation: lock, xi: assignFormationXI(prep, FORMATIONS[lock]) };
        else {
            const prefer = getAiPreferredFormations(clubId);
            best = pickBestFormation(prep, prefer, vs);
            if (liveMatchState) { liveMatchState.aiFormLock = liveMatchState.aiFormLock || {}; liveMatchState.aiFormLock[clubId] = best.formation; }
        }
    } else if (pick && t0 - pick.tick < 4 && t0 >= pick.tick) {
        const xi = assignFormationXI(prep, FORMATIONS[pick.formation]);
        best = { formation: pick.formation, xi };
    } else {
        const prefer = getAiPreferredFormations(clubId);
        best = pickBestFormation(prep, prefer);
        aiFormationPick.set(clubId, { formation: best.formation, tick: t0 });
    }
    const xiPlayers = best.xi.filter(x => x.p).map(x => x.p);
    if (xiPlayers.some(p => aiRotationPenalty(p) > 0)) {
        const truePrep = new Map(prepLineupSquad(xiPlayers, p => p.rating - fitnessPenalty(p)).map(e => [e.id, e]));
        best = { ...best, xi: best.xi.map(x => x.p ? { ...x, eff: prepSlotRating(truePrep.get(x.p.id), x.pos) } : x) };
    }
    let str = best.xi.reduce((s, x) => s + x.eff, 0) / 11;
    str += Math.min(0.06, xiPlayers.filter(p => hasSkill(p, 'stratege')).length * 0.03);   // Spielmacher
    // Systemduell mit deiner Formation (wirkt live: stellst du um, ändert sich der Effekt)
    if (vs) str += formationMatchup(FORMATIONS[best.formation], vs);
    const inXi = new Set(xiPlayers.map(p => p.id));
    const bench = avail.filter(p => !inXi.has(p.id)).sort((a, b) => (b.pos === 'TW') - (a.pos === 'TW') || b.rating - a.rating);
    // Bank: ein Ersatztorwart + die 6 Stärksten
    const gk2 = bench.find(p => p.pos === 'TW');
    const benchList = (gk2 ? [gk2] : []).concat(bench.filter(p => p !== gk2).sort((a, b) => b.rating - a.rating)).slice(0, benchSize);
    const res = { str, formation: best.formation, xi: best.xi, bench: benchList, counter: Boolean(vs) };
    aiStrCache.set(cKey, res);
    return res;
}
// Ist dieser Verein gerade (bzw. als Nächstes) dein Gegner? Dann: deine Formation als Positionsliste
function aiCounterTarget(clubId) {
    const um = liveMatchState && liveMatchState.userMatch;
    if (!um || clubId === GameState.activeClubId) return null;
    if (um.homeId !== clubId && um.awayId !== clubId) return null;
    if (um.homeId !== GameState.activeClubId && um.awayId !== GameState.activeClubId) return null;
    // Nicht jeder Trainer reagiert: rund 70 % der Vereine stellen sich auf dich ein (fest je Verein & Saison)
    if (hashString(String(clubId) + ':cnt:' + (GameState.meta.season || '')) % 10 >= 7) return null;
    return getFormationSlots();
}
// Dein Systemvorteil/-nachteil gegen den aktuellen Live-Gegner
function userFormationMatchupBonus() {
    const um = liveMatchState && liveMatchState.userMatch;
    if (!um) return 0;
    const oppId = um.homeId === GameState.activeClubId ? um.awayId : (um.awayId === GameState.activeClubId ? um.homeId : null);
    if (!oppId || isExtClub(oppId)) return 0;
    const lu = getAiLineup(oppId);
    return lu.xi.length ? formationMatchup(getFormationSlots(), FORMATIONS[lu.formation]) : 0;
}
// ==========================================
// v1.31: KI-TRAINER – Spielphilosophie & Rotation
// ==========================================
function getAiCoachStyle(clubId) {
    if (!clubId || clubId === GameState.activeClubId) return null;
    const coach=getAiCareerCoach(clubId);
    if(coach&&AI_COACH_STYLES[coach.style])return coach.style;
    const keys = Object.keys(AI_COACH_STYLES);
    // Ein Trainerwechsel (neue Saison) kann die Philosophie ändern – etwa jeder fünfte Verein pro Saison
    const season = GameState.meta.season || '';
    const changed = hashString(String(clubId) + ':chg:' + season) % 5 === 0;
    return keys[hashString(String(clubId) + ':coach' + (changed ? season : '')) % keys.length];
}
function getAiCoachStyleInfo(clubId) {
    const k = getAiCoachStyle(clubId);
    return k ? { key: k, ...AI_COACH_STYLES[k] } : null;
}
function getAiPreferredFormations(clubId) {
    const st = getAiCoachStyleInfo(clubId);
    const list = st ? st.forms.filter(f => FORMATIONS[f]) : [];
    if (list.length) {
        const first = list[hashString(String(clubId) + ':form') % list.length];
        return [first, ...list.filter(f => f !== first)];
    }
    return Object.keys(FORMATIONS)[hashString(String(clubId) + ':form') % Object.keys(FORMATIONS).length];
}
// Nur für die Auswahl: Wer unter 90 % Kondition ist, rückt hinter ausgeruhte Konkurrenten
function aiRotationPenalty(p) {
    const f = getFitness(p);
    return f < 90 ? (90 - f) * 0.035 : 0;
}
// KI-Spieler: Belastung nach dem Spiel …
function applyAiMatchFatigue(xiPlayers, subs) {
    xiPlayers.forEach(p => { p.fit = Math.max(50, parseFloat((getFitness(p) - (11 + Math.random() * 5)).toFixed(1))); });
    (subs || []).forEach(p => { p.fit = Math.max(50, parseFloat((getFitness(p) - 3).toFixed(1))); });
}
// … und Erholung an spielfreien Tagen (eigener Verein: über das Training)
function recoverAiFitness(oldISO, newISO) {
    const days = Math.round((fromISODate(newISO) - fromISODate(oldISO)) / 86400000);
    if (days <= 0) return;
    const keep = Math.pow(0.82, days);
    const uid = GameState.activeClubId;
    GameState.players.forEach(p => {
        if (typeof p.fit !== 'number' || p.fit >= 100 || p.clubId === uid || p.clubId === 'free') return;
        const nf = 100 - (100 - p.fit) * keep + 0.5 * days;
        if (nf >= 99.5) delete p.fit; else p.fit = parseFloat(nf.toFixed(1));
    });
}

function getAiFormationStrength(clubId) {
    return getAiLineup(clubId).str - aiNewcomerPenalty(clubId);     // v1.34: Neuzugänge müssen sich einspielen
}
// v1.27: Einsätze, Zu-Null-Spiele & Form für KI-Vereine – nach der tatsächlichen Aufstellung (Formation),
// nicht mehr einfach die 11 Stärksten (sonst bekamen verletzte Spieler oder der Ersatztorwart Einsätze).
function creditAiAppearances(cid, goalsFor, conceded) {
    const lu = getAiLineup(cid);
    const xi = lu.xi.filter(x => x.p);
    xi.forEach(x => {
        const p = x.p;
        p.seasonApps = (p.seasonApps || 0) + 1;
        p.clubApps = (p.clubApps || 0) + 1;
        recordStatisticsPlayer(p, 0, 1);
        p.seasonMinutes = (p.seasonMinutes || 0) + 90;
        if (conceded === 0 && ['TW', 'IV', 'LV', 'RV', 'DM'].includes(x.pos)) p.seasonCleanSheets = (p.seasonCleanSheets || 0) + 1;
    });
    const subs = lu.bench.filter(p => p.pos !== 'TW').slice(0, 4);
    shiftAiForm(xi.map(x => x.p).concat(subs.slice(0, 3)), goalsFor, conceded);
    applyAiMatchFatigue(xi.map(x => x.p), subs);                // v1.31: Belastung → Rotation in Englischen Wochen
    subs.forEach(p => {
        p.seasonApps = (p.seasonApps || 0) + 1;
        p.clubApps = (p.clubApps || 0) + 1;
        recordStatisticsPlayer(p, 0, 1);
        p.seasonMinutes = (p.seasonMinutes || 0) + 22;
    });
}

function pickScorerForClub(clubId) {
    if (isExtClub(clubId)) return { id: null, name: randomForeignScorerName() };
    let candidates = [];
    let slotPosOf = null;
    let rolesById = null;
    if (clubId === GameState.activeClubId) {
        const benchSet = new Set(GameState.tactics.bench.filter(Boolean));
        const onPitchIds = new Set(
            GameState.tactics.lineup.filter(id => id && !benchSet.has(id))
        );
        candidates = getClubPlayers(clubId).filter(p => {
            if (!onPitchIds.has(p.id)) return false;
            if (benchSet.has(p.id)) return false;
            if (isPlayerUnavailable(p)) return false;
            if (liveMatchState) {
                if (liveMatchState.sentOffIds.includes(p.id)) return false;
                if (liveMatchState.injuredIds.includes(p.id)) return false;
                if (liveMatchState.subbedOutIds.includes(p.id)) return false;
            }
            return true;
        });
        if (candidates.length === 0) return null;
        if (GameState.tactics.roles) {
            rolesById = new Map(tacticalLineup().filter(row=>row.role).map(row=>[row.player.id,row]));
        }
    } else {
        // v1.27: nur wer in der KI-Aufstellung steht (keine Verletzten), gewichtet nach der Position, auf der er spielt
        slotPosOf = new Map();
        getAiLineup(clubId).xi.forEach(x => { if (x.p) slotPosOf.set(x.p.id, x.pos); });
        candidates = getClubPlayers(clubId).filter(p => slotPosOf.has(p.id));
    }
    if (candidates.length === 0) return null;

    const weighted = [];
    let total = 0;
    candidates.forEach(p => {
        const pos = (slotPosOf && slotPosOf.get(p.id)) || p.pos;
        let w = 2;
        if (pos === "ST") w = 14;
        else if (["LA", "RA", "OM"].includes(pos)) w = 9;
        else if (["ZM", "LM", "RM"].includes(pos)) w = 5;
        else if (["DM", "IV", "LV", "RV"].includes(pos)) w = 2;
        else if (pos === "TW") w = 0;
        if (w > 0 && hasTrait(p, 'clutch')) w = Math.round(w * 1.7);
        const row = rolesById?.get(p.id);
        if (w > 0 && row) {
            const attack = ['finisher','target','shadow','inverted'].includes(row.role.id) || row.role.duty==='attack';
            const restraint = row.role.duty==='hold';
            const fit = roleSuitability(p,row.position,row.role.id) / 100;
            w = Math.max(1,Math.round(w*(attack ? 1+.28*fit : restraint ? .80 : 1)));
        }
        if (w>0) { total += w; weighted.push([total,p]); }
    });

    if (!total) return candidates[0];
    const index = Math.floor(Math.random()*total);
    return weighted.find(([limit])=>index<limit)?.[1] || candidates[0];
}

function simulateSingleMatch(match, isOfficialLeagueMatch = true) {
    if (isOfficialLeagueMatch) getStatisticsSeason();
    const homeStr = calculateClubMatchStrength(match.homeId, true);
    const awayStr = calculateClubMatchStrength(match.awayId, false);
    const diff = homeStr - awayStr + gaussRandom() * 0.38;       // Tagesform

    const goalFactor = match.weather ? getWeather(match.weather).goalMult : 1.0;
    const rates = getTacticalGoalRates(diff, match.homeId, match.awayId);
    const expectedHome = Math.max(0.25, Math.min(4.6, rates.lh * goalFactor));
    const expectedAway = Math.max(0.20, Math.min(4.3, rates.la * goalFactor));

    const homeGoals = poissonSample(expectedHome);
    const awayGoals = poissonSample(expectedAway);

    const events = [];
    const totalGoals = homeGoals + awayGoals;
    const minutes = [];
    for (let i = 0; i < totalGoals; i++) {
        minutes.push(3 + Math.floor(Math.random() * 88));
    }
    minutes.sort((a, b) => a - b);

    let hLeft = homeGoals;
    let aLeft = awayGoals;
    minutes.forEach(min => {
        const scoreHome = (hLeft > 0 && aLeft > 0) ? (Math.random() < (hLeft / (hLeft + aLeft))) : (hLeft > 0);
        if (scoreHome) {
            hLeft--;
            const scorer = pickScorerForClub(match.homeId);
            if (scorer && scorer.id && isOfficialLeagueMatch) {
                scorer.seasonGoals = (scorer.seasonGoals || 0) + 1;
                scorer.clubGoals = (scorer.clubGoals || 0) + 1;
                recordStatisticsPlayer(scorer, 1, 0);
                if (scorer.clubId === GameState.activeClubId) adjustPlayerMotivation(scorer, 3);
            }
            events.push({
                minute: min,
                side: "home",
                type: "goal",
                playerName: scorer ? scorer.name : "Eigentor"
            });
        } else {
            aLeft--;
            const scorer = pickScorerForClub(match.awayId);
            if (scorer && scorer.id && isOfficialLeagueMatch) {
                scorer.seasonGoals = (scorer.seasonGoals || 0) + 1;
                scorer.clubGoals = (scorer.clubGoals || 0) + 1;
                recordStatisticsPlayer(scorer, 1, 0);
                if (scorer.clubId === GameState.activeClubId) adjustPlayerMotivation(scorer, 3);
            }
            events.push({
                minute: min,
                side: "away",
                type: "goal",
                playerName: scorer ? scorer.name : "Eigentor"
            });
        }
    });

    // Einsatzminuten & Zu-Null-Spiele für KI-Vereine mitführen
    if (isOfficialLeagueMatch) {
        [match.homeId, match.awayId].forEach(cid => {
            if (cid === GameState.activeClubId) return; // Eigener Kader wird detailliert in finalizeLiveMatchday verbucht
            const conceded = cid === match.homeId ? awayGoals : homeGoals;
            creditAiAppearances(cid, cid === match.homeId ? homeGoals : awayGoals, conceded);
        });
    }

    match.homeGoals = homeGoals;
    match.awayGoals = awayGoals;
    match.events = events;
    if (isOfficialLeagueMatch) recordStatisticsLeagueMatch(match);
}

// ==========================================
// SAISONÜBERGANG & STÄRKEENTWICKLUNG (v0.9)
// ==========================================
// half = true: Zwischenbewertung zur Winterpause (Hinrunden-Werte werden auf eine Saison hochgerechnet)
// Stärke-System 2.0: Alterskurve + verdecktes Potenzial + Einsatz + Leistung (Noten) + Zufall.
// Für Computer- und eigene Spieler gilt dieselbe Grundlage – eigene Spieler können durch Training,
// Stab und Motivation höchstens +0,12 extra herausholen.
function evaluatePlayerSeasonDevelopment(player, teamSuccessDelta, isUserClub, half = false) {
    const oldRating = (getBaseRating(player) - (player.winterDelta || 0)) || 6.0;
    const age = player.age || 25;
    const pot = getPotential(player);
    const sc = half ? 2 : 1;
    const apps = (player.seasonApps || 0) * sc;
    const minutes = (player.seasonMinutes || 0) * sc;
    const goals = (player.seasonGoals || 0) * sc;
    const cleanSheets = (player.seasonCleanSheets || 0) * sc;
    const mot = typeof player.motivation === 'number' ? player.motivation : 78;
    const campBonus = player.campDevBonus || 0;
    const reasons = [];
    // 1. Alterskurve & Potenzial
    let score = ageCurveDelta(age, player.pos);
    const head = pot - oldRating;
    if (score > 0) {
        const mult = head <= 0 ? 0.15 : Math.max(0.15, Math.min(1.30, 0.30 + head * 0.60));
        score *= mult;
        if (oldRating > 8.4) score *= Math.max(0.2, 1 - (oldRating - 8.4) * 0.7);      // an der Weltspitze wird es zäh
        reasons.push(`${getAgePhaseLabel(player)} (${age} J.): ${score >= 0 ? '+' : ''}${score.toFixed(2)}`);
        if (head <= 0.1) reasons.push(`Potenzial (${pot.toFixed(1)}) ausgeschöpft`);
    } else {
        if (oldRating > 8.2) score *= 0.85;
        reasons.push(`${getAgePhaseLabel(player)} (${age} J.): ${score.toFixed(2)}`);
    }
    // 2. Einsatzzeiten & Spielpraxis
    // Spielpraxis hilft vor allem jungen Spielern; Routiniers profitieren kaum, Reservisten bauen etwas ab
    if (minutes >= 2000 || apps >= 24) {
        const g = age <= 23 ? 0.08 : (age <= 26 ? 0.03 : 0);
        if (g > 0) { score += g; reasons.push(`Stammspieler (${apps} Sp.): +${g.toFixed(2)}`); }
    } else if (minutes >= 1000 || apps >= 13) {
        if (age <= 23) { score += 0.04; reasons.push(`Regelmäßige Einsätze (${apps} Sp.): +0.04`); }
    } else if (minutes < 350) {
        const g = age <= 23 ? -0.10 : -0.08;
        score += g;
        reasons.push(`Kaum Spielpraxis (${apps} Sp.): ${g.toFixed(2)}`);
    }
    // 3. Leistung: Durchschnittsnote (eigene Spieler) – sonst Tore / Zu-Null als Ersatz
    if (player.gradeCount >= 8) {
        const avg = player.gradeSum / player.gradeCount;
        const expected = clampNum(3.55 - 0.27 * (oldRating - 6.5), 2.7, 4.3);
        const g = clampNum((expected - avg) * 0.16, -0.08, 0.10);
        if (Math.abs(g) >= 0.02) {
            score += g;
            reasons.push(`Ø Note ${gradeAvgLabel(avg)} (erwartet ${gradeAvgLabel(expected)}): ${g >= 0 ? '+' : ''}${g.toFixed(2)}`);
        }
    } else {
        const isForward = ["ST", "LA", "RA", "OM"].includes(player.pos);
        const isDefOrGk = ["TW", "IV", "LV", "RV"].includes(player.pos);
        if (isForward && goals >= 18) { score += 0.10; reasons.push(`Torjäger (${goals} Tore): +0.10`); }
        else if (isForward && goals >= 10) { score += 0.05; reasons.push(`Torgefährlich (${goals} Tore): +0.05`); }
        else if (isDefOrGk && cleanSheets >= 12) { score += 0.08; reasons.push(`Abwehrbollwerk (${cleanSheets}x Zu Null): +0.08`); }
    }
    // 4. Eigener Verein: Mannschaftserfolg, Stab, Motivation, Camps (zusammen höchstens +0,12)
    if (isUserClub) {
        let extra = 0;
        if (teamSuccessDelta !== 0) {
            const t = teamSuccessDelta * 0.6;
            extra += t;
            reasons.push(`Team-Erfolg: ${t > 0 ? '+' : ''}${t.toFixed(2)}`);
        }
        if (mot >= 88) { extra += 0.06; reasons.push(`Top-Motivation (${mot}%): +0.06`); }
        else if (mot >= 76) { extra += 0.02; }
        else if (mot < 50) { extra -= 0.10; reasons.push(`Unzufrieden (${mot}% Mot.): -0.10`); }
        const fitQ = getStaffQuality('fitness');
        if (fitQ > 0) extra += fitQ * 0.008;
        if (player.pos === 'TW') extra += getStaffQuality('gk') * 0.025;
        if (campBonus >= 0.08) {
            const cGain = Math.min(0.10, campBonus * 0.30);
            extra += cGain;
            reasons.push(`Vorbereitung & Camps: +${cGain.toFixed(2)}`);
        }
                const capped = Math.min(0.12, extra);
        score += capped;
        const nb = typeof getNlzDevBonus === 'function' ? getNlzDevBonus(player) : 0;        // v1.35: NLZ fördert Eigengewächse
        if (nb > 0) { score += nb; reasons.push(`Nachwuchszentrum: +${nb.toFixed(2)}`); }
        // Trainingsstand der Saison (siehe training.js)
        if (!half) {
            const tb = getTrainingSeasonBonus(player);
            if (Math.abs(tb) >= 0.01) { score += tb; reasons.push(`Training: ${tb > 0 ? '+' : ''}${tb.toFixed(2)}`); }
        }
    }
    // 5. Charakter
    if (hasTrait(player, 'pro')) { score += 0.06; reasons.push('Musterprofi: +0.06'); }
    else if (hasTrait(player, 'lazy')) { score -= 0.08; reasons.push('Fauler Hund: -0.08'); }
    // 6. Zufall: normalverteilt, selten Durchbruch oder Leistungsknick
    score += gaussRandom() * 0.09;
    const roll = Math.random();
    if (age <= 24 && head > 0.3 && roll < 0.03) { score += 0.30; reasons.push('🚀 Durchbruch: +0.30'); }
    else if (age >= 28 && roll < 0.03) { score -= 0.30; reasons.push('📉 Leistungsknick: -0.30'); }
    if (oldRating > 8.8) score -= (oldRating - 8.8) * 0.18;           // Weltstars bleiben selten
    score = clampNum(score, -0.7, 0.8);
    let delta = Math.round(score * 10) / 10;
    let newRating = clampNum(oldRating + delta, 1.0, 10.0);
    // über das Potenzial hinaus wächst niemand deutlich
    if (delta > 0) newRating = Math.min(newRating, Math.max(oldRating, Math.floor((pot + 0.15 + 1e-8) * 10) / 10));
    newRating = parseFloat(newRating.toFixed(1));
    const actualDelta = parseFloat((newRating - oldRating).toFixed(1));
    return {
        rawScore: score,
        playerId: player.id,
        name: player.name,
        pos: player.pos,
        ageAfter: age,
        oldRating,
        newRating,
        delta: actualDelta,
        apps,
        minutes,
        goals,
        motivation: mot,
        reasons
    };
}

let seasonAdvanceRunning = false;
function finishSeasonAndAdvance() {
    if (seasonAdvanceRunning || GameState.meta.phase === 'preseason') return false;
    seasonAdvanceRunning = true;
    let snapshot;
    try {
        snapshot = JSON.stringify(GameState);
        return finishSeasonAndAdvanceInner();
    } catch (error) {
        if (snapshot) {
            const restored = JSON.parse(snapshot);
            for (const key of Object.keys(GameState)) delete GameState[key];
            Object.assign(GameState, restored);
        }
        console.error('Saisonwechsel fehlgeschlagen', error);
        setStatus('⚠️ Saisonwechsel fehlgeschlagen. Bitte Spielstand neu laden.');
        return false;
    } finally { seasonAdvanceRunning = false; }
}
function finishSeasonAndAdvanceInner() {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    // Restliche Länderspiele & EM/WM vor dem Saisonwechsel (bei eigenem Turnier: Frage, ob man selbst spielen will)
    if (!intlBeforeSeasonFinish()) return;

    ensurePlayerStatsInitialized();
    cleanupExpiredNegoBlocks();
    if (!flushAllPendingEvents()) {
        setStatus('⚠️ Saisonwechsel gestoppt: offene Wettbewerbe.');
        return false;
    }
    flushRemainingLeagueMatchdays();
    const seasonEnd = getCurrentSeasonEndYear();
    const finishedSeasonLabel = GameState.meta.season;
    advanceYouthLeague(`${seasonEnd}-06-30`);
    // Abschlusstabellen & Pokalsieger für die Europapokal-Qualifikation merken
    const finalTables = Object.fromEntries(Object.keys(GameState.leagues).map(id => [id, computeLeagueStandings(id)]));
    GameState.prevStandings = Object.fromEntries(Object.entries(finalTables).map(([id, table]) => [id, table.map(row => row.clubId)]));
    const natCup = GameState.cups && GameState.cups.comps && GameState.cups.comps.national;
    GameState.cupHistory = {
        nationalWinner: natCup && natCup.winner && GameState.clubs[natCup.winner] ? natCup.winner : null,
        season: finishedSeasonLabel,
        winners: GameState.cups ? Object.fromEntries(Object.values(GameState.cups.comps).map(c => [c.id, c.winner ? getAnyClubName(c.winner) : null])) : {}
    };
    const nextStart = seasonEnd;
    const nextEndShort = String(seasonEnd + 1).slice(-2);
    const nextSeasonLabel = `${nextStart}/${nextEndShort}`;

    // 1. Tabellenplatz & TV-Prämie berechnen
    const standings = finalTables[club.leagueId];
    const myRank = standings.findIndex(r => r.clubId === club.id) + 1;
    const league = GameState.leagues[club.leagueId];
    const isTopTier = !league || (league.tier || 1) === 1;
    // TV-Geld wird ratierlich je Spieltag gezahlt – hier nur die Saisonsumme für den Bericht
    const tvPrize = (ensureFinanceLedger().items.tv || 0);

    // Saisonabschluss-/Meisterfeier (falls gebucht)
    // v1.26: Auf-/Abstieg inkl. Play-offs jetzt vorab berechnen (die Wechsel selbst folgen weiter unten)
    ensureCareerSeasonExpectation();
    const plan = planPromotionRelegation(finalTables);
    reviewInternationalReputation();
    reviewAiCoachSeason(plan,nextSeasonLabel);
    const hasChampPlayoff = typeof getLeagueRule(club.leagueId, 'champPlayoff') === 'number';
    const champWin = plan.champions.find(c => c.clubId === club.id) || null;
    const titles = [];
    if (myRank === 1 && !hasChampPlayoff) titles.push(`Meister der ${league ? league.name : 'Liga'}`);
    if (champWin) titles.push(`${champWin.name}-Sieger`);
    if (natCup && natCup.winner === club.id) titles.push(`${natCup.name}-Sieger`);
    if (GameState.cups) Object.values(GameState.cups.comps).forEach(c => { if (c.type === 'euro' && c.winner === club.id) titles.push(`${c.name}-Sieger`); });
    if (!isTopTier && plan.promoted.includes(club.id)) titles.push('Aufsteiger');
    runSeasonFanEvents('end', { title: titles.join(' & ') });
    GameState.meta.lastSeasonTitles = titles.join(' & ');
    GameState.meta.lastSeasonTitlesSeason = GameState.meta.season;
    if (titles.length > 0) changeFanMood(12, `Titel: ${titles.join(' & ')}`);
    settleSponsorsAtSeasonEnd(seasonEnd, (titles.length || plan.promoted.includes(club.id)) ? (titles.join(' & ') || 'Aufstieg') : null);
    postSeasonFinanceReport();
    evaluateBoardBudgetAtSeasonEnd();          // v1.35: Budgetvorgabe abrechnen

    // 2. Auf- und Abstieg zwischen allen Spielklassen eines Landes (Wechsel ausführen, Play-offs melden)
    let promoRelMsg = "";
    let userPromoted = false;
    let userRelegated = false;
    // Alte Saison mit alter Liga und altem Kader abrechnen.
    settleAiSeasonFinances();
    archiveSeasonStatistics(plan, finalTables);
    const moves = commitPromotionRelegation(plan);
    moves.playoffs.forEach(po => addInbox('⚔️', po.title, po.lines.join('\n'), 'league'));
    if (moves.relegated.includes(club.id)) {
        userRelegated = true;
        promoRelMsg = ` Leider abgestiegen in die ${GameState.leagues[club.leagueId]?.name || '2. Liga'}.`;
    }
    if (moves.promoted.includes(club.id)) {
        userPromoted = true;
        promoRelMsg = ` 🎉 AUFSTIEG in die ${GameState.leagues[club.leagueId]?.name || '1. Liga'}!`;
    }
    if (moves.lines.length > 0) {
        addInbox('🔁', 'Auf- und Absteiger', moves.lines.join('\n'), 'league');
    }

    // Team-Erfolgs-Multiplikator für Stärkeentwicklung
    let teamSuccessDelta = 0;
    if (myRank === 1 || userPromoted) teamSuccessDelta = 0.14;
    else if (myRank <= 4) teamSuccessDelta = 0.07;
    else if (userRelegated || myRank >= standings.length - 1) teamSuccessDelta = -0.14;
        evaluateBoardAfterSeason(myRank, standings.length, userPromoted, userRelegated, titles, isTopTier);
    // Trainerkarriere: Saison eintragen, Meisterschaft feiern
    ensureCareerInitialized();
    if (myRank === 1 && !hasChampPlayoff) recordCareerTitle('league', `Meister ${league ? league.name : 'der Liga'}`);
    if (champWin) recordCareerTitle('league', `${champWin.name}-Sieger ${GameState.meta.season}`);
    recordCareerSeason(myRank, standings.length, userPromoted, userRelegated, league ? league.name : '');
    processCoachContractAtSeasonEnd(seasonEnd);
    chronicleSeasonEnd({ rank: myRank, size: standings.length, row: standings[myRank - 1], promoted: userPromoted, relegated: userRelegated, titles, league: league ? league.name : '' });   // v1.34: Vereinschronik

    // Leihspieler kehren zu ihren Vereinen zurück (vor Stärkeentwicklung & Vertragsprüfung)
    const loansBack = returnLoanedPlayers();
    // 3. Stärkeentwicklung aller Spieler berechnen & Saisonwerte zurücksetzen
    let leftPlayersCount = 0;
    const userDevList = [];

    GameState.players.forEach(p => {
        if (p.clubId && p.clubId !== "free") {
            const isUserPlayer = p.clubId === club.id;
            const devResult = evaluatePlayerSeasonDevelopment(
                p,
                isUserPlayer ? teamSuccessDelta : 0,
                isUserPlayer
            );

            p.rating = devResult.newRating;
            p.base = undefined;
            p.form = 0;
            p.winterDelta = 0;
            p.gradeSum = 0;
            p.gradeCount = 0;
            if (isUserPlayer) {
                userDevList.push(devResult);
            }

            p.seasonApps = 0;
            p.cupGoals = 0;
            p.seasonMinutes = 0;
            p.seasonGoals = 0;
            p.seasonCleanSheets = 0;
            p.campDevBonus = 0;
            // Motivation pendelt sich zur neuen Saison leicht Richtung 75% ein
            p.motivation = Math.round(((p.motivation || 78) + 75) / 2);
            p.fit = 100;
            p.motF = undefined;
            p.playEma = undefined;          // neue Saison: Einsatzzeit-Bilanz startet neutral
            p.unhappyWeeks = 0;

            if ((p.contractUntil || seasonEnd + 1) <= seasonEnd) {
                if (isUserPlayer) {
                    leftPlayersCount++;
                    addInbox('👋', `${p.name} verlässt den Verein`, `Der Vertrag von ${p.name} (${p.pos}, ${p.rating.toFixed(1)}) ist ausgelaufen. Er wechselt ablösefrei und steht jetzt auf dem Transfermarkt.`, 'squad');
                    clubIndexMove(p, p.clubId, "free");
                    p.clubId = "free";
                } else {
                    // KI-Vereine verlängern einen Teil der auslaufenden Verträge
                    const extendChance = (p.age || 25) <= 31 ? 0.7 : 0.4;
                    if (Math.random() < extendChance) {
                        p.contractUntil = seasonEnd + 1 + Math.floor(Math.random() * 3);
                        p.salary = calculateAiRenewalSalary(p);
                    } else {
                        clubIndexMove(p, p.clubId, "free");
                        p.clubId = "free";
                    }
                }
            }
        } else {
            p.seasonApps = 0;
            p.seasonMinutes = 0;
            p.seasonGoals = 0;
            p.seasonCleanSheets = 0;
            p.campDevBonus = 0;
            p.winterDelta = 0;
        }
    });
        resetTrainingAfterSeason();
    // Nach größter Veränderung sortieren (Aufsteiger & Absteiger sofort erkennbar)
    userDevList.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || b.newRating - a.newRating);

    GameState.lastSeasonDevelopmentReport = {
        finishedSeason: finishedSeasonLabel,
        nextSeason: nextSeasonLabel,
        rank: myRank,
        tvPrize,
        promoRelMsg,
        leftPlayersCount,
        players: userDevList
    };

    // 4. Sponsoren: Erfolgsprämien & Verlängerungen (v1.30), dann Laufzeit prüfen
    // Sponsorenabrechnung bereits vor dem Finanzbericht erfolgt.
    if (GameState.sponsors.main && GameState.sponsors.main.untilYear <= seasonEnd) {
        GameState.sponsors.main = null;
    }
    if (GameState.sponsors.boards && GameState.sponsors.boards.untilYear <= seasonEnd) {
        GameState.sponsors.boards = null;
    }
    if (GameState.sponsors.kit && GameState.sponsors.kit.untilYear <= seasonEnd) {
        GameState.sponsors.kit = null;
    }
    if (GameState.sponsors.naming && GameState.sponsors.naming.untilYear <= seasonEnd) {
        const old = GameState.sponsors.naming;
        GameState.sponsors.naming = null;
        GameState.sponsors.offersNaming = [];
        addInbox('🏟️', 'Stadion trägt wieder seinen alten Namen', `Der Namensvertrag mit ${old.name} ist ausgelaufen – das Stadion heißt wieder „${(GameState.clubs[GameState.activeClubId].stadium || {}).name}“. Die Fans freuen sich. In der Vorbereitung kannst du einen neuen Namenssponsor suchen.`, 'sponsor');
        changeFanMood(3, 'Alter Stadionname ist zurück');
    }
    processStaffContractsAtSeasonEnd(seasonEnd);
    aiDevelopPlayers(1);                       // KI-Vereine: Positionen & Fähigkeiten
    maintainAiSquadsAtSeasonEnd(seasonEnd);
    ensureSquadsPlayable();
    // 5. Neue Saison in der SAISONVORBEREITUNG (4 Wochen) starten!
    GameState.meta.season = nextSeasonLabel;
    GameState.meta.phase = "preseason";
    GameState.meta.preseasonWeek = 1;
    GameState.meta.matchday = 1;
    GameState.schedule = {};
    GameState.catchUps = [];
    GameState.cups = null;
    GameState.winterBreak = null;
    GameState.lastBreakReport = null;
    GameState.lastMatchReport = null;
    GameState.matchReports = [];
    GameState.transferOffers = [];
    GameState.seasonEvents = null;
    GameState.players.forEach(p => { p.seasonYellows = 0; });
    GameState.meta.tick = (GameState.meta.tick || 0) + 1;
    GameState.meta.harshWinter = Math.random() < 0.2;
    GameState.meta.weatherSeason = nextSeasonLabel;
    ensureFinanceLedger();
    ensureSponsorOffersInitialized(true);
    nlzSeasonIntake();                         // v1.35: neuer Jahrgang je NLZ-Stufe
    setBoardBudgetForSeason(true);             // v1.35: neue Budgetvorgabe
    ensureCareerSeasonExpectation();
    if (GameState.meta.pendingYouthExtra) {
        addYouthTalentsToAcademy(GameState.meta.pendingYouthExtra);
        GameState.meta.pendingYouthExtra = 0;
    }
    ensureStaffOffersInitialized(true);
    ensurePreseasonInitialized(true);
    ensureAllSchedulesInitialized(true);
    ensureValidSquadAssignment();
    setupSeasonCompetitions();
    syncGameClock();
    const w = GameState.cupHistory.winners || {};
    const winnersTxt = Object.keys(w).filter(k => w[k]).map(k => `${k === 'national' ? 'Pokal' : k.toUpperCase()}: ${w[k]}`).join(' • ');
    addInbox('🏆', `Saison ${finishedSeasonLabel} abgeschlossen`, `Abschlussplatz: ${myRank}. • TV-Gelder gesamt: +${formatMoneyShort(tvPrize)}.${promoRelMsg} ${leftPlayersCount > 0 ? leftPlayersCount + ' Spieler haben den Verein nach Vertragsende verlassen. ' : ''}${winnersTxt ? '\nTitelträger: ' + winnersTxt : ''}\nDie Vorbereitung auf die Saison ${nextSeasonLabel} beginnt – die Stärkeentwicklung findest du im Kalender.`, 'board');

    UI.selectedLeagueViewId = club.leagueId;
    UI.selectedFixtureMatchday = 1;
    UI.calendarSubTab = 'preseason';
    UI.preseasonCollapsedInSeason = true;
    autosaveAfterRound(`Saisonwechsel ${nextSeasonLabel}`);
    renderHeader();
    setStatus(`Saisonübergang ${nextSeasonLabel}: Stärkeentwicklung berechnet & Vorbereitung gestartet!`);
    switchToView('calendar');
}

// Alle noch offenen Spieltage aller Ligen still ausspielen (Ligen mit mehr Spieltagen als die eigene)
function flushRemainingLeagueMatchdays() {
    withClubIndex(() => flushRemainingLeagueMatchdaysInner());
}

function flushRemainingLeagueMatchdaysInner() {
    Object.keys(GameState.schedule).forEach(lid => {
        const sched = GameState.schedule[lid];
        if (!sched || !Array.isArray(sched.matchdays)) return;
        sched.matchdays.forEach(md => {
            md.matches.forEach(m => {
                if (m.homeGoals === null || m.postponed) {
                    simulateSingleMatch(m, true);
                    m.postponed = false;
                    if (lid !== getUserLeagueId()) m.events = [];
                }
            });
            md.played = true;
        });
    });
}

// ==========================================
// REGELN JE LIGA (v1.26)
// Gelten für die mitgelieferten Länderpakete (Liga-ID). Ein Datenpaket kann dieselben Felder auch selbst setzen
// (league.promo / releg / playoff / champPlayoff) – die Regeln hier haben aber Vorrang.
//   promo        Aufsteiger je Staffel dieser Liga (Obergrenze)
//   releg        Absteiger aus dieser Liga (sonst gleich promo)
//   playoff      Aufstieg: Gruppensieger direkt, die übrigen Plätze über Play-offs (Platz 2–5 der Staffeln)
//   champPlayoff Meister wird in Play-offs ermittelt: Anzahl Teilnehmer je Staffel (z. B. MLS: 8 je Conference)
// ==========================================
const LEAGUE_RULES = {
    it2:  { releg: 4 },
    it3a: { promo: 2, playoff: true }, it3b: { promo: 2, playoff: true }, it3c: { promo: 2, playoff: true },
    es2:  { releg: 4 },
    es3a: { promo: 2, playoff: true }, es3b: { promo: 2, playoff: true },
    us1e: { champPlayoff: 8 }, us1w: { champPlayoff: 8 }
};
const PLAYOFF_RANKS = 5;   // Platz 2–5 jeder Staffel kommt für die Aufstiegs-Play-offs infrage
const CHAMP_PLAYOFF_NAMES = { US: 'MLS Cup' };

function getLeagueRule(leagueId, key) {
    const r = LEAGUE_RULES[leagueId];
    if (r && r[key] !== undefined) return r[key];
    const lg = GameState.leagues[leagueId];
    return lg ? lg[key] : undefined;
}

// Anzahl Aufsteiger je Staffel: Regel > Datenpaket (league.promo) > Standard 2
function getPromoCount(leagueId) {
    const v = getLeagueRule(leagueId, 'promo');
    return typeof v === 'number' ? v : 2;
}

// Anzahl Absteiger aus dieser Liga (nach unten): Regel > Datenpaket (league.releg) > gleich der Aufsteigerzahl
function getRelegCount(leagueId) {
    const v = getLeagueRule(leagueId, 'releg');
    return typeof v === 'number' ? v : getPromoCount(leagueId);
}

// ---------- Play-off-Spiele (still berechnet) ----------
// aId = besser gesetzt (Heimrecht, außer neutral). Verlängerung & Elfmeterschießen wie im Pokal.
function playoffTie(aId, bId, neutral = false) {
    const hs = calculateClubMatchStrength(aId, !neutral);
    const as = calculateClubMatchStrength(bId, false);
    const rt = getTacticalGoalRates(hs - as + gaussRandom() * 0.38, aId, bId);
    let hg = poissonSample(rt.lh), ag = poissonSample(rt.la), et = false, pens = null, winnerId;
    if (hg === ag) {
        et = true;
        hg += poissonSample(Math.max(0.1, rt.lh * 0.28));
        ag += poissonSample(Math.max(0.1, rt.la * 0.28));
    }
    if (hg === ag) {
        const p = simulatePenalties(hs, as);
        pens = `${p.h}:${p.a}`;
        winnerId = p.h > p.a ? aId : bId;
    } else {
        winnerId = hg > ag ? aId : bId;
    }
    return { aId, bId, hg, ag, et, pens, winnerId };
}

function playoffRoundName(n) {
    return n >= 16 ? 'Achtelfinale' : (n === 8 ? 'Viertelfinale' : (n === 4 ? 'Halbfinale' : 'Finale'));
}

function playoffLine(round, t) {
    const uid = GameState.activeClubId;
    const nm = (id) => (id === uid ? '⭐ ' : '') + getAnyClubName(id);
    return `${round}: ${nm(t.aId)} ${t.hg}:${t.ag}${t.pens ? ' i.E. ' + t.pens : (t.et ? ' n.V.' : '')} ${nm(t.bId)}`;
}

// Aufstiegs-Play-offs: seeds = Teams in Setzreihenfolge, slots = Zahl der Aufsteiger.
// Jede Runde setzt Platz i gegen Platz n−1−i, der besser Gesetzte hat Heimrecht; es geht weiter, bis nur noch `slots` Teams übrig sind.
function runPromotionPlayoff(seeds, slots) {
    let list = [...seeds];
    // Feldgröße: slots × 2^k (mindestens k = 1); sonst ist kein Play-off möglich
    let size = slots * 2;
    while (size * 2 <= list.length) size *= 2;
    if (list.length < slots * 2) return { winners: list.slice(0, slots), lines: [] };
    list = list.slice(0, size);
    const order = new Map(list.map((id, i) => [id, i]));
    const lines = [];
    while (list.length > slots) {
        const n = list.length;
        const name = playoffRoundName(n);
        const next = [];
        for (let i = 0; i < n / 2; i++) {
            const t = playoffTie(list[i], list[n - 1 - i], false);
            lines.push(playoffLine(name, t));
            next.push(t.winnerId);
        }
        list = next.sort((x, y) => order.get(x) - order.get(y));
    }
    return { winners: list, lines };
}

// Meister-Play-offs (z. B. MLS): je Staffel die besten N, Setzliste 1v8, 4v5, 2v7, 3v6 … – am Ende das Finale der Staffelsieger auf neutralem Platz
function runChampionPlayoff(groups, perGroup, title) {
    const lines = [];
    const winners = [];
    groups.forEach(g => {
        let teams = g.table.slice(0, perGroup).map(r => r.clubId);
        let size = 1;
        while (size * 2 <= teams.length) size *= 2;
        teams = teams.slice(0, size);
        let order = [0];
        while (order.length < teams.length) { const m = order.length * 2 - 1; order = order.flatMap(i => [i, m - i]); }
        let cur = order.map(i => teams[i]);
        while (cur.length > 1) {
            const n = cur.length;
            const next = [];
            for (let i = 0; i < n; i += 2) {
                const a = cur[i], b = cur[i + 1];
                const home = teams.indexOf(a) <= teams.indexOf(b) ? a : b;
                const away = home === a ? b : a;
                const t = playoffTie(home, away, false);
                lines.push(playoffLine(`${g.name}, ${n === 2 ? 'Finale' : (n === 4 ? 'Halbfinale' : 'Viertelfinale')}`, t));
                next.push(t.winnerId);
            }
            cur = next;
        }
        winners.push(cur[0]);
    });
    let champion = winners[0] || null;
    if (winners.length === 2) {
        const t = playoffTie(winners[0], winners[1], true);
        lines.push(playoffLine(`${title}-Finale`, t));
        champion = t.winnerId;
    } else if (winners.length > 2) {
        // mehr als zwei Staffeln: Sieger nach Spielstärke (selten benötigt)
        champion = [...winners].sort((a, b) => getClubTop11Strength(b) - getClubTop11Strength(a))[0];
    }
    return { champion, lines };
}

// ==========================================
// AUF- UND ABSTIEG (v1.25/v1.26)
// Zwischen ALLEN Spielklassen eines Landes (1.↔2., 2.↔3. …). Eine Spielklasse kann aus mehreren Staffeln bestehen
// (z. B. Serie C Girone A/B/C, MLS Ost/West).
// • Absteiger aus einer Liga mit Staffeln darunter: verteilt auf die Staffeln, die Aufsteiger abgegeben haben.
// • Aufsteiger aus Staffeln: reihum die Besten jeder Staffel (1. Plätze zuerst). Mit Regel „playoff“: nur die
//   Gruppensieger direkt, die übrigen Plätze über Aufstiegs-Play-offs (Platz 2–5).
// • Zweite Mannschaften (club.reserve) steigen nicht auf.
// • Ligen mit Regel „champPlayoff“ (MLS): kein Auf-/Abstieg, der Meister wird in Play-offs ermittelt.
// v1.26: planPromotionRelegation() berechnet alles (inkl. Play-offs), commitPromotionRelegation() führt die Wechsel aus.
// Alle Tabellen werden VOR den Wechseln festgehalten – sonst verfälscht ein Absteiger die Tabelle der Liga darunter.
// ==========================================
function planPromotionRelegation(finalTables) {
    const result = { promoted: [], relegated: [], lines: [], moves: [], playoffs: [], champions: [] };
    const byCountry = {};
    Object.values(GameState.leagues).forEach(l => {
        const c = l.country || 'DE';
        const t = l.tier || 1;
        ((byCountry[c] = byCountry[c] || {})[t] = byCountry[c][t] || []).push(l);
    });
    const standings = finalTables || Object.fromEntries(Object.values(GameState.leagues)
        .map(l => [l.id, computeLeagueStandings(l.id)]));
    const isReserve = (r) => Boolean((GameState.clubs[r.clubId] || {}).reserve);
    const ppg = (r) => r.points / Math.max(1, r.played);
    Object.keys(byCountry).forEach(c => {
        const tiers = Object.keys(byCountry[c]).map(Number).sort((x, y) => x - y);
        // Meister-Play-offs (MLS): Ligen einer Spielklasse mit der Regel champPlayoff
        tiers.forEach(t => {
            const grp = byCountry[c][t].filter(l => typeof getLeagueRule(l.id, 'champPlayoff') === 'number');
            if (grp.length === 0) return;
            const per = getLeagueRule(grp[0].id, 'champPlayoff');
            const title = CHAMP_PLAYOFF_NAMES[c] || 'Meister-Play-offs';
            const res = runChampionPlayoff(grp.map(l => ({ name: l.name.replace(/^MLS\s*/, ''), table: standings[l.id] })), per, title);
            if (res.champion) {
                result.champions.push({ name: title, country: c, clubId: res.champion, leagueIds: grp.map(l => l.id) });
                result.playoffs.push({ title: `${COUNTRY_FLAGS[c] || ''} ${title}-Play-offs`, lines: [...res.lines, `🏆 ${title}-Sieger: ${getAnyClubName(res.champion)}`] });
            }
        });
        tiers.forEach(t => {
            const uppers = byCountry[c][t];
            const lowers = byCountry[c][t + 1];
            if (!lowers || !lowers.length) return;
            // Liegen mehrere Staffeln übereinander (z. B. MLS Ost/West), gibt es keinen Auf-/Abstieg
            if (uppers.length !== 1) return;
            const upper = uppers[0];
            const s1 = standings[upper.id] || [];
            const sumUp = lowers.reduce((n, l) => n + getPromoCount(l.id), 0);
            const n = Math.min(getRelegCount(upper.id), sumUp, Math.floor(s1.length / 3));
            if (n <= 0) return;
            const queues = lowers.map(l => ({ l, list: (standings[l.id] || []).filter(r => !isReserve(r)), max: getPromoCount(l.id), taken: 0 }));
            const up = [];
            const upIds = new Set();
            const take = (q, row) => { up.push({ clubId: row.clubId, from: q.l.id }); upIds.add(row.clubId); q.taken++; };
            // Reihum die Besten der Staffeln (ab Runde `fromRound`); sortiert nach Punkten je Spiel
            const roundRobin = (limit, fromRound) => {
                for (let round = fromRound; up.length < limit && round < 10; round++) {
                    const cands = queues.filter(q => q.taken < q.max && q.list[round] && !upIds.has(q.list[round].clubId)).map(q => ({ q, row: q.list[round] }))
                        .sort((x, y) => ppg(y.row) - ppg(x.row) || y.row.gd - x.row.gd);
                    if (!cands.length) { if (round > 6) break; continue; }
                    cands.forEach(cd => { if (up.length < limit) take(cd.q, cd.row); });
                }
            };
            const playoffOn = lowers.some(l => getLeagueRule(l.id, 'playoff'));
            const directN = playoffOn ? Math.min(n, queues.length) : n;
            roundRobin(directN, 0);
            // Restliche Plätze über Aufstiegs-Play-offs (Platz 2–5 der Staffeln, nach Punkten je Spiel gesetzt)
            if (playoffOn && up.length < n) {
                const slots = n - up.length;
                const cands = [];
                queues.forEach(q => q.list.slice(0, PLAYOFF_RANKS).forEach(row => { if (!upIds.has(row.clubId)) cands.push({ q, row }); }));
                cands.sort((x, y) => ppg(y.row) - ppg(x.row) || y.row.gd - x.row.gd);
                const res = runPromotionPlayoff(cands.map(x => x.row.clubId), slots);
                res.winners.forEach(id => { const cd = cands.find(x => x.row.clubId === id); if (cd && !upIds.has(id)) take(cd.q, cd.row); });
                if (res.lines.length) result.playoffs.push({ title: `${COUNTRY_FLAGS[c] || ''} Aufstiegs-Play-offs ${upper.name}`, lines: [...res.lines, `⬆️ Aufsteiger: ${res.winners.map(getAnyClubName).join(', ')}`] });
            }
            if (up.length < n) roundRobin(n, 0);    // nicht genug Kandidaten: mit den nächstbesten auffüllen
            if (!up.length) return;
            const down = s1.slice(-up.length).map(r => r.clubId);
            // Absteiger auf die Staffeln verteilen, aus denen Aufsteiger kamen (Staffelgrößen bleiben gleich)
            const targets = up.map(u => u.from);
            down.forEach((cid, i) => result.moves.push({ cid, to: targets[i] || lowers[0].id }));
            up.forEach(u => result.moves.push({ cid: u.clubId, to: upper.id }));
            result.relegated.push(...down);
            result.promoted.push(...up.map(u => u.clubId));
            result.lines.push(`${COUNTRY_FLAGS[c] || ''} ${upper.name}: ⬆️ ${up.map(u => getAnyClubName(u.clubId)).join(', ')} • ⬇️ ${down.map(getAnyClubName).join(', ')}`);
        });
    });
    return result;
}

function commitPromotionRelegation(plan) {
    plan.moves.forEach(m => { if (GameState.clubs[m.cid]) GameState.clubs[m.cid].leagueId = m.to; });
    return plan;
}

function applyPromotionRelegation() {
    return commitPromotionRelegation(planPromotionRelegation());
}

// Tabellen-Markierungen je Liga (Europapokal-Plätze, Auf-/Abstieg, Play-offs)
function getRankZone(leagueId, rank, size) {
    const lg = GameState.leagues[leagueId];
    const tier = (lg && lg.tier) || 1;
    const country = (lg && lg.country) || 'DE';
    const promo = getPromoCount(leagueId);
    const releg = getRelegCount(leagueId);
    const champ = getLeagueRule(leagueId, 'champPlayoff');
    if (typeof champ === 'number') return rank <= champ ? 'el' : '';
    if (tier === 1) {
        const hasLower = Object.values(GameState.leagues).some(l => (l.country || 'DE') === country && (l.tier || 1) === 2);
        if (!UEFA_EXCLUDED.includes(country)) {
            const cl = EURO_ALLOCATION.cl[country] ?? EURO_ALLOCATION.cl._;
            const el = (EURO_ALLOCATION.el[country] ?? EURO_ALLOCATION.el._) + 1;
            const ecl = EURO_ALLOCATION.ecl[country] ?? EURO_ALLOCATION.ecl._;
            if (rank <= cl) return 'cl';
            if (rank <= cl + el) return 'el';
            if (rank <= cl + el + ecl) return 'ecl';
        }
        if (hasLower && rank > size - releg) return 'down';
        return '';
    }
    const hasUpperTier = Object.values(GameState.leagues).some(l => (l.country || 'DE') === country && (l.tier || 1) === tier - 1);
    if (hasUpperTier) {
        if (getLeagueRule(leagueId, 'playoff')) {
            if (rank === 1) return 'cl';
            if (rank <= PLAYOFF_RANKS) return 'el';
        } else if (rank <= promo) return 'cl';
    }
    const hasLowerTier = Object.values(GameState.leagues).some(l => (l.country || 'DE') === country && (l.tier || 1) === tier + 1);
    if (hasLowerTier && rank > size - releg) return 'down';
    return '';
}

function getRankZoneLegend(leagueId) {
    const lg = GameState.leagues[leagueId];
    const tier = (lg && lg.tier) || 1;
    const country = (lg && lg.country) || 'DE';
    const promo = getPromoCount(leagueId);
    const releg = getRelegCount(leagueId);
    const champ = getLeagueRule(leagueId, 'champPlayoff');
    if (typeof champ === 'number') return `🟦 ${CHAMP_PLAYOFF_NAMES[country] || 'Meister'}-Play-offs (Platz 1–${champ}) • kein Abstieg`;
    if (tier === 1) {
        if (UEFA_EXCLUDED.includes(country)) return `Kein Europapokal-Startrecht • 🟥 Abstieg (letzte ${releg}, falls 2. Liga geladen)`;
        return `🟩 Champions League • 🟦 Europa League • 🟪 Conference League • 🟥 Abstieg (letzte ${releg}, falls 2. Liga geladen)`;
    }
    const hasLowerTier = Object.values(GameState.leagues).some(l => (l.country || 'DE') === country && (l.tier || 1) === tier + 1);
    const down = hasLowerTier ? ` • 🟥 Abstieg (letzte ${releg})` : '';
    if (getLeagueRule(leagueId, 'playoff')) return `🟩 Aufstieg (Gruppensieger) • 🟦 Aufstiegs-Play-offs (Platz 2–${PLAYOFF_RANKS})${down}`;
    return `🟩 Aufstieg (Platz 1–${promo})${down}`;
}

// ==========================================
// MODUL: TABELLE, SPIELTAG & TORJÄGER
// ==========================================
function renderLeagueView(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;

    ensureAllSchedulesInitialized(false);

    if (!UI.selectedLeagueViewId || !GameState.leagues[UI.selectedLeagueViewId]) {
        UI.selectedLeagueViewId = club.leagueId;
    }

    const totalMds = getLeagueTotalMatchdays(UI.selectedLeagueViewId);
    if (!UI.selectedFixtureMatchday || UI.selectedFixtureMatchday < 1 || UI.selectedFixtureMatchday > totalMds) {
        UI.selectedFixtureMatchday = Math.min(totalMds, GameState.meta.matchday);
    }

    const myCountry = GameState.leagues[club.leagueId]?.country || 'DE';
    const sortedLeagues = Object.values(GameState.leagues)
        .sort((a, b) => ((a.country || 'DE') === myCountry ? -1 : 0) - ((b.country || 'DE') === myCountry ? -1 : 0) || (a.country || '').localeCompare(b.country || '') || (a.tier || 1) - (b.tier || 1));
    const optHtml = (l) => `<option value="${l.id}" ${l.id === UI.selectedLeagueViewId ? 'selected' : ''}>${COUNTRY_FLAGS[l.country || 'DE'] || ''} ${l.name}</option>`;
    const playableL = sortedLeagues.filter(l => isPlayableCountry(l.country || 'DE'));
    const backgroundL = sortedLeagues.filter(l => !isPlayableCountry(l.country || 'DE'));
    const leagueOptions = backgroundL.length === 0
        ? sortedLeagues.map(optHtml).join('')
        : `<optgroup label="⚽ Spielbare Länder">${playableL.map(optHtml).join('')}</optgroup><optgroup label="🌍 Im Hintergrund simuliert">${backgroundL.map(optHtml).join('')}</optgroup>`;

    const isPreseason = GameState.meta.phase === 'preseason';
    const userMaxMd = getLeagueTotalMatchdays(club.leagueId);
    const nextMatchBanner = buildNextEventBannerHtml(true);

    let contentHtml = "";
    if (UI.leagueSubTab === 'club' && UI.viewedClubId && GameState.clubs[UI.viewedClubId]) {
        contentHtml = buildTransferNegotiationPanelHtml() + buildTransferWindowBannerHtml(true) + buildClubSquadHtml(UI.viewedClubId);
    } else if (UI.leagueSubTab === 'table' || UI.leagueSubTab === 'club') {
        UI.leagueSubTab = 'table';
        contentHtml = buildStandingsTableHtml(UI.selectedLeagueViewId);
    } else if (UI.leagueSubTab === 'fixtures') {
        contentHtml = buildFixturesTabHtml(UI.selectedLeagueViewId, UI.selectedFixtureMatchday, totalMds);
    } else {
        contentHtml = buildTopScorersTabHtml(UI.selectedLeagueViewId);
    }

    viewport.innerHTML = `
        <h2 class="section-title">🏆 LIGA, TABELLE & SPIELTAG</h2>

        ${nextMatchBanner}

        <div class="bmh-box" style="padding:6px; margin-bottom:8px;">

            <select id="league-view-select" class="bmh-select" style="margin-bottom:0;">
                ${leagueOptions}
            </select>
        </div>

        <div class="sub-tab-bar">
            <button class="sub-tab-btn ${UI.leagueSubTab === 'table' ? 'active' : ''}" data-lsub="table">📊 TABELLE</button>
            <button class="sub-tab-btn ${UI.leagueSubTab === 'fixtures' ? 'active' : ''}" data-lsub="fixtures">⚽ SPIELTAG</button>
            <button class="sub-tab-btn ${UI.leagueSubTab === 'scorers' ? 'active' : ''}" data-lsub="scorers">🥅 TORJÄGER</button>
        </div>

        ${contentHtml}
    `;

    bindNextEventBanner();
    document.getElementById('league-view-select').addEventListener('change', (e) => {
        UI.selectedLeagueViewId = e.currentTarget.value;
        UI.openMatchKey = null;
        UI.viewedClubId = null;
        UI.viewedPlayerId = null;
        if (UI.leagueSubTab === 'club') UI.leagueSubTab = 'table';
        activeNegotiation = null;
        renderLeagueView(viewport);
    });
    document.querySelectorAll('[data-lsub]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.leagueSubTab = e.currentTarget.dataset.lsub;
            UI.openMatchKey = null;
            UI.viewedClubId = null;
            activeNegotiation = null;
            renderLeagueView(viewport);
        });
    });
    // Kader eines Vereins aus der Tabelle öffnen
    viewport.querySelectorAll('.club-row[data-clubid]').forEach(row => {
        row.addEventListener('click', () => {
            UI.viewedClubId = row.dataset.clubid;
            UI.viewedPlayerId = null;
            UI.leagueSubTab = 'club';
            activeNegotiation = null;
            renderLeagueView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    if (UI.leagueSubTab === 'club' && UI.viewedClubId) {
        bindClubSquadView(viewport, () => renderLeagueView(viewport));
        bindTransferNegotiationPanel(() => renderLeagueView(viewport));
    }

    viewport.querySelectorAll('.mrow[data-mkey]').forEach(row => {
        const toggle = () => {
            UI.openMatchKey = UI.openMatchKey === row.dataset.mkey ? null : row.dataset.mkey;
            renderLeagueView(viewport);
        };
        row.addEventListener('click', toggle);
        row.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } });
    });
    if (UI.leagueSubTab === 'fixtures') {
        const prevBtn = document.getElementById('btn-md-prev');
        const nextBtn = document.getElementById('btn-md-next');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
            UI.selectedFixtureMatchday = Math.max(1, UI.selectedFixtureMatchday - 1);
                UI.openMatchKey = null;
                renderLeagueView(viewport);
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                UI.selectedFixtureMatchday = Math.min(totalMds, UI.selectedFixtureMatchday + 1);
                UI.openMatchKey = null;
                renderLeagueView(viewport);
            });
        }
    }
}

function buildStandingsTableHtml(leagueId) {
    const standings = computeLeagueStandings(leagueId);
    const league = GameState.leagues[leagueId];
    const isTopTier = !league || (league.tier || 1) === 1;

    if (standings.length === 0) {
        return `<div class="bmh-box"><p>Keine Vereine in dieser Liga.</p></div>`;
    }

    return `
        <div class="bmh-box" style="padding:6px;">
            <table class="bmh-table">
                <thead>
                    <tr>
                        <th style="width:10%;">PL</th>
                        <th style="width:38%;">VEREIN</th>
                        <th style="width:9%;">SP</th>
                        <th style="width:17%;">S-U-N</th>
                        <th style="width:14%;">TORE</th>
                        <th style="width:12%;">PKT</th>
                    </tr>
                </thead>
                <tbody>
                    ${standings.map((row, idx) => {
                        const rank = idx + 1;
                        const isUser = row.clubId === GameState.activeClubId;
                        const badgeClass = getRankZone(leagueId, rank, standings.length);
                        return `
                          <tr class="club-row ${isUser ? 'table-row-user' : ''}" data-clubid="${row.clubId}" style="cursor:pointer;" title="Kader anzeigen">
                              <td><span class="rank-badge ${badgeClass}">${rank}</span></td>
                              <td title="${escHtml(row.name)}">${typeof clubCrestHtml === "function" ? clubCrestHtml(GameState.clubs[row.clubId]) : ""}${escHtml(row.name)} <span style="font-size:0.6rem; color:#777;">›</span></td>
                            <td>${row.played}</td>
                            <td style="font-size:0.68rem;">${row.won}-${row.drawn}-${row.lost}</td>
                            <td style="font-size:0.68rem;">${row.gf}:${row.ga}</td>
                            <td><strong>${row.points}</strong></td>
                        </tr>
                    `}).join('')}
                </tbody>
            </table>
            <p style="font-size:0.64rem; color:#444; margin-top:6px;">
                ${getRankZoneLegend(leagueId)}<br>👆 Tippe auf einen Verein, um den Kader zu sehen und Spieler abzuwerben.
            </p>
        </div>
    `;
}

function buildFixturesTabHtml(leagueId, mdNum, totalMds) {
    const sched = GameState.schedule[leagueId];
    const mdObj = sched?.matchdays.find(m => m.matchday === mdNum);
    const report = GameState.lastMatchReport;

    let reportHtml = "";
    if (report && report.match && report.matchday === mdNum && report.match.leagueId === leagueId) {
        const m = report.match;
        const eventsHtml = m.events && m.events.length > 0
            ? m.events.map(ev => `⚽ ${ev.minute}' ${ev.playerName} (${ev.side === 'home' ? 'Heim' : 'Gast'})`).join('<br>')
            : 'Keine Tore gefallen (0:0 Taktikschlacht)';

        reportHtml = `
            <div class="match-report-card">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="color:var(--ic-gold); font-weight:bold;">📺 SPIELBERICHT • ST ${report.matchday}</span>
                    ${m.isHome ? `<span style="font-size:0.66rem; color:var(--ic-sage);">👥 ${report.visitors.toLocaleString('de-DE')} Zuschauer</span>` : `<span style="font-size:0.66rem; color:var(--ic-sage);">Auswärtsspiel</span>`}
                </div>

                <div class="match-report-score">
                    <span class="match-report-team">${m.homeName}</span>
                    <span class="match-report-result">${m.homeGoals} : ${m.awayGoals}</span>
                    <span class="match-report-team away">${m.awayName}</span>
                </div>

                <div class="match-events-list">${eventsHtml}</div>

                <div class="finance-recap">
                    <strong>💰 SPIELTAGS-BILANZ:</strong><br>
                    ${report.ticketIncome > 0 ? `• Zuschauereinnahmen: <span style="color:var(--ic-lime);">+${formatMoneyShort(report.ticketIncome)}</span><br>` : ''}
                    ${report.sponsorIncome > 0 ? `• Sponsoren & Prämien: <span style="color:var(--ic-lime);">+${formatMoneyShort(report.sponsorIncome)}</span><br>` : ''}
                    • Spielergehälter: <span style="color:#ff8787;">-${formatMoneyShort(report.salaryCost)}</span><br>
                    • <strong>Netto-Saldo: <span style="color:${report.netBalance >= 0 ? 'var(--ic-lime)' : '#ff8787'};">${report.netBalance >= 0 ? '+' : ''}${formatMoneyShort(report.netBalance)}</span></strong>
                    
                </div>
            </div>
        `;
    }

    const matchesHtml = !mdObj ? '<p>Kein Spielplan gefunden.</p>' : mdObj.matches.map((m, midx) => {
        const homeName = GameState.clubs[m.homeId]?.name || m.homeId;
        const awayName = GameState.clubs[m.awayId]?.name || m.awayId;
        const isUserMatch = m.homeId === GameState.activeClubId || m.awayId === GameState.activeClubId;
        let scoreText = (m.homeGoals !== null && m.awayGoals !== null)
            ? `${m.homeGoals} : ${m.awayGoals}`
            : 'vs.';
        if (m.postponed) scoreText = `${getWeather(m.weather).icon} ABG.`;
        const wIcon = (m.weather && !m.postponed) ? `<span style="font-size:0.62rem;" title="${getWeather(m.weather).label}">${getWeather(m.weather).icon}</span>` : '';
        const mkey = `L:${leagueId}:${mdNum}:${midx}`;
        const played = m.homeGoals !== null && m.awayGoals !== null && !m.postponed;
        const open = played && UI.openMatchKey === mkey;
        return `
            <div class="fixture-row ${isUserMatch ? 'user-match' : ''} ${played ? 'mrow' : ''}" ${played ? `data-mkey="${mkey}" role="button" tabindex="0" title="Torschützen, Karten & Wechsel anzeigen"` : ''}>
                <span class="fixture-team" title="${homeName}">${homeName}</span>
                <span class="fixture-score ${m.homeGoals === null ? 'unplayed' : ''}" title="${m.postponed ? 'Abgesagt: ' + getWeather(m.weather).label + ' – wird nachgeholt' : (m.wasPostponed ? 'Nachholspiel' : '')}">${scoreText}</span>
                <span class="fixture-team away" title="${awayName}">${awayName}</span>
                ${wIcon}
                ${played ? `<span style="font-size:0.62rem; color:#777;">${open ? '▴' : '▾'}</span>` : ''}
            </div>
            ${open ? `<div class="match-detail-wrap">${buildFinishedMatchDetailHtml(m, `${m.homeId}|${m.awayId}|${leagueId}|${mdNum}`, mkey)}</div>` : ''}
        `;
    }).join('');

    return `
        ${reportHtml}

        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <button id="btn-md-prev" class="bmh-btn small-btn" ${mdNum <= 1 ? 'disabled' : ''}>◀ VOR</button>
                <strong style="font-size:0.80rem; color:var(--ic-green); text-align:center;">SPIELTAG ${mdNum} / ${totalMds}<br><span style="font-size:0.64rem; font-weight:normal;">${mdObj && mdObj.date ? formatGameDate(mdObj.date, true) : ''}</span></strong>
                <button id="btn-md-next" class="bmh-btn small-btn" ${mdNum >= totalMds ? 'disabled' : ''}>ZUR ▶</button>
            </div>
            ${matchesHtml}
        </div>
    `;
}

function buildTopScorersTabHtml(leagueId) {
    const scorers = getLeagueTopScorers(leagueId);
    if (scorers.length === 0) {
        return `
            <div class="bmh-box">
                <p style="font-size:0.78rem;">In dieser Saison wurden noch keine Tore erzielt. Simuliere den 1. Spieltag mit <strong>WEITER ▶</strong>!</p>
            </div>
        `;
    }

    return `
        <div class="bmh-box" style="padding:6px;">
            <table class="bmh-table">
                <thead>
                    <tr>
                        <th style="width:11%;">PL</th>
                        <th style="width:41%;">SPIELER</th>
                        <th style="width:34%;">VEREIN</th>
                        <th style="width:14%;">TORE</th>
                    </tr>
                </thead>
                <tbody>
                    ${scorers.map((p, idx) => {
                        const isUser = p.clubId === GameState.activeClubId;
                        const cName = GameState.clubs[p.clubId]?.name || '-';
                        return `
                        <tr class="${isUser ? 'table-row-user' : ''}">
                            <td><strong>${idx + 1}.</strong></td>
                            <td title="${p.name}"><strong>${p.name}</strong> (${p.pos})</td>
                            <td title="${cName}">${cName}</td>
                            <td><strong style="color:var(--ic-green);">⚽ ${p.seasonGoals}</strong></td>
                        </tr>
                    `}).join('')}
                </tbody>
            </table>
        </div>
    `;
}

