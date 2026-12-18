// ==========================================
// FC MANAGER 27 - MODUL: VEREINSCHRONIK, GESCHICHTEN & EINGESPIELTHEIT (v1.34 – Paket 2)
//
// VEREINSCHRONIK (je Verein, bleibt bei einem Vereinswechsel erhalten)
// • Saisonarchiv: Liga, Platz, Punkte, Tore, Auf-/Abstieg, Titel, Torschützenkönig, Dauerbrenner, Bester Spieler, Kapitän
// • Ewige Bestenlisten: Rekordtorschützen und Rekordspieler (Pflichtspiele für den Verein, auch nach Abgang)
// • Rekorde: höchster Sieg, höchste Niederlage, torreichstes Spiel, Zuschauerrekord, Siegesserie, Ungeschlagen-Serie,
//   Rekordeinkauf und Rekordverkauf • Vereinslegenden (Rekordspieler, Torjäger, Eigengewächse)
//
// GESCHICHTEN (das Spiel erkennt sie selbst – ohne Skript)
// • Joker-Held: Ein junger Einwechselspieler schießt das entscheidende Tor (im Derby noch größer)
// • Siegtor in letzter Minute, Hattrick, Comeback nach 0:2, Derbysieg, Serien
// • Debüt eines Eigengewächses, erstes Tor für den Verein (junge Spieler), Jubiläen (100. Spiel, 50. Tor …)
// • Star ohne Einsatzzeit spaltet die Kabine (Mitspieler verlieren Motivation)
// • Titel, Aufstiege, Abstiege
//
// EINGESPIELTHEIT
// • Jeder Spieler hat einen Eingewöhnungswert (0–100). Neuzugänge starten bei ca. 30–45, steigen durch Einsätze,
//   Testspiele und Training (im Trainingslager schneller). Eigengewächse und langjährige Spieler sind voll integriert.
// • Eingespieltheit der Mannschaft: Wer oft mit derselben Elf spielt, harmoniert besser. Starke Rotation senkt sie.
// • Wirkung auf die Spielstärke: etwa −0,25 bis +0,06. KI-Vereine: Neuzugänge der letzten Wochen kosten etwas Stärke.
// ==========================================

const CHRON_STORY_LIMIT = 150;
const CHEM_DEFAULT = 85, CHEM_YOUTH = 72;

// ---------- Datenhaltung ----------
function ensureChronicle(clubId = GameState.activeClubId) {
    if (!GameState.chronicles || typeof GameState.chronicles !== 'object') GameState.chronicles = {};
    if (!clubId) return null;
    let c = GameState.chronicles[clubId];
    if (!c) {
        c = GameState.chronicles[clubId] = {
            clubId, since: GameState.meta.season, seasons: [], players: {}, stories: [], records: {},
            streak: { w: 0, u: 0 }, best: { w: 0, u: 0 }, matches: 0
        };
        // Bestehenden Kader übernehmen (Einsätze/Tore für den Verein, soweit bekannt)
        getClubPlayers(clubId).forEach(p => chronPlayer(c, p, true));
    }
    if (!c.records) c.records = {};
    if (!c.best) c.best = { w: 0, u: 0 };
    if (!c.streak) c.streak = { w: 0, u: 0 };
    return c;
}
function chronPlayer(c, p, seed = false) {
    let e = c.players[p.id];
    if (!e) {
        e = c.players[p.id] = { n: p.name, pos: p.pos, a: seed ? (p.clubApps || 0) : 0, g: seed ? (p.clubGoals || 0) : 0, s: GameState.meta.season, l: GameState.meta.season, y: p.isYouthProduct ? 1 : 0 };
    }
    e.n = p.name; e.pos = p.pos; e.l = GameState.meta.season;
    if (p.isYouthProduct) e.y = 1;
    return e;
}
function addStory(icon, title, text, opts = {}) {
    const c = ensureChronicle();
    if (!c) return;
    c.stories.unshift({ date: GameState.meta.currentDate || null, season: GameState.meta.season, icon, title, text, big: Boolean(opts.big) });
    if (c.stories.length > CHRON_STORY_LIMIT) c.stories.length = CHRON_STORY_LIMIT;
    if (opts.inbox !== false) addInbox(icon, title, text, 'press');
}

// Derby: gleiche Stadt im Vereinsnamen (z. B. „TSV 1860 München“ gegen „FC Bayern München“)
const DERBY_SKIP = new Set(['fc', 'sv', 'tsv', 'vfb', 'vfl', 'sc', 'fsv', 'ssv', 'spvgg', 'borussia', 'eintracht', 'union', 'werder', 'hertha', 'kickers', 'city', 'united', 'real', 'club', 'sporting', 'olympique', 'ac', 'as', 'cf', 'rc', 'cd', 'ud', 'afc', 'ii', 'u23', 'amateure', 'atletico', 'atlético', 'inter', 'racing', 'stade', 'de', 'la', 'le', 'del', 'van', 'von',
    'weiss', 'weiß', 'blau', 'gelb', 'grün', 'gruen', 'schwarz', 'fortuna', 'viktoria', 'victoria', 'preussen', 'preußen', 'germania', 'arminia', 'alemannia', 'rasen', 'ballsport', 'sport', 'sportfreunde', 'sportclub', 'turn', 'athletic', 'wanderers', 'rovers', 'town', 'county', 'albion', 'dynamo', 'dinamo', 'lokomotive', 'energie', 'hansa', 'holstein', 'rapid', 'austria', 'young', 'boys', 'olympiakos', 'sparta', 'slavia', 'deportivo', 'calcio', 'stadt', 'teststadt']);
function cityTokens(name) {
    return String(name || '').toLowerCase().replace(/[^a-zäöüßéèáíóúàç\s-]/g, ' ').split(/[\s-]+/).filter(w => w.length >= 4 && !DERBY_SKIP.has(w));
}
function isDerby(aId, bId) {
    const a = GameState.clubs[aId], b = GameState.clubs[bId];
    if (!a || !b || a.reserve || b.reserve) return false;
    if (getLeagueCountry(a.leagueId) !== getLeagueCountry(b.leagueId)) return false;
    const ta = cityTokens(a.name), tb = new Set(cityTokens(b.name));
    return ta.some(w => tb.has(w));
}

// ==========================================
// NACH JEDEM PFLICHTSPIEL (aus finalizeLiveMatchdayInner)
// ==========================================
function chronicleAfterMatch(st, rep, mode) {
    const um = st && st.userMatch;
    if (!um || mode === 'intl' || mode === 'friendly') return;
    const c = ensureChronicle();
    const uid = GameState.activeClubId;
    const userHome = um.homeId === uid;
    const side = userHome ? 'home' : 'away';
    const oppId = userHome ? um.awayId : um.homeId;
    const oppName = userHome ? um.awayName : um.homeName;
    const gf = userHome ? um.homeGoals : um.awayGoals, ga = userHome ? um.awayGoals : um.homeGoals;
    const won = um.winnerId ? um.winnerId === uid : gf > ga;
    const lost = um.winnerId ? um.winnerId !== uid : gf < ga;
    const minMap = st.minutesPlayedMap || {};
    const squad = getClubPlayers();
    const byId = new Map(squad.map(p => [p.id, p]));
    const derby = isDerby(uid, oppId);
    const dateLbl = formatGameDate(st.dateISO);
    c.matches = (c.matches || 0) + 1;
    // Einsätze & Tore (ewige Statistik) + Jubiläen
    const milestonesA = [50, 100, 150, 200, 250, 300, 400, 500];
    const milestonesG = [25, 50, 75, 100, 150, 200];
    squad.forEach(p => {
        if ((minMap[p.id] || 0) <= 0) return;
        const e = chronPlayer(c, p);
        e.a++;
        if (e.a === 1 && p.isYouthProduct) addStory('🌱', `Debüt: ${p.name}`, `${p.name} (${p.age} J., ${p.pos}) aus der eigenen Jugend feiert gegen ${oppName} sein Profidebüt für den Verein.`);
        if (milestonesA.includes(e.a)) addStory('🎖️', `${e.a}. Pflichtspiel: ${p.name}`, `${p.name} bestreitet gegen ${oppName} sein ${e.a}. Pflichtspiel für den Verein.${e.a >= 200 ? ' Eine echte Vereinslegende!' : ''}`, { big: e.a >= 200 });
    });
    const goals = (um.events || []).filter(ev => ev.type === 'goal').sort((a, b) => a.minute - b.minute);
    const perScorer = {};
    goals.filter(ev => ev.side === side && ev.scorerId && byId.has(ev.scorerId)).forEach(ev => {
        const p = byId.get(ev.scorerId);
        const e = chronPlayer(c, p);
        e.g++;
        perScorer[p.id] = (perScorer[p.id] || 0) + 1;
        if (e.g === 1 && (p.age || 25) <= 20) addStory('⚽', `Erstes Tor: ${p.name}`, `Der ${p.age}-jährige ${p.name} trifft gegen ${oppName} zum ersten Mal für den Verein.`);
        if (milestonesG.includes(e.g)) addStory('🎯', `${e.g}. Tor: ${p.name}`, `${p.name} erzielt gegen ${oppName} sein ${e.g}. Pflichtspieltor für den Verein.`, { big: e.g >= 50 });
    });
    Object.keys(perScorer).forEach(pid => {
        if (perScorer[pid] >= 3) addStory('🎩', `Hattrick: ${byId.get(pid).name}`, `${byId.get(pid).name} trifft ${perScorer[pid]}-mal beim ${gf}:${ga} gegen ${oppName} (${dateLbl}).`, { big: perScorer[pid] >= 4 });
    });
    // Entscheidendes Tor: das Tor, ab dem wir dauerhaft vorne lagen
    let decisive = null;
    if (won && gf > ga) {
        const own = goals.filter(ev => ev.side === side);
        decisive = own[ga] || null;
    }
    if (decisive) {
        const p = decisive.scorerId ? byId.get(decisive.scorerId) : null;
        const subIn = p && Array.isArray(st.initialLineup) && !st.initialLineup.includes(p.id);
        if (p && subIn && (p.age || 25) <= 19) {
            addStory('🦸', `${derby ? 'Derbyheld' : 'Joker-Held'}: ${p.name} (${p.age})`, `Eingewechselt – und dann das: Der ${p.age}-jährige ${p.name} schießt in der ${decisive.minute}. Minute das entscheidende Tor zum ${gf}:${ga} gegen ${oppName}${derby ? ' im Derby' : ''}. Die Fans feiern ihren neuen Liebling.`, { big: true });
            adjustPlayerMotivation(p, 6);
            if (typeof changeFanMood === 'function') changeFanMood(derby ? 4 : 2, `Joker-Held ${p.name}`);
        } else if (decisive.minute >= 88) {
            addStory('⏱️', `Last-Minute-Sieg gegen ${oppName}`, `${p ? p.name : 'Ein Spieler'} erzielt in der ${decisive.minute}. Minute das Siegtor zum ${gf}:${ga}${derby ? ' im Derby' : ''}. Das Stadion bebt!`, { big: derby });
        }
    }
    // Comeback (Rückstand von mindestens 2 Toren gedreht)
    let run = 0, minRun = 0;
    goals.forEach(ev => { run += ev.side === side ? 1 : -1; minRun = Math.min(minRun, run); });
    if (won && minRun <= -2) addStory('🔥', `Comeback gegen ${oppName}`, `Nach ${-minRun} Toren Rückstand dreht die Mannschaft das Spiel noch zum ${gf}:${ga}. Ein Abend für die Chronik!`, { big: true });
    if (derby && won && !(decisive && decisive.scorerId && byId.get(decisive.scorerId) && (byId.get(decisive.scorerId).age || 25) <= 19)) {
        addStory('🏙️', `Derbysieg gegen ${oppName}`, `${gf}:${ga} im Derby – die Stadt gehört uns!`, { inbox: false });
    }
    // Rekorde
    const R = c.records;
    const res = { gf, ga, opp: oppName, date: st.dateISO, season: GameState.meta.season, home: userHome };
    if (gf > ga && (!R.win || gf - ga > R.win.gf - R.win.ga || (gf - ga === R.win.gf - R.win.ga && gf > R.win.gf))) {
        if (R.win && gf - ga >= 4) addStory('📈', `Rekordsieg: ${gf}:${ga}`, `Das ${gf}:${ga} gegen ${oppName} ist der höchste Sieg seit Beginn der Chronik.`);
        R.win = res;
    }
    if (ga > gf && (!R.loss || ga - gf > R.loss.ga - R.loss.gf)) R.loss = res;
    if (!R.goals || gf + ga > R.goals.gf + R.goals.ga) R.goals = res;
    if (rep && rep.visitors && userHome && !um.neutral && (!R.crowd || rep.visitors > R.crowd.n)) R.crowd = { n: rep.visitors, opp: oppName, date: st.dateISO, season: GameState.meta.season };
    // Serien
    c.streak.w = won ? c.streak.w + 1 : 0;
    c.streak.u = lost ? 0 : c.streak.u + 1;
    if (c.streak.w > c.best.w) c.best.w = c.streak.w;
    if (c.streak.u > c.best.u) c.best.u = c.streak.u;
    if ([5, 8, 10, 15].includes(c.streak.w)) addStory('🚀', `${c.streak.w} Siege in Folge`, `Die Mannschaft ist nicht zu stoppen: ${c.streak.w} Pflichtspielsiege am Stück.${c.streak.w === c.best.w ? ' Vereinsrekord seit Beginn der Chronik!' : ''}`, { big: c.streak.w >= 10 });
    else if ([10, 15, 20, 25].includes(c.streak.u)) addStory('🛡️', `${c.streak.u} Spiele ungeschlagen`, `Seit ${c.streak.u} Pflichtspielen hat die Mannschaft nicht verloren.`);
}

// Star ohne Einsatzzeit spaltet die Kabine (aus updateMotivationWeekly)
function chronicleStarUnrest(p, squad) {
    const top = [...squad].sort((a, b) => b.rating - a.rating).slice(0, 3);
    if (!top.includes(p)) return;
    const c = ensureChronicle();
    c.unrest = c.unrest || {};
    if (c.unrest[p.id] === GameState.meta.season) return;
    c.unrest[p.id] = GameState.meta.season;
    const grp = POS_GROUP_OF[p.pos] || 'MID';
    const allies = squad.filter(x => x.id !== p.id && ((POS_GROUP_OF[x.pos] || 'MID') === grp || getPlayerNat(x) === getPlayerNat(p)) && !hasTrait(x, 'pro'));
    allies.forEach(x => adjustPlayerMotivation(x, -2));
    const names = allies.slice(0, 3).map(x => x.name).join(', ');
    addStory('💥', `Unruhe in der Kabine: ${p.name}`, `Star ${p.name} (${p.pos}, ${p.rating.toFixed(1)}) bekommt kaum Einsatzzeit – und macht seinem Ärger Luft. Ein Teil der Mannschaft${names ? ` (u. a. ${names})` : ''} stellt sich hinter ihn (−2 % Motivation). Mehr Spielzeit, ein Gespräch oder ein Verkauf könnten die Lage beruhigen.`, { big: true });
}

// Transfers (aus recordTransferNews)
function chronicleTransfer(entry) {
    const uid = GameState.activeClubId;
    if (!uid || !entry || !entry.fee) return;
    const c = ensureChronicle();
    const R = c.records;
    if (entry.toId === uid && (!R.buy || entry.fee > R.buy.fee)) {
        if (R.buy) addStory('💶', `Rekordeinkauf: ${entry.name}`, `${entry.name} ist mit ${formatMoneyShort(entry.fee)} der teuerste Einkauf der Vereinsgeschichte (bisher: ${R.buy.name}, ${formatMoneyShort(R.buy.fee)}).`);
        R.buy = { name: entry.name, fee: entry.fee, from: entry.from, season: entry.season };
    }
    if (entry.fromId === uid && (!R.sell || entry.fee > R.sell.fee)) {
        if (R.sell) addStory('💰', `Rekordverkauf: ${entry.name}`, `${entry.name} bringt ${formatMoneyShort(entry.fee)} – Rekordverkauf der Vereinsgeschichte.`);
        R.sell = { name: entry.name, fee: entry.fee, to: entry.to, season: entry.season };
    }
}

// Saisonende (aus league.js, BEVOR die Saisonwerte zurückgesetzt werden)
function chronicleSeasonEnd(o) {
    const c = ensureChronicle();
    if (!c || c.seasons.some(s => s.season === GameState.meta.season)) return;
    const squad = getClubPlayers();
    const sc = [...squad].sort((a, b) => ((b.seasonGoals || 0) + (b.cupGoals || 0)) - ((a.seasonGoals || 0) + (a.cupGoals || 0)))[0];
    const ap = [...squad].sort((a, b) => (b.seasonApps || 0) - (a.seasonApps || 0))[0];
    const graded = squad.filter(p => (p.gradeCount || 0) >= 8).sort((a, b) => a.gradeSum / a.gradeCount - b.gradeSum / b.gradeCount);
    const best = graded[0];
    const cap = typeof getCaptain === 'function' ? getCaptain() : null;
    const row = o.row || {};
    const cups = [];
    if (GameState.cups) Object.values(GameState.cups.comps).forEach(comp => {
        if (!comp.teams.includes(GameState.activeClubId)) return;
        cups.push(`${comp.icon} ${comp.short}: ${getUserCompStatus(comp).text.replace('Dabei: ', '').replace('🏆 ', '')}`);
    });
    c.seasons.push({
        season: GameState.meta.season, league: o.league || '', rank: o.rank, size: o.size, pts: row.points ?? null, gf: row.gf ?? null, ga: row.ga ?? null,
        up: Boolean(o.promoted), down: Boolean(o.relegated), titles: o.titles || [], cups,
        scorer: sc && ((sc.seasonGoals || 0) + (sc.cupGoals || 0)) > 0 ? { n: sc.name, g: (sc.seasonGoals || 0) + (sc.cupGoals || 0) } : null,
        apps: ap ? { n: ap.name, a: ap.seasonApps || 0 } : null,
        best: best ? { n: best.name, gr: parseFloat((best.gradeSum / best.gradeCount).toFixed(2)) } : null,
        cap: cap ? cap.name : null, coach: GameState.meta.managerName || ''
    });
    if ((o.titles || []).length) addStory('🏆', `Saison ${GameState.meta.season}: ${o.titles.join(' & ')}`, `Die Saison geht als Titelsaison in die Chronik ein: ${o.titles.join(' & ')}.`, { big: true, inbox: false });
    else if (o.promoted) addStory('⬆️', `Aufstieg ${GameState.meta.season}`, `Platz ${o.rank} – der Aufstieg ist geschafft!`, { big: true, inbox: false });
    else if (o.relegated) addStory('⬇️', `Abstieg ${GameState.meta.season}`, `Platz ${o.rank} – ein schwarzes Kapitel der Vereinsgeschichte.`, { inbox: false });
}

// Legenden: Rekordspieler, Torjäger, Eigengewächse
function getClubLegends(c) {
    return Object.keys(c.players).map(id => ({ id, ...c.players[id] }))
        .filter(e => e.a >= 150 || e.g >= 60 || (e.y && e.a >= 80))
        .sort((a, b) => (b.a + b.g * 2) - (a.a + a.g * 2)).slice(0, 12);
}

// ---------- Ansicht ----------
function renderChronicleView(viewport) {
    const c = ensureChronicle();
    const club = GameState.clubs[GameState.activeClubId];
    const tab = UI.chronTab || 'seasons';
    const all = Object.keys(c.players).map(id => ({ id, ...c.players[id], active: Boolean(GameState.players.find(p => p.id === id && p.clubId === GameState.activeClubId)) }));
    let body = '';
    if (tab === 'seasons') {
        body = c.seasons.length === 0 ? '<p style="font-size:0.72rem;">Die erste Saison läuft noch – am Saisonende wird sie hier eingetragen.</p>' : `
            <table class="bmh-table chron-table"><thead><tr><th>SAISON</th><th>PLATZ</th><th>PKT • TORE</th><th>BESTE</th></tr></thead><tbody>
            ${[...c.seasons].reverse().map(s => `<tr>
                <td><strong>${s.season}</strong><br><span class="chron-sub">${escHtml(s.league)}</span></td>
                <td><strong>${s.rank}.</strong>${s.up ? ' ⬆️' : ''}${s.down ? ' ⬇️' : ''}${s.titles.length ? ' 🏆' : ''}<br><span class="chron-sub">von ${s.size}</span></td>
                <td>${s.pts ?? '–'} Pkt.<br><span class="chron-sub">${s.gf ?? '–'}:${s.ga ?? '–'}</span></td>
                <td class="chron-best">${s.scorer ? `⚽ ${escHtml(getShortName(s.scorer.n))} (${s.scorer.g})<br>` : ''}${s.best ? `⭐ ${escHtml(getShortName(s.best.n))} (Ø ${gradeAvgLabel(s.best.gr)})` : ''}${s.cap ? `<br>©️ ${escHtml(getShortName(s.cap))}` : ''}</td>
            </tr>${s.titles.length || s.cups.length ? `<tr class="chron-extra"><td colspan="4">${s.titles.map(t => `🏆 ${escHtml(t)}`).join(' • ')}${s.titles.length && s.cups.length ? ' • ' : ''}${s.cups.map(escHtml).join(' • ')}</td></tr>` : ''}`).join('')}
            </tbody></table>`;
        if (c.seasons.length) {
            const totals = careerArchiveTotals(c.seasons);
            body = `<div class="bmh-box"><strong>KARRIEREBILANZ • VEREIN</strong><p>${totals.seasons} Saisons • ${totals.titles} Titel • ${totals.promotions} Aufstiege • ${totals.relegations} Abstiege</p><p>${totals.points} Punkte • ${totals.goalsFor}:${totals.goalsAgainst} Ligatore</p></div>` + body;
        }
    } else if (tab === 'records') {
        const R = c.records;
        const fmtRes = (r) => r ? `<strong>${r.gf}:${r.ga}</strong> ${r.home ? 'gegen' : 'bei'} ${escHtml(r.opp)} (${formatGameDate(r.date)})` : '–';
        const list = (arr, key, unit) => arr.length ? `<ol class="chron-list">${arr.map(e => `<li><span>${e.y ? '🌱 ' : ''}${escHtml(e.n)} <span class="chron-sub">${e.pos} • ${e.s}${e.l !== e.s ? '–' + String(e.l).slice(-5) : ''}</span>${e.active ? '' : ' <span class="chron-sub">(ehem.)</span>'}</span><strong>${e[key]} ${unit}</strong></li>`).join('')}</ol>` : '<p style="font-size:0.68rem;">Noch keine Daten.</p>';
        body = `
            <div class="chron-two">
                <div><h4 class="chron-h">⚽ REKORDTORSCHÜTZEN</h4>${list(all.filter(e => e.g > 0).sort((a, b) => b.g - a.g || a.a - b.a).slice(0, 10), 'g', 'Tore')}</div>
                <div><h4 class="chron-h">👕 REKORDSPIELER</h4>${list(all.filter(e => e.a > 0).sort((a, b) => b.a - a.a).slice(0, 10), 'a', 'Spiele')}</div>
            </div>
            <h4 class="chron-h">📌 VEREINSREKORDE (seit ${c.since})</h4>
            <table class="bmh-table finance-table chron-rec"><tbody>
                <tr><td>📈 Höchster Sieg</td><td>${fmtRes(R.win)}</td></tr>
                <tr><td>📉 Höchste Niederlage</td><td>${fmtRes(R.loss)}</td></tr>
                <tr><td>🎆 Torreichstes Spiel</td><td>${fmtRes(R.goals)}</td></tr>
                <tr><td>👥 Zuschauerrekord</td><td>${R.crowd ? `<strong>${R.crowd.n.toLocaleString('de-DE')}</strong> gegen ${escHtml(R.crowd.opp)} (${formatGameDate(R.crowd.date)})` : '–'}</td></tr>
                <tr><td>🚀 Längste Siegesserie</td><td><strong>${c.best.w}</strong> Spiele${c.streak.w ? ` (aktuell ${c.streak.w})` : ''}</td></tr>
                <tr><td>🛡️ Längste Serie ohne Niederlage</td><td><strong>${c.best.u}</strong> Spiele${c.streak.u ? ` (aktuell ${c.streak.u})` : ''}</td></tr>
                <tr><td>💶 Rekordeinkauf</td><td>${R.buy ? `<strong>${escHtml(R.buy.name)}</strong> – ${formatMoneyShort(R.buy.fee)} (${R.buy.season})` : '–'}</td></tr>
                <tr><td>💰 Rekordverkauf</td><td>${R.sell ? `<strong>${escHtml(R.sell.name)}</strong> – ${formatMoneyShort(R.sell.fee)} (${R.sell.season})` : '–'}</td></tr>
                <tr><td>🏟️ Pflichtspiele in der Chronik</td><td><strong>${c.matches || 0}</strong></td></tr>
            </tbody></table>
            <h4 class="chron-h">🌟 VEREINSLEGENDEN</h4>
            ${(() => { const L = getClubLegends(c); return L.length ? `<div class="chron-legends">${L.map(e => `<span class="chron-legend">${e.y ? '🌱' : '⭐'} <strong>${escHtml(e.n)}</strong><br><span class="chron-sub">${e.a} Spiele • ${e.g} Tore • ${e.s}${e.l !== e.s ? '–' + String(e.l).slice(-5) : ''}</span></span>`).join('')}</div>` : '<p style="font-size:0.66rem;">Legende wird man ab 150 Pflichtspielen, 60 Toren oder als Eigengewächs mit 80 Spielen.</p>'; })()}`;
    } else {
        const filt = UI.chronStoryFilter || 'all';
        const stories = c.stories.filter(s => filt === 'all' || (filt === 'big' && s.big) || (filt === 'season' && s.season === GameState.meta.season));
        body = `
            <div style="display:flex; gap:4px; margin-bottom:6px;">
                ${[['all', 'ALLE'], ['big', '⭐ GROSSE MOMENTE'], ['season', 'DIESE SAISON']].map(([k, l]) => `<button type="button" class="sort-btn ${filt === k ? 'active' : ''}" data-chf="${k}" style="flex:1;">${l}</button>`).join('')}
            </div>
            ${stories.length ? stories.map(s => `<div class="chron-story ${s.big ? 'big' : ''}"><span class="chron-ic">${s.icon}</span><div><strong>${escHtml(s.title)}</strong> <span class="chron-sub">${s.date ? formatGameDate(s.date) : s.season}</span><br><span>${escHtml(s.text)}</span></div></div>`).join('') : '<p style="font-size:0.7rem;">Noch keine Geschichten – das Spiel schreibt sie selbst: Joker-Helden, Last-Minute-Siege, Comebacks, Jubiläen …</p>'}`;
    }
    viewport.innerHTML = `
        <h2 class="section-title">Vereinschronik <span>${escHtml(club ? club.name : '')}</span></h2>
        <div class="sub-tab-bar">
            <button type="button" class="sub-tab-btn ${tab === 'seasons' ? 'active' : ''}" data-cht="seasons">📅 SAISONS</button>
            <button type="button" class="sub-tab-btn ${tab === 'records' ? 'active' : ''}" data-cht="records">🏅 REKORDE</button>
            <button type="button" class="sub-tab-btn ${tab === 'stories' ? 'active' : ''}" data-cht="stories">📰 GESCHICHTEN</button>
        </div>
        <div class="bmh-box" style="padding:8px;">${body}</div>`;
    const rerender = () => renderChronicleView(viewport);
    viewport.querySelectorAll('[data-cht]').forEach(b => b.addEventListener('click', (e) => { UI.chronTab = e.currentTarget.dataset.cht; rerender(); }));
    viewport.querySelectorAll('[data-chf]').forEach(b => b.addEventListener('click', (e) => { UI.chronStoryFilter = e.currentTarget.dataset.chf; rerender(); }));
}

// ==========================================
// EINGESPIELTHEIT
// ==========================================
function ensureChemistry() {
    if (!GameState.chemistry || typeof GameState.chemistry !== 'object') GameState.chemistry = { cohesion: 65, lastXI: [] };
    return GameState.chemistry;
}
function getPlayerChem(p) {
    if (!p) return CHEM_DEFAULT;
    if (typeof p.chem === 'number') return p.chem;
    return p.isYouthProduct ? CHEM_YOUTH : CHEM_DEFAULT;
}
// Neuzugang beim eigenen Verein (aus movePlayerToClub)
function chemOnJoin(p) {
    const club = GameState.clubs[GameState.activeClubId];
    const country = club ? getLeagueCountry(club.leagueId) : 'DE';
    let v = 30;
    if (getPlayerNat(p) === country) v += 10;                      // spricht die Sprache, kennt die Liga
    if (hasTrait(p, 'pro')) v += 5;
    if ((p.age || 25) >= 29) v += 5;                               // Routiniers finden sich schneller zurecht
    p.chem = v;
}
function chemGain(p, amount) {
    let f = 1;
    if (hasTrait(p, 'pro') || hasTrait(p, 'leader')) f = 1.2;
    if (hasTrait(p, 'diva')) f = 0.8;
    p.chem = Math.min(100, parseFloat((getPlayerChem(p) + amount * f * (1 - getPlayerChem(p) / 130)).toFixed(1)));
}
// Nach jedem Spiel (Pflicht- & Testspiel): Einsätze bringen Eingewöhnung, die Elf wird eingespielter
function chemAfterMatch(st, friendly = false) {
    const minMap = (st && st.minutesPlayedMap) || {};
    getClubPlayers().forEach(p => {
        const m = minMap[p.id] || 0;
        if (m > 0) chemGain(p, 8 * Math.min(1, m / 90) * (friendly ? 1.3 : 1));
    });
    if (friendly) return;
    const ch = ensureChemistry();
    const xi = (st.initialLineup || GameState.tactics.lineup || []).filter(Boolean);
    if (xi.length >= 9 && ch.lastXI.length) {
        const same = xi.filter(id => ch.lastXI.includes(id)).length;
        ch.cohesion = clampNum(ch.cohesion + ((same / 11) * 100 - ch.cohesion) * 0.22, 20, 100);
    }
    if (xi.length >= 9) ch.lastXI = xi.slice();
}
// Trainingstag (aus processTrainingDays)
function chemTrainDay(p, inCamp) {
    if (getPlayerChem(p) >= 100) return;
    chemGain(p, inCamp ? 0.9 : 0.45);
    if (inCamp) { const ch = ensureChemistry(); ch.cohesion = Math.min(100, ch.cohesion + 0.15); }
}
function getXIChemAvg() {
    const squad = getClubPlayers();
    const xi = GameState.tactics.lineup.map(id => squad.find(p => p.id === id)).filter(Boolean);
    return xi.length ? xi.reduce((s, p) => s + getPlayerChem(p), 0) / xi.length : CHEM_DEFAULT;
}
// Wirkung auf die Spielstärke der eigenen Mannschaft
function getChemistryBonus() {
    if (GameState.natCtx) return 0;
    const ch = ensureChemistry();
    // Eingewöhnung kostet nur (Neuzugänge), die Eingespieltheit der Elf kann auch helfen
    const v = Math.min(0, (getXIChemAvg() - CHEM_DEFAULT) * 0.006) + (ch.cohesion - 65) * 0.002;
    return clampNum(v, -0.25, 0.06);
}
// KI: Neuzugänge der letzten ~8 Wochen in der Startelf kosten etwas Stärke (fairer Vergleich)
function aiNewcomerPenalty(clubId) {
    const lu = getAiLineup(clubId);
    const tick = GameState.meta.tick || 0;
    const n = lu.xi.filter(x => x.p && typeof x.p.joinedTick === 'number' && tick - x.p.joinedTick < 8 && x.p.joinedTick > 0).length;
    return Math.min(0.12, n * 0.02);
}

function buildChemistryBoxHtml() {
    if (GameState.natCtx) return '';
    const ch = ensureChemistry();
    const squad = getClubPlayers();
    const avg = getXIChemAvg();
    const bonus = getChemistryBonus();
    const newbies = squad.filter(p => getPlayerChem(p) < 70).sort((a, b) => getPlayerChem(a) - getPlayerChem(b));
    const bar = (v) => `<div class="progress-bar-wrap" style="margin:2px 0;"><div class="progress-bar-fill" style="width:${Math.round(v)}%; background:${v >= 75 ? '#246b35' : (v >= 50 ? 'var(--ib-gold)' : '#a82424')};"></div></div>`;
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center;"><strong style="font-size:0.78rem;">🤝 EINGESPIELTHEIT</strong><span style="font-size:0.66rem; font-weight:bold; color:${bonus >= 0 ? 'var(--ic-green)' : '#a82424'};">${bonus >= 0 ? '+' : ''}${bonus.toFixed(2)} Stärke</span></div>
            <div class="chem-grid">
                <div><span class="chron-sub">Eingespielte Elf (Rotation)</span>${bar(ch.cohesion)}<strong>${Math.round(ch.cohesion)} %</strong></div>
                <div><span class="chron-sub">Eingewöhnung der Startelf</span>${bar(avg)}<strong>${Math.round(avg)} %</strong></div>
            </div>
            ${newbies.length ? `<p style="font-size:0.64rem; margin-top:4px;">🆕 Noch nicht eingewöhnt: ${newbies.slice(0, 6).map(p => `${escHtml(getShortName(p.name))} <strong>${Math.round(getPlayerChem(p))} %</strong>`).join(' • ')}</p>` : ''}
            <p style="font-size:0.58rem; color:#555; margin-top:3px;">Wer oft mit derselben Elf spielt, harmoniert besser – starke Rotation kostet Eingespieltheit, schont aber die Kräfte. Neuzugänge gewöhnen sich durch Einsätze, Testspiele und Training ein (im Trainingslager schneller).</p>
        </div>`;
}

function careerArchiveTotals(seasons) {
    return seasons.reduce((a,s)=>{a.seasons++;a.titles+=Array.isArray(s.titles)?s.titles.length:0;a.promotions+=s.up?1:0;a.relegations+=s.down?1:0;for(const [k,v] of [['points',s.pts],['goalsFor',s.gf],['goalsAgainst',s.ga]])if(Number.isFinite(v))a[k]+=v;return a;},{seasons:0,titles:0,promotions:0,relegations:0,points:0,goalsFor:0,goalsAgainst:0});
}
