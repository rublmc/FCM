// Ligadaten werden vor Auf-/Abstieg verdichtet, sobald eine Saison abgeschlossen ist.
function ensureStatistics() {
    return GameState.statistics ??= { seasons: {}, clubs: {}, transfers: [] };
}

function getStatisticsSeason() {
    const stats = ensureStatistics();
    if (stats.current?.season !== GameState.meta.season || !stats.current.players) {
        const partial = Object.values(GameState.schedule).some(schedule => (schedule.matchdays || []).some(day =>
            day.matches.some(m => Number.isInteger(m.homeGoals) && Number.isInteger(m.awayGoals))));
        if (!stats.initialized) {
            (GameState.transferNews || []).forEach(updateStatisticsTransfer);
            stats.initialized = true;
        }
        stats.current = { season: GameState.meta.season, partial, players: {} };
    }
    return stats.current;
}

function clubStatisticsRecord(clubId) {
    return ensureStatistics().clubs[clubId] ??= { wins: 0, unbeaten: 0, bestWins: 0, bestUnbeaten: 0 };
}

function recordStatisticsLeagueMatch(match) {
    getStatisticsSeason();
    const { homeId, awayId, homeGoals, awayGoals } = match;
    if (!GameState.clubs[homeId] || !GameState.clubs[awayId] ||
        !Number.isInteger(homeGoals) || !Number.isInteger(awayGoals)) return;
    [[homeId, awayId, homeGoals, awayGoals], [awayId, homeId, awayGoals, homeGoals]].forEach(([id, opponent, gf, ga]) => {
        const record = clubStatisticsRecord(id);
        const diff = gf - ga;
        record.wins = diff > 0 ? record.wins + 1 : 0;
        record.unbeaten = diff >= 0 ? record.unbeaten + 1 : 0;
        record.bestWins = Math.max(record.bestWins, record.wins);
        record.bestUnbeaten = Math.max(record.bestUnbeaten, record.unbeaten);
        if (!diff) return;
        const key = diff > 0 ? 'win' : 'loss';
        const prev = record[key];
        if (!prev || Math.abs(diff) > Math.abs(prev[1] - prev[2]) ||
            (Math.abs(diff) === Math.abs(prev[1] - prev[2]) && gf + ga > prev[1] + prev[2])) {
            record[key] = [opponent, gf, ga, GameState.meta.season];
        }
    });
}

function recordStatisticsPlayer(player, goals, apps) {
    const clubId = player.clubId;
    if (!GameState.clubs[clubId] || player.virtual) return;
    const rows = getStatisticsSeason().players;
    const club = rows[clubId] ??= {};
    const row = club[player.id] ??= [player.name, 0, 0];
    row[1] += goals;
    row[2] += apps;
    const record = clubStatisticsRecord(clubId);
    if (player.clubGoals > (record.scorer?.[1] || 0)) record.scorer = [player.name, player.clubGoals];
    if (player.clubApps > (record.appearances?.[1] || 0)) record.appearances = [player.name, player.clubApps];
}

function updateStatisticsTransfer(t) {
    if (!Number.isSafeInteger(t.fee) || t.fee <= 0) return;
    const stats = ensureStatistics();
    const entry = [t.name, t.fee, t.fromId, t.toId, t.season, t.date];
    if (stats.transfers.length < 20 || t.fee > stats.transfers.at(-1)[1]) {
        if (!stats.transfers.some(row => row.every((value, i) => value === entry[i]))) {
            stats.transfers.push(entry);
            stats.transfers.sort((a, b) => b[1] - a[1]);
            stats.transfers.length = Math.min(20, stats.transfers.length);
        }
    }
    for (const [clubId, key] of [[t.fromId, 'sale'], [t.toId, 'buy']]) {
        if (!GameState.clubs[clubId]) continue;
        const record = clubStatisticsRecord(clubId);
        if (t.fee > (record[key]?.[1] || 0)) record[key] = entry;
    }
}

function archiveSeasonStatistics(plan, finalTables) {
    const stats = ensureStatistics();
    const season = GameState.meta.season;
    if (stats.seasons[season]) return;
    const current = getStatisticsSeason();
    const moves = new Map((plan?.moves || []).map(move => [move.cid, move.to]));
    const finance = GameState.finance;
    const archive = { leagues: {}, trophies: [], partial: current.partial };
    for (const league of Object.values(GameState.leagues)) {
        const table = finalTables?.[league.id] || computeLeagueStandings(league.id);
        if (!table.some(row => row.played)) continue;
        const players = table.flatMap(({ clubId }) => Object.entries(current.players[clubId] || {})
            .map(([id, row]) => [id, ...row, clubId]));
        const scorers = players.filter(row => row[2]).sort((a,b) => b[2] - a[2] || b[3] - a[3] || a[0].localeCompare(b[0]));
        const appearances = players.filter(row => row[3]).sort((a,b) => b[3] - a[3] || b[2] - a[2] || a[0].localeCompare(b[0]));
        const leader = plan?.champions?.find(c => c.leagueIds?.includes(league.id))?.clubId ??
            (typeof getLeagueRule(league.id, 'champPlayoff') === 'number' ? null : table[0].clubId);
        archive.leagues[league.id] = {
            rows: table.map(r => [r.clubId, r.won, r.drawn, r.lost, r.gf, r.ga, r.points]),
            champion: leader, moves: table.filter(r => moves.has(r.clubId)).map(r => [r.clubId, moves.get(r.clubId)]),
            scorers: scorers.slice(0, 15), appearances: appearances.slice(0, 10)
        };
        table.forEach(({ clubId }) => {
            const club = GameState.clubs[clubId];
            const rep = GameState.aiWorld?.reputation?.[clubId]?.history?.find(h => h.season === season);
            const aiFinance = club.aiFinanceHistory?.find(h => h.season === season);
            const userFinance = clubId === GameState.activeClubId && finance?.season === season;
            const saved = userFinance ? [club.budget, sumFinanceItems(finance.items)] :
                aiFinance ? [aiFinance.closing, aiFinance.closing - aiFinance.opening] : [];
            if (rep || saved.length) (archive.clubs ??= {})[clubId] = [rep?.value ?? null, ...saved];
        });
    }
    for (const comp of Object.values(GameState.cups?.comps || {})) {
        if (comp.winner && GameState.clubs[comp.winner]) archive.trophies.push([comp.winner, comp.name]);
    }
    for (const p of GameState.players) {
        if (p.virtual || getScoutLevel(p) < 3) continue;
        const history = p.ratingHistory ??= [];
        if (history.at(-1)?.[0] !== season) history.push([season, Math.round(p.rating * 100)]);
        if (history.length > 12) history.shift();
    }
    stats.seasons[season] = archive;
    current.players = {};
}

function getAllTimeLeagueTable(leagueId, start, end) {
    const rows = {};
    for (const [season, data] of Object.entries(ensureStatistics().seasons)) {
        if ((start && season < start) || (end && season > end)) continue;
        for (const [id, w, d, l, gf, ga, points] of data.leagues[leagueId]?.rows || []) {
            const r = rows[id] ??= newTableRow(id, getAnyClubName(id));
            r.won += w;
            r.drawn += d;
            r.lost += l;
            r.played += w + d + l;
            r.gf += gf;
            r.ga += ga;
            r.points += points;
        }
    }
    return finishTable(rows);
}

function getStatisticsComparison(p) {
    const level = getScoutLevel(p);
    const exact = level >= 3;
    return {
        name: p.name, pos: p.pos, age: p.age, rating: exact ? p.rating : null,
        potential: exact ? getPotential(p) : null,
        estimate: level >= 1 && !exact ? getScoutedPotential(p) : null,
        wage: exact ? p.salary : null, value: exact ? calculateMarketValue(p) : null,
        apps: exact ? p.seasonApps : null, goals: exact ? p.seasonGoals : null,
        clean: exact ? p.seasonCleanSheets : null, history: exact ? p.ratingHistory || [] : []
    };
}

function statisticsTable(head, rows) {
    if (!rows.length) return '<p>Für diese Auswahl sind keine Daten gespeichert.</p>';
    return `<div class="statistics-scroll" role="region" aria-label="Statistiktabelle" tabindex="0"><table class="bmh-table">
        <thead><tr>${head.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escHtml(String(cell ?? '–'))}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
}

function statisticsSelect(id, label, options, value) {
    return `<label class="statistics-field">${label}<select data-stat-field="${id}" class="bmh-select">
        ${options.map(([key, title]) => `<option value="${escAttr(key)}"${key === value ? ' selected' : ''}>${escHtml(title)}</option>`).join('')}
        </select></label>`;
}

function statisticsLeagueTable(rows) {
    return statisticsTable(['#','Verein','Sp','S','U','N','Tore','Pkt'], rows.map((r,i) =>
        [i + 1, r.name, r.played, r.won, r.drawn, r.lost, `${r.gf}:${r.ga}`, r.points]));
}

function buildStatisticsLeague(filters, seasons, league) {
    if (!league) return '<p>Keine geladene Liga.</p>';
    const dates = seasons.map(s => [s,s]);
    if (filters.tab === 'alltime') {
        return `<div class="statistics-fields">
            ${statisticsSelect('start','Von',[['','Erste erfasste Saison'],...dates],filters.start)}
            ${statisticsSelect('end','Bis',[['','Letzte erfasste Saison'],...dates],filters.end)}</div>
            ${statisticsLeagueTable(getAllTimeLeagueTable(league.id,filters.start,filters.end))}`;
    }
    const season = seasons.includes(filters.season) ? filters.season : seasons.at(-1);
    const archived = ensureStatistics().seasons[season];
    const record = archived?.leagues[league.id];
    const rows = record?.rows.map(([id,w,d,l,gf,ga,points]) =>
        ({name:getAnyClubName(id),played:w+d+l,won:w,drawn:d,lost:l,gf,ga,points})) || [];
    const moves = (record?.moves || []).map(([id,to]) =>
        [getAnyClubName(id), GameState.leagues[to]?.name || to,
            (GameState.leagues[to]?.tier || 1) < (league.tier || 1) ? 'Aufstieg' : 'Abstieg']);
    return `${statisticsSelect('season','Saison',dates,season)}
        ${record?.champion ? `<p><strong>Meister</strong> ${escHtml(getAnyClubName(record.champion))}</p>` : ''}
        ${statisticsLeagueTable(rows)}
        ${moves.length ? statisticsTable(['Verein','Neue Liga','Wechsel'],moves) : ''}
        ${record ? `<h3>Torschützen</h3>${archived.partial ? '<p>Spielerdaten ab Beginn der Erfassung innerhalb dieser Saison.</p>' : ''}
        ${statisticsTable(['Spieler','Verein','Tore','Einsätze'],record.scorers.map(([,name,g,a,id])=>[name,getAnyClubName(id),g,a]))}
        <h3>Meiste Einsätze</h3>${statisticsTable(['Spieler','Verein','Einsätze'],record.appearances.map(([,name,,a,id])=>[name,getAnyClubName(id),a]))}` : ''}`;
}

function buildStatisticsClub(filters) {
    const clubs = Object.values(GameState.clubs).filter(c => !filters.country || getLeagueCountry(c.leagueId) === filters.country);
    const id = clubs.some(c => c.id === filters.club) ? filters.club : clubs[0]?.id;
    const stats = ensureStatistics();
    const record = stats.clubs[id] || {};
    const chron = GameState.chronicles?.[id];
    const money = n => Number.isFinite(n) ? formatMoneyShort(n) : '–';
    const match = row => row ? `${row[1]}:${row[2]} gegen ${getAnyClubName(row[0])} (${row[3]})` : '–';
    const person = row => row ? `${row[0]} · ${row[1]}` : '–';
    const transfer = row => row ? `${row[0]} · ${money(row[1])} (${row[4]})` : '–';
    const seasons = [];
    const titles = [];
    for (const [season,data] of Object.entries(stats.seasons)) {
        const leagueId = Object.keys(data.leagues).find(l => data.leagues[l].rows.some(r => r[0] === id));
        if (!leagueId) continue;
        const league = data.leagues[leagueId];
        const rank = league.rows.findIndex(r=>r[0]===id);
        const [rep,balance,net] = data.clubs?.[id] || [];
        seasons.push([season,GameState.leagues[leagueId]?.name || leagueId,rank+1,league.rows[rank][6],rep,money(balance),money(net)]);
        if (league.champion === id) titles.push([season, GameState.leagues[leagueId]?.name || leagueId]);
        data.trophies.filter(([winner]) => winner === id).forEach(([,name]) => titles.push([season,name]));
    }
    const knownSeasons = new Set(seasons.map(row => row[0]));
    for (const s of chron?.seasons || []) {
        if (!knownSeasons.has(s.season)) {
            const rep = GameState.aiWorld?.reputation?.[id]?.history?.find(h=>h.season===s.season);
            const ai = GameState.clubs[id]?.aiFinanceHistory?.find(h=>h.season===s.season);
            seasons.push([s.season,s.league,s.rank,s.pts,rep?.value,money(ai?.closing),money(ai ? ai.closing-ai.opening : null)]);
            s.titles?.filter(t=>t!=='Aufsteiger').forEach(t=>titles.push([s.season,t]));
        }
    }
    const olderFinance = (GameState.clubs[id]?.aiFinanceHistory || []).filter(h =>
        !seasons.some(row => row[0] === h.season));
    olderFinance.forEach(h => {
        const rep = GameState.aiWorld?.reputation?.[id]?.history?.find(r => r.season === h.season);
        seasons.push([h.season,GameState.leagues[h.leagueId]?.name || h.leagueId,h.rank,null,rep?.value,money(h.closing),money(h.closing-h.opening)]);
    });
    const best = [...seasons].filter(s => Number.isInteger(s[2])).sort((a,b)=>a[2]-b[2] || (b[3] || 0)-(a[3] || 0))[0];
    const knownPlayers = Object.values(chron?.players || {});
    const goalLeader = knownPlayers.reduce((best,p)=>p.g > (best?.g || 0) ? p : best, null);
    const appearanceLeader = knownPlayers.reduce((best,p)=>p.a > (best?.a || 0) ? p : best, null);
    return `${statisticsSelect('club','Verein',clubs.map(c=>[c.id,c.name]),id)}
        ${statisticsTable(['Ligarekord','Bestleistung'],[['Höchster Sieg',match(record.win)],['Höchste Niederlage',match(record.loss)],
        ['Siege in Folge',record.bestWins],['Ungeschlagen',record.bestUnbeaten],['Torrekord im Vereinsabschnitt',person(record.scorer)],
        ['Einsatzrekord im Vereinsabschnitt',person(record.appearances)],['Teuerster Zugang',transfer(record.buy)],['Teuerster Abgang',transfer(record.sale)],
        ['Beste Platzierung',best ? `${best[2]}. Platz · ${best[0]} · ${best[1]}` : null]])}
        ${chron ? `<h3>Bestehende Vereinschronik · Pflichtspiele</h3>${statisticsTable(['Rekord','Wert'],[
            ['Siege in Folge',chron.best?.w],['Ungeschlagen',chron.best?.u],
            ['Erfasste Spiele',chron.matches],['Höchste Niederlage',chron.records?.loss ? `${chron.records.loss.gf}:${chron.records.loss.ga} gegen ${chron.records.loss.opp}` : null],['Höchster Sieg',chron.records?.win ? `${chron.records.win.gf}:${chron.records.win.ga} gegen ${chron.records.win.opp}` : null],
            ['Rekordschütze',goalLeader ? person([goalLeader.n,goalLeader.g]) : null],['Rekordspieler',appearanceLeader ? person([appearanceLeader.n,appearanceLeader.a]) : null]])}
            ${id === GameState.activeClubId ? '<button class="bmh-btn small-btn" data-stat-view="chronicle">Vereinschronik öffnen</button>' : ''}` : ''}
        <h3>Vereinsentwicklung</h3>${statisticsTable(['Saison','Liga','Pl','Pkt','Ruf','Kontostand','Veränderung'],seasons.sort((a,b)=>b[0].localeCompare(a[0])))}
        <h3>Meisterschaften und Pokalsiege</h3>${statisticsTable(['Saison','Wettbewerb'],titles)}
        <h3>Teuerste erfasste Transfers weltweit</h3>
        ${statisticsTable(['Saison','Spieler','Von','Zu','Ablöse'],stats.transfers.map(([n,fee,from,to,s])=>[s,n,getAnyClubName(from),getAnyClubName(to),money(fee)]))}`;
}

function buildStatisticsCompare(filters) {
    const query = filters.query.trim().toLocaleLowerCase('de');
    const chosen = filters.players.map(id=>GameState.players.find(p=>p.id === id)).filter(Boolean);
    const own = GameState.activeClubId;
    const pool = GameState.players.filter(p => !p.virtual && (query ?
        p.name.toLocaleLowerCase('de').includes(query) : p.clubId === own)).slice(0, 60);
    const options = [['','Spieler auswählen'],...[...new Map([...chosen,...pool].map(p=>[p.id,p])).values()]
        .map(p=>[p.id,`${p.name} · ${getAnyClubName(p.clubId)}`])];
    const fmt = n => Number.isFinite(n) ? formatMoneyShort(n) : '–';
    return `<form data-stat-search class="statistics-fields">
        <label class="statistics-field">Spielersuche<input name="query" value="${escAttr(filters.query)}" maxlength="70"></label>
        <button class="bmh-btn small-btn">Suchen</button></form>
        <div class="statistics-fields">${filters.players.map((id,i)=>statisticsSelect('p'+i,`Spieler ${i+1}`,options,id)).join('')}</div>
        <div class="statistics-players">${chosen.map(p => {
            const c = getStatisticsComparison(p);
            const progress = (label,value) => value === null ? '' : `<div>${label} ${value.toFixed(2)}<progress value="${value}" max="10" aria-label="${label}"></progress></div>`;
            return `<article class="bmh-box"><h3>${escHtml(c.name)}</h3><p>${escHtml(c.pos)} · ${c.age} Jahre</p>
                ${progress('Stärke',c.rating)}${progress('Potenzial',c.potential)}
                ${c.estimate ? `<p>Potenzial geschätzt ${c.estimate.lo.toFixed(1)}–${c.estimate.hi.toFixed(1)}</p>` : ''}
                ${c.rating === null ? '<p>Detailwerte fehlen. Genaues Scouting erforderlich.</p>' : `
                <p>Gehalt ${fmt(c.wage)}/J. · Marktwert ${fmt(c.value)}</p>
                <p>Einsätze ${c.apps ?? '–'} · Tore ${c.goals ?? '–'} · Zu null ${c.clean ?? '–'}</p>
                ${statisticsTable(['Saison','Stärke'],c.history.map(([s,v])=>[s,(v/100).toFixed(2)]))}`}
                </article>`;
        }).join('')}</div>`;
}

function renderStatisticsView(viewport) {
    const stats = ensureStatistics();
    const f = UI.statisticsFilters ??= {tab:UI.statisticsStartTab || 'alltime',country:'',league:'',club:GameState.activeClubId,start:'',end:'',season:'',
        query:'',players:['','','']};
    const leagues = Object.values(GameState.leagues);
    const countries = [...new Set(leagues.map(l=>getLeagueCountry(l.id)))].sort();
    const options = leagues.filter(l=>!f.country || getLeagueCountry(l.id) === f.country);
    const league = options.find(l=>l.id===f.league) || options.find(l=>l.id===GameState.clubs[GameState.activeClubId]?.leagueId) || options[0];
    const seasons = Object.keys(stats.seasons).sort();
    const tabs = [['alltime','Ewige Tabellen'],['seasons','Saisonarchiv'],['clubs','Vereinsrekorde'],['compare','Spielervergleich'],['career','Trainerarchiv'],['intl','International'],['tactics','Taktikbilanz']];
    let body;
    let filters = '';
    if (f.tab === 'intl') body = buildInternationalStatistics(f);
    else if (f.tab === 'tactics') body = buildTacticalStatistics(stats.tactical);
    else if (f.tab === 'compare') body = buildStatisticsCompare(f);
    else if (f.tab === 'career') {
        const national = GameState.career?.national || [];
        const eligible = (GameState.career?.stations || []).filter(s => s.games > 0);
        const best = eligible.reduce((a,b)=>a && (a.w*3+a.d)/a.games >= (b.w*3+b.d)/b.games ? a : b,null);
        body = buildCareerHtml() + (best ? statisticsTable(['Trainerrekord','Station','Wert'],[
            ['Höchster Punkteschnitt',best.club,((best.w*3+best.d)/best.games).toFixed(2)]
        ]) : '') + (national.length ?
            statisticsTable(['Nationalteam','Punkte pro Spiel'],national.map(s=>[natName(s.nat),s.g ? ((3*s.w+s.d)/s.g).toFixed(2) : null])) : '');
    }
    else {
        const club = f.tab === 'clubs';
        filters = `<div class="statistics-fields">${statisticsSelect('country','Land',[['','Alle Länder'],...countries.map(c=>[c,COUNTRY_LABELS[c] || c])],f.country)}
            ${club ? '' : statisticsSelect('league','Liga',options.map(l=>[l.id,l.name]),league?.id)}</div>`;
        body = club ? buildStatisticsClub(f) : buildStatisticsLeague(f,seasons,league);
    }
    viewport.innerHTML = `<section class="statistics-center"><h2 class="section-title">STATISTIKZENTRUM</h2>
        <nav class="statistics-fields" aria-label="Statistikbereiche">${tabs.map(([key,label]) =>
        `<button class="bmh-btn small-btn ${f.tab===key?'primary':''}" aria-pressed="${f.tab===key}" data-stat-tab="${key}">${label}</button>`).join('')}</nav>
        ${['alltime','seasons','clubs'].includes(f.tab) ? '<p>Nur gespeicherte Ergebnisse. Fehlende frühere Saisons oder Werte erscheinen als Lücke.</p>' : ''}
        <div class="fcm-layout-grid" data-layout-region="statistics"><section class="fcm-layout-section" data-layout-section="filters" data-layout-label="Statistikauswahl" data-layout-fold data-layout-half>${filters}</section><section class="fcm-layout-section" data-layout-section="results" data-layout-label="Statistikauswertung">${body}</section></div></section>`;
    viewport.querySelectorAll('[data-stat-tab]').forEach(button=>button.addEventListener('click',()=>{
        f.tab=button.dataset.statTab;
        renderStatisticsView(viewport);
    }));
    viewport.querySelectorAll('[data-stat-field]').forEach(field=>field.addEventListener('change',()=>{
        const key=field.dataset.statField;
        if (/^p[0-2]$/.test(key)) {
            const slot=Number(key[1]);
            f.players=f.players.map((id,i)=>i===slot ? field.value : id===field.value ? '' : id);
        } else f[key]=field.value;
        renderStatisticsView(viewport);
        viewport.querySelector(`[data-stat-field="${key}"]`)?.focus();
    }));
    viewport.querySelector('[data-stat-search]')?.addEventListener('submit',event=>{
        event.preventDefault();
        f.query=new FormData(event.currentTarget).get('query');
        renderStatisticsView(viewport);
        viewport.querySelector('[name="query"]')?.focus();
    });
    viewport.querySelector('[data-stat-view]')?.addEventListener('click',event=>switchToView(event.currentTarget.dataset.statView));
}


function buildTacticalStatistics(seasons) {
    const clubId = GameState.activeClubId;
    const values = Object.entries(seasons || {}).filter(([,season])=>season[clubId]).reverse();
    if (!values.length) return '<p>Noch keine Live-Spiele mit erfassten Chancen für diesen Verein.</p>';
    const d = value => value.toFixed(2).replace('.',',');
    return `<div class="match-metrics"><p>Erfasst werden eigene Pflichtspiele im Live-Ticker ab Version 1.56.0.</p>
        ${values.map(([season,clubs],index)=>{
            const row = clubs[clubId];
            const summary = statisticsTable(['Spiele','xG','xGA','Ø xG je Chance','Ø Ballbesitz','Gegentore'],[[row.played,d(row.xg),d(row.xga),row.shots?d(row.xg/row.shots):'–',row.minutes?`${Math.round(row.poss/row.minutes)} %`:'–',row.ga]]);
            const plans = statisticsTable(['Philosophie','Spiele','S','U','N'],Object.entries(row.plans).map(([id,line])=>[TACTICAL_PHILOSOPHIES[id]?.[0] || id,...line]));
            const forms = statisticsTable(['Formation','Spiele','S','U','N'],Object.entries(row.formations).map(([id,line])=>[id==='custom'?'Eigene Formation':id,...line]));
            return `<details class="bmh-box" ${index===0?'open':''}><summary>Saison ${escHtml(season)}</summary>${summary}${plans}${forms}</details>`;
        }).join('')}</div>`;
}
