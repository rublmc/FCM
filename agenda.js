// ==========================================
// FC MANAGER 27 - MODUL: TAGESKALENDER & TERMINE (v1.22)
// • 📅 Kalender: Übersicht der nächsten 14 Tage mit Spielen, Terminen, Geburtstagen und Länderspielen
// • Termine taggenau anlegen: Vertragsgespräch, Teamabend, Fan-Tag, Sponsorentreffen, Sondertraining,
//   Pressetag, Talentsichtung. Sie werden am gewählten Tag automatisch ausgeführt (Postfach-Nachricht).
// • In Vorbereitung & Winterpause wählst du für Testspiele, Camps und Events den genauen Wochentag.
// • Wenn die Zeit bis zum nächsten Spiel vergeht, laufen die Tage einzeln in einer Wochenansicht ab.
// ==========================================

const AGENDA_TYPES = {
    contract: { icon: '✍️', label: 'Vertragsgespräch', cost: 0, desc: 'Gespräch mit einem eigenen Spieler vorbereiten. Am Termin ist er gut eingestimmt: Seine Forderung sinkt in den folgenden Tagen etwas.', needsPlayer: true },
    teamevent: { icon: '🍻', label: 'Teamabend', cost: 30000, desc: 'Gemeinsamer Abend der Mannschaft: +4% Motivation für alle, stärkt den Zusammenhalt.' },
    fanday: { icon: '🎪', label: 'Fan-Tag am Trainingsgelände', cost: 40000, desc: 'Autogramme & offenes Training: +4 Fan-Stimmung, etwas Fanartikel-Umsatz.' },
    sponsor: { icon: '🤝', label: 'Sponsorentreffen', cost: 0, desc: 'Pflege der Partner: kleine Zusatzzahlung und besseres Verhältnis zum Präsidium.' },
    special: { icon: '🧠', label: 'Taktik-Sondereinheit', cost: 15000, desc: 'Videoanalyse & Laufwege: Mannschafts-Taktik +3, kostet etwas Frische.' },
    press: { icon: '🎙️', label: 'Pressetag', cost: 0, desc: 'Offene Gesprächsrunde mit Journalisten: bessere Stimmung in den Medien.' },
    scouting: { icon: '🔍', label: 'Talentsichtung', cost: 90000, desc: 'Sichtungstag für Jugendspieler: Ein zusätzliches Talent kommt ins Nachwuchs-Camp.' },
    medical: { icon: '🩺', label: 'Medizincheck', cost: 25000, desc: 'Gründlicher Check beim Teamarzt: Verletzte kehren etwas schneller zurück, müde Spieler erholen sich.' }
};
const WEEKDAY_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

let agendaSelectedDay = null;      // ISO-Datum der aufgeklappten Tageskarte
let agendaDialog = null;           // { iso }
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

function addAgendaItem(iso, type, playerId = null) {
    const why = agendaDayBlockReason(iso);
    if (why) { alert(why); return false; }
    const T = AGENDA_TYPES[type];
    const club = GameState.clubs[GameState.activeClubId];
    if (!T || !club) return false;
    if (T.needsPlayer && !playerId) { alert('Bitte einen Spieler auswählen.'); return false; }
    if (T.cost > 0 && club.budget < T.cost) { alert(`Nicht genügend Budget (${formatMoneyShort(T.cost)} nötig).`); return false; }
    const p = playerId ? GameState.players.find(x => x.id === playerId) : null;
    ensureAgenda().push({ id: `ag_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4)}`, iso, type, playerId, title: T.label + (p ? `: ${p.name}` : ''), done: false });
    ensureAgenda().sort((a, b) => a.iso.localeCompare(b.iso));
    saveGame();
    setStatus(`📅 Termin am ${formatGameDate(iso, true)}: ${T.label}${p ? ' mit ' + p.name : ''}`);
    return true;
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
        if (a.type === 'contract') {
            const p = GameState.players.find(x => x.id === a.playerId);
            if (!p || p.clubId !== GameState.activeClubId) { a.result = 'Spieler nicht mehr im Verein'; return; }
            p.talkPrepUntil = (GameState.meta.tick || 0) + 2;
            adjustPlayerMotivation(p, 2);
            text = `Gutes Gespräch mit ${p.name}: Er fühlt sich wertgeschätzt (+2% Motivation). In den nächsten 2 Spielen/Wochen ist er bei Vertragsverhandlungen kompromissbereiter (✍️ VERTRÄGE).`;
        } else if (a.type === 'teamevent') {
            squad.forEach(p => adjustPlayerMotivation(p, 4));
            text = pickOne(['Grillabend mit Karaoke – der Kapitän hat erstaunlich gut gesungen.', 'Bowling-Abend: Der Torwart hat gewonnen und lässt sich feiern.', 'Gemeinsames Kochen – nur einer hat sich in den Finger geschnitten.', 'Escape-Room-Abend: Die Abwehr hat den Ausgang zuerst gefunden.']) + ' (+4% Motivation)';
        } else if (a.type === 'fanday') {
            if (typeof changeFanMood === 'function') changeFanMood(4, 'Fan-Tag');
            const merch = Math.round(15000 + Math.random() * 25000);
            bookMoney('merch', merch);
            text = `Hunderte Fans kamen zum Fan-Tag – Autogramme, Selfies, offenes Training. +4 Fan-Stimmung, Fanartikel +${formatMoneyShort(merch)}.`;
        } else if (a.type === 'sponsor') {
            const amount = Math.round((25000 + Math.random() * 50000) / 5000) * 5000;
            bookMoney('sponsors', amount);
            if (typeof changeBoardMood === 'function') changeBoardMood(2, 'Sponsorentreffen');
            text = `Gelungenes Treffen mit den Partnern. Zusatzzahlung +${formatMoneyShort(amount)}, das Präsidium ist zufrieden.`;
        } else if (a.type === 'special') {
            const t = ensureTrainingInitialized();
            t.team.tactics = Math.min(100, t.team.tactics + 3);
            squad.forEach(p => { p.fit = Math.max(20, getFitness(p) - 3); });
            text = 'Videoanalyse und Laufwege: Die Mannschaft versteht das System besser (Taktik +3, −3% Frische).';
        } else if (a.type === 'press') {
            if (typeof changePressMood === 'function') changePressMood(4, 'Pressetag');
            text = 'Offene Runde mit den Journalisten – die Berichterstattung wird freundlicher.';
        } else if (a.type === 'scouting') {
            const used = new Set((GameState.youthAcademy.players || []).map(y => y.name));
            const y = generateYouthTalent(used);
            GameState.youthAcademy.players.push(y);
            text = `Beim Sichtungstag ist ${y.name} (${y.pos}, ${y.age} J., Stärke ${y.rating.toFixed(1)}, ${y.potential}) aufgefallen. Er ist jetzt im Nachwuchs-Camp.`;
        } else if (a.type === 'medical') {
            let healed = 0;
            squad.forEach(p => {
                if ((p.injuredMatches || 0) > 1 && Math.random() < 0.5) { p.injuredMatches--; healed++; }
                p.fit = Math.min(100, getFitness(p) + 4);
            });
            text = `Der Teamarzt hat alle durchgecheckt. ${healed ? `${healed} Verletzte kommen schneller zurück. ` : ''}Alle Spieler erholen sich etwas (+4% Frische).`;
        }
        a.result = text;
        addInbox(T.icon, `${T.label} (${formatGameDate(a.iso, true)})`, text, 'calendar', a.iso);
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
    if (typeof liveMatchState !== 'undefined' && liveMatchState) return;
    if (typeof interviewState !== 'undefined' && interviewState) return;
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
        if (typeof SoundFX !== 'undefined' && SoundFX.playUi) { try { SoundFX.playUi('tick'); } catch (e) { /* ignorieren */ } }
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
function buildAgendaCalendarHtml() {
    const today = GameState.meta.currentDate || getCurrentGameDate();
    const start = fromISODate(today);
    const end = toISODate(addDaysDate(start, 13));
    const matches = getUserMatchDates(today, end);
    const cells = [];
    for (let i = 0; i < 14; i++) {
        const iso = toISODate(addDaysDate(start, i));
        const d = fromISODate(iso);
        const icons = [];
        if (matches[iso]) icons.push(matches[iso].icon);
        ensureAgenda().filter(a => a.iso === iso && !a.done).forEach(a => icons.push((AGENDA_TYPES[a.type] || {}).icon || '📅'));
        const bb = getBreakBookingOn(iso);
        if (bb) icons.push(bb.booking.icon || '📅');
        if (getBirthdaysOn(iso).length) icons.push('🎂');
        if (getIntlWindowOn(iso)) icons.push('🌍');
        cells.push(`<button type="button" class="agenda-cell ${iso === today ? 'today' : ''} ${matches[iso] ? 'matchday' : ''} ${agendaSelectedDay === iso ? 'sel' : ''}" data-iso="${iso}">
                <span class="ag-dow">${WEEKDAY_SHORT[d.getDay()]}</span><span class="ag-num">${d.getDate()}.</span><span class="ag-ic">${icons.slice(0, 3).join('')}</span></button>`);
    }
    let detail = '';
    if (agendaSelectedDay) {
        const iso = agendaSelectedDay;
        const list = [];
        const m = getUserMatchDates(iso, iso)[iso];
        if (m) list.push(`${m.icon} <strong>${escHtml(m.text)}</strong>`);
        const bb = getBreakBookingOn(iso);
        if (bb) list.push(`${bb.booking.icon} <strong>${escHtml(bb.booking.title)}</strong> (Woche ${bb.week.week})`);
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
    if (agendaDialog) {
        const sq = [...getClubPlayers()].sort((a, b) => (a.contractUntil - b.contractUntil) || (b.rating - a.rating));
        dialog = `
            <div class="negotiation-box" style="margin-top:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">📅 TERMIN AM ${formatGameDate(agendaDialog.iso, true).toUpperCase()}</h3>
                <button id="btn-ag-close" type="button" class="bmh-btn danger small-btn" style="padding:2px 6px;">✕</button></div>
                <label style="font-size:0.62rem; display:block; margin-top:4px;">SPIELER (nur für Vertragsgespräch)</label>
                <select id="ag-player" class="bmh-select" style="font-size:0.7rem;">${sq.filter(p => !p.loanFrom).map(p => `<option value="${p.id}">${escHtml(getAbbrevName(p.name))} (${p.pos}) – Vertrag bis ${p.contractUntil}</option>`).join('')}</select>
                ${Object.keys(AGENDA_TYPES).map(k => {
                    const T = AGENDA_TYPES[k];
                    return `<div style="background:#0e2e16; border:1px solid #246b35; padding:6px; margin-bottom:5px;">
                        <div style="display:flex; justify-content:space-between; gap:4px;"><strong style="color:#e5b822;">${T.icon} ${T.label}</strong><span style="font-size:0.66rem;">${T.cost ? '−' + formatMoneyShort(T.cost) : 'kostenlos'}</span></div>
                        <p style="font-size:0.64rem; color:#d3f9d8; margin:2px 0;">${T.desc}</p>
                        <button type="button" class="bmh-btn primary small-btn btn-ag-add" data-type="${k}" style="width:100%;">✅ EINTRAGEN</button></div>`;
                }).join('')}
            </div>`;
    }
    const upcoming = ensureAgenda().filter(a => !a.done);
    return `
        <div class="bmh-box" style="padding:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <h3 style="font-size:0.82rem; color:#184d25; margin:0;">🗓️ DIE NÄCHSTEN 14 TAGE</h3>
                <span>${GameState.meta.dayRunOff ? '<button type="button" id="btn-ag-dayrun-on" class="sort-btn" style="padding:2px 6px; font-size:0.6rem;">👁️ WOCHENABLAUF AN</button>' : ''}
                ${GameState.meta.lastDayRun ? '<button type="button" id="btn-ag-replay" class="sort-btn" style="padding:2px 6px; font-size:0.6rem;">▶ LETZTE WOCHE</button>' : ''}</span>
            </div>
            <div class="agenda-grid">${cells.join('')}</div>
            <p style="font-size:0.58rem; color:#444; margin:3px 0 0 0;">⚽ Spiel • 🏆 Pokal • 🎂 Geburtstag • 🌍 Länderspiele • Tippe auf einen Tag für Details und neue Termine.</p>
            ${detail}
            ${dialog}
            ${upcoming.length ? `<p style="font-size:0.64rem; margin-top:5px;"><strong>Geplante Termine:</strong> ${upcoming.slice(0, 6).map(a => `${(AGENDA_TYPES[a.type] || {}).icon || '📅'} ${formatGameDate(a.iso)} ${escHtml(a.title)}`).join(' • ')}</p>` : ''}
        </div>`;
}

function bindAgendaCalendar(rerender) {
    document.querySelectorAll('.agenda-cell').forEach(c => c.addEventListener('click', (e) => {
        const iso = e.currentTarget.dataset.iso;
        agendaSelectedDay = agendaSelectedDay === iso ? null : iso;
        agendaDialog = null;
        rerender();
    }));
    const nb = document.getElementById('btn-ag-new');
    if (nb) nb.addEventListener('click', () => { agendaDialog = { iso: agendaSelectedDay }; rerender(); });
    const cb = document.getElementById('btn-ag-close');
    if (cb) cb.addEventListener('click', () => { agendaDialog = null; rerender(); });
    document.querySelectorAll('.btn-ag-add').forEach(b => b.addEventListener('click', (e) => {
        const type = e.currentTarget.dataset.type;
        const pid = AGENDA_TYPES[type].needsPlayer ? (document.getElementById('ag-player') || {}).value : null;
        if (addAgendaItem(agendaDialog.iso, type, pid)) { agendaDialog = null; rerender(); }
    }));
    document.querySelectorAll('.btn-ag-del').forEach(b => b.addEventListener('click', (e) => { removeAgendaItem(e.currentTarget.dataset.id); rerender(); }));
    const on = document.getElementById('btn-ag-dayrun-on');
    if (on) on.addEventListener('click', () => { GameState.meta.dayRunOff = false; saveGame(); setStatus('Der Wochenablauf wird wieder angezeigt.'); rerender(); });
    const rp = document.getElementById('btn-ag-replay');
    if (rp) rp.addEventListener('click', () => replayLastDayRun());
}
