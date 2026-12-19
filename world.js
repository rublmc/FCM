// ==========================================
// FC MANAGER 27 - MODUL: WELT
// Datum & Kalender, Spielwochen-Slots, Wetter & Spielabsagen,
// Nachholspiele, Postfach, Geburtstage, Trainerstab, KI-Kader, Finanzen
// ==========================================

// ==========================================
// DATUM & SPIELUHR
// ==========================================
const WEEKDAYS_DE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

function pad2(n) { return String(n).padStart(2, '0'); }
function toISODate(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function fromISODate(s) {
    if (!s || typeof s !== 'string') return new Date(2026, 6, 6);
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
}
function addDaysDate(d, n) { const r = new Date(d.getTime()); r.setDate(r.getDate() + n); return r; }

function formatGameDate(iso, long = false) {
    const d = fromISODate(iso);
    const wd = WEEKDAYS_DE[d.getDay()];
    if (long) return `${wd}, ${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
    return `${wd} ${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${String(d.getFullYear()).slice(-2)}`;
}

function getIsoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}

function getSeasonStartYear() {
    return parseInt(String(GameState.meta.season || "2026/27").split('/')[0], 10) || 2026;
}

function getPreseasonStartDate() {
    let d = new Date(getSeasonStartYear(), 6, 6);
    while (d.getDay() !== 1) d = addDaysDate(d, 1);
    return d;
}

function getPreseasonWeekDate(week) {
    return toISODate(addDaysDate(getPreseasonStartDate(), 7 * ((week || 1) - 1)));
}

function getLeagueCountry(leagueId) {
    return (GameState.leagues[leagueId] && GameState.leagues[leagueId].country) || "DE";
}

function getWinterBreakWeeks(leagueId) {
    const c = getLeagueCountry(leagueId);
    return Object.prototype.hasOwnProperty.call(WINTER_BREAK_WEEKS, c) ? WINTER_BREAK_WEEKS[c] : 2;
}

function getFirstHalfLastMatchday(leagueId) {
    return Math.ceil(getLeagueTotalMatchdays(leagueId) / 2);
}

function getUserLeagueId() {
    const club = GameState.clubs[GameState.activeClubId];
    return club ? club.leagueId : Object.keys(GameState.leagues)[0];
}

// Jedem Spieltag ein Datum (Samstag) zuweisen – inkl. Winterpause & Länderspielpausen
function ensureScheduleDates(leagueId) {
    const sched = GameState.schedule[leagueId];
    if (!sched || !Array.isArray(sched.matchdays) || sched.matchdays.length === 0) return;
    if (sched.matchdays.every(m => m.date) && sched.seasonLabel === GameState.meta.season) return;
    const total = sched.matchdays.length;
    const half = Math.ceil(total / 2);
    const wb = getWinterBreakWeeks(leagueId);
    const intlBreaks = total <= 34 ? [3, 7, 11] : [4, 8, 12];   // 3 Länderspielpausen im Herbst
    let d = addDaysDate(getPreseasonStartDate(), 33);
    while (d.getDay() !== 6) d = addDaysDate(d, 1);
    sched.matchdays.forEach((md, i) => {
        md.date = toISODate(d);
        d = addDaysDate(d, 7);
        if (i + 1 === half && wb > 0) d = addDaysDate(d, 7 * wb);
        if (intlBreaks.includes(i + 1)) d = addDaysDate(d, 7);
    });
    sched.seasonLabel = GameState.meta.season;
}

function getMatchdayDate(leagueId, md) {
    ensureLeagueSchedule(leagueId, false);
    ensureScheduleDates(leagueId);
    const sched = GameState.schedule[leagueId];
    if (!sched || !sched.matchdays.length) return getPreseasonWeekDate(4);
    const obj = sched.matchdays.find(m => m.matchday === md);
    if (obj && obj.date) return obj.date;
    const last = sched.matchdays[sched.matchdays.length - 1];
    return toISODate(addDaysDate(fromISODate(last.date), 7 * (md - last.matchday)));
}

// ==========================================
// SPIELWOCHEN-SLOTS (englische Wochen)
// Slot k = Woche VOR Liga-Spieltag k (unter der Woche).
// Slots > letzter Spieltag = Wochen nach Saisonende (Finals, Nachholspiele).
// ==========================================
function getSlotDate(slot, weekdayOffset = -3) {
    const lid = getUserLeagueId();
    const total = getLeagueTotalMatchdays(lid);
    if (slot <= total) return toISODate(addDaysDate(fromISODate(getMatchdayDate(lid, slot)), weekdayOffset));
    const last = fromISODate(getMatchdayDate(lid, total));
    return toISODate(addDaysDate(last, 7 * (slot - total) + weekdayOffset));
}

// Gesperrter Slot: erste Woche nach der Winterpause (fällt in die Pause)
function isBlockedSlot(slot) {
    const lid = getUserLeagueId();
    const half = getFirstHalfLastMatchday(lid);
    return slot <= 1 || (getWinterBreakWeeks(lid) > 0 && slot === half + 1);
}

function getWinterWeekDate(week) {
    const wb = GameState.winterBreak;
    if (!wb) return getPreseasonWeekDate(1);
    return toISODate(addDaysDate(fromISODate(wb.startISO), 7 * ((week || 1) - 1)));
}

// Datum des NÄCHSTEN eigenen Ereignisses
function getCurrentGameDate() {
    const club = GameState.clubs[GameState.activeClubId];
    const ph = GameState.meta.phase;
    if (ph === 'preseason') return getPreseasonWeekDate(GameState.meta.preseasonWeek || 1);
    if (ph === 'winter' && GameState.winterBreak) return getWinterWeekDate(GameState.winterBreak.currentWeek || 1);
    if (!club) return getPreseasonWeekDate(1);
    const ev = getNextUserEvent();
    if (ev && ev.type !== 'league') return ev.date;
    const lid = club.leagueId;
    const total = getLeagueTotalMatchdays(lid);
    const md = GameState.meta.matchday;
    if (md <= total) return getMatchdayDate(lid, md);
    const pending = getPendingEvents();
    if (pending.length > 0) return pending[0].date;
    return toISODate(addDaysDate(fromISODate(getMatchdayDate(lid, total)), 2));
}

function syncGameClock() {
    const newISO = getCurrentGameDate();
    const oldISO = GameState.meta.currentDate;
    if (oldISO && newISO > oldISO) processBirthdays(oldISO, newISO);
    if (oldISO && newISO > oldISO) intlPrepare(newISO);      // Kader für Länderspiele berufen
    if (oldISO && newISO > oldISO) processTrainingDays(oldISO, newISO);
    if (oldISO && newISO > oldISO) finalizeDueCamps(newISO);
    if (oldISO && newISO > oldISO) recoverAiFitness(oldISO, newISO);     // v1.31: Erholung der KI-Spieler
    if (oldISO && newISO > oldISO) processFinanceHealth(newISO);          // v1.31: Finanzlage prüfen (Transfersperre)          // v1.30: beendete Trainingslager auswerten
    if (oldISO && newISO > oldISO) processStaffApplicants(oldISO, newISO);   // v1.30: neue Bewerber für freie Stellen
    if (oldISO && newISO > oldISO) processSponsorMarket(oldISO, newISO);     // v1.30: Sponsorenangebote laufen ab / neue kommen
    if (oldISO && newISO > oldISO) processAcademyDaily(oldISO, newISO);      // v1.35: Scouting, NLZ, Kredit, Budgetvorgabe
    if (!oldISO || newISO > oldISO) {
        GameState.meta.currentDate = newISO;
        onTransferClockAdvance(oldISO, newISO);
        processStadiumProject();
    }
    if (oldISO && newISO > oldISO) intlProcess(newISO);      // Länderspiele austragen
    // v1.22: taggenaue Termine ausführen und den Wochenablauf für die Tagesansicht vorbereiten
    if (oldISO && newISO > oldISO) {
        processAgenda(oldISO, newISO);
        try { pendingDayRun = buildDayRun(oldISO, newISO); } catch (e) { pendingDayRun = null; }
    }
}

// ==========================================
// GEBURTSTAGE
// ==========================================
function generateBirthday(id) {
    let h = 0;
    for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `${pad2(1 + (h % 12))}-${pad2(1 + ((h >>> 5) % 28))}`;
}

function processBirthdays(oldISO, newISO) {
    const o = fromISODate(oldISO);
    const n = fromISODate(newISO);
    GameState.players.forEach(p => {
        if (!p.birthday) p.birthday = generateBirthday(p.id);
        const [mm, dd] = p.birthday.split('-').map(Number);
        for (let y = o.getFullYear(); y <= n.getFullYear(); y++) {
            const bd = new Date(y, mm - 1, dd);
            if (bd > o && bd <= n) {
                p.age = (p.age || 25) + 1;
                if (p.clubId === GameState.activeClubId) {
                    adjustPlayerMotivation(p, 3);
                    addInbox('🎂', `Geburtstag: ${p.name} wird ${p.age}`,
                        buildBirthdayText(p, formatGameDate(toISODate(bd), true)),
                        'birthday', toISODate(bd));
                }
            }
        }
    });
}

// ==========================================
// POSTFACH
// ==========================================
// v1.29: Postfach-Gruppen für die Filter-Reiter
const INBOX_GROUPS = {
    important: { icon: '⭐', label: 'WICHTIG' },
    transfer: { icon: '💼', label: 'TRANSFERS' },
    players: { icon: '👥', label: 'SPIELER' },
    club: { icon: '🏟️', label: 'VEREIN' },
    press: { icon: '📰', label: 'PRESSE' }
};
const INBOX_CAT_GROUP = {
    transfer: 'transfer', loan: 'transfer',
    injury: 'players', discipline: 'players', mood: 'players', birthday: 'players', training: 'players', squad: 'players', private: 'players', youth: 'players', contract: 'players',
    newspaper: 'press', press: 'press', interview: 'press'
};
const INBOX_LIMIT = 150;
// Wichtig = Nachricht mit Handlung (Angebot, Anfrage …) oder Präsidium/Trainer-Themen
function isInboxImportant(m) {
    if (m.action && m.action.type !== 'newspaper') return true;
    return /^(Angebot für|Anfrage für|Wechselwunsch|Ultimatum|Entlassung|Krisengespräch)/i.test(m.title || '') || (m.cat === 'coach');
}
function inboxGroupOf(m) {
    if (isInboxImportant(m)) return 'important';
    return INBOX_CAT_GROUP[m.cat] || 'club';
}
// v1.29: Nebensächliche Meldungen werden pro Woche in EINER Nachricht gebündelt
const INBOX_DIGESTS = [
    { key: 'tr', icon: '📰', cat: 'transfer', title: 'Transfer-Ticker der Woche', test: (icon, title, cat) => cat === 'transfer' && (icon === '📰' || /^Transferliste: /.test(title || '')), setting: 'transferNews' },
    { key: 'wd', icon: '⌛', cat: 'transfer', title: 'Zurückgezogene Angebote', test: (icon, title, cat) => cat === 'transfer' && /^Angebot zurückgezogen/.test(title || '') },
    { key: 'bd', icon: '🎂', cat: 'birthday', title: 'Geburtstage der Woche', test: (icon, title, cat) => cat === 'birthday' }
];
function addInbox(icon, title, text, cat = 'info', dateISO = null, action = null) {
    if (!Array.isArray(GameState.inbox)) GameState.inbox = [];
    const date = dateISO || GameState.meta.currentDate || getCurrentGameDate();
    const dg = !action && INBOX_DIGESTS.find(d => d.test(icon, title, cat));
    if (dg) {
        if (dg.setting && typeof getSetting === 'function' && getSetting(dg.setting) === false) return;
        const wk = `${dg.key}:${fromISODate(date).getFullYear()}-${getIsoWeek(fromISODate(date))}`;
        const digest = GameState.inbox.find(m => m.digest === wk);
        const block = `▸ ${title}\n${String(text || '').trim()}`;
        if (digest) {
            digest.text = `${digest.text}\n\n${block}`;
            digest.count = (digest.count || 1) + 1;
            digest.title = `${dg.title} (${digest.count} Meldungen)`;
            if (digest.read) { digest.read = false; GameState.inbox = [digest, ...GameState.inbox.filter(m => m !== digest)]; }
            return;
        }
        GameState.inbox.unshift({ id: `msg_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, date, icon: dg.icon, title: dg.key === 'bd' ? title : `${dg.title} (1 Meldung)`, text: block, cat: dg.cat, digest: wk, count: 1, action: null, read: false });
        pruneInbox();
        return;
    }
    GameState.inbox.unshift({
        id: `msg_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
        date,
        icon, title, text, cat,
        action,
        read: false
    });
    pruneInbox();
}
// v1.29: Beim Aufräumen fliegen zuerst GELESENE Nachrichten raus, dann ungelesene Nebensachen – nie Nachrichten mit Handlung
function pruneInbox() {
    const inbox = GameState.inbox;
    if (inbox.length <= INBOX_LIMIT) return;
    const drop = (pred) => {
        for (let i = inbox.length - 1; i >= 0 && inbox.length > INBOX_LIMIT; i--) if (pred(inbox[i])) inbox.splice(i, 1);
    };
    drop(m => m.read && !isInboxImportant(m));
    drop(m => m.read);
    drop(m => !isInboxImportant(m) && ['birthday', 'training', 'private', 'newspaper'].includes(m.cat));
    drop(m => !isInboxImportant(m));
    if (inbox.length > INBOX_LIMIT + 30) inbox.length = INBOX_LIMIT + 30;
}
function getUnreadInboxCount() {
    return (GameState.inbox || []).filter(m => !m.read).length;
}

// ==========================================
// INITIALISIERUNG ALTER SPIELSTÄNDE & NEUER FELDER
// ==========================================
function ensureWorldInitialized() {
    if (!Array.isArray(GameState.inbox)) GameState.inbox = [];
    if (!Array.isArray(GameState.catchUps)) GameState.catchUps = [];
    if (!GameState.staff || typeof GameState.staff !== 'object') GameState.staff = {};
    if (!Array.isArray(GameState.staffOffers)) GameState.staffOffers = [];
    if (!GameState.negoBlocks || typeof GameState.negoBlocks !== 'object') GameState.negoBlocks = {};
    if (!GameState.prevStandings) GameState.prevStandings = {};
    if (!GameState.cupHistory) GameState.cupHistory = {};
    if (!Array.isArray(GameState.matchReports)) GameState.matchReports = [];
    if (!Array.isArray(GameState.transferOffers)) GameState.transferOffers = [];
    if (typeof GameState.meta.tick !== 'number') GameState.meta.tick = 0;
    if (GameState.meta.weatherSeason !== GameState.meta.season) {
        GameState.meta.harshWinter = Math.random() < 0.2;
        GameState.meta.weatherSeason = GameState.meta.season;
    }
    GameState.players.forEach(p => {
        if (!p.birthday) p.birthday = generateBirthday(p.id);
        if (typeof p.injuredMatches !== 'number') p.injuredMatches = 0;
    });
    // Alte Nachholspiele (v1.3) auf Slot-Logik umstellen
    GameState.catchUps.forEach(cu => {
        if (typeof cu.slot !== 'number') cu.slot = cu.dueMd || 1;
    });
    ensureFinanceLedger();
    ensureSquadsPlayable();
}

function ensureSquadsPlayable() {
    return withClubIndex(fillPlayableSquads);
}

function fillPlayableSquads() {
    const seasonEnd = getCurrentSeasonEndYear();
    let userFilled = 0;
    Object.values(GameState.clubs).forEach(club => {
        let sq = getClubPlayers(club.id);
        const isUser = club.id === GameState.activeClubId;
        if (isUser && sq.length >= 11) return;
        if (!isUser && !sq.some(p => p.pos === 'TW')) {
            const avg = getClubAverageRating(club.id);
            if (sq.length >= MAX_SQUAD_SIZE) {
                const surplus = [...sq].filter(p => !p.loanFrom && !p.pendingMove).sort((a,b) => a.rating - b.rating)[0];
                if (surplus) movePlayerToClub(surplus, 'free');
            }
            // Wenn kein sicherer Abgang möglich ist, hat Spielbarkeit Vorrang.
            appendIndexedPlayer(createGeneratedPlayer(club.id, 'TW', avg, seasonEnd));
            sq = getClubPlayers(club.id);
        }
        if (!isUser && sq.length >= 16) return;
        const avg = getClubAverageRating(club.id);
        computeSquadNeeds(sq).forEach(pos => {
            appendIndexedPlayer(createGeneratedPlayer(club.id, pos, avg, seasonEnd));
            if (isUser) userFilled++;
        });
    });
    if (userFilled > 0) {
        addInbox('📋', 'Kader aufgefüllt', `Dein Kader war zu klein für den Spielbetrieb. ${userFilled} Spieler aus der zweiten Mannschaft wurden in den Profikader übernommen.`, 'squad');
    }
}

function getClubAverageRating(clubId) {
    const sq = [...getClubPlayers(clubId)].sort((a, b) => b.rating - a.rating).slice(0, 15);
    if (sq.length === 0) {
        const lg = GameState.leagues[GameState.clubs[clubId]?.leagueId];
        return lg && (lg.tier || 1) > 1 ? 6.0 : 6.8;
    }
    return sq.reduce((s, p) => s + p.rating, 0) / sq.length;
}

// ==========================================
// WETTER & SPIELABSAGEN
// ==========================================
function weightedPick(weights) {
    const entries = Object.entries(weights).filter(([, w]) => w > 0);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [k, w] of entries) {
        if (r < w) return k;
        r -= w;
    }
    return entries[0] ? entries[0][0] : 'cloudy';
}

function rollWeather(iso, country, allowExtreme = true) {
    const m = fromISODate(iso).getMonth() + 1;
    const snowF = ({ DE: 1, AT: 1.6, CH: 1.6, EN: 0.4, ES: 0.15, IT: 0.35, FR: 0.6, NL: 0.7 })[country] ?? 1;
    const rainF = ({ EN: 1.4, NL: 1.2, ES: 0.6, IT: 0.8 })[country] ?? 1;
    const sunF = ({ ES: 1.6, IT: 1.4, FR: 1.1 })[country] ?? 1;
    const harsh = GameState.meta.harshWinter ? 3 : 1;
    const isWinter = [12, 1, 2].includes(m);

    if (allowExtreme) {
        const ext = [];
        if (isWinter) ext.push(['blizzard', 0.006 * snowF * harsh], ['icy', 0.006 * snowF * harsh], ['storm', 0.003]);
        else if ([3, 11].includes(m)) ext.push(['icy', 0.003 * snowF * harsh], ['storm', 0.005]);
        else if (m === 10) ext.push(['storm', 0.004]);
        else if (m >= 5 && m <= 9) ext.push(['thunder', 0.007]);
        let r = Math.random();
        for (const [k, p] of ext) {
            if (r < p) return k;
            r -= p;
        }
    }
    if (isWinter) return weightedPick({ sunny: 10 * sunF, cloudy: 28, rain: 18 * rainF, fog: 12, wind: 6, snow: 14 * snowF, frost: 12 * snowF });
    if ([3, 11].includes(m)) return weightedPick({ sunny: 14 * sunF, cloudy: 28, rain: 24 * rainF, heavyrain: 7 * rainF, fog: 10, wind: 7, snow: 4 * snowF, frost: 4 * snowF });
    if ([4, 10].includes(m)) return weightedPick({ sunny: 28 * sunF, cloudy: 30, rain: 22 * rainF, heavyrain: 6 * rainF, fog: 6, wind: 5 });
    return weightedPick({ sunny: 44 * sunF, cloudy: 22, rain: 14 * rainF, heavyrain: 6 * rainF, heat: [6, 7, 8].includes(m) ? 14 * sunF : 4 });
}

function getWeather(key) {
    return WEATHER_TYPES[key] || WEATHER_TYPES.cloudy;
}

function clubHasTopPitch(club) {
    const st = (club && club.stadium) || {};
    return Boolean(st.heating) || (st.capacity || 0) >= 40000;
}

function shouldCancelMatch(weatherKey, homeClub) {
    const w = WEATHER_TYPES[weatherKey];
    if (!w || !w.extreme) return false;
    const top = clubHasTopPitch(homeClub);
    let p = w.pitch ? (top ? 0.07 : 0.50) : (top ? 0.12 : 0.30);
    if (!w.pitch && homeClub && homeClub.stadium && homeClub.stadium.roof) p *= 0.7;
    return Math.random() < p;
}

// ==========================================
// NACHHOLSPIELE – ohne Überschneidung mit Pokal / Europapokal
// ==========================================
function isClubBusyInSlot(clubId, slot) {
    if ((GameState.catchUps || []).some(c => c.slot === slot && (c.homeId === clubId || c.awayId === clubId))) return true;
    return isClubInCupSlot(clubId, slot);
}

function findCatchUpSlot(homeId, awayId, fromMd) {
    const total = getLeagueTotalMatchdays(getUserLeagueId());
    for (let k = fromMd + 2; k < total + 30; k++) {
        if (isBlockedSlot(k)) continue;
        if (isClubBusyInSlot(homeId, k) || isClubBusyInSlot(awayId, k)) continue;
        return k;
    }
    return total + 30;
}

function postponeMatch(leagueId, md, idx, weatherKey) {
    const sched = GameState.schedule[leagueId];
    const mdObj = sched && sched.matchdays.find(x => x.matchday === md);
    const m = mdObj && mdObj.matches[idx];
    if (!m || m.homeGoals != null || m.awayGoals != null) return null;
    const pending = GameState.catchUps.find(cu => cu.leagueId === leagueId && cu.md === md && cu.idx === idx);
    if (pending) return pending;
    m.postponed = true;
    m.weather = weatherKey;
    m.homeGoals = null;
    m.awayGoals = null;
    const slot = findCatchUpSlot(m.homeId, m.awayId, md);
    const cu = { leagueId, md, idx, slot, date: getSlotDate(slot, -3), homeId: m.homeId, awayId: m.awayId, reason: weatherKey };
    GameState.catchUps.push(cu);
    return cu;
}

function isUserCatchUp(cu) {
    return cu.homeId === GameState.activeClubId || cu.awayId === GameState.activeClubId;
}

function getCatchUpMatch(cu) {
    const sched = GameState.schedule[cu.leagueId];
    const mdObj = sched && sched.matchdays.find(x => x.matchday === cu.md);
    return mdObj ? mdObj.matches[cu.idx] : null;
}

function resolveCatchUpSilently(cu) {
    const m = getCatchUpMatch(cu);
    if (!m || (m.homeGoals != null && m.awayGoals != null)) {
        GameState.catchUps = GameState.catchUps.filter(c => c !== cu);
        return null;
    }
    simulateSingleMatch(m, true);
    m.postponed = false;
    m.wasPostponed = true;
    GameState.catchUps = GameState.catchUps.filter(c => c !== cu);
    return m;
}

// ==========================================
// VERLETZUNGEN & VERFÜGBARKEIT
// ==========================================
function healInjuriesOneStep(excludeIds = new Set()) {
    getClubPlayers().forEach(p => {
        if (excludeIds.has(p.id)) return;
        if ((p.injuredMatches || 0) > 0) {
            p.injuredMatches = Math.max(0, p.injuredMatches - 1);
            if (p.injuredMatches === 0) {
                addInbox('✅', `${p.name} ist wieder fit`, `Die medizinische Abteilung gibt grünes Licht: ${p.name} (${p.pos}) hat seine Verletzung (${p.injuryReason || 'Verletzung'}) auskuriert und steht wieder zur Verfügung.`, 'injury');
                p.injuryReason = "";
            }
        }
    });
}

function removePlayerFromMatchSquad(playerId) {
    let wasInLineup = false;
    GameState.tactics.lineup = GameState.tactics.lineup.map(id => {
        if (id === playerId) { wasInLineup = true; return null; }
        return id;
    });
    GameState.tactics.bench = GameState.tactics.bench.map(id => (id === playerId ? null : id));
    return wasInLineup;
}

// ==========================================
// ROUTINE-EREIGNISSE (POSTFACH)
// ==========================================
function generateRoutineEvents() {
    const squad = getClubPlayers();
    if (squad.length === 0) return;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const lineupSet = new Set(GameState.tactics.lineup.filter(Boolean));

    if (Math.random() < 0.33) {
        const cand = squad.filter(p => !isPlayerUnavailable(p) && (p.motivation || 78) >= 72);
        if (cand.length > 0) {
            const p = pick(cand);
            p.campDevBonus = Math.min(0.6, (p.campDevBonus || 0) + 0.04);
            adjustPlayerMotivation(p, 2);
            addInbox('💪', `${p.name} gibt Vollgas`, `Der Trainerstab meldet: ${p.name} (${p.pos}) hat diese Woche außergewöhnlich hart trainiert und freiwillige Extraschichten eingelegt. (+0,04 Entwicklungsbonus, +2% Motivation)`, 'training');
        }
    }

    const low = squad.filter(p => (p.motivation || 78) < 58 && (p.unhappyWeeks || 0) < 3);
    if (low.length > 0 && Math.random() < 0.45) {
        const p = pick(low);
        const reason = lineupSet.has(p.id)
            ? 'wirkt im Training lustlos und unkonzentriert'
            : 'ist mit seiner Reservistenrolle unzufrieden und hat sich beim Co-Trainer beschwert';
        p.campDevBonus = Math.max(0, (p.campDevBonus || 0) - 0.02);
        addInbox('😒', `${p.name} wirkt unmotiviert`, `${p.name} (${p.pos}, Motivation ${p.motivation}%) ${reason}. Mehr Einsatzzeit, ein Testspiel/Event oder eine Vertragsverlängerung könnten helfen.`, 'mood');
    }

    // Eigenschaften im Trainingsalltag
    const lazy = squad.filter(p => hasTrait(p, 'lazy') && !isPlayerUnavailable(p));
    if (lazy.length > 0 && Math.random() < 0.18) {
        const p = pick(lazy);
        p.campDevBonus = Math.max(0, (p.campDevBonus || 0) - 0.03);
        addInbox('🦥', `${p.name} schwänzt Extraschicht`, `${p.name} (${p.pos}, Fauler Hund) hat sich vor der Zusatzeinheit gedrückt und war als Erster in der Kabine. (-0,03 Entwicklungsbonus)`, 'training');
    }
    const hot = squad.filter(p => hasTrait(p, 'hothead'));
    if (hot.length > 0 && Math.random() < 0.12) {
        const p = pick(hot);
        const other = pick(squad.filter(x => x.id !== p.id)) || p;
        adjustPlayerMotivation(p, -3);
        adjustPlayerMotivation(other, -3);
        addInbox('😡', `Zoff im Training: ${p.name}`, `Hitzkopf ${p.name} ist im Training mit ${other.name} aneinandergeraten. Beide mussten vorzeitig duschen gehen (je -3% Motivation).`, 'mood');
    }

    // Trainingsverletzungen entstehen seit v1.18.1 nur noch im Trainingsmodul (abhängig von Einheit & Belastung)
    updateMotivationWeekly();
    driftBoardPressWeekly();
    loanReminders();
    coachReminders();
    publishLeagueWorldNews();
    publishWorldRumour();
    publishCoachRumour();
    processCareerTeamEvent();
    generatePrivateLifeEvent();
    processEmployeeEvents();
    updateFansWeekly();
    rollStadiumConstructionEvent();
    updateAiTransferListings(false);
}

// ==========================================
// KI-KADER: KARRIEREENDE, VERLÄNGERUNGEN & NEUZUGÄNGE
// ==========================================
let generatedPlayerCounter = 0;

// isYouth: Nachwuchsspieler (17–19 J., schwächer, aber hohes Talent)
function createGeneratedPlayer(clubId, pos, avgRating, seasonEnd, isYouth = false) {
    const country = clubId && GameState.clubs[clubId] ? getLeagueCountry(GameState.clubs[clubId].leagueId) : 'DE';
    const age = isYouth ? 17 + Math.floor(Math.random() * 3) : 18 + Math.floor(Math.random() * 13);
    const aiClub = Boolean(GameState.clubs[clubId]) && clubId !== GameState.activeClubId;
    const youthPenalty = isYouth ? (aiClub ? 0.92 : 1.1) : (age <= 21 ? 0.4 : 0);
    const rating = parseFloat(Math.max(3.5, Math.min(9.0, avgRating - (aiClub ? 0.58 : 0.7) + Math.random() * 1.0 - youthPenalty)).toFixed(1));
    const id = `gen_${Date.now().toString(36)}_${(generatedPlayerCounter++).toString(36)}_${Math.floor(Math.random() * 1e4)}`;
    const p = {
        id, clubId, pos,
        name: randomPlayerName(country),
        nat: country,
        age, rating,
        salary: 0,
        contractUntil: seasonEnd + 1 + Math.floor(Math.random() * 3),
        seasonApps: 0, seasonMinutes: 0, seasonGoals: 0, seasonCleanSheets: 0,
        motivation: 78, campDevBonus: 0, suspendedMatches: 0, suspensionReason: "",
        injuredMatches: 0, injuryReason: ""
    };
    p.salary = calculateExpectedSalary(p);
    p.talent = isYouth ? 4 + (Math.random() < 0.35 ? 1 : 0) : computeDefaultTalent(p);
    if (isYouth) {
        p.isRegen = true;
        p.clubSince = GameState.meta.season;
    }
    p.birthday = generateBirthday(id);
    return p;
}

const YOUTH_POSITIONS = ['TW', 'IV', 'IV', 'LV', 'RV', 'DM', 'ZM', 'ZM', 'OM', 'LM', 'RM', 'LA', 'RA', 'ST', 'ST'];

function computeSquadNeeds(sq) {
    const groups = { TW: ['TW'], DEF: ['LV', 'IV', 'RV'], MID: ['DM', 'ZM', 'LM', 'RM', 'OM'], FWD: ['LA', 'RA', 'ST'] };
    const targets = { TW: 2, DEF: 7, MID: 7, FWD: 4 };
    const fillPos = { TW: ['TW'], DEF: ['IV', 'LV', 'RV', 'IV'], MID: ['ZM', 'DM', 'LM', 'RM', 'OM'], FWD: ['ST', 'LA', 'RA'] };
    const needs = [];
    let total = sq.length;
    Object.keys(targets).forEach(g => {
        let have = sq.filter(p => groups[g].includes(p.pos)).length;
        let i = 0;
        while (have < targets[g] && total < MAX_SQUAD_SIZE) {
            needs.push(fillPos[g][i % fillPos[g].length]);
            have++;
            total++;
            i++;
        }
    });
    return needs;
}

function maintainAiSquadsAtSeasonEnd(seasonEnd) {
    const newSeasonEnd = seasonEnd + 1;
    const retiredUser = [];
    let retiredCount = 0;
    GameState.players = GameState.players.filter(p => {
        const age = p.age || 25;
        const retire = age >= 37
            || (age >= 34 && (p.rating || 6) < 6.2 && Math.random() < 0.4)
            || (p.clubId === 'free' && age >= 34 && Math.random() < 0.5);
        if (retire) {
            retiredCount++;
            if (p.clubId === GameState.activeClubId) retiredUser.push(p);
        }
        return !retire;
    });
    retiredUser.forEach(p => {
        addInbox('👋', `Karriereende: ${p.name}`, `${p.name} (${p.age} J.) beendet seine aktive Laufbahn. Danke für alles!`, 'squad');
    });

    // Vereinslose, die zwei Sommer ohne Verein bleiben, wechseln ins Ausland bzw. hören auf
    GameState.players = GameState.players.filter(p => {
        if (p.clubId !== 'free') { p.freeSeasons = 0; return true; }
        p.freeSeasons = (p.freeSeasons || 0) + 1;
        return p.freeSeasons < 3 && (p.age || 25) < 34;
    });

    return withClubIndex(() => replenishAiSquads(newSeasonEnd, retiredUser, retiredCount));
}

function replenishAiSquads(newSeasonEnd, retiredUser, retiredCount) {
    const signings = [];
    Object.values(GameState.clubs).forEach(club => {
        if (club.id === GameState.activeClubId) return;
        const sq = getClubPlayers(club.id);
        const avg = getClubAverageRating(club.id);
        computeSquadNeeds(sq).forEach(pos => {
            const allowed = POS_GROUPS[pos] || [pos];
            const fa = getClubPlayers('free')
                .filter(p => allowed.includes(p.pos) && (p.age || 25) <= 33 && p.rating >= avg - 1.0 && p.rating <= avg + 0.6)
                .sort((a, b) => b.rating - a.rating)[0];
            if (fa && Math.random() < 0.6) {
                movePlayerToClub(fa, club.id);
                fa.contractUntil = newSeasonEnd + Math.floor(Math.random() * 3);
                fa.salary = calculateExpectedSalary(fa);
                signings.push(`${fa.name} (${fa.pos}, ${fa.rating.toFixed(1)}) → ${club.name}`);
            } else {
                appendIndexedPlayer(createGeneratedPlayer(club.id, pos, avg, newSeasonEnd));
            }
        });
    });

    // Nachwuchs: Jeder KI-Verein zieht pro Saison 1–3 Talente aus der eigenen Jugend hoch
    let regenCount = 0;
    Object.values(GameState.clubs).forEach(club => {
        if (club.id === GameState.activeClubId) return;
        const sq = getClubPlayers(club.id);
        const avg = getClubAverageRating(club.id);
        // Kader auf ca. 23 Spieler halten – mindestens 1 Talent, wenn Platz ist
        const n = Math.max(sq.length < MAX_SQUAD_SIZE - 1 ? 1 : 0, Math.min(3, 23 - sq.length));
        for (let i = 0; i < n; i++) {
            appendIndexedPlayer(createGeneratedPlayer(club.id, YOUTH_POSITIONS[Math.floor(Math.random() * YOUTH_POSITIONS.length)], avg, newSeasonEnd, true));
            regenCount++;
        }
    });

    // Eigener Verein: zu kleiner Kader -> Nachwuchsspieler automatisch hochziehen (mind. 16 Spieler)
    const userSq = getClubPlayers(GameState.activeClubId);
    if (userSq.length < 16) {
        const avg = getClubAverageRating(GameState.activeClubId);
        const missing = computeSquadNeeds(userSq).slice(0, 16 - userSq.length);
        while (missing.length < 16 - userSq.length) missing.push(YOUTH_POSITIONS[Math.floor(Math.random() * YOUTH_POSITIONS.length)]);
        const promoted = missing.map(pos => {
            const p = createGeneratedPlayer(GameState.activeClubId, pos, avg, newSeasonEnd, true);
            p.isYouthProduct = true;
            appendIndexedPlayer(p);
            return `${p.name} (${p.pos}, ${p.rating.toFixed(1)})`;
        });
        addInbox('🌱', 'Nachwuchs in den Profikader übernommen', `Unser Kader war nach Vertragsenden und Karriereenden zu klein (${userSq.length} Spieler). ${promoted.length} Talente aus der eigenen Jugend wurden hochgezogen:\n${promoted.join('\n')}`, 'squad');
    }

    // Eigener Verein: Für jedes Karriereende rückt ein zusätzliches Talent ins Nachwuchs-Camp
    if (retiredUser.length > 0) {
        GameState.meta.pendingYouthExtra = retiredUser.length + 1; // wird nach dem Neuaufbau des Camps hinzugefügt
        addInbox('🌱', 'Nachwuchs rückt nach', `Für die ${retiredUser.length} Karriereende(n) in unserem Kader stehen ${retiredUser.length + 1} neue Talente im Nachwuchs-Camp bereit (👥 KADER → 🌱 JUGEND).`, 'squad');
    }

    // Vereinslose Spieler auffüllen, damit der Transfermarkt nicht leerläuft
    const freeNow = getClubPlayers('free').length;
    const freeTarget = Math.max(40, Math.round(Object.keys(GameState.clubs).length * 0.4));
    const clubIds = Object.keys(GameState.clubs);
    for (let i = freeNow; i < freeTarget && clubIds.length > 0; i++) {
        const refClub = clubIds[Math.floor(Math.random() * clubIds.length)];
        const fa = createGeneratedPlayer(refClub, YOUTH_POSITIONS[Math.floor(Math.random() * YOUTH_POSITIONS.length)], getClubAverageRating(refClub), newSeasonEnd, false);
        fa.clubId = 'free';
        fa.contractUntil = newSeasonEnd - 1;
        appendIndexedPlayer(fa);
    }

    if (signings.length > 0 || retiredCount > 0) {
        const top = signings.slice(0, 6).join('\n');
addInbox('📰', 'Transfer-Ticker der Konkurrenz', `Sommerpause bei der Konkurrenz: ${retiredCount} Karriereenden, ${regenCount} Nachwuchsspieler hochgezogen, ${signings.length} Verpflichtungen vereinsloser Spieler.${top ? '\nAuswahl:\n' + top : ''}`, 'transfer');
    }
}


// ==========================================
// v1.49 — Persistente, fiktive KI-Trainerkarrieren
// ==========================================
function aiCareerClubList(){
    return Object.values(GameState.clubs).filter(c=>!c.reserve&&GameState.leagues[c.leagueId]&&!String(c.id).startsWith('NAT_')).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
}
function aiCareerClamp(v,min,max){return Math.max(min,Math.min(max,v));}
function aiCareerNewCoach(w,club,season){
    const id='ai-coach-'+(++w.serial);
    const seed=hashSeed32(id+':'+club.id+':'+season);
    const first=['Alex','Daniel','Marco','Robin','Sam','Chris','Nico','Martin','Luca','Thomas','Jan','André'];
    const last=['Berger','Keller','Winter','Meyer','Brandt','Voss','Weber','Stein','Fischer','Beck','König','Hofmann'];
    const keys=Object.keys(AI_COACH_STYLES);
    const coach={id,name:first[seed%first.length]+' '+last[Math.floor(seed/first.length)%last.length]+' ('+w.serial+')',
        country:getLeagueCountry(club.leagueId),style:keys[seed%keys.length],rep:45+seed%16,
        clubId:club.id,since:season,lastClub:null,history:[]};
    w.coaches[id]=coach;w.jobs[club.id]=id;
    return coach;
}
function ensureAiCoachWorld(){
    if(GameState.natCtx||!GameState.activeClubId)return null;
    const w=GameState.aiWorld||(GameState.aiWorld={serial:0,jobs:{},coaches:{},expect:{},season:null,news:[],lastReview:null});
    const clubs=aiCareerClubList(),ids=new Set(clubs.map(c=>c.id)),uid=GameState.activeClubId,season=GameState.meta.season;
    if(!w.reputation||typeof w.reputation!=='object')w.reputation={};
    const missingRep=clubs.filter(c=>!Number.isFinite(w.reputation[c.id]?.value));
    if(missingRep.length)withClubIndex(()=>{for(const c of missingRep)w.reputation[c.id]={value:clubReputationInitial(GameState.leagues[c.leagueId]?.tier||1,getClubTop11Strength(c.id)),history:[]};});
    for(const [cid,id] of Object.entries(w.jobs)){
        if(cid!==uid&&ids.has(cid)&&w.coaches[id]?.clubId===cid)continue;
        if(w.coaches[id]?.clubId===cid){w.coaches[id].clubId=null;w.coaches[id].lastClub=cid;}
        delete w.jobs[cid];
    }
    for(const club of clubs){
        if(club.id===uid||w.jobs[club.id])continue;
        aiCareerNewCoach(w,club,season);
    }
    if(w.season!==season||clubs.some(c=>!w.expect[c.id])){
        const groups={};
        for(const c of Object.values(GameState.clubs).filter(c=>GameState.leagues[c.leagueId]))(groups[c.leagueId]||(groups[c.leagueId]=[])).push(c);
        const snapshot=withClubIndex(()=>Object.fromEntries(Object.values(groups).flatMap(cs=>{
            const ordered=cs.map(c=>({id:c.id,rating:getClubTop11Strength(c.id)})).sort((a,b)=>b.rating-a.rating||String(a.id).localeCompare(String(b.id)));
            return ordered.map((c,i)=>[c.id,{rank:i+1,size:ordered.length}]);
        })));
        if(w.season!==season)w.expect=snapshot;
        else for(const [cid,x] of Object.entries(snapshot))if(!w.expect[cid])w.expect[cid]=x;
        w.season=season;
    }
    return w;
}
function getAiCareerCoach(cid){
    const w=GameState.aiWorld;
    const p=w?.coaches?.[w.jobs?.[cid]];
    return cid!==GameState.activeClubId&&p?.clubId===cid?p:null;
}
function aiCareerAssessment(rank,expected,size,promoted,relegated){
    const diff=(expected-rank)/Math.max(1,size-1);
    const performance=diff+(promoted?.22:0)-(relegated?.22:0);
    return {delta:Math.round(aiCareerClamp(performance*15,-8,8)),
        dismiss:performance<-.24&&(rank>size*.6||relegated),
        successful:performance>.18||promoted};
}
function aiCareerRecordEvent(w,e){
    w.news.unshift(e);w.news=w.news.slice(0,100);
}
function reviewAiCoachSeason(plan,nextSeason){
    const w=ensureAiCoachWorld(),season=GameState.meta.season;
    if(!w||w.lastReview===season)return [];
    const clubs=aiCareerClubList().filter(c=>c.id!==GameState.activeClubId);
    const promoted=new Set(plan?.promoted||[]),relegated=new Set(plan?.relegated||[]);
    reviewClubReputations(w,plan);
    const vacancies=[],events=[],successful=[];
    const emit=e=>{events.push(e);aiCareerRecordEvent(w,e);recordInternationalCoachMove(e);};
    for(const club of clubs){
        const p=getAiCareerCoach(club.id);
        const order=GameState.prevStandings?.[club.leagueId]||[],rank=order.indexOf(club.id)+1;
        const exp=w.expect[club.id];
        if(!p||rank<=0||!exp||order.length<2)continue;
        const assessment=aiCareerAssessment(rank,exp.rank,Math.max(exp.size,order.length),promoted.has(club.id),relegated.has(club.id));
        p.rep=aiCareerClamp(p.rep+assessment.delta,20,95);
        p.history.unshift({season,clubId:club.id,rank,expected:exp.rank,size:order.length,rep:p.rep});p.history=p.history.slice(0,8);
        if(assessment.dismiss){
            delete w.jobs[club.id];p.clubId=null;p.lastClub=club.id;p.availableAfter=nextSeason;
            vacancies.push(club);
            emit({type:'dismissal',season,clubId:club.id,coachId:p.id,coach:p.name,rank,expected:exp.rank});
        }else if(assessment.successful)successful.push({p,club,rank,size:order.length});
    }
    const filled=new Set(),moved=new Set();
    const strength=withClubIndex(()=>Object.fromEntries(clubs.map(c=>[c.id,getClubTop11Strength(c.id)])));
    const tier=c=>GameState.leagues[c.leagueId]?.tier||1;
    const better=(a,b)=>strength[a.id]>strength[b.id]+.35 || getClubReputation(a.id)>getClubReputation(b.id)+12 ||
        tier(a)<tier(b) && getLeagueReputation(a.leagueId)>=getLeagueReputation(b.leagueId)-5;
    let internationalMoves=0;
    const internationalLimit=Math.max(2,Math.min(18,Math.ceil(clubs.length/32)));
    const countryMoves={};
    for(const club of vacancies.slice().sort((a,b)=>tier(a)-tier(b)||strength[b.id]-strength[a.id])){
        const country=getLeagueCountry(club.leagueId);
        const candidate=successful.filter(x=>!moved.has(x.p.id)&&x.p.clubId===x.club.id&&better(club,x.club))
            .map(x=>{
                const foreign=getLeagueCountry(x.club.leagueId)!==country;
                const score=foreign && (internationalMoves>=internationalLimit || countryMoves[country]>=2) ? null :
                    internationalCoachFit(club,x.club,x.p,x.rank,x.size);
                return {...x,foreign,score};
            }).filter(x=>x.score!==null)
            .sort((a,b)=>b.score-a.score||String(a.p.id).localeCompare(String(b.p.id)))[0];
        if(!candidate)continue;
        const {p,club:from}=candidate;delete w.jobs[from.id];
        p.clubId=club.id;p.lastClub=from.id;p.since=nextSeason;w.jobs[club.id]=p.id;
        moved.add(p.id);filled.add(club.id);vacancies.push(from);
        if(candidate.foreign){
            internationalMoves++;
            countryMoves[country]=(countryMoves[country] || 0)+1;
        }
        emit({type:'move',season,clubId:club.id,fromId:from.id,coachId:p.id,coach:p.name});
    }
    for(const club of vacancies){
        if(filled.has(club.id)||w.jobs[club.id])continue;
        // Never instantly rehire a just-dismissed coach at the same club.
        const candidate=Object.values(w.coaches).filter(p=>!p.clubId&&p.lastClub!==club.id&&p.country===getLeagueCountry(club.leagueId)&&p.availableAfter!==nextSeason)
            .sort((a,b)=>b.rep-a.rep||String(a.id).localeCompare(String(b.id)))[0];
        const p=candidate||aiCareerNewCoach(w,club,nextSeason);
        if(candidate){p.clubId=club.id;p.since=nextSeason;w.jobs[club.id]=p.id;}
        emit({type:'hire',season,clubId:club.id,coachId:p.id,coach:p.name,fromId:p.lastClub||null});
    }
    const free=Object.values(w.coaches).filter(p=>!p.clubId).sort((a,b)=>b.rep-a.rep||String(a.id).localeCompare(String(b.id)));
    for(const p of free.slice(clubs.length))delete w.coaches[p.id];
    w.lastReview=season;
    aiStrCache.clear();aiFormationPick.clear();
    const local=events.filter(e=>getLeagueCountry(GameState.clubs[e.clubId]?.leagueId)===getLeagueCountry(GameState.clubs[GameState.activeClubId]?.leagueId));
    if(GameState.clubs[GameState.activeClubId]&&local.length)addInbox('🗞️','Trainerkarussell '+season,local.slice(0,12).map(e=>e.coach+' – '+getAnyClubName(e.clubId)+': '+(e.type==='dismissal'?'entlassen (Platz '+e.rank+', Ziel '+e.expected+')':e.type==='move'?'wechselt von '+getAnyClubName(e.fromId):'übernimmt')).join('\n'),'press');
    return events;
}
function buildAiCoachWorldHtml(){
    const w=ensureAiCoachWorld();
    if(!w)return '';
    const own=GameState.clubs[GameState.activeClubId],local=aiCareerClubList().filter(c=>c.leagueId===own.leagueId&&c.id!==own.id);
    const rows=local.map(c=>{const p=getAiCareerCoach(c.id);return p?`<div class="fixture-row" data-ng-style="ng-5fcc5996cb"><span data-ng-style="ng-7623f05545"><strong>${escHtml(c.name)}</strong><br>${escHtml(p.name)} • seit ${escHtml(p.since)}</span><span>${escHtml(AI_COACH_STYLES[p.style]?.label||p.style)}<br>Ruf ${p.rep}/100</span></div>`:'';}).join('');
    const news=w.news.slice(0,8).map(e=>`<p data-ng-style="ng-5fcc5996cb">${escHtml(e.season)} • ${escHtml(e.coach)}: ${escHtml(getAnyClubName(e.clubId))} – ${e.type==='dismissal'?'entlassen':e.type==='move'?'Vereinswechsel':'verpflichtet'}</p>`).join('');
    return `<div class="bmh-box" data-ng-style="ng-44cd1236df"><h3 data-ng-style="ng-5fcc5996cb">🎓 KI-TRAINERKARRIEREN</h3><p data-ng-style="ng-5fcc5996cb">Fiktive Trainerprofile der simulierten Fußballwelt. Trainer behalten ihre Philosophie auch bei einem Vereinswechsel.</p>${rows}<strong data-ng-style="ng-5fcc5996cb">TRAINERKARUSSELL</strong>${news||'<p data-ng-style="ng-5fcc5996cb">Noch keine Trainerwechsel.</p>'}</div>`;
}

 // v1.49: Ruf beruht auf langfristiger sportlicher Leistung; kein direktes Geld oder Stärke-Boost.
function clubReputationInitial(tier,rating){
    return Math.round(aiCareerClamp(50+(Number(rating)-6.5)*15-(Math.max(1,tier)-1)*8,20,85));
}
function getClubReputation(cid){
    const value=GameState.aiWorld?.reputation?.[cid]?.value;
    return Number.isFinite(value)?aiCareerClamp(value,15,95):50;
}
function clubReputationSeasonDelta(rank,size,expected,tier,promoted,relegated,champion,cupWins=0){
    const share=1-(rank-1)/Math.max(1,size-1);
    const surprise=(expected-rank)/Math.max(1,size-1);
    return Math.round(aiCareerClamp((share-.5)*4+surprise*5+(promoted?4:0)-(relegated?5:0)+(champion?(tier===1?4:2):0)+Math.min(3,cupWins*2),-9,9));
}
function reviewClubReputations(w,plan){
    const season=GameState.meta.season;
    if(w.lastRepReview===season)return;
    const promoted=new Set(plan?.promoted||[]),relegated=new Set(plan?.relegated||[]);
    const champions=new Set((plan?.champions||[]).map(x=>x.clubId));
    const cupWins={};
    for(const c of Object.values(GameState.cups?.comps||{})){
        if(c.winner&&(c.type==='euro'||c.type==='national'||c.id==='national'))cupWins[c.winner]=(cupWins[c.winner]||0)+1;
    }
    for(const c of aiCareerClubList()){
        const order=GameState.prevStandings?.[c.leagueId]||[],rank=order.indexOf(c.id)+1;
        const exp=w.expect[c.id],r=w.reputation[c.id];
        if(rank<1||order.length<2||!r||!exp)continue;
        const tier=GameState.leagues[c.leagueId]?.tier||1;
        const champ=champions.has(c.id)||rank===1&&typeof getLeagueRule(c.leagueId,'champPlayoff')!=='number';
        const before=r.value;
        const raw=clubReputationSeasonDelta(rank,order.length,exp.rank,tier,promoted.has(c.id),relegated.has(c.id),champ,cupWins[c.id]||0);
        // Long-term reputation is sticky, and lower tiers have a softer ceiling.
        const ceiling=tier===1?95:tier===2?83:72;
        const change=raw-(before>ceiling?Math.min(3,before-ceiling):0);
        r.value=aiCareerClamp(before+change,15,95);
        r.history.unshift({season,rank,tier,delta:r.value-before,value:r.value});
        r.history=r.history.slice(0,10);
    }
    w.lastRepReview=season;
}
function buildClubReputationHtml(){
    const w=ensureAiCoachWorld();
    if(!w||!GameState.clubs[GameState.activeClubId])return '';
    const own=GameState.clubs[GameState.activeClubId];
    const list=aiCareerClubList().filter(c=>c.leagueId===own.leagueId).sort((a,b)=>getClubReputation(b.id)-getClubReputation(a.id)||String(a.id).localeCompare(String(b.id)));
    const rising=aiCareerClubList().filter(c=>(w.reputation[c.id]?.history?.length||0)>=2).map(c=>({c,delta:w.reputation[c.id].history.slice(0,3).reduce((s,h)=>s+h.delta,0)})).filter(x=>x.delta>0).sort((a,b)=>b.delta-a.delta).slice(0,5);
    return `<div class="bmh-box" data-ng-style="ng-44cd1236df"><h3 data-ng-style="ng-5fcc5996cb">🌍 VEREINSREPUTATION</h3><p data-ng-style="ng-5fcc5996cb">Ruf deines Vereins: <strong>${getClubReputation(own.id)}/100</strong>. Sportliche Erfolge und Aufstiege steigern langfristig die Attraktivität; Misserfolge kosten Ansehen.</p>
    ${list.map(c=>`<div class="fixture-row" data-ng-style="ng-5fcc5996cb"><span data-ng-style="ng-7623f05545">${escHtml(c.name)}</span><strong>${getClubReputation(c.id)}/100</strong></div>`).join('')}
    <strong data-ng-style="ng-5fcc5996cb">AUFSTREBENDE VEREINE (ALLE GELADENEN LIGEN)</strong>${rising.length?rising.map(x=>`<p data-ng-style="ng-5fcc5996cb">${escHtml(x.c.name)}: +${x.delta} Rufpunkte</p>`).join(''):'<p data-ng-style="ng-5fcc5996cb">Nach mindestens zwei Spielzeiten sichtbar.</p>'}</div>`;
}
