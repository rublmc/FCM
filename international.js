// Internationale Ergebnisse ergänzen die bestehenden Spielregeln und Karriereprofile.
function ensureInternationalWorld() {
    return GameState.internationalWorld ??= { leagues: {}, countries: {}, news: [] };
}

function initialLeagueReputation(leagueId) {
    const league = GameState.leagues[leagueId];
    const country = league && getLeagueCountry(leagueId);
    const base = { EN: 76, ES: 74, DE: 73, IT: 73, FR: 69, PT: 64, NL: 63, BR: 63 }[country] || 56;
    return base - 9 * ((league?.tier || 1) - 1);
}

function getLeagueReputation(leagueId) {
    return GameState.internationalWorld?.leagues[leagueId]?.value ?? initialLeagueReputation(leagueId);
}

function ensureInternationalLeagues() {
    const state = ensureInternationalWorld();
    for (const league of Object.values(GameState.leagues)) {
        const country = getLeagueCountry(league.id);
        state.leagues[league.id] ??= { value: initialLeagueReputation(league.id), history: [] };
        state.countries[country] ??= {
            value: Math.max(...Object.values(GameState.leagues).filter(l=>getLeagueCountry(l.id)===country)
                .map(l=>initialLeagueReputation(l.id))), history: []
        };
    }
    return state;
}

function addInternationalHeadline(key, kind, text) {
    const news = ensureInternationalWorld().news;
    if (news.some(entry=>entry.key===key)) return;
    news.unshift({key,kind,text,season:GameState.meta.season,date:GameState.meta.currentDate || null});
    if (news.length > 60) news.length = 60;
}

function getInternationalClubCountry(id) {
    const club = GameState.clubs[id];
    return club ? getLeagueCountry(club.leagueId) : GameState.cups?.extClubs?.[id]?.country || null;
}

function reviewInternationalReputation() {
    const state = ensureInternationalLeagues();
    const season = GameState.meta.season;
    if (state.lastReview === season || GameState.cups?.season !== season) return false;
    const leagues = new Map(), countries = new Map(), seen = new Set();
    function collect(pool,id,margin,weight) {
        if (!id) return;
        const row = pool.get(id) || { points:0, played:0 };
        row.points += margin * weight;
        row.played++;
        pool.set(id,row);
    }
    for (const comp of Object.values(GameState.cups.comps || {})) {
        if (comp.type !== 'euro') continue;
        const weight = comp.id === 'cl' ? 1 : comp.id === 'el' ? .85 : .7;
        for (const [roundIndex,round] of comp.rounds.entries()) {
            for (const match of round.matches) {
                if (!match.played || !Number.isInteger(match.homeGoals) || !Number.isInteger(match.awayGoals)) continue;
                const { homeId, awayId, homeGoals, awayGoals } = match;
                const homeCountry = getInternationalClubCountry(homeId), awayCountry = getInternationalClubCountry(awayId);
                const key = JSON.stringify([comp.id,roundIndex,homeId,awayId]);
                if (!homeCountry || !awayCountry || homeCountry===awayCountry || seen.has(key)) continue;
                seen.add(key);
                const home = GameState.clubs[homeId], away = GameState.clubs[awayId];
                const expected = aiCareerClamp(((home ? getClubReputation(home.id) : 50) -
                    (away ? getClubReputation(away.id) : 50))/100 + .05,-.35,.35);
                const result = Math.sign(homeGoals-awayGoals), margin = result-expected;
                collect(leagues,home?.leagueId,margin,weight);
                collect(leagues,away?.leagueId,-margin,weight);
                collect(countries,state.countries[homeCountry] ? homeCountry : null,margin,weight);
                collect(countries,state.countries[awayCountry] ? awayCountry : null,-margin,weight);
                if (['qf','sf','final'].includes(round.ko) && home && away && result) {
                    const winner = result > 0 ? home : away, loser = result > 0 ? away : home;
                    if (getClubReputation(loser.id)-getClubReputation(winner.id)>=16) {
                        addInternationalHeadline(key,'Überraschung',`${winner.name} schlägt ${loser.name} im ${comp.name} (${homeGoals}:${awayGoals} in Heim-/Auswärtsreihenfolge).`);
                    }
                }
            }
        }
        if (comp.winner) addInternationalHeadline(`title:${season}:${comp.id}`,'Titel',`${getAnyClubName(comp.winner)} gewinnt ${comp.name}.`);
    }
    const update = (registry,pool,label) => {
        for (const [id,row] of Object.entries(registry)) {
            const result = pool.get(id);
            if (!result) continue;
            const requested = aiCareerClamp(Math.round(result.points * 8 / (result.played + 10)),-3,3);
            const next = aiCareerClamp(row.value + requested,25,90);
            const delta = next-row.value;
            row.value=next;
            row.history.push([season,next,delta,result.played]);
            if (row.history.length>24) row.history.shift();
            if (delta===3) addInternationalHeadline(`rise:${season}:${id}`,'Reputation',
                `${label(id)} steigt nach ${result.played} internationalen Spielen auf Ruf ${next}/100 (+${delta}).`);
        }
    };
    update(state.leagues,leagues,id=>GameState.leagues[id]?.name || id);
    update(state.countries,countries,id=>COUNTRY_LABELS[id] || id);
    state.lastReview=season;
    return true;
}

function internationalCoachFit(destination, from, coach, rank, size) {
    const home = getLeagueCountry(destination.leagueId), source = getLeagueCountry(from.leagueId);
    const foreign = home!==source;
    const clubGap = getClubReputation(destination.id)-getClubReputation(from.id);
    const leagueGap = getLeagueReputation(destination.leagueId)-getLeagueReputation(from.leagueId);
    if (foreign && (coach.rep < 58 || (rank > Math.max(2,Math.ceil(size*.35)) && coach.rep < 71) ||
        leagueGap < -12 || coach.rep < getClubReputation(destination.id)-13)) return null;
    return coach.rep+aiCareerClamp(clubGap,-20,20)*.20+aiCareerClamp(leagueGap,-18,18)*.16-(foreign ? 4 : 0);
}

function recordInternationalCoachMove(event) {
    if (!event.fromId || event.fromId===event.clubId) return;
    const from = getInternationalClubCountry(event.fromId), to = getInternationalClubCountry(event.clubId);
    if (!from || !to || from===to) return;
    addInternationalHeadline(`coach:${event.season}:${event.coachId}:${event.clubId}`,'Trainerwechsel',
        `${event.coach} übernimmt ${getAnyClubName(event.clubId)} (${COUNTRY_LABELS[to] || to}) nach seiner Station bei ${getAnyClubName(event.fromId)}.`);
}

function getInternationalTransferProfile(buyer,seller,p,youthMode) {
    const to = getLeagueCountry(buyer.leagueId), from = getLeagueCountry(seller.leagueId);
    if (to===from) return { weight:.04, domestic:true };
    const source = getLeagueReputation(seller.leagueId), destination = getLeagueReputation(buyer.leagueId);
    const leagueGap = destination-source;
    const clubGap = getClubReputation(buyer.id)-getClubReputation(seller.id);
    const age = p.age || 25;
    const upside = (Number.isFinite(p.pot) ? p.pot : p.rating+Math.max(0,22-age)*.18)-p.rating;
    const prospect = age<=22 && upside>=.30;
    const regional = natConf(to)===natConf(from);
    if (!regional && !(prospect && leagueGap>=10) && !(clubGap>=12 && leagueGap>=3)) return null;
    if (leagueGap < -15 && clubGap < -6 && !p.aiListed) return null;
    const pathway = prospect && leagueGap>=6 ? (youthMode ? .34 : .18) : 0;
    const geographic = regional ? .06 : -.19;
    const reputation = aiCareerClamp(clubGap*.004+leagueGap*.006,-.17,.20);
    return { weight:geographic+pathway+reputation,domestic:false };
}

function recordInternationalTransfer(t, playerId) {
    const from = getInternationalClubCountry(t.fromId), to = getInternationalClubCountry(t.toId);
    if (!from || !to || from===to || !t.fee) return;
    const dest = GameState.clubs[t.toId], tier = GameState.leagues[dest?.leagueId]?.tier || 1;
    if (t.fee < (tier===1 ? 6000000 : 1400000)) return;
    addInternationalHeadline(`transfer:${t.date}:${playerId}:${t.fromId}:${t.toId}`,'Transfer',
        `${t.name} wechselt von ${t.from} zu ${t.to} für ${formatMoneyShort(t.fee)}.`);
}

function recordNationalTeamResult(h,a,ctx,res) {
    if (!ctx.resultId) return;
    const intl = GameState.intl;
    const ledger = intl.worldResults ??= { season:GameState.meta.season, done:{}, nations:{} };
    if (ledger.season !== GameState.meta.season) {
        ledger.season=GameState.meta.season;
        ledger.done={};
    }
    const key = JSON.stringify([ctx.resultId,h,a]);
    if (ledger.done[key]) return;
    ledger.done[key]=true;
    const scores=[[h,a,res.hg,res.ag,res.appsH,'h'],[a,h,res.ag,res.hg,res.appsA,'a']];
    for (const [code,opponent,gf,ga,apps,side] of scores) {
        const row=ledger.nations[code] ??= { g:0,w:0,d:0,l:0,gf:0,ga:0 };
        row.g++;
        row.gf+=gf;
        row.ga+=ga;
        if (gf>ga) row.w++;
        else if (gf===ga) row.d++;
        else row.l++;
        const diff=gf-ga;
        const kind=diff>0 ? 'win' : 'loss';
        const prev=row[kind];
        if (diff && (!prev || Math.abs(diff)>Math.abs(prev[1]-prev[2]))) {
            row[kind]=[opponent,gf,ga,ctx.date || null];
            if (prev && diff>=6) addInternationalHeadline(`national-record:${key}:${code}`,'Länderspielrekord',
                `${natName(code)} erzielt mit ${gf}:${ga} gegen ${natName(opponent)} seinen höchsten erfassten Sieg.`);
        }
        for (const { p,mins } of apps || []) {
            if (mins>0 && !p.virtual && p.caps>(row.apps?.[1] || 0)) row.apps=[p.name,p.caps];
        }
        for (const scorer of res.scorers || []) {
            if (scorer[0]!==side) continue;
            const p=natPlayerById(scorer[3]);
            if (p && !p.virtual && p.intlGoals>(row.scorer?.[1] || 0)) row.scorer=[p.name,p.intlGoals];
        }
    }
}

function buildInternationalStatistics(filters) {
    const world=ensureInternationalLeagues();
    const country=filters.intlCountry || getLeagueCountry(GameState.clubs[GameState.activeClubId]?.leagueId);
    const nation=filters.nation || country;
    const intl=GameState.intl || {};
    const leagues=Object.values(GameState.leagues).filter(l=>getLeagueCountry(l.id)===country);
    const record=intl.worldResults?.nations[nation];
    const formatRecord=r=>r ? `${r[1]}:${r[2]} gegen ${natName(r[0])}${r[3] ? ' · '+r[3] : ''}` : null;
    const series=Object.entries(world.countries).sort((a,b)=>b[1].value-a[1].value);
    const changes=entry=>entry?.history.slice(-6).reverse().map(([season,value,delta,games])=>`${season} ${value} (${delta>=0?'+':''}${delta}, ${games} Sp.)`).join(' · ');
    return `<h3>Länder- und Ligareputation</h3>
        ${statisticsTable(['Land','Ruf','Letzte internationale Wertungen'],series.map(([code,row])=>[COUNTRY_LABELS[code]||code,row.value,changes(row)]))}
        ${statisticsSelect('intlCountry','Ligen im Land',series.map(([code])=>[code,COUNTRY_LABELS[code]||code]),country)}
        ${statisticsTable(['Liga','Ruf','Letzte internationale Wertungen'],leagues.map(l=>[l.name,getLeagueReputation(l.id),changes(world.leagues[l.id])]))}
        <h3>Nationalmannschaften</h3>
        ${statisticsSelect('nation','Nationalteam',NAT_CODES.map(code=>[code,natName(code)]),nation)}
        ${record ? statisticsTable(['Nationalmannschaftsrekord','Wert'],[
            ['Erfasste Spiele',record.g],['Siege / Remis / Niederlagen',`${record.w} / ${record.d} / ${record.l}`],
            ['Tore',`${record.gf}:${record.ga}`],['Höchster Sieg',formatRecord(record.win)],['Höchste Niederlage',formatRecord(record.loss)],
            ['Rekordspieler',record.apps?.join(' · ')],['Rekordschütze',record.scorer?.join(' · ')]
        ]) : '<p>Für dieses Team sind noch keine neuen Länderspielrekorde erfasst.</p>'}
        ${statisticsTable(['Turnier','Sieger','Finalist'],(intl.history || []).filter(t=>t.winner===nation||t.runnerUp===nation||t.user?.[0]===nation)
            .map(t=>[`${t.comp} ${t.year}`,natName(t.winner),natName(t.runnerUp)]))}
        <h3>Internationale Meldungen</h3>
        ${statisticsTable(['Saison','Rubrik','Meldung'],world.news.map(row=>[row.season,row.kind,row.text]))}`;
}
