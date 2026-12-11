// ==========================================
// FC MANAGER 27 - MODUL: TAGESKALENDER & TERMINE (v1.22)
// • 📅 Kalender: Übersicht der nächsten 14 Tage mit Spielen, Terminen, Geburtstagen und Länderspielen
// • Termine taggenau anlegen: Vertragsgespräch, Teamabend, Fan-Tag, Sponsorentreffen, Sondertraining,
//   Pressetag, Talentsichtung. Sie werden am gewählten Tag automatisch ausgeführt (Postfach-Nachricht).
// • In Vorbereitung & Winterpause wählst du für Testspiele, Camps und Events den genauen Wochentag.
// • Wenn die Zeit bis zum nächsten Spiel vergeht, laufen die Tage einzeln in einer Wochenansicht ab.
// ==========================================

// group: Bereich im Termin-Dialog • cooldownDays: frühestens wieder nach x Tagen • pick: Auswahl im Dialog
const AGENDA_GROUPS = {
    talks: { icon: '🤝', label: 'GESPRÄCHE' },
    team: { icon: '👥', label: 'MANNSCHAFT' },
    fans: { icon: '🎉', label: 'FANS' },
    club: { icon: '🏟️', label: 'VEREIN & PARTNER' }
};
const AGENDA_TYPES = {
    contract: { group: 'talks', pick: 'own', icon: '✍️', label: 'Vertragsgespräch', cost: 0, desc: 'Gespräch mit einem eigenen Spieler vorbereiten. Am Termin ist er gut eingestimmt: Seine Forderung sinkt in den folgenden Tagen (✍️ VERTRÄGE).', needsPlayer: true },
    transfertalk: { group: 'talks', pick: 'market', icon: '💼', label: 'Transfergespräch', cost: 0, desc: 'Persönliches Treffen mit einem Wunschspieler. Am Termin ist er offener (Forderung −5 %), und du kannst direkt verhandeln.', needsPlayer: true },
    stafftalk: { group: 'talks', pick: 'staff', icon: '🧑‍🏫', label: 'Vorstellungsgespräch (Stab)', cost: 0, desc: 'Ein Kandidat für deinen Trainerstab stellt sich vor. Danach ist er günstiger (Gehalt −10 %) und du kannst ihn einstellen.' },
    coachtalk: { group: 'talks', icon: '🎓', label: 'Gespräch mit dem Präsidium', cost: 0, cooldownDays: 21, desc: 'Termin zu deinem Trainervertrag: bessere Stimmung im Präsidium, die nächsten Vertragsgespräche laufen leichter.' },
    sponsortalk: { group: 'talks', icon: '💶', label: 'Verhandlungstermin Sponsoren', cost: 0, cooldownDays: 28, desc: 'Persönlicher Termin mit den Sponsoren: Ihre offenen Angebote steigen um 6 %. Danach kannst du direkt abschließen.' },
    teamevent: { group: 'team', icon: '🍻', label: 'Teamabend', cost: 30000, cooldownDays: 14, desc: 'Gemeinsamer Abend der Mannschaft: +4% Motivation für alle, stärkt den Zusammenhalt.' },
    special: { group: 'team', icon: '🧠', label: 'Taktik-Sondereinheit', cost: 15000, desc: 'Videoanalyse & Laufwege: Mannschafts-Taktik +3, kostet etwas Frische.' },
    medical: { group: 'team', icon: '🩺', label: 'Medizincheck', cost: 25000, cooldownDays: 14, desc: 'Gründlicher Check beim Teamarzt: Verletzte kehren etwas schneller zurück, müde Spieler erholen sich.' },
    staffmeet: { group: 'team', icon: '📋', label: 'Stabsbesprechung', cost: 0, cooldownDays: 14, desc: 'Trainerstab und Ärzte stimmen sich ab: Die nächsten 7 Trainingstage wirken 8 % besser.' },
    fanday: { group: 'fans', icon: '🎪', label: 'Fan-Tag am Trainingsgelände', cost: 40000, cooldownDays: 21, fan: 4, desc: 'Autogramme & offenes Training: +4 Fan-Stimmung, etwas Fanartikel-Umsatz.' },
    fan_signing: { group: 'fans', icon: '✍️', label: 'Autogrammstunde in der Innenstadt', cost: 25000, revenue: 40000, fan: 4, mot: 2, cooldownDays: 28, desc: '+4 Fan-Stimmung, +2 % Motivation, Fanartikel-Verkauf.' },
    fan_clubs: { group: 'fans', icon: '🚌', label: 'Mannschaft besucht Fanclubs', cost: 15000, revenue: 0, fan: 5, mot: 3, cooldownDays: 35, desc: 'Die Spieler besuchen Fanclubs in der Region: +5 Fan-Stimmung, +3 % Motivation.' },
    fan_opentraining: { group: 'fans', icon: '👀', label: 'Öffentliches Training mit Fan-Fest', cost: 40000, revenue: 30000, fan: 6, mot: 1, cooldownDays: 42, desc: 'Training vor Publikum mit Bratwurst und Hüpfburg: +6 Fan-Stimmung.' },
    fan_xmas: { group: 'fans', icon: '🎄', label: 'Weihnachtsfeier mit Fans', cost: 120000, revenue: 60000, fan: 8, mot: 6, oncePerSeason: true, months: [12, 1], desc: 'Nur im Dezember/Januar: +8 Fan-Stimmung, +6 % Motivation.' },
    fan_seasonparty: { group: 'fans', icon: '🏆', label: 'Saisonabschlussfeier', cost: 250000, revenue: 150000, fan: 6, mot: 5, oncePerSeason: true, afterSeason: true, desc: 'Nach dem letzten Spieltag. Mit Titel wird daraus eine Meisterfeier (+10 Fan-Stimmung extra).' },
    sponsor: { group: 'club', icon: '🤝', label: 'Sponsorentreffen', cost: 0, cooldownDays: 14, desc: 'Pflege der Partner: kleine Zusatzzahlung und besseres Verhältnis zum Präsidium.' },
    press: { group: 'club', icon: '🎙️', label: 'Pressetag', cost: 0, cooldownDays: 14, desc: 'Offene Gesprächsrunde mit Journalisten: bessere Stimmung in den Medien.' },
    scouting: { group: 'club', icon: '🔍', label: 'Talentsichtung', cost: 90000, cooldownDays: 28, desc: 'Sichtungstag für Jugendspieler: Ein zusätzliches Talent kommt ins Nachwuchs-Camp.' }
};
const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

let pendingDayRun = null;          // Wochenablauf, der als Animation gezeigt wird (nicht gespeichert)

function ensureAgenda() {
    if (!Array.isArray(GameState.agenda)) GameState.agenda = [];
    return GameState.agenda;
}

// Termine der eigenen Spiele (Liga, Pokal, Nachholspiele) als Map iso -> Beschreibung
function getUserMatchDates(fromISO, toISO) {
    const out = {};
    const uid = GameState.activeClubId;
    const club = GameState.clubs[uid];
    if (!club) return out;
    const lid = club.leagueId;
    const total = getLeagueTotalMatchdays(lid);
    for (let md = Math.max(1, GameState.meta.matchday || 1); md <= total; md++) {
        const iso = getMatchdayDate(lid, md);
        if (iso > toISO) break;
        if (iso < fromISO) continue;
        const d = describeUserEvent({ type: 'league', slot: md, date: iso, user: true });
        if (d && d.opp) out[iso] = { icon: '⚽', text: `${d.title}: ${d.isHome ? 'vs.' : 'bei'} ${d.opp}` };
    }
    (getPendingEvents() || []).filter(e => e.user && e.date >= fromISO && e.date <= toISO).forEach(e => {
        const d = describeUserEvent(e);
        if (d) out[e.date] = { icon: e.type === 'cup' ? '🏆' : '⚽', text: `${d.title}${d.opp ? `: ${d.isHome ? 'vs.' : 'bei'} ${d.opp}` : ''}` };
    });
    return out;
}

function getBirthdaysOn(iso) {
    const md = iso.slice(5);
    return getClubPlayers().filter(p => p.birthday === md);
}

function getIntlWindowOn(iso) {
    const t = GameState.intl;
    if (!t || !Array.isArray(t.windows)) return null;
    return t.windows.find(w => w.d && iso >= w.d[0] && iso <= w.d[1]) || null;
}

function getBreakBookingOn(iso) {
    const ph = GameState.meta.phase;
    if (ph !== 'preseason' && ph !== 'winter') return null;
    const brk = getActiveBreak();
    if (!brk || !brk.data || !Array.isArray(brk.data.weeks)) return null;
    for (const w of brk.data.weeks) {
        if (!w.booking) continue;
        const start = brk.key === 'winter' ? getWinterWeekDate(w.week) : getPreseasonWeekDate(w.week);
        const day = toISODate(addDaysDate(fromISODate(start), w.booking.dow || 3));
        if (day === iso) return { week: w, booking: w.booking };
    }
    return null;
}

// Darf an diesem Tag ein Termin angelegt werden?
function agendaDayBlockReason(iso) {
    const today = GameState.meta.currentDate || getCurrentGameDate();
    if (iso <= today) return 'Termine können nur für kommende Tage angelegt werden.';
    const matches = getUserMatchDates(iso, iso);
    if (matches[iso]) return 'An Spieltagen sind keine Termine möglich.';
    if (ensureAgenda().some(a => a.iso === iso && !a.done)) return 'An diesem Tag gibt es schon einen Termin.';
    const lim = toISODate(addDaysDate(fromISODate(today), 42));
    if (iso > lim) return 'Termine können höchstens 6 Wochen im Voraus geplant werden.';
    return '';
}

// Darf der Termin an diesem Tag eingetragen werden? -> Grund oder ''
function agendaTypeBlockReason(iso, type) {
    const T = AGENDA_TYPES[type];
    if (!T) return 'Unbekannter Termin.';
    const list = ensureAgenda();
    if (T.cooldownDays) {
        const near = list.find(a => a.type === type && Math.abs((fromISODate(a.iso) - fromISODate(iso)) / 86400000) < T.cooldownDays);
        if (near) return `${T.label}: höchstens alle ${T.cooldownDays} Tage (schon am ${formatGameDate(near.iso)}).`;
    }
    if (T.oncePerSeason && list.some(a => a.type === type && a.season === GameState.meta.season)) return `${T.label}: nur einmal pro Saison.`;
    if (T.months && !T.months.includes(fromISODate(iso).getMonth() + 1)) return `${T.label}: nur im Dezember oder Januar.`;
    if (T.afterSeason) {
        const club = GameState.clubs[GameState.activeClubId];
        const last = club ? getMatchdayDate(club.leagueId, getLeagueTotalMatchdays(club.leagueId)) : null;
        if (GameState.meta.phase !== 'season' || (last && iso <= last)) return `${T.label}: erst nach dem letzten Spieltag${last ? ` (${formatGameDate(last)})` : ''}.`;
    }
    return '';
}
function addAgendaItem(iso, type, playerId = null) {
    const why = agendaDayBlockReason(iso) || agendaTypeBlockReason(iso, type);
    if (why) { alert(why); return false; }
    const T = AGENDA_TYPES[type];
    const club = GameState.clubs[GameState.activeClubId];
    if (!T || !club) return false;
    if (T.needsPlayer && !playerId) { alert('Bitte einen Spieler auswählen.'); return false; }
    if (T.pick === 'staff' && !playerId) { alert('Bitte einen Kandidaten auswählen.'); return false; }
    if (T.cost > 0 && club.budget < T.cost) { alert(`Nicht genügend Budget (${formatMoneyShort(T.cost)} nötig).`); return false; }
    const p = playerId && T.pick !== 'staff' ? GameState.players.find(x => x.id === playerId) : null;
    const cand = T.pick === 'staff' ? (GameState.staffOffers || []).find(o => o.id === playerId) : null;
    const who = p ? p.name : (cand ? `${cand.name} (${(STAFF_ROLES[cand.role] || {}).title || cand.role})` : '');
    ensureAgenda().push({ id: `ag_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4)}`, iso, type, playerId, season: GameState.meta.season, title: T.label + (who ? `: ${who}` : ''), done: false });
    ensureAgenda().sort((a, b) => a.iso.localeCompare(b.iso));
    saveGame();
    setStatus(`📅 Termin am ${formatGameDate(iso, true)}: ${T.label}${who ? ' – ' + who : ''}`);
    return true;
}
// Nächste freie Tage für einen Termin (für Schnell-Auswahl auf Spielerkarte, Stab, Sponsoren …)
function getFreeAgendaDays(type, n = 7) {
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const out = [];
    for (let i = 1; i <= 21 && out.length < n; i++) {
        const iso = toISODate(addDaysDate(fromISODate(today), i));
        if (!agendaDayBlockReason(iso) && !agendaTypeBlockReason(iso, type)) out.push(iso);
    }
    return out;
}
function agendaQuickPickHtml(type, targetId, btnClass = '') {
    const days = getFreeAgendaDays(type, 6);
    const T = AGENDA_TYPES[type];
    const planned = ensureAgenda().find(a => a.type === type && !a.done && (!targetId || a.playerId === targetId));
    if (planned) return `<p style="font-size:0.64rem; margin-top:4px;">📅 ${T.label} geplant: <strong>${formatGameDate(planned.iso, true)}</strong></p>`;
    if (!days.length) return '';
    return `<div class="agenda-quick ${btnClass}"><span>📅 ${T.label} am:</span>${days.map(d => `<button type="button" class="sort-btn btn-ag-quick" data-type="${type}" data-iso="${d}" data-pid="${targetId || ''}">${formatGameDate(d)}</button>`).join('')}</div>`;
}
function bindAgendaQuickPick(rerender) {
    document.querySelectorAll('.btn-ag-quick').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const d = e.currentTarget.dataset;
        if (addAgendaItem(d.iso, d.type, d.pid || null)) { renderHeader(); rerender(); }
    }));
}

function removeAgendaItem(id) {
    GameState.agenda = ensureAgenda().filter(a => a.id !== id);
    saveGame();
}

// Wird beim Fortschreiten der Spieluhr aufgerufen: fällige Termine ausführen
function processAgenda(fromISO, toISO) {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    const due = ensureAgenda().filter(a => !a.done && a.iso > fromISO && a.iso <= toISO);
    due.forEach(a => {
        a.done = true;
        const T = AGENDA_TYPES[a.type];
        if (!T) return;
        if (T.cost > 0 && club.budget < T.cost) {
            a.result = 'abgesagt – Budget reichte nicht';
            addInbox('📅', `Termin abgesagt: ${T.label}`, `Für den Termin am ${formatGameDate(a.iso, true)} fehlte das Geld (${formatMoneyShort(T.cost)}).`, 'calendar', a.iso);
            return;
        }
        if (T.cost > 0) bookMoney(a.type === 'scouting' ? 'youth' : 'operations', -T.cost);
        const squad = getClubPlayers();
        let text = '';
        let action = null;
        if (a.type === 'contract') {
            const p = GameState.players.find(x => x.id === a.playerId);
            if (!p || p.clubId !== GameState.activeClubId) { a.result = 'Spieler nicht mehr im Verein'; return; }
            p.talkPrepUntil = (GameState.meta.tick || 0) + 2;
            adjustPlayerMotivation(p, 2);
            text = `Gutes Gespräch mit ${p.name}: Er fühlt sich wertgeschätzt (+2% Motivation). In den nächsten 2 Spielen/Wochen ist er bei Vertragsverhandlungen kompromissbereiter (✍️ VERTRÄGE).`;
        } else if (a.type === 'teamevent') {
            squad.forEach(p => adjustPlayerMotivation(p, 4));
            text = pickOne(['Grillabend mit Karaoke – der Kapitän hat erstaunlich gut gesungen.', 'Bowling-Abend: Der Torwart hat gewonnen und lässt sich feiern.', 'Gemeinsames Kochen – nur einer hat sich in den Finger geschnitten.', 'Escape-Room-Abend: Die Abwehr hat den Ausgang zuerst gefunden.']) + ' (+4% Motivation)';
        } else if (a.type === 'sponsor') {
            const amount = Math.round((25000 + Math.random() * 50000) / 5000) * 5000;
            bookMoney('sponsors', amount);
            changeBoardMood(2, 'Sponsorentreffen');
            text = `Gelungenes Treffen mit den Partnern. Zusatzzahlung +${formatMoneyShort(amount)}, das Präsidium ist zufrieden.`;
        } else if (a.type === 'special') {
            const t = ensureTrainingInitialized();
            t.team.tactics = Math.min(100, t.team.tactics + 3);
            squad.forEach(p => { p.fit = Math.max(20, getFitness(p) - 3); });
            text = 'Videoanalyse und Laufwege: Die Mannschaft versteht das System besser (Taktik +3, −3% Frische).';
        } else if (a.type === 'press') {
            changePressMood(4, 'Pressetag');
            text = 'Offene Runde mit den Journalisten – die Berichterstattung wird freundlicher.';
        } else if (a.type === 'scouting') {
            const used = new Set((GameState.youthAcademy.players || []).map(y => y.name));
            const y = generateYouthTalent(used);
            GameState.youthAcademy.players.push(y);
            text = `Beim Sichtungstag ist ${y.name} (${y.pos}, ${y.age} J., Stärke ${y.rating.toFixed(1)}, ${y.potential}) aufgefallen. Er ist jetzt im Nachwuchs-Camp.`;
        } else if (a.type === 'transfertalk') {
            const p = GameState.players.find(x => x.id === a.playerId);
            if (!p || p.clubId === GameState.activeClubId) { a.result = 'Spieler nicht mehr verfügbar'; text = `Das Treffen mit ${p ? p.name : 'dem Spieler'} entfällt – er ist schon bei uns oder nicht mehr zu haben.`; }
            else {
                p.talkPrepUntil = (GameState.meta.tick || 0) + 2;
                text = `Gutes Kennenlernen mit ${p.name} (${p.pos}, ${p.rating.toFixed(1)}, ${getAnyClubName(p.clubId)}). Er ist offen für einen Wechsel – in den nächsten 2 Spielen/Wochen sinkt seine Forderung um ca. 5 %.`;
                action = { type: 'agendaGo', kind: 'bid', pid: p.id };
            }
        } else if (a.type === 'stafftalk') {
            const o = (GameState.staffOffers || []).find(x => x.id === a.playerId);
            if (!o) { text = 'Der Kandidat hat inzwischen abgesagt.'; }
            else {
                if (!o.interviewed) { o.salary = Math.round(o.salary * 0.9 / 10000) * 10000; o.interviewed = true; }
                text = `${o.name} hat sich als ${(STAFF_ROLES[o.role] || {}).title || o.role} vorgestellt (${'★'.repeat(o.quality)}). Er würde jetzt für ${formatMoneyShort(o.salary)}/Jahr kommen (−10 %).`;
                action = { type: 'agendaGo', kind: 'staff' };
            }
        } else if (a.type === 'coachtalk') {
            changeBoardMood(2, 'Gespräch mit dem Präsidium');
            const c = ensureCoachInitialized();
            c.talkPrepUntil = (GameState.meta.tick || 0) + 3;
            text = 'Konstruktives Gespräch mit dem Präsidium über deine Arbeit und deinen Vertrag. Die Stimmung ist besser (+2), Vertragsgespräche laufen in den nächsten Wochen leichter.';
            action = { type: 'agendaGo', kind: 'coach' };
        } else if (a.type === 'sponsortalk') {
            let n = 0;
            ['offersMain', 'offersBoards', 'offersKit', 'offersNaming'].forEach(k => (GameState.sponsors[k] || []).forEach(o => {
                if (!o || o.talked) return;
                Object.keys(o).forEach(f => { if (typeof o[f] === 'number' && /perMatch|winBonus|signOn|perSeason|amount|bonus|fee/i.test(f)) o[f] = Math.round(o[f] * 1.06 / 1000) * 1000; });
                o.talked = true; n++;
            }));
            text = n ? `Gute Gespräche mit den Sponsoren: ${n} offene Angebote wurden um 6 % verbessert.` : 'Alle Sponsorplätze sind vergeben – die Partner haben sich trotzdem über den Termin gefreut.';
            if (n) action = { type: 'agendaGo', kind: 'sponsors' };
            changeBoardMood(1, 'Sponsorentermin');
        } else if (a.type === 'staffmeet') {
            const t = ensureTrainingInitialized();
            t.boostUntil = toISODate(addDaysDate(fromISODate(a.iso), 7));
            text = 'Stabsbesprechung: Trainer, Ärzte und Analysten sind auf einer Linie. Die nächsten 7 Trainingstage wirken 8 % besser.';
        } else if (T.fan) {
            let fan = T.fan, mot = T.mot || 0, title = T.label;
            if (a.type === 'fan_seasonparty' && GameState.meta.lastSeasonTitles && GameState.meta.lastSeasonTitlesSeason === a.season) {
                fan += 10; mot += 5; title = `🏆 Meisterfeier: ${GameState.meta.lastSeasonTitles}`;
            }
            if (mot) squad.forEach(p => adjustPlayerMotivation(p, mot));
            changeFanMood(fan, T.label);
            const rev = T.revenue || (a.type === 'fanday' ? Math.round(15000 + Math.random() * 25000) : 0);
            if (rev) bookMoney('merch', rev);
            markFanEventHeld();
            text = `${title}: Fans und Mannschaft hatten einen tollen Tag. Fan-Stimmung +${fan}${mot ? `, Motivation +${mot} %` : ''}${rev ? `, Einnahmen +${formatMoneyShort(rev)}` : ''}.`;
        } else if (a.type === 'medical') {
            let healed = 0;
            squad.forEach(p => {
                if ((p.injuredMatches || 0) > 1 && Math.random() < 0.5) { p.injuredMatches--; healed++; }
                p.fit = Math.min(100, getFitness(p) + 4);
            });
            text = `Der Teamarzt hat alle durchgecheckt. ${healed ? `${healed} Verletzte kommen schneller zurück. ` : ''}Alle Spieler erholen sich etwas (+4% Frische).`;
        }
        a.result = text;
        addInbox(T.icon, `${T.label} (${formatGameDate(a.iso, true)})`, text, 'calendar', a.iso, action);
    });
    // Alte Termine aufräumen
    GameState.agenda = ensureAgenda().filter(a => !a.done || a.iso >= toISODate(addDaysDate(fromISODate(toISO), -30)));
}

// ---------- Wochenablauf ----------
function buildDayRun(fromISO, toISO) {
    const total = Math.round((fromISODate(toISO) - fromISODate(fromISO)) / 86400000);
    if (total < 1 || total > 21) return null;
    const t = GameState.training || {};
    const trainDays = (t.lastReport && Array.isArray(t.lastReport.days)) ? t.lastReport.days : [];
    const matches = getUserMatchDates(fromISO, toISO);
    const days = [];
    for (let i = 1; i <= total; i++) {
        const iso = toISODate(addDaysDate(fromISODate(fromISO), i));
        const d = fromISODate(iso);
        const items = [];
        const tr = trainDays.find(x => x.iso === iso);
        if (tr && TRAINING_UNITS[tr.am] && TRAINING_UNITS[tr.pm]) {
            const a = TRAINING_UNITS[tr.am], b = TRAINING_UNITS[tr.pm];
            items.push({ icon: '🏋️', text: tr.am === 'frei' && tr.pm === 'frei' ? 'Trainingsfrei' : `${a.icon} ${a.short} / ${b.icon} ${b.short}` });
        }
        ensureAgenda().filter(a => a.iso === iso).forEach(a => items.push({ icon: (AGENDA_TYPES[a.type] || {}).icon || '📅', text: a.title, strong: true }));
        const bb = getBreakBookingOn(iso);
        if (bb) items.push({ icon: bb.booking.icon || '📅', text: bb.booking.title, strong: true });
        const campI = getCampForDate(iso);
        if (campI) items.push({ icon: campI.icon || '🏔️', text: `Trainingslager (${campI.title})`, strong: true });
        (GameState.inbox || []).filter(m => m.date === iso && ['birthday', 'injury', 'training', 'squad'].includes(m.cat)).slice(0, 3)
            .forEach(m => items.push({ icon: m.icon, text: m.title }));
        const w = getIntlWindowOn(iso);
        if (w && iso === w.d[0]) items.push({ icon: '🌍', text: 'Länderspielpause beginnt' });
        if (matches[iso]) items.push({ icon: matches[iso].icon, text: matches[iso].text, match: true });
        days.push({ iso, dow: WEEKDAY_SHORT[d.getDay()], label: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`, items });
    }
    return { from: fromISO, to: toISO, days };
}

function showDayRunOverlay() {
    if (!pendingDayRun || GameState.meta.dayRunOff) { pendingDayRun = null; return; }
    if (liveMatchState) return;
    if (interviewState) return;
    if (document.getElementById('dayrun-overlay') || document.getElementById('trophy-overlay')) return;
    const run = pendingDayRun;
    pendingDayRun = null;
    GameState.meta.lastDayRun = run;
    const div = document.createElement('div');
    div.id = 'dayrun-overlay';
    div.className = 'trophy-overlay';
    div.innerHTML = `
        <div class="trophy-card dayrun-card">
            <div class="trophy-kicker">📅 DIE TAGE BIS ZUM NÄCHSTEN TERMIN</div>
            <div class="dayrun-grid">${run.days.map((d, i) => `
                <div class="dayrun-day" id="dr-${i}">
                    <div class="dayrun-head"><strong>${d.dow}</strong> ${d.label}</div>
                    <div class="dayrun-items">${d.items.length ? d.items.map(it => `<div class="${it.match ? 'dr-match' : (it.strong ? 'dr-strong' : '')}">${it.icon} ${escHtml(it.text)}</div>`).join('') : '<div style="opacity:0.6;">–</div>'}</div>
                </div>`).join('')}
            </div>
            <div style="display:flex; gap:6px; margin-top:8px;">
                <button id="btn-dayrun-skip" type="button" class="bmh-btn small-btn" style="flex:1;">⏩ ALLES ZEIGEN</button>
                <button id="btn-dayrun-ok" type="button" class="bmh-btn gold-btn small-btn" style="flex:1;">✓ WEITER</button>
            </div>
            <label style="display:block; font-size:0.6rem; margin-top:5px; color:#ddd;"><input type="checkbox" id="chk-dayrun-off"> Wochenablauf künftig nicht mehr automatisch zeigen (jederzeit im 📅 Kalender abrufbar)</label>
        </div>`;
    document.body.appendChild(div);
    let i = 0;
    const reveal = () => {
        const el = document.getElementById('dr-' + i);
        if (!el) { stop(); return; }
        el.classList.add('shown');
        document.querySelectorAll('.dayrun-day.current').forEach(x => x.classList.remove('current'));
        el.classList.add('current');
        if (SoundFX.playUi) { try { SoundFX.playUi('tick'); } catch (e) { /* ignorieren */ } }
        i++;
    };
    const timer = setInterval(reveal, 380);
    const stop = () => clearInterval(timer);
    reveal();
    document.getElementById('btn-dayrun-skip').addEventListener('click', () => { stop(); while (document.getElementById('dr-' + i)) reveal(); });
    document.getElementById('btn-dayrun-ok').addEventListener('click', () => {
        stop();
        if (document.getElementById('chk-dayrun-off').checked) { GameState.meta.dayRunOff = true; saveGame(); }
        div.remove();
    });
}

function replayLastDayRun() {
    if (!GameState.meta.lastDayRun) return;
    const off = GameState.meta.dayRunOff;
    GameState.meta.dayRunOff = false;
    pendingDayRun = GameState.meta.lastDayRun;
    showDayRunOverlay();
    GameState.meta.dayRunOff = off;
}

// ---------- Kalender-Ansicht: 14-Tage-Übersicht ----------
// v1.31: Ergebnisse vergangener Spiele je Datum (für die Monatsansicht)
function getPastResultsByDate() {
    const uid = GameState.activeClubId;
    const out = {};
    (GameState.matchReports || []).forEach(r => {
        if (!r || !r.date || !r.match || r.cancelled) return;
        const m = r.match;
        const home = typeof m.isHome === 'boolean' ? m.isHome : m.homeId === uid;
        const gf = home ? m.homeGoals : m.awayGoals, ga = home ? m.awayGoals : m.homeGoals;
        const opp = home ? m.awayName : m.homeName;
        out[r.date] = { res: gf > ga ? 'S' : (gf < ga ? 'N' : 'U'), text: `${r.mode === 'friendly' ? 'Testspiel' : (r.label || 'Spiel')}: ${gf}:${ga} ${home ? 'vs.' : 'bei'} ${opp}`, friendly: r.mode === 'friendly' };
    });
    return out;
}

function agendaCellHtml(iso, today, matches, past, withMonthStyle) {
    const d = fromISODate(iso);
    const icons = [];
    const cls = [];
    if (matches[iso]) { icons.push(matches[iso].icon); cls.push(matches[iso].icon === '🏆' ? 'cup' : 'matchday'); }
    ensureAgenda().filter(a => a.iso === iso && !a.done).forEach(a => icons.push((AGENDA_TYPES[a.type] || {}).icon || '📅'));
    const bb = getBreakBookingOn(iso);
    if (bb) { icons.push(bb.booking.icon || '📅'); if (bb.booking.category === 'friendly') cls.push('friendly'); }
    if (getCampForDate(iso)) { icons.push('🏔️'); cls.push('camp'); }
    if (getBirthdaysOn(iso).length) icons.push('🎂');
    if (getIntlWindowOn(iso)) icons.push('🌍');
    if (iso < today) {
        cls.push('past');
        const r = past[iso];
        if (r) { icons.unshift(r.friendly ? '⚽' : (r.res === 'S' ? '✅' : (r.res === 'N' ? '❌' : '➖'))); cls.push('res-' + r.res); }
    }
    if (iso === today) cls.push('today');
    if (UI.agendaSelectedDay === iso) cls.push('sel');
    return `<button type="button" class="agenda-cell ${cls.join(' ')}" data-iso="${iso}">
                <span class="ag-dow">${WEEKDAY_SHORT[d.getDay()]}</span><span class="ag-num">${d.getDate()}.</span><span class="ag-ic">${icons.slice(0, withMonthStyle ? 2 : 3).join('')}</span></button>`;
}

const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function buildAgendaCalendarHtml() {
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const start = fromISODate(today);
    const monthMode = UI.agendaMode === 'month';
    const past = getPastResultsByDate();
    const cells = [];
    let heading = '🗓️ DIE NÄCHSTEN 14 TAGE';
    if (monthMode) {
        // v1.31: Monatsansicht (Mo–So), mit Blättern; vergangene Spiele mit Ergebnis
        const off = UI.agendaMonthOffset || 0;
        const first = new Date(start.getFullYear(), start.getMonth() + off, 1);
        const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
        const matches = getUserMatchDates(toISODate(first), toISODate(last));
        const lead = (first.getDay() + 6) % 7;
        for (let i = 0; i < lead; i++) cells.push('<span class="agenda-cell blank"></span>');
        for (let day = 1; day <= last.getDate(); day++) cells.push(agendaCellHtml(toISODate(new Date(first.getFullYear(), first.getMonth(), day)), today, matches, past, true));
        heading = `🗓️ ${MONTH_NAMES[first.getMonth()].toUpperCase()} ${first.getFullYear()}`;
    } else {
        const end = toISODate(addDaysDate(start, 13));
        const matches = getUserMatchDates(today, end);
        for (let i = 0; i < 14; i++) cells.push(agendaCellHtml(toISODate(addDaysDate(start, i)), today, matches, past, false));
    }
    let detail = '';
    if (UI.agendaSelectedDay) {
        const iso = UI.agendaSelectedDay;
        const list = [];
        const m = getUserMatchDates(iso, iso)[iso];
        if (m) list.push(`${m.icon} <strong>${escHtml(m.text)}</strong>`);
        const pr = iso < today ? getPastResultsByDate()[iso] : null;
        if (pr) list.push(`${pr.res === 'S' ? '✅' : (pr.res === 'N' ? '❌' : '➖')} <strong>${escHtml(pr.text)}</strong>`);
        const bb = getBreakBookingOn(iso);
        if (bb) list.push(`${bb.booking.icon} <strong>${escHtml(bb.booking.title)}</strong> (Woche ${bb.week.week})`);
        const campD = getCampForDate(iso);
        if (campD) list.push(`${campD.icon} <strong>Trainingslager: ${escHtml(campD.title)}</strong> (${formatGameDate(campD.startISO)} – ${formatGameDate(campD.endISO)})`);
        getBirthdaysOn(iso).forEach(p => list.push(`🎂 ${escHtml(p.name)} hat Geburtstag (wird ${(p.age || 25) + (iso > today ? 1 : 0)})`));
        const w = getIntlWindowOn(iso);
        if (w) list.push('🌍 Länderspielpause – Nationalspieler sind unterwegs');
        ensureAgenda().filter(a => a.iso === iso).forEach(a => list.push(`${(AGENDA_TYPES[a.type] || {}).icon || '📅'} <strong>${escHtml(a.title)}</strong>${a.done ? ` – ${escHtml(a.result || 'erledigt')}` : ` <button type="button" class="mini-action-btn btn-ag-del" data-id="${a.id}" style="width:auto; padding:1px 6px;">✕</button>`}`));
        const why = agendaDayBlockReason(iso);
        detail = `
            <div class="agenda-detail">
                <strong>${formatGameDate(iso, true)}</strong>
                ${list.length ? `<div style="margin-top:3px;">${list.map(x => `<div>${x}</div>`).join('')}</div>` : '<div style="opacity:0.7; margin-top:3px;">Normaler Trainingstag.</div>'}
                ${why ? `<p style="font-size:0.6rem; color:#555; margin-top:4px;">${why}</p>` : `<button type="button" id="btn-ag-new" class="bmh-btn primary small-btn" style="width:100%; margin-top:5px;">➕ TERMIN AN DIESEM TAG</button>`}
            </div>`;
    }
    let dialog = '';
    if (UI.agendaDialog) {
        const iso = UI.agendaDialog.iso;
        const own = [...getClubPlayers()].filter(p => !p.loanFrom).sort((a, b) => (a.contractUntil - b.contractUntil) || (b.rating - a.rating));
        const market = GameState.players.filter(p => p.clubId !== GameState.activeClubId && isOnTransferMarket(p)).sort((a, b) => b.rating - a.rating).slice(0, 40);
        const staff = (GameState.staffOffers || []).slice().sort((a, b) => b.quality - a.quality);
        const sel = (id, opts) => `<select id="${id}" class="bmh-select" style="font-size:0.68rem; margin:3px 0;">${opts}</select>`;
        const picker = (T) => {
            if (T.pick === 'own') return sel('ag-pick-own', own.map(p => `<option value="${p.id}">${escHtml(getAbbrevName(p.name))} (${p.pos}) – Vertrag bis ${p.contractUntil}</option>`).join(''));
            if (T.pick === 'market') return market.length ? sel('ag-pick-market', market.map(p => `<option value="${p.id}">${escHtml(getAbbrevName(p.name))} (${p.pos}, ${p.rating.toFixed(1)}) – ${escHtml(p.clubId === 'free' ? 'vereinslos' : getAnyClubName(p.clubId))}</option>`).join('')) + '<p style="font-size:0.58rem; color:var(--ic-mint);">Tipp: Auch auf jeder Spielerkarte kannst du ein Treffen festlegen.</p>' : '<p style="font-size:0.62rem;">Keine Spieler auf dem Transfermarkt.</p>';
            if (T.pick === 'staff') return staff.length ? sel('ag-pick-staff', staff.map(o => `<option value="${o.id}">${escHtml(o.name)} – ${(STAFF_ROLES[o.role] || {}).title || o.role} ${'★'.repeat(o.quality)} (${formatMoneyShort(o.salary)})</option>`).join('')) : '<p style="font-size:0.62rem;">Keine Kandidaten.</p>';
            return '';
        };
        const grp = UI.agendaGroup && AGENDA_GROUPS[UI.agendaGroup] ? UI.agendaGroup : 'talks';
        dialog = `
            <div class="negotiation-box" style="margin-top:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">📅 TERMIN AM ${formatGameDate(iso, true).toUpperCase()}</h3>
                <button id="btn-ag-close" type="button" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button></div>
                <div class="agenda-group-tabs">${Object.keys(AGENDA_GROUPS).map(g => `<button type="button" class="sort-btn btn-ag-grp ${g === grp ? 'active' : ''}" data-grp="${g}">${AGENDA_GROUPS[g].icon} ${AGENDA_GROUPS[g].label}</button>`).join('')}</div>
                ${Object.keys(AGENDA_TYPES).filter(k => AGENDA_TYPES[k].group === grp).map(k => {
                    const T = AGENDA_TYPES[k];
                    const why = agendaTypeBlockReason(iso, k);
                    return `<div class="agenda-type-card ${why ? 'blocked' : ''}">
                        <div style="display:flex; justify-content:space-between; gap:4px;"><strong style="color:var(--ic-gold);">${T.icon} ${T.label}</strong><span style="font-size:0.66rem;">${T.cost ? formatMoneyShort(T.cost) : 'kostenlos'}</span></div>
                        <p style="font-size:0.64rem; color:var(--ic-mint); margin:2px 0;">${T.desc}</p>
                        ${why ? `<p style="font-size:0.6rem; color:#ffa8a8;">${escHtml(why)}</p>` : `${picker(T)}<button type="button" class="bmh-btn primary small-btn btn-ag-add" data-type="${k}" style="width:100%;">✅ EINTRAGEN</button>`}
                    </div>`;
                }).join('')}
            </div>`;
    }
    const upcoming = ensureAgenda().filter(a => !a.done);
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <h3 style="font-size:0.82rem; color:var(--ic-green); margin:0;">${heading}</h3>
                <span>${GameState.meta.dayRunOff ? '<button type="button" id="btn-ag-dayrun-on" class="sort-btn" style="padding:2px 6px; font-size:0.6rem;">👁️ WOCHENABLAUF AN</button>' : ''}
                ${GameState.meta.lastDayRun ? '<button type="button" id="btn-ag-replay" class="sort-btn" style="padding:2px 6px; font-size:0.6rem;">▶ LETZTE WOCHE</button>' : ''}</span>
            </div>
            <div class="agenda-month-nav">
                <span>
                    <button type="button" class="sort-btn btn-ag-mode ${monthMode ? '' : 'active'}" data-mode="14" style="padding:2px 6px;">14 TAGE</button>
                    <button type="button" class="sort-btn btn-ag-mode ${monthMode ? 'active' : ''}" data-mode="month" style="padding:2px 6px;">MONAT</button>
                </span>
                ${monthMode ? `<span>
                    <button type="button" class="sort-btn btn-ag-month" data-d="-1" style="padding:2px 8px;">◀</button>
                    <button type="button" class="sort-btn btn-ag-month" data-d="0" style="padding:2px 6px;">HEUTE</button>
                    <button type="button" class="sort-btn btn-ag-month" data-d="1" style="padding:2px 8px;">▶</button>
                </span>` : ''}
            </div>
            ${monthMode ? `<div class="agenda-grid" style="margin-bottom:-3px;">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span style="font-size:0.56rem; text-align:center; font-weight:bold;">${x}</span>`).join('')}</div>` : ''}
            <div class="agenda-grid">${cells.join('')}</div>
            <div class="agenda-legend"><span><i style="background:#d3f9d8;"></i>Liga</span><span><i style="background:#fff3bf;"></i>Pokal/Europa</span><span><i style="background:#ffe8cc;"></i>Testspiel</span><span><i style="background:#2b6cb0;"></i>Trainingslager</span><span>✅❌➖ Ergebnis</span><span>🎂 Geburtstag</span><span>🌍 Länderspiele</span></div>
            <p style="font-size:0.58rem; color:#444; margin:3px 0 0 0;">Tippe auf einen Tag für Details und neue Termine.</p>
            ${detail}
            ${dialog}
            ${upcoming.length ? `<p style="font-size:0.64rem; margin-top:5px;"><strong>Geplante Termine:</strong> ${upcoming.slice(0, 6).map(a => `${(AGENDA_TYPES[a.type] || {}).icon || '📅'} ${formatGameDate(a.iso)} ${escHtml(a.title)}`).join(' • ')}</p>` : ''}
        </div>`;
}

function bindAgendaCalendar(rerender) {
    document.querySelectorAll('.btn-ag-mode').forEach(b => b.addEventListener('click', (e) => { UI.agendaMode = e.currentTarget.dataset.mode; UI.agendaMonthOffset = 0; rerender(); }));
    document.querySelectorAll('.btn-ag-month').forEach(b => b.addEventListener('click', (e) => {
        const d = parseInt(e.currentTarget.dataset.d, 10);
        UI.agendaMonthOffset = d === 0 ? 0 : Math.max(-12, Math.min(12, (UI.agendaMonthOffset || 0) + d));
        rerender();
    }));
    document.querySelectorAll('.agenda-cell:not(.blank)').forEach(c => c.addEventListener('click', (e) => {
        const iso = e.currentTarget.dataset.iso;
        UI.agendaSelectedDay = UI.agendaSelectedDay === iso ? null : iso;
        UI.agendaDialog = null;
        rerender();
    }));
    const nb = document.getElementById('btn-ag-new');
    if (nb) nb.addEventListener('click', () => { UI.agendaDialog = { iso: UI.agendaSelectedDay }; rerender(); });
    const cb = document.getElementById('btn-ag-close');
    if (cb) cb.addEventListener('click', () => { UI.agendaDialog = null; rerender(); });
    document.querySelectorAll('.btn-ag-add').forEach(b => b.addEventListener('click', (e) => {
        const type = e.currentTarget.dataset.type;
        const T = AGENDA_TYPES[type];
        const el = T.pick ? document.getElementById('ag-pick-' + T.pick) : null;
        const pid = el ? el.value : null;
        if (addAgendaItem(UI.agendaDialog.iso, type, pid)) { UI.agendaDialog = null; renderHeader(); rerender(); }
    }));
    document.querySelectorAll('.btn-ag-grp').forEach(b => b.addEventListener('click', (e) => { UI.agendaGroup = e.currentTarget.dataset.grp; rerender(); }));
    bindAgendaQuickPick(rerender);
    document.querySelectorAll('.btn-ag-del').forEach(b => b.addEventListener('click', (e) => { removeAgendaItem(e.currentTarget.dataset.id); rerender(); }));
    const on = document.getElementById('btn-ag-dayrun-on');
    if (on) on.addEventListener('click', () => { GameState.meta.dayRunOff = false; saveGame(); setStatus('Der Wochenablauf wird wieder angezeigt.'); rerender(); });
    const rp = document.getElementById('btn-ag-replay');
    if (rp) rp.addEventListener('click', () => replayLastDayRun());
}
