// Presentation of existing match events and counters, shared by live and archived reports.
const MATCH_REPORT_SIDES = ['home', 'away'];

function reportGoalMinute(value) {
    const match = /^(\d+)(?:\.?\s*\+\s*(\d+))?\s*['’]?$/.exec(String(value ?? '').trim());
    if (!match || Number(match[1]) < 1) return null;
    return { base: Number(match[1]), added: Number(match[2] || 0) };
}

function reportGoalEvents(match, highlights = []) {
    const events = (Array.isArray(match.events) ? match.events : [])
        .filter(event => event?.type === 'goal' && event.shootout !== true && MATCH_REPORT_SIDES.includes(event.side))
        .map(event => ({ event, minute: reportGoalMinute(event.minute), highlight: null }));
    const count = side => events.filter(({event}) => event.side === side).length;
    // Goal ticker entries end with the actual running score. Only reconstruct
    // it when every goal is present. The old archive omits the ticker's side.
    if (count('home') === match.homeGoals && count('away') === match.awayGoals) {
        const byScore = new Map();
        for (const entry of Array.isArray(highlights) ? highlights : []) {
            if (!['goal', 'opp-goal'].includes(entry?.type) || typeof entry.text !== 'string') continue;
            const score = /(\d+):(\d+)\s*[.!]?\s*$/.exec(entry.text);
            if (score) byScore.set(`${Number(score[1])}:${Number(score[2])}`, entry);
        }
        const score = { home: 0, away: 0 };
        for (const goal of events) {
            score[goal.event.side]++;
            const entry = byScore.get(`${score.home}:${score.away}`);
            if (!entry || (MATCH_REPORT_SIDES.includes(entry.side) && entry.side !== goal.event.side)) continue;
            const exact = reportGoalMinute(entry.min ?? entry.minLabel);
            if (!exact || (goal.minute && exact.base !== goal.minute.base)) continue;
            goal.highlight = entry.text;
            if (!goal.minute?.added) goal.minute = exact;
        }
    }
    return events.sort((a, b) => (a.minute?.base ?? Infinity) - (b.minute?.base ?? Infinity)
        || (a.minute?.added ?? 0) - (b.minute?.added ?? 0));
}

function reportGoalText({event, minute, highlight}) {
    const name = typeof event.playerName === 'string' ? event.playerName.trim() : '';
    // A compact historical fixture can store "Eigentor" instead of a player.
    const ownGoal = event.ownGoal === true || /^eigentor$/i.test(name) || /\beigentor\b/i.test(highlight || '');
    const penalty = event.how === 'pen' || /\b(?:elfmeter|strafsto(?:ß|ss))(?!\p{L})/iu.test(highlight || '');
    const recordedName = name && !/^(?:torjäger|stürmer|unbekannt)$/i.test(name) ? name : '';
    const when = minute ? `${minute.base}${minute.added ? `+${minute.added}` : ''}′` : '';
    const who = recordedName || (ownGoal ? 'Eigentor' : '');
    return { when, who, mark: ownGoal ? ' (ET)' : (penalty ? ' (Elfm.)' : '') };
}

function matchReportScorersHtml(match, highlights) {
    const goals = reportGoalEvents(match, highlights);
    if (!goals.length && match.homeGoals === 0 && match.awayGoals === 0) {
        return '<p class="match-scorer-note">Keine Tore.</p>';
    }
    const shown = goals.map(goal => ({side:goal.event.side, ...reportGoalText(goal)}));
    const columns = MATCH_REPORT_SIDES.map(side => {
        const entries = shown.filter(goal => goal.side === side);
        const team = side === 'home' ? match.homeName : match.awayName;
        return `<div aria-label="${escAttr(team)}">${entries.length ? `<ol aria-label="Tore: ${escAttr(team)}">${entries.map(({when, who, mark}) =>
            `<li><span class="match-goal-minute">${when || '–'}</span><span>${escHtml(who || '–')}${mark}</span></li>`).join('')}</ol>` : '<span aria-hidden="true">–</span>'}</div>`;
    });
    const missing = MATCH_REPORT_SIDES.some(side => Number.isFinite(match[`${side}Goals`])
        && goals.filter(goal => goal.event.side === side).length !== match[`${side}Goals`])
        || shown.some(({when, who}) => !when || !who);
    return `<div class="match-scorers" aria-label="Torschützen">${columns.join('')}
        ${missing ? '<p class="match-scorer-note">Torschützen oder Spielminuten sind teilweise nicht erfasst.</p>' : ''}</div>`;
}

function matchReportDecisionHtml(match) {
    if (match.pens) {
        const { h, a } = match.pens;
        const score = typeof match.pens === 'string' && /^\d+\s*:\s*\d+$/.test(match.pens)
            ? match.pens : (Number.isFinite(h) && Number.isFinite(a) ? `${h}:${a}` : '');
        return `<p class="match-decision">Elfmeterschießen${score ? ` ${escHtml(score)}` : ''}</p>`;
    }
    return match.et ? '<p class="match-decision">Nach Verlängerung</p>' : '';
}

function classicMatchStatisticsHtml(stats, metrics, compact = false) {
    const possession = stats?.homePossession;
    const rows = [
        ['Ballbesitz', possession, Number.isFinite(possession) ? 100 - possession : null, ' %'],
        ['Torschüsse', stats?.homeShots, stats?.awayShots],
        ['Schüsse aufs Tor', stats?.homeShotsOnTarget ?? metrics?.teams?.[0]?.onTarget, stats?.awayShotsOnTarget ?? metrics?.teams?.[1]?.onTarget],
        ['Ecken', stats?.homeCorners, stats?.awayCorners],
        ['Fouls', stats?.homeFouls, stats?.awayFouls],
        ['Abseits', stats?.homeOffsides ?? metrics?.teams?.[0]?.offsides, stats?.awayOffsides ?? metrics?.teams?.[1]?.offsides],
        ['Gelbe Karten', stats?.homeYellows, stats?.awayYellows],
        ['Rote Karten', stats?.homeReds, stats?.awayReds]
    ];
    if (compact) rows.splice(4);
    const has = (h, a) => Number.isFinite(h) || Number.isFinite(a);
    if (!compact && has(stats?.homeBallWins, stats?.awayBallWins)) rows.push(['Ballgewinne', stats?.homeBallWins, stats?.awayBallWins]);
    if (!rows.some(([,h,a]) => has(h, a))) return '';
    const value = (n, unit) => Number.isFinite(n) ? `${n}${unit}` : '<span aria-label="Nicht erfasst">–</span>';
    const missing = rows.some(([,h,a]) => !Number.isFinite(h) || !Number.isFinite(a));
    return `<table class="classic-match-stats"><caption>Spielstatistik</caption>
        <thead><tr><th scope="col">Heim</th><th scope="col">Wert</th><th scope="col">Gast</th></tr></thead>
        <tbody>${rows.map(([label, home, away, unit = '']) => `<tr><td>${value(home, unit)}</td><th scope="row">${label}${Number.isFinite(home)&&Number.isFinite(away)&&home+away>0 ?
                `<span class="comparison-bar" aria-hidden="true"><i style="width:${100*home/(home+away)}%"></i></span>` : ''}</th><td>${value(away, unit)}</td></tr>`).join('')}</tbody>
        ${missing ? '<tfoot><tr><td colspan="3">– Nicht erfasst</td></tr></tfoot>' : ''}</table>`;
}
