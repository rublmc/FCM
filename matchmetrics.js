/* Each reported chance carries the conversion probability the simulator used. */
function matchChanceKind(attack,defence) {
    if (attack.transition==='fast' && defence.line==='high') return 'counter';
    if (attack.width==='wide') return 'cross';
    return attack.direction==='middle' ? 'central' : 'open';
}

function resolveModelledChance(homeGoal,awayGoal,draw,homeKind,awayKind) {
    const quality = {counter:.24,cross:.15,central:.19,open:.20,standard:.13};
    let homeChance = homeGoal / quality[homeKind], awayChance = awayGoal / quality[awayKind];
    if (homeChance+awayChance>.86) {
        const factor = .86/(homeChance+awayChance);
        homeChance *= factor;
        awayChance *= factor;
    }
    const goalLimit = homeGoal+awayGoal;
    if (draw>=homeChance+awayChance) return null;
    const side = draw<homeGoal || (draw>=goalLimit && draw<goalLimit+homeChance-homeGoal) ? 'home' : 'away';
    return side==='home' ? {side,goal:draw<goalLimit,xg:homeGoal/homeChance,kind:homeKind}
        : {side,goal:draw<goalLimit,xg:awayGoal/awayChance,kind:awayKind};
}

const MATCH_CHANCE_LABEL = {counter:'Konter',cross:'Flanke',central:'Angriff durchs Zentrum',open:'Angriff aus dem Spiel',standard:'Standard'};

function modelPossessionAction(st,metrics,draw,home,away) {
    // One representative build-up action per non-shot minute. The outcome
    // feeds the following minute's attacking probability and pressure.
    const roll = salt => ((Math.imul(Math.floor(draw*1e8)^salt,2654435761) >>> 0) % 10000)/10000;
    const i = Number(roll(7919)*100>=st.stats.homePossession), side = i===0 ? 'home' : 'away';
    const own = i===0 ? home : away, opposition = i===0 ? away : home;
    const attack = metrics.teams[i], defence = metrics.teams[1-i];
    const fast = own.tempo==='fast', long = own.passing==='long';
    const pressure = opposition.tempo==='fast' || opposition.line==='high';
    const passRate = .83 + (own.passing==='short' ? .06 : long ? -.06 : 0) - (fast ? .06 : 0) - (pressure ? .035 : 0);
    attack.passes = (attack.passes || 0)+1;
    let summary;
    if (opposition.offside==='on' && opposition.line==='high' && (long || own.transition==='fast') && roll(1007)<.085) {
        attack.offsides = (attack.offsides || 0)+1;
        defence.traps = (defence.traps || 0)+1;
        summary = 'Die hohe Abwehr gewinnt den Ball mit ihrer Abseitsfalle.';
    } else if (roll(3863)<passRate) {
        attack.complete = (attack.complete || 0)+1;
        st.buildUpControl = {side,advantage:own.passing==='short' ? 1.025 : 1.015};
        return;
    } else {
        attack.turnovers = (attack.turnovers || 0)+1;
        if (pressure && roll(1601)<.45) {
            defence.duels = (defence.duels || 0)+1;
            defence.recoveries = (defence.recoveries || 0)+1;
            summary = 'Der frühe Zugriff führt zum Ballgewinn.';
        } else if (fast) {
            summary = 'Beim schnellen Aufbau kommt der Pass nicht an.';
        }
    }
    const other = i===0 ? 'away' : 'home';
    st.buildUpControl = {side:other,advantage:1.04};
    if (summary && st.minute-(st.lastBuildUpText || 0)>=8) {
        st.lastBuildUpText = st.minute;
        addLiveTickerEntry(`${st.minute}'`,fast && !pressure ? side : other,'info',summary);
    }
}

function modelLiveChance(st,rates,draw,duel) {
    const home = duel?.homePlan || TACTICAL_DEFAULT, away = duel?.awayPlan || TACTICAL_DEFAULT;
    const standard = st.latestModelStandard;
    const kind = (side,attack,defence) => standard?.side===side && st.minute-standard.minute<=2 ? 'standard' : matchChanceKind(attack,defence);
    const chance = resolveModelledChance(rates[0],rates[1],draw,kind('home',home,away),kind('away',away,home));
    const metrics = st.metrics ??= {buckets:[], teams:[{},{}], players:{}, philosophy:GameState.tactics.philosophy || 'balanced',
        formation:GameState.tactics.formation};
    const bucketId = Math.min(7,Math.floor((Math.max(1,st.minute)-1)/15));
    const bucket = metrics.buckets[bucketId] ??= {xg:[0,0],shots:[0,0],poss:0,pressure:0,fit:0,n:0};
    bucket.n++;
    bucket.poss += st.stats.homePossession;
    bucket.pressure += st.mp?.mom || 0;
    bucket.fit += getUserAbsStamina();
    if (!chance) { modelPossessionAction(st,metrics,draw,home,away); return null; }
    st.buildUpControl = null;
    const i = chance.side === 'home' ? 0 : 1, stats = metrics.teams[i];
    stats.shots = (stats.shots || 0)+1;
    stats.xg = (stats.xg || 0)+chance.xg;
    stats[chance.kind] = (stats[chance.kind] || 0)+1;
    stats.big = (stats.big || 0)+Number(chance.xg>=.22);
    // Goals are always on target. For other modelled chances, split the
    // observed missed-shot interval using a deterministic match event draw.
    const onTargetDraw = ((Math.imul(Math.floor(draw*1e8),2654435761) >>> 0) % 1000)/1000;
    chance.onTarget = chance.goal || onTargetDraw < chance.xg+0.12;
    stats.onTarget = (stats.onTarget || 0)+Number(chance.onTarget);
    bucket.xg[i] += chance.xg;
    bucket.shots[i]++;
    return chance;
}

function recordChancePlayer(st,chance,scorer) {
    if (!st.metrics || !scorer?.id) return;
    const home = st.userMatch.homeId === GameState.activeClubId;
    if ((chance.side==='home') !== home) return;
    const player = st.metrics.players[scorer.id] ??= {name:scorer.name,shots:0,xg:0,goals:0};
    player.shots++;
    player.xg += chance.xg;
    player.goals += Number(chance.goal);
}

function summarizeMatchMetrics(st) {
    const source = st.metrics;
    if (!source) return null;
    const round = value=>Math.round(value*100)/100;
    const home = st.userMatch.homeId === GameState.activeClubId;
    const line = tacticalLineup();
    const players = line.map(({player,position,role}) => {
        const entry = source.players[player.id] || {};
        return {name:player.name, role:role ? TACTICAL_ROLES[role.id][0] : position,
            suitability:role ? roleSuitability(player,position,role.id) : null,
            used:Math.max(0,Math.round((st.mp.start[player.id] ?? 100)-(st.mp.fit[player.id] ?? 100))),
            shots:entry.shots || 0,xg:round(entry.xg || 0)};
    });
    return {home,philosophy:source.philosophy,formation:source.formation,teams:source.teams.map(team=>({...team,xg:round(team.xg || 0)})),players,
        phases:source.buckets.map((bucket,i)=>bucket && ({
            label:`${i*15+1}–${i*15+15}`,xg:bucket.xg.map(round),shots:bucket.shots,
            poss:Math.round(bucket.poss/bucket.n),pressure:Math.round(bucket.pressure/bucket.n),fit:Math.round(bucket.fit/bucket.n),n:bucket.n
        })).filter(Boolean)};
}

function recordTacticalSeason(metrics,goals) {
    if (!metrics || GameState.natCtx || !goals) return;
    const seasons = ensureStatistics().tactical ??= {};
    const season = seasons[GameState.meta.season] ??= {};
    const club = season[GameState.activeClubId] ??= {played:0,xg:0,xga:0,shots:0,minutes:0,poss:0,gf:0,ga:0,plans:{},formations:{}};
    const us = metrics.home ? 0 : 1, them = 1-us;
    const gf = goals[us], ga = goals[them];
    club.played++; club.xg += metrics.teams[us].xg; club.xga += metrics.teams[them].xg;
    club.shots += metrics.teams[us].shots || 0; club.gf += gf; club.ga += ga;
    for (const phase of metrics.phases) {
        club.minutes += phase.n;
        club.poss += phase.n*(metrics.home ? phase.poss : 100-phase.poss);
    }
    const add = (data,key) => {
        const entry = data[key] ??= [0,0,0,0];
        entry[0]++; entry[gf>ga?1:gf===ga?2:3]++;
    };
    add(club.plans,metrics.philosophy);
    add(club.formations,metrics.formation);
}

function buildMatchMetricsHtml(metrics) {
    if (!metrics) return '';
    const x = value=>Number(value || 0).toFixed(2).replace('.',',');
    const compare = (label,key,format=String) => `<tr><th scope="row">${label}</th>${metrics.teams.map(t=>`<td>${format(t[key] || 0)}</td>`).join('')}</tr>`;
    const [own,opponent] = metrics.home ? metrics.teams : metrics.teams.slice().reverse();
    const possession = metrics.phases.reduce((sum,p)=>sum+(metrics.home?p.poss:100-p.poss)*p.n,0) / Math.max(1,metrics.phases.reduce((sum,p)=>sum+p.n,0));
    const lines = [
        `${own.shots || 0} eigene Chancen ergaben ${x(own.xg)} xG. Die Gegnerchancen ergaben ${x(opponent.xg)} xGA.`,
        possession>=55 && own.xg<opponent.xg ? 'Dein Team hatte mehr Ballbesitz, der Gegner aber die höhere aufsummierte Chancenqualität.' : '',
        own.counter ? `Dein Team schloss ${own.counter} Konter mit einer Chance ab.` : '',
        own.cross ? `Dein Team kam nach ${own.cross} Flanken zu einer Chance.` : ''
    ].filter(Boolean);
    return `<section class="bmh-box match-metrics">
        <h3>Chancenmodell</h3>
        <table class="bmh-table"><thead><tr><th scope="col">Kennzahl</th><th scope="col">Heim</th><th scope="col">Gast</th></tr></thead>
          <tbody>${compare('Expected Goals','xg',x)}${compare('Chancen','shots')}${compare('Aufs Tor','onTarget')}${compare('Großchancen','big')}${compare('Konterchancen','counter')}${compare('Chancen nach Flanke','cross')}${compare('Chancen nach Standard','standard')}${compare('Ballverluste im Aufbau','turnovers')}${compare('Ballgewinne im Aufbau','recoveries')}${compare('Gewonnene Druckduelle','duels')}${compare('Abseits im Aufbau','offsides')}
            <tr><th scope="row">Passquote im Aufbau</th>${metrics.teams.map(t=>`<td>${t.passes?Math.round((t.complete || 0)*100/t.passes)+' %':'–'}</td>`).join('')}</tr></tbody></table>
        <p>Der xG-Wert addiert die modellierte Torwahrscheinlichkeit aller erfassten Chancen. Großchancen beginnen bei 0,22 xG. Die Aufbauwerte zählen repräsentative simulierte Aktionen, die den folgenden Angriff beeinflussen.</p>
        <ul>${lines.map(line=>`<li>${escHtml(line)}</li>`).join('')}</ul>
        <details><summary>Verlauf in 15-Minuten-Abschnitten</summary>
          <div class="metric-phases">${metrics.phases.map(p=>`<article><strong>${p.label}</strong>
            <label>Heim-xG ${x(p.xg[0])}<meter min="0" max="${Math.max(1,p.xg[0])}" value="${p.xg[0]}"></meter></label>
            <label>Gast-xG ${x(p.xg[1])}<meter min="0" max="${Math.max(1,p.xg[1])}" value="${p.xg[1]}"></meter></label>
            <label>Heim-Ballbesitz ${p.poss} %<meter min="0" max="100" value="${p.poss}"></meter></label>
            <label>Eigene Kondition ${p.fit} %<meter min="0" max="100" value="${p.fit}"></meter></label>
            <span>Chancen ${p.shots.join(':')} · Druckindex ${p.pressure}</span></article>`).join('')}</div>
        </details>
        ${metrics.players.length ? `<details><summary>Spieler und Rollen</summary><ul>${metrics.players.map(p=>`<li><strong>${escHtml(p.name)}</strong> · ${escHtml(p.role)}${p.suitability===null?'':' ('+p.suitability+' % passend)'} · Belastung ${p.used} Pkt. · ${p.shots} Abschlüsse (${x(p.xg)} xG)</li>`).join('')}</ul></details>` : ''}
    </section>`;
}
