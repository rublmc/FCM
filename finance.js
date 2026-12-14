// ==========================================
// FC MANAGER 27 - MODUL: FINANZEN (Buchung, TV-Geld, Kosten, KI-Vereinsfinanzen, Saisonbilanz)
// Ziel: Nicht jeder Verein schließt automatisch mit Plus ab – Gehälter, Prämien,
// Spieltags-, Reise- und Beraterkosten, Zinsen und Stadionunterhalt fressen Einnahmen auf.
// ==========================================

// Stadionunterhalt pro Jahr (Instandhaltung, Rasen, Technik)
function getStadiumUpkeep(club) {
    const st = (club && club.stadium) || {};
    const lg = club ? GameState.leagues[club.leagueId] : null;
    const tier = (lg && lg.tier) || 1;
    const cap = st.capacity || 20000;
    const perSeat = tier === 1 ? 150 : (tier === 2 ? 60 : 25);
    return Math.round(cap * perSeat + (st.vipLevel || 0) * cap * 20 + (st.roof ? 400000 : 0) + (st.heating ? 150000 : 0));
}

// Laufende Betriebskosten (Geschäftsstelle, Infrastruktur, Nachwuchsleistungszentrum, Stadion)
function getAnnualOperatingCosts(clubId) {
    const club = GameState.clubs[clubId];
    const tier = GameState.leagues[club?.leagueId]?.tier || 1;
    const base = tier === 1 ? 9000000 : (tier === 2 ? 3000000 : 900000);
    return base + getStadiumUpkeep(club);
}

function roundTo(v, step) {
    return Math.round(v / step) * step;
}

// Kosten rund um ein eigenes Pflichtspiel: Prämien, Spieltagskosten, Reise, Zinsen
// ctx: { mode, isHome, neutral, won, draw, visitors, totalMds, compType }
function bookUserMatchCosts(ctx) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return { bonuses: 0, matchops: 0, travel: 0, interest: 0 };
    const tier = GameState.leagues[club.leagueId]?.tier || 1;
    const payroll = getClubPlayers().reduce((s, p) => s + (p.salary || 0), 0);
    const euro = ctx.compType === 'euro';
    let bonuses = 0, matchops = 0, travel = 0, interest = 0;
    if (ctx.won) bonuses = payroll * 0.0085 * (euro ? 1.2 : 1);
    else if (ctx.draw) bonuses = payroll * 0.0028;
    if (ctx.isHome && !ctx.neutral) matchops = (tier === 1 ? 50000 : (tier === 2 ? 22000 : 10000)) + (ctx.visitors || 0) * 3.8;
    else travel = (tier === 1 ? 80000 : (tier === 2 ? 40000 : 15000)) * (euro ? 2.5 : (ctx.mode === 'cup' ? 1.2 : 1));
    if (ctx.mode === 'league' && club.budget < 0) interest = (-club.budget * 0.08) / Math.max(1, ctx.totalMds || 34);
    bonuses = roundTo(bonuses, 5000);
    matchops = roundTo(matchops, 1000);
    travel = roundTo(travel, 5000);
    interest = roundTo(interest, 1000);
    if (bonuses) bookMoney('bonuses', -bonuses, GameState.activeClubId, ctx.eventKey ?? null);
    if (matchops) bookMoney('matchops', -matchops, GameState.activeClubId, ctx.eventKey ?? null);
    if (travel) bookMoney('travel', -travel, GameState.activeClubId, ctx.eventKey ?? null);
    if (interest) bookMoney('interest', -interest, GameState.activeClubId, ctx.eventKey ?? null);
    return { bonuses, matchops, travel, interest };
}

// ==========================================
// KI-VEREINE: SAISONBILANZ
// ==========================================
function estimateClubSeasonRevenue(club, rank) {
    const lid = club.leagueId;
    const lg = GameState.leagues[lid];
    const tier = (lg && lg.tier) || 1;
    const mds = getLeagueTotalMatchdays(lid);
    const home = Math.ceil(mds / 2);
    const avg = getClubAverageRating(club.id);
    const cap = (club.stadium && club.stadium.capacity) || 20000;
    const occ = Math.max(0.5, Math.min(1.0, (tier === 1 ? 0.84 : 0.74) + (avg - (tier === 1 ? 7.0 : 6.2)) * 0.03));
    const price = tier === 1 ? 28 : 19;
    const cal = getRevCalib(club.id);
    const tickets = cap * occ * (price * 1.0725 + (tier === 1 ? 9 : 6)) * home * cal;
    const scale = tier === 1 ? Math.max(0.8, Math.pow(avg / 7.0, 6) * 1.2) : (tier === 2 ? Math.max(0.3, (avg / 6.5) * 0.45) : 0.15);
    const sponsors = (320000 * scale * mds + 160000 * scale * home + 140000 * scale * mds) * cal;
    return getAnnualTvMoney(lid, rank, club.id) + getAnnualMerchMoney(club.id) + tickets + sponsors;
}

function estimateClubSeasonCosts(club, payroll) {
    const lg = GameState.leagues[club.leagueId];
    const tier = (lg && lg.tier) || 1;
    const staff = tier === 1 ? 5500000 : (tier === 2 ? 1500000 : 400000);
    const matchCosts = tier === 1 ? 3600000 : (tier === 2 ? 1300000 : 400000);
    return payroll * 1.10 + staff + getAnnualOperatingCosts(club.id) + matchCosts;
}

// v1.46: KI-Vereine halten angemessene Rücklagen und investieren
// überschüssige Mittel in Infrastruktur, Nachwuchs und sonstige Betriebsausgaben.
// Keine Änderung an Einnahmen oder Buchungen des menschlich geführten Vereins.
function calculateAiSeasonBalance(budget, revenue, costs, tier, noise = 1) {
    budget = Number.isFinite(budget) ? budget : 0;
    revenue = Math.max(0, revenue);
    costs = Math.max(0, costs);
    const lowerTier = tier >= 2;
    const reserveRatio = Math.max(0, Math.min(1, budget / Math.max(1, costs * 0.5)));
    const plannedDevelopment = revenue * (0.025 + 0.05 * reserveRatio);
    const operatingMargin = revenue * noise - costs;
    // Bei knapper Kasse nur den finanzierbaren Teil der freiwilligen Entwicklungsausgaben tätigen.
    const affordableDevelopment = Math.max(0, operatingMargin + budget - costs * 0.25);
    const developmentCosts = Math.min(plannedDevelopment, affordableDevelopment);
    const operatingNet = revenue * noise - costs - developmentCosts;
    // Unterklassige Vereine benötigen einen größeren Liquiditätspuffer:
    // Auf-/Abstieg und kleinere Transfermärkte machen ihre Einnahmen volatiler.
    const reserveTarget = Math.max(costs * (lowerTier ? 1.25 : 0.75), revenue * (lowerTier ? 0.75 : 0.5));
    const surplus = Math.max(0, operatingNet - revenue * 0.05);
    const excess = Math.max(0, budget - reserveTarget);
    const available = Math.max(0, budget + operatingNet - reserveTarget);
    const capitalInvestment = operatingNet > 0 ? Math.min(available, revenue * (lowerTier ? 0.20 : 0.35),
        surplus * (lowerTier ? 0.35 : 0.60) + excess * (lowerTier ? 0.12 : 0.20)) : 0;
    const beforeSupport = operatingNet - capitalInvestment;
    // Gezielt begrenzte Verbands-/Solidaritätsmittel. Keine Förderung bei
    // gesunden Rücklagen, keine pauschale Schuldentilgung oder Gewinngarantie.
    const liquidity = budget + beforeSupport;
    const solidarityLimit = tier === 2 ? Math.min(1500000, revenue * 0.12) :
        tier >= 3 ? Math.min(1000000, revenue * 0.22) : 0;
    const deficitAid = Math.max(0, -beforeSupport) * 0.90;
    const recoveryAid = Math.max(0, -budget) * 0.35;
    const solidarity = lowerTier && liquidity < costs * 0.15 ?
        Math.min(solidarityLimit, deficitAid + recoveryAid, Math.max(0, costs * 0.15 - liquidity)) : 0;
    const net = Math.round((beforeSupport + solidarity) / 100000) * 100000;
    return { net, capitalInvestment, solidarity, developmentCosts };
}

// v1.50: KI-Transferplanung schützt einen kleinen Betriebspuffer.
// Kein neues Geld: nur der frei verfügbare Teil des vorhandenen Kontostands.
function aiTransferLiquidity(budget,payroll,tier,lastNet=0){
    const cash=Number.isFinite(budget)?budget:0;
    const wages=Math.max(0,Number.isFinite(payroll)?payroll:0);
    const loss=Math.max(0,-(Number.isFinite(lastNet)?lastNet:0));
    const reserve=Math.ceil(wages*(tier>=2?0.10:0.075)+loss*0.25);
    return {reserve,available:Math.max(0,Math.floor(cash-reserve))};
}
function getAiTransferLiquidity(club, squad = getClubPlayers(club.id)) {
    const payroll=squad.reduce((sum,p)=>sum+Math.max(0,Number.isFinite(p.salary)?p.salary:0),0);
    const tier=GameState.leagues[club.leagueId]?.tier||1;
    return aiTransferLiquidity(club.budget,payroll,tier,club.aiFinanceHistory?.[0]?.net);
}

// Am Saisonende: Einnahmen & Ausgaben der Computervereine verbuchen.
function settleAiSeasonFinances() {
    const uid = GameState.activeClubId;
    const payrollByClub = new Map();
    GameState.players.forEach(p => {
        if (!p.clubId || p.clubId === 'free') return;
        payrollByClub.set(p.clubId, (payrollByClub.get(p.clubId) || 0) + (p.salary || 0));
    });
    const stats = { clubs: 0, losses: 0, bailouts: 0, investment: 0, solidarity: 0, bailoutAmount: 0, capReduction: 0, net: 0 };
    Object.values(GameState.leagues).forEach(lg => {
        const order = (GameState.prevStandings && GameState.prevStandings[lg.id]) || [];
        order.forEach((cid, i) => {
            if (cid === uid) return;
            const c = GameState.clubs[cid];
            if (!c) return;
            const revenue = estimateClubSeasonRevenue(c, i + 1);
            const costs = estimateClubSeasonCosts(c, payrollByClub.get(cid) || 0);
            const noise = 1 + (Math.random() * 0.10 - 0.05);
            const tier = lg.tier || 1;
            const opening=c.budget||0;
            const {net, capitalInvestment, solidarity, developmentCosts} = calculateAiSeasonBalance(opening, revenue, costs, tier, noise);
            c.budget = Math.round(opening + net);
            stats.clubs++;
            stats.net += net;
            stats.investment += Math.round(capitalInvestment);
            stats.solidarity += Math.round(solidarity);
            if (net < 0) stats.losses++;
            // Bestehende Sicherungsgrenzen bleiben erhalten, Eingriffe werden messbar.
            const floor = tier === 1 ? -45000000 : -9000000;
            if (c.budget < floor) {
                stats.bailoutAmount += floor - c.budget;
                c.budget = floor;
                stats.bailouts++;
            }
            if (c.budget > 400000000) {
                stats.capReduction += c.budget - 400000000;
                c.budget = 400000000;
            }
            // Saisonrechnung mit begrenzter Historie; alte Spielstände erhalten sie bei der nächsten Abrechnung.
            const history=Array.isArray(c.aiFinanceHistory)?c.aiFinanceHistory:[];
            c.aiFinanceHistory=[{season:GameState.meta.season,leagueId:lg.id,rank:i+1,
                opening,revenue:Math.round(revenue*noise),costs:Math.round(costs),
                development:Math.round(developmentCosts),investment:Math.round(capitalInvestment),
                solidarity:Math.round(solidarity),net,closing:c.budget,adjustment:c.budget-opening-net},
                ...history.filter(x=>x.season!==GameState.meta.season)].slice(0,6);
        });
    });
    return stats;
}

// ==========================================
// SAISONBILANZ DES EIGENEN VEREINS
// ==========================================
function buildSeasonFinanceSummary() {
    const f = ensureFinanceLedger();
    const items = f.items || {};
    const income = Object.values(f.incomeItems).reduce((s, v) => s + v, 0);
    const expense = Object.values(f.expenseItems).reduce((s, v) => s + v, 0);
    const parts = Object.keys(items)
        .filter(k => FINANCE_CATEGORIES[k])
        .map(k => ({ key: k, label: FINANCE_CATEGORIES[k].label, icon: FINANCE_CATEGORIES[k].icon, value: items[k] }));
    const topIn = parts.map(x => ({...x, value: f.incomeItems[x.key] || 0})).filter(x => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 3);
    const topOut = parts.map(x => ({...x, value: f.expenseItems[x.key] || 0})).filter(x => x.value < 0).sort((a, b) => a.value - b.value).slice(0, 3);
    return { income, expense, net: income + expense, topIn, topOut, season: f.season, opening: f.openingBalance, grossHistoryIncomplete: !!f.grossHistoryIncomplete };
}

function postSeasonFinanceReport() {
    const club = GameState.clubs[GameState.activeClubId];
    const s = buildSeasonFinanceSummary();
    const txt = (arr) => arr.map(x => `${x.icon} ${x.label}: ${x.value > 0 ? '+' : ''}${formatMoneyShort(x.value)}`).join('\n');
    const verdict = s.net >= 3000000 ? '📈 Ein solides Plus!' : (s.net >= 0 ? '🙂 Knapp im Plus.' : (s.net > -5000000 ? '⚠️ Ein Minus – achte auf die Kosten.' : '🚨 Hohes Defizit! Das Präsidium ist besorgt.'));
    addInbox(s.net >= 0 ? '📈' : '📉', `Finanzbericht Saison ${s.season}: ${s.net >= 0 ? '+' : ''}${formatMoneyShort(s.net)}`,
        `${verdict}\nEinnahmen gesamt: +${formatMoneyShort(s.income)}\nAusgaben gesamt: ${formatMoneyShort(s.expense)}\nErgebnis: ${s.net >= 0 ? '+' : ''}${formatMoneyShort(s.net)} • Kontostand jetzt ${formatMoneyShort(club.budget)}\n\nGrößte Einnahmen:\n${txt(s.topIn)}\n\nGrößte Ausgaben:\n${txt(s.topOut)}`, 'board');
    if (s.net >= 3000000) changeBoardMood(4, 'Saison mit Gewinn abgeschlossen');
    else if (s.net < -5000000) changeBoardMood(-6, 'Hohes Defizit in der Saison');
    else if (s.net < 0) changeBoardMood(-2, 'Saison mit Verlust abgeschlossen');
    return s;
}

// ==========================================
// EINNAHMEN-KALIBRIERUNG (je Verein)
// Die Einnahmen jedes Vereins werden einmalig an sein Gehaltsniveau in der eingespielten Datenbank
// angepasst: Jeder Verein startet damit etwa bei +/- 0. Ob am Saisonende Gewinn oder Verlust steht,
// hängt dann von Erfolg (Tabellenplatz, Pokal, Fans) und von deinen Entscheidungen
// (Gehälter, Ausbau, Transfers, Veranstaltungen) ab.
// ==========================================
let REV_CALIB_RAW = false;
function getRevCalib(clubId) {
    if (!GameState.meta.revCalib) computeRevenueCalibration();
    const base = (clubId && GameState.meta.revCalib && GameState.meta.revCalib[clubId]) || 1;
    // Schwierigkeitsstufe wirkt nur auf die Einnahmen deines Vereins
    return (!REV_CALIB_RAW && clubId === GameState.activeClubId) ? base * getDifficulty().rev : base;
}

function computeRevenueCalibration() {
    REV_CALIB_RAW = true;
    try { computeRevenueCalibrationInner(); } finally { REV_CALIB_RAW = false; }
    return GameState.meta.revCalib;
}
function computeRevenueCalibrationInner() {
    GameState.meta.revCalib = {}; // währenddessen ist der Faktor überall 1
    const result = {};
    const payrollByClub = new Map();
    GameState.players.forEach(p => {
        if (!p.clubId || p.clubId === 'free') return;
        payrollByClub.set(p.clubId, (payrollByClub.get(p.clubId) || 0) + (p.salary || 0));
    });
    Object.values(GameState.leagues).forEach(lg => {
        const clubs = Object.values(GameState.clubs).filter(c => c.leagueId === lg.id);
        if (clubs.length < 4) return;
        const ranked = [...clubs].sort((a, b) => getClubTop11Strength(b.id) - getClubTop11Strength(a.id));
        ranked.forEach((c, i) => {
            const rev = estimateClubSeasonRevenue(c, i + 1);
            const cost = estimateClubSeasonCosts(c, payrollByClub.get(c.id) || 0);
            // Ziel: Grundlinie bei ca. -4% – wer klug wirtschaftet und Erfolg hat, schafft das Plus
            result[c.id] = Math.max(0.5, Math.min(1.6, parseFloat(((cost * 0.96) / Math.max(1, rev)).toFixed(3))));
        });
    });
    GameState.meta.revCalib = result;
    return result;
}

// Grobe Saisonprognose für Prämien, Spieltags- und Reisekosten (Anzeige im Finanzbericht)
function estimateUserSeasonMatchCosts(playerPayroll, visitors, mds, home, winRate = 0.40, drawRate = 0.25) {
    const club = GameState.clubs[GameState.activeClubId];
    const tier = GameState.leagues[club.leagueId]?.tier || 1;
    const bonuses = playerPayroll * (0.0085 * mds * winRate + 0.0028 * mds * drawRate);
    const ops = home * ((tier === 1 ? 50000 : (tier === 2 ? 22000 : 10000)) + (visitors || 0) * 3.8);
    const travel = (mds - home) * (tier === 1 ? 80000 : (tier === 2 ? 40000 : 15000));
    return Math.round(bonuses + ops + travel);
}

// Drei Spielzeiten ab aktuellem Kontostand. Die Buchhaltung bleibt unverändert.
function buildClubFinancePlan() {
    const club = GameState.clubs[GameState.activeClubId];
    const currentEnd = getCurrentSeasonEndYear();
    const standings = computeLeagueStandings(club.leagueId);
    const rank = (GameState.meta.matchday || 1) > 3 ?
        Math.max(1, standings.findIndex(r => r.clubId === club.id) + 1) : Math.ceil(standings.length / 2);
    const mds = getLeagueTotalMatchdays(club.leagueId);
    const matches = (GameState.schedule[club.leagueId]?.matchdays || []).flatMap(md => md.matches)
        .filter(m => (m.homeId === club.id || m.awayId === club.id) &&
            m.homeId !== 'BYE' && m.awayId !== 'BYE');
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const [year, month] = today.split('-').map(Number);
    const monthsLeft = Math.max(0, Math.min(12, (currentEnd - year) * 12 + 6 - month));
    const payroll = getUserPayroll();
    const staff = getStaffAnnualCost();
    const operations = getAnnualOperatingCosts(club.id);
    const nlz = getNlzInfo().monthly;
    const credit = GameState.credit?.active;
    const remaining = credit ? Math.max(0, credit.months - credit.paidMonths) : 0;
    const ticketForecasts = [calculateStadiumForecast(club), calculateStadiumForecast(club, null, null, null, 0.90)];

    return ticketForecasts.map((gate, scenario) => {
        let cash = club.budget;
        let ratesLeft = remaining;
        return Array.from({ length: 3 }, (_, offset) => {
            const end = currentEnd + offset;
            const fixtures = offset ? matches : matches.filter(m => m.homeGoals == null && m.awayGoals == null);
            const home = fixtures.filter(m => m.homeId === club.id).length;
            const games = fixtures.length;
            const share = games / Math.max(1, mds);
            const months = offset ? 12 : monthsLeft;
            const rates = Math.min(months, ratesLeft);
            ratesLeft -= rates;
            const seasonRank = Math.min(standings.length, rank + scenario * 3);
            const winRate = scenario ? 0.30 : 0.40;
            const drawRate = 0.25;
            const tickets = home * gate.totalMatchRevenue;
            const sponsors = home * getSponsorMatchIncome(true, winRate, end) +
                (games - home) * getSponsorMatchIncome(false, winRate, end);
            const tvAndMerch = (getAnnualTvMoney(club.leagueId, seasonRank, club.id) +
                getAnnualMerchMoney(club.id, end)) * share;
            const fixed = (payroll + staff + operations) * share + nlz * months;
            const matchCosts = estimateUserSeasonMatchCosts(payroll, gate.totalVisitors, games, home, winRate, drawRate);
            const debtService = rates * (credit?.inst || 0) + Math.max(0, -cash) * 0.08 * share;
            const net = Math.round(tickets + sponsors + tvAndMerch - fixed - matchCosts - debtService);
            cash += net;
            return { end, home, games, seasonRank, tickets, sponsors, tvAndMerch, fixed, matchCosts, debtService, net, cash };
        });
    });
}

// ==========================================
// FINANZEN: ZENTRALE BUCHUNG (Budget + Saison-Buchhaltung)
// ==========================================
function ensureFinanceLedger() {
    const club = GameState.clubs[GameState.activeClubId];
    if (!GameState.finance || GameState.finance.season !== GameState.meta.season) {
        const prev = GameState.finance && GameState.finance.season ? GameState.finance : null;
        GameState.finance = {
            season: GameState.meta.season,
            items: {},
            incomeItems: {},
            expenseItems: {},
            openingBalance: club ? club.budget : 0,
            lastSeason: prev ? { season: prev.season, items: prev.items, incomeItems: prev.incomeItems, expenseItems: prev.expenseItems, grossHistoryIncomplete: prev.grossHistoryIncomplete, openingBalance: prev.openingBalance } : (GameState.finance?.lastSeason || null)
        };
    }
    // Ältere Spielstände: Anfangsbestand aus aktuellem Kontostand zurückrechnen
    if (typeof GameState.finance.openingBalance !== 'number' && club) {
        const sum = Object.values(GameState.finance.items || {}).reduce((s, v) => s + v, 0);
        GameState.finance.openingBalance = club.budget - sum;
    }
    const f = GameState.finance;
    if (!f.incomeItems || !f.expenseItems) {
        f.incomeItems = {}; f.expenseItems = {};
        for (const [k,v] of Object.entries(f.items || {})) {
            if (Number.isFinite(v) && v > 0) f.incomeItems[k] = v;
            if (Number.isFinite(v) && v < 0) f.expenseItems[k] = v;
        }
        f.grossHistoryIncomplete = true;
    }
    return f;
}

// Vereinswechsel: Statistiken "für den Verein" zurücksetzen
function movePlayerToClub(p, clubId) {
    // Trainingsstand gilt nur im eigenen Verein – beim Abgang löschen (hält den Spielstand klein)
    if (p.clubId === GameState.activeClubId && clubId !== GameState.activeClubId) delete p.tr;
    if (p.clubId !== clubId) {
        p.clubApps = 0;
        p.clubGoals = 0;
        p.clubSince = GameState.meta.season;
    }
    // v1.34: Eingewöhnung – Neuzugänge des eigenen Vereins starten niedrig, Abgänge verlieren den Wert
    if (clubId === GameState.activeClubId && p.clubId !== clubId) chemOnJoin(p);
    else if (p.clubId === GameState.activeClubId && clubId !== p.clubId) delete p.chem;
    clubIndexMove(p, p.clubId, clubId);
    p.clubId = clubId;
    p.transferListed = false;
    p.askingMult = 1;
    p.aiListed = false;
    p.aiUntil = undefined;
    p.pendingMove = false;
    // Motivation 2.0: Neustart beim neuen Verein (kurze Eingewöhnung ohne Einsatzzeit-Strafe)
    p.playEma = undefined;
    p.unhappyWeeks = 0;
    p.wantsOut = false;
    p.joinedTick = GameState.meta.tick || 0;
}

function bookMoney(cat, amount, clubId = GameState.activeClubId, eventKey = null) {
    const club = GameState.clubs[clubId];
    if (!club || !Number.isFinite(amount) || !Number.isFinite(club.budget)) return false;
    const delta = Math.round(amount);
    if (!Number.isSafeInteger(delta) || !Number.isSafeInteger(club.budget + delta)) return false;
    if (!delta) return true;
    const f = clubId === GameState.activeClubId ? ensureFinanceLedger() : null;
    const key = Object.prototype.hasOwnProperty.call(FINANCE_CATEGORIES, cat) ? cat : 'other';
    const bookingId = eventKey === null ? null : JSON.stringify([clubId, key, eventKey]);
    if (f && bookingId && f.bookedEvents?.[bookingId]) return true;
    if (f) {
        const gross = delta > 0 ? f.incomeItems : f.expenseItems;
        const net = (f.items[key] || 0) + delta;
        const total = (gross[key] || 0) + delta;
        if (!Number.isSafeInteger(net) || !Number.isSafeInteger(total)) return false;
        f.items[key] = net;
        gross[key] = total;
        if (bookingId) { if (!f.bookedEvents) f.bookedEvents = {}; f.bookedEvents[bookingId] = true; }
    }
    club.budget += delta;
    return true;
}

// ==========================================
// TV-GELD & VERMARKTUNG (Raten je Liga-Spieltag)
// ==========================================
function getAnnualTvMoney(leagueId, rank, clubId) {
    return getRawTvMoney(leagueId, rank) * getRevCalib(clubId);
}

function getRawTvMoney(leagueId, rank) {
    const tier = GameState.leagues[leagueId]?.tier || 1;
    const n = Math.max(2, Object.values(GameState.clubs).filter(c => c.leagueId === leagueId).length);
    const pos = Math.max(0, Math.min(1, (n - rank) / (n - 1)));
    if (tier === 1) return 20000000 + 46000000 * pos;
    if (tier === 2) return 9000000 + 12000000 * pos;
    return 2500000 + 3000000 * pos;
}

function getAnnualMerchMoney(clubId, seasonEnd = null) {
    const club = GameState.clubs[clubId];
    const tier = GameState.leagues[club?.leagueId]?.tier || 1;
    const avg = getClubAverageRating(clubId);
    const base = tier === 1 ? 12000000 : (tier === 2 ? 2500000 : 800000);
    let v = base * Math.pow(avg / 7.0, 6);
    if (clubId === GameState.activeClubId) {
        v *= getFanMerchMult() * getPressMerchMult();
        const kit = getSponsorDealForSeason('kit', seasonEnd);
        if (Number.isFinite(kit?.share)) v *= 1 + Math.max(0, Math.min(0.30, kit.share));
    }
    return v * getRevCalib(clubId);
}

// Wird nach jedem eigenen Liga-Spieltag gebucht
function bookLeagueMatchdayIncome(leagueId, totalMds, matchday = GameState.meta.matchday) {
    const uid = GameState.activeClubId;
    const f = ensureFinanceLedger();
    const key = JSON.stringify([uid, leagueId, matchday]);
    if (!f.leagueIncomeBooked) f.leagueIncomeBooked = {};
    if (f.leagueIncomeBooked[key]) return { tv: 0, merch: 0, ops: 0 };
    const st = computeLeagueStandings(leagueId);
    const rank = Math.max(1, st.findIndex(r => r.clubId === uid) + 1);
    const tv = Math.round(getAnnualTvMoney(leagueId, rank, uid) / Math.max(1, totalMds));
    const merch = Math.round(getAnnualMerchMoney(uid) / Math.max(1, totalMds));
    const ops = Math.round(getAnnualOperatingCosts(uid) / Math.max(1, totalMds));
    if (![tv, merch, ops].every(Number.isSafeInteger)) return { tv: 0, merch: 0, ops: 0 };
    const club = GameState.clubs[uid];
    const oldBudget = club.budget;
    const snapshot = JSON.parse(JSON.stringify(f));
    if (!bookMoney('tv', tv) || !bookMoney('merch', merch) || !bookMoney('operations', -ops)) {
        club.budget = oldBudget;
        GameState.finance = snapshot;
        return { tv: 0, merch: 0, ops: 0 };
    }
    f.leagueIncomeBooked[key] = true;
    return { tv, merch, ops };
}



// ==========================================
// v1.31: FINANZLAGE MIT KONSEQUENZEN
// ok → angespannt (Warnung, Präsidium unruhig) → kritisch (Transfersperre: nur noch ablösefreie Spieler, keine Leihgebühren)
// Die Grenzen hängen von der Spielklasse ab. Die Sperre endet automatisch, sobald der Kontostand wieder über der Grenze liegt.
// ==========================================
function getFinanceLimits(club) {
    const tier = GameState.leagues[club?.leagueId]?.tier || 1;
    const warn = tier === 1 ? -10000000 : (tier === 2 ? -3000000 : -1000000);
    return { warn, embargo: warn * 2.5 };
}
function getFinanceStatus(clubId = GameState.activeClubId) {
    const club = GameState.clubs[clubId];
    if (!club) return { key: 'ok', label: 'Solide', icon: '🟢' };
    const lim = getFinanceLimits(club);
    const b = club.budget || 0;
    if (b < lim.embargo) return { key: 'embargo', label: 'Kritisch – Transfersperre', icon: '🔴', lim };
    if (b < lim.warn) return { key: 'warn', label: 'Angespannt', icon: '🟠', lim };
    if (b < 0) return { key: 'minus', label: 'Im Minus (Zinsen)', icon: '🟡', lim };
    return { key: 'ok', label: 'Solide', icon: '🟢', lim };
}
function isTransferEmbargo() {
    return getFinanceStatus().key === 'embargo';
}
// Prüft vor Kauf/Leihe; Rückgabe true = blockiert (mit Hinweis)
function checkTransferEmbargo(target) {
    if (!isTransferEmbargo() || !target || target.clubId === 'free') return false;
    const lim = getFinanceStatus().lim;
    alert(`🔴 TRANSFERSPERRE\n\nDer Kontostand liegt unter ${formatMoneyShort(lim.embargo)}. Das Präsidium hat Ablöse- und Leihgeschäfte gestoppt.\nErlaubt sind nur ablösefreie (vereinslose) Spieler. Die Sperre endet, sobald der Kontostand wieder über ${formatMoneyShort(lim.embargo)} liegt – z. B. durch Spielerverkäufe.`);
    return true;
}
// Täglich aus syncGameClock: Statuswechsel melden, im kritischen Bereich wöchentlich Unruhe
function processFinanceHealth(newISO) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const st = getFinanceStatus();
    const prev = GameState.meta.finStatus || 'ok';
    const order = { ok: 0, minus: 1, warn: 2, embargo: 3 };
    if (st.key !== prev) {
        GameState.meta.finStatus = st.key;
        if (order[st.key] > order[prev]) {
            if (st.key === 'warn') {
                addInbox('🟠', 'Finanzen angespannt', `Der Kontostand (${formatMoneyShort(club.budget)}) liegt unter ${formatMoneyShort(st.lim.warn)}. Das Präsidium erwartet Einsparungen. Fällt er unter ${formatMoneyShort(st.lim.embargo)}, folgt eine Transfersperre.`, 'board', newISO);
                changeBoardMood(-3, 'Finanzen angespannt');
            } else if (st.key === 'embargo') {
                addInbox('🔴', 'TRANSFERSPERRE verhängt', `Der Kontostand (${formatMoneyShort(club.budget)}) ist unter ${formatMoneyShort(st.lim.embargo)} gefallen. Bis zur Sanierung sind keine Ablöse- oder Leihgeschäfte möglich – nur ablösefreie Spieler. Spielerverkäufe helfen.`, 'board', newISO);
                changeBoardMood(-6, 'Transfersperre wegen Schulden');
                if (typeof changeFanMood === 'function') changeFanMood(-3, 'Finanzkrise im Verein');
            }
        } else if (prev === 'embargo') {
            addInbox('🟢', 'Transfersperre aufgehoben', `Der Kontostand liegt wieder bei ${formatMoneyShort(club.budget)} – Ablöse- und Leihgeschäfte sind wieder möglich.`, 'board', newISO);
            changeBoardMood(2, 'Finanzen stabilisiert');
        }
    }
    // Dauerkrise: jede Woche etwas Unruhe im Präsidium
    if (st.key === 'embargo') {
        const last = GameState.meta.finLastWeekly || '';
        if (!last || (fromISODate(newISO) - fromISODate(last)) >= 7 * 86400000) {
            GameState.meta.finLastWeekly = newISO;
            if (last) changeBoardMood(-1, 'Anhaltende Finanzkrise');
        }
    }
}
// Für Tests & Diagnose: Stimmt die Buchhaltung mit dem Kontostand überein?
function auditFinanceLedger() {
    const club = GameState.clubs[GameState.activeClubId];
    const f = ensureFinanceLedger();
    const sum = Object.values(f.items || {}).reduce((s, v) => s + v, 0);
    return { opening: f.openingBalance, sum, budget: club ? club.budget : 0, diff: club ? Math.round(club.budget - (f.openingBalance + sum)) : 0 };
}
