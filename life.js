// ==========================================
// FC MANAGER 27 - MODUL: VEREINSLEBEN
// Spieler-Eigenschaften, Privatleben, Fan-Zufriedenheit, Mitarbeiter,
// Fan-Termine während der Saison & Zeitungsmeldungen bei Top-Transfers
// ==========================================

// ==========================================
// 1. SPIELER-EIGENSCHAFTEN
// ==========================================
const PLAYER_TRAITS = {
    normal:  { icon: '',   label: 'Unauffällig',          desc: 'Keine besonderen Eigenschaften.' },
    leader:  { icon: '👑', label: 'Leistungsträger',      desc: 'Reißt die Mannschaft mit: +0,05 Teamstärke in der Startelf, Mitspieler gewinnen nach jedem Spiel +1% Motivation.' },
    pro:     { icon: '🎯', label: 'Musterprofi',          desc: 'Trainiert vorbildlich: bessere Saisonentwicklung (+0,08), lässt sich kaum hängen.' },
    lazy:    { icon: '🦥', label: 'Fauler Hund',          desc: 'Schwänzt gern Extraschichten: schwächere Saisonentwicklung (-0,10).' },
    hothead: { icon: '😡', label: 'Hitzkopf',             desc: 'Sieht deutlich öfter Gelb und Rot, gerät im Training gern aneinander.' },
    diva:    { icon: '💅', label: 'Diva',                 desc: 'Reagiert empfindlich auf Bank und Tribüne und verlangt mehr Gehalt.' },
    loyal:   { icon: '🤝', label: 'Vereinstreu',          desc: 'Verlängert gern und zu günstigeren Konditionen.' },
    fragile: { icon: '🩹', label: 'Verletzungsanfällig',  desc: 'Verletzt sich doppelt so oft.' },
    clutch:  { icon: '⚡', label: 'Torjäger-Instinkt',    desc: 'Trifft deutlich häufiger als andere Spieler seiner Position.' }
};
// Verteilung (von 100): 45 / 8 / 10 / 8 / 8 / 6 / 7 / 5 / 3
const TRAIT_DISTRIBUTION = [['normal', 45], ['leader', 8], ['pro', 10], ['lazy', 8], ['hothead', 8], ['diva', 6], ['loyal', 7], ['fragile', 5], ['clutch', 3]];

// Eigenschaft wird aus der Spieler-ID abgeleitet (kein zusätzlicher Speicher nötig)
function getPlayerTrait(p) {
    if (!p) return 'normal';
    if (p.trait && PLAYER_TRAITS[p.trait]) return p.trait;
    let r = hashString(p.id) % 100;
    for (const [key, w] of TRAIT_DISTRIBUTION) {
        if (r < w) return key;
        r -= w;
    }
    return 'normal';
}

function hasTrait(p, key) {
    return getPlayerTrait(p) === key;
}

function traitBadgeHtml(p) {
    const t = PLAYER_TRAITS[getPlayerTrait(p)];
    return t.icon ? `<span title="${t.label}: ${t.desc}">${t.icon}</span>` : '';
}

// Gewichtete Auswahl (für Karten, Verletzungen …)
function pickWeighted(list, weightFn) {
    const total = list.reduce((s, x) => s + weightFn(x), 0);
    let r = Math.random() * total;
    for (const x of list) {
        r -= weightFn(x);
        if (r <= 0) return x;
    }
    return list[list.length - 1];
}

// Teamstärke-Bonus durch Leistungsträger in der Startelf (max. +0,15)
function getLeaderStrengthBonus() {
    const ids = new Set(GameState.tactics.lineup.filter(Boolean));
    const n = getClubPlayers().filter(p => ids.has(p.id) && hasTrait(p, 'leader')).length;
    return Math.min(0.15, n * 0.05) + (typeof getCaptainStrengthBonus === 'function' ? getCaptainStrengthBonus() : 0);   // v1.32: Kapitän
}

// ==========================================
// 2. PRIVATLEBEN DER SPIELER
// ==========================================
const PRIVATE_EVENTS = [
    { icon: '👶', title: 'ist Vater geworden', text: '{n} ist überglücklich: Seine Partnerin hat ein gesundes Baby zur Welt gebracht. Die Mannschaft hat in der Kabine mit Babyschuhen gratuliert.', mot: 10, w: 10 },
    { icon: '💍', title: 'hat geheiratet', text: '{n} hat am Wochenende im engsten Familienkreis geheiratet und schwebt auf Wolke sieben.', mot: 8, w: 7 },
    { icon: '🏡', title: 'hat ein Haus gekauft', text: '{n} hat sich mit seiner Familie ein Haus in der Region gekauft und fühlt sich jetzt richtig angekommen.', mot: 5, w: 6 },
    { icon: '👨‍👩‍👦', title: 'bekommt Familienbesuch', text: 'Die Familie von {n} ist für ein paar Wochen zu Besuch – er wirkt im Training gelöst und gut gelaunt.', mot: 4, w: 8 },
    { icon: '🎓', title: 'hat sein Fernstudium abgeschlossen', text: '{n} hat neben dem Fußball sein BWL-Fernstudium erfolgreich abgeschlossen.', mot: 4, w: 3 },
    { icon: '💔', title: 'wurde von seiner Frau verlassen', text: '{n} geht es privat schlecht: Seine Frau hat ihn verlassen. Er wirkt im Training abwesend. Ein Gespräch oder ein paar Tage Ruhe könnten helfen.', mot: -12, w: 6 },
    { icon: '🕯️', title: 'trauert um ein Familienmitglied', text: '{n} hat einen Trauerfall in der Familie zu beklagen. Der Verein hat ihm Sonderurlaub angeboten.', mot: -10, w: 4 },
    { icon: '🏠', title: 'hat Heimweh', text: '{n} vermisst seine Heimat und Familie. Er wirkt im Training lustlos.', mot: -6, w: 6 },
    { icon: '📰', title: 'hat Ärger mit den Medien', text: 'Ein Boulevardblatt berichtet über ein Partyfoto von {n}. Er ist sichtlich genervt.', mot: -5, w: 5 },
    { icon: '💼', title: 'hat Streit mit seinem Berater', text: '{n} hat sich mit seinem Berater überworfen und sucht eine neue Agentur.', mot: -4, w: 4 },
    { icon: '🚗', title: 'hatte einen Autounfall', text: '{n} wurde bei einem leichten Autounfall glücklicherweise nur leicht verletzt, ist aber noch etwas angeschlagen.', mot: -4, w: 3, injury: 1 }
];

function generatePrivateLifeEvent() {
    if (Math.random() > 0.22) return;
    const squad = getClubPlayers();
    if (squad.length === 0) return;
    const p = squad[Math.floor(Math.random() * squad.length)];
    const ev = pickWeighted(PRIVATE_EVENTS, e => e.w);
    adjustPlayerMotivation(p, ev.mot);
    p.lifeEvent = { icon: ev.icon, title: ev.title, mot: ev.mot, tick: GameState.meta.tick || 0, date: GameState.meta.currentDate };
    let extra = '';
    if (ev.injury && !isPlayerUnavailable(p)) {
        p.injuredMatches = ev.injury;
        p.injuryReason = 'Prellungen nach Autounfall';
        const wasIn = removePlayerFromMatchSquad(p.id);
        extra = ` Er fällt für ${ev.injury} Spiel aus.${wasIn ? ' Bitte stelle einen Ersatz auf!' : ''}`;
    }
    addInbox(ev.icon, `Privat: ${p.name} ${ev.title}`, `${ev.text.replace('{n}', p.name)}${extra}\n(Motivation ${ev.mot > 0 ? '+' : ''}${ev.mot}%)`, 'private');
}

// ==========================================
// 3. FAN-ZUFRIEDENHEIT
// ==========================================
function ensureFans() {
    if (!GameState.fans || typeof GameState.fans.mood !== 'number') {
        GameState.fans = { mood: 70, lastEventTick: GameState.meta.tick || 0, log: [], warnedNoEvents: false };
    }
    if (!Array.isArray(GameState.fans.log)) GameState.fans.log = [];
    return GameState.fans;
}

function getFanMood() {
    return ensureFans().mood;
}

function getFanMoodInfo(mood = getFanMood()) {
    if (mood >= 85) return { icon: '🤩', label: 'Euphorisch', cls: '' };
    if (mood >= 68) return { icon: '😊', label: 'Zufrieden', cls: '' };
    if (mood >= 50) return { icon: '😐', label: 'Durchwachsen', cls: '' };
    if (mood >= 35) return { icon: '😠', label: 'Verärgert', cls: 'warn' };
    return { icon: '🔥', label: 'Fan-Proteste!', cls: 'warn' };
}

function changeFanMood(delta, reason) {
    const f = ensureFans();
    if (!delta) return;
    const before = f.mood;
    f.mood = Math.max(0, Math.min(100, Math.round((f.mood + delta) * 10) / 10));
    f.log.unshift({ d: Math.round(delta * 10) / 10, reason, date: GameState.meta.currentDate || '' });
    if (f.log.length > 14) f.log.length = 14;
    if (before >= 35 && f.mood < 35) {
        addInbox('🔥', 'Fan-Proteste!', `Die Stimmung unter den Fans ist gekippt (${Math.round(f.mood)}%). In der Kurve hängen Protestbanner. Senke die Ticketpreise, biete Fan-Aktionen an oder liefere Siege!`, 'fans');
    } else if (before < 85 && f.mood >= 85) {
        addInbox('🤩', 'Euphorie bei den Fans', `Die Fans sind begeistert (${Math.round(f.mood)}%)! Das Stadion ist ein Hexenkessel – mehr Zuschauer, mehr Fanartikel und ein Heimvorteil-Bonus.`, 'fans');
    }
}

function getIdealTicketPrice(club) {
    const lg = GameState.leagues[club?.leagueId];
    const tier = lg?.tier || 1;
    return tier === 1 ? 28 : tier === 2 ? 19 : 15;
}

// Nach jedem eigenen Pflichtspiel
function updateFansAfterMatch(st, um, mode) {
    if (!um) return;
    const club = GameState.clubs[GameState.activeClubId];
    const isHome = um.homeId === club.id;
    const my = isHome ? um.homeGoals : um.awayGoals;
    const opp = isHome ? um.awayGoals : um.homeGoals;
    const won = um.winnerId ? um.winnerId === club.id : my > opp;
    const lost = um.winnerId ? um.winnerId !== club.id : my < opp;
    // Ergebnis -> Präsidium, Fans & Öffentlichkeit (erwartungsabhängig, siehe interview.js)
    const compType = st?.cupCtx ? GameState.cups?.comps?.[st.cupCtx.compId]?.type||null : null;
    const rep = applyResultReputation(um, mode, compType, st);
    if (GameState.lastMatchReport) GameState.lastMatchReport.repDelta = rep;
    if (isHome && !um.neutral) {
        const diff = (club.stadium?.ticketPrice || 24) - getIdealTicketPrice(club);
        if (Math.abs(diff) >= 2) {
            const d = diff > 0 ? -Math.min(6, diff * 0.35) : Math.min(2, -diff * 0.2);
            changeFanMood(d, diff > 0 ? `Ticketpreis zu hoch (${club.stadium.ticketPrice} €)` : `Günstige Tickets (${club.stadium.ticketPrice} €)`);
        }
    }
}

// Jede Woche / jedes Spiel: Aktionen-Mangel & Fan-Beauftragter
function updateFansWeekly() {
    const f = ensureFans();
    const tick = GameState.meta.tick || 0;
    // Stimmung pendelt langsam zum Normalwert (65) zurück – Euphorie muss man sich verdienen
    const drift = (65 - f.mood) * 0.04;
    if (Math.abs(drift) >= 0.3) changeFanMood(drift, drift < 0 ? 'Alltag kehrt ein' : 'Fans fassen wieder Vertrauen');
    const fanrepQ = getStaffQuality('fanrep');
    if (fanrepQ > 0) changeFanMood(fanrepQ * 0.12, 'Arbeit des Fan-Beauftragten');
    if (tick - (f.lastEventTick || 0) > 8) {
        changeFanMood(-1, 'Zu wenige Fan-Veranstaltungen');
        if (!f.warnedNoEvents) {
            f.warnedNoEvents = true;
            addInbox('📣', 'Fans vermissen Aktionen', 'Der Fanclub-Dachverband beklagt, dass es lange keine Veranstaltung mehr mit den Fans gab. Buche eine Autogrammstunde, einen Fanclub-Besuch oder ein öffentliches Training (📅 KALENDER → Tag antippen → 🎉 FANS).', 'fans');
        }
    }
}

function markFanEventHeld() {
    const f = ensureFans();
    f.lastEventTick = GameState.meta.tick || 0;
    f.warnedNoEvents = false;
}

// Wirkung der Fan-Stimmung
function getFanOccupancyBonus() { return (getFanMood() - 70) * 0.003; }      // ±9 % Auslastung
function getFanMerchMult() { return 0.85 + getFanMood() * 0.0025; }          // 0,85 … 1,10
function getFanHomeBonus() { return (getFanMood() - 70) * 0.004; }           // ±0,12 Heimstärke

// ==========================================
// 4. MITARBEITER (Koch, Zeugwart, Fan-Beauftragter, Psychologe)
// ==========================================
const EMPLOYEE_EVENTS = {
    cook: {
        good: [['🥗', 'Neuer Ernährungsplan', 'Der Mannschaftskoch {n} hat einen neuen Ernährungsplan eingeführt. Die Spieler fühlen sich fitter.', 3]],
        bad: [['🤢', 'Magenverstimmung im Team', 'Nach dem Mittagessen von Koch {n} klagen mehrere Spieler über Bauchschmerzen.', -3, true]]
    },
    kitman: {
        good: [['👕', 'Perfekte Organisation', 'Zeugwart {n} hat für neue Trainingsausrüstung gesorgt – alles läuft wie am Schnürchen.', 2]],
        bad: [['🧦', 'Trikots vergessen!', 'Zeugwart {n} hat beim Auswärtsspiel die Ersatztrikots vergessen – peinlich und ärgerlich für die Mannschaft.', -2]]
    },
    fanrep: {
        good: [['📣', 'Gelungene Fan-Aktion', 'Fan-Beauftragter {n} hat eine Choreo-Aktion mit den Ultras organisiert.', 0, false, 3]],
        bad: [['📢', 'Ärger mit der Fanszene', 'Fan-Beauftragter {n} hat sich mit dem Fanclub-Dachverband überworfen.', 0, false, -3]]
    },
    psych: {
        good: [['🧠', 'Mentaltraining zeigt Wirkung', 'Sportpsychologe {n} hat mit den unzufriedenen Spielern gearbeitet.', 0, false, 0, true]],
        bad: [['😶', 'Psychologe kommt nicht an', 'Die Spieler nehmen die Sitzungen bei {n} nicht ernst.', -1]]
    }
};

function processEmployeeEvents() {
    const squad = getClubPlayers();
    Object.keys(EMPLOYEE_EVENTS).forEach(role => {
        const emp = GameState.staff && GameState.staff[role];
        if (!emp || Math.random() > 0.09) return;
        const good = Math.random() < (emp.quality / 5.5);
        const list = EMPLOYEE_EVENTS[role][good ? 'good' : 'bad'];
        const [icon, title, text, mot, sick, fan, psychBoost] = list[Math.floor(Math.random() * list.length)];
        if (mot) squad.forEach(p => adjustPlayerMotivation(p, mot));
        let extra = '';
        if (sick) {
            const pool = squad.filter(p => !isPlayerUnavailable(p));
            if (pool.length > 0 && Math.random() < 0.5) {
                const p = pool[Math.floor(Math.random() * pool.length)];
                p.injuredMatches = 1;
                p.injuryReason = 'Magen-Darm-Infekt';
                removePlayerFromMatchSquad(p.id);
                extra = ` ${p.name} fällt für ein Spiel aus.`;
            }
        }
        if (fan) changeFanMood(fan, title);
        if (psychBoost) {
            const low = squad.filter(p => (p.motivation || 78) < 65);
            low.forEach(p => adjustPlayerMotivation(p, 6));
            extra = low.length ? ` ${low.length} Spieler mit schwacher Motivation (+6%).` : ' Aktuell gibt es keine unzufriedenen Spieler.';
        }
        addInbox(icon, `${STAFF_ROLES[role].title}: ${title}`, `${text.replace('{n}', emp.name)}${extra}${mot ? ` (Motivation Kader ${mot > 0 ? '+' : ''}${mot}%)` : ''}${fan ? ` (Fan-Stimmung ${fan > 0 ? '+' : ''}${fan})` : ''}`, 'staff');
    });
    // Passive Wirkung: guter Koch hebt leicht die Grundstimmung
    const cookQ = getStaffQuality('cook');
    if (cookQ >= 4) squad.forEach(p => adjustPlayerMotivation(p, 0.5));
}

// ==========================================
// 5. FAN-TERMINE WÄHREND DER SAISON
// ==========================================
const SEASON_FAN_EVENTS = [
    { id: 'signing', icon: '✍️', title: 'Autogrammstunde in der Innenstadt', when: 'next', cost: 25000, revenue: 40000, fan: 4, mot: 2, cooldown: 4, desc: 'Nach dem nächsten Ligaspiel. +4 Fan-Stimmung, Fanartikel-Verkauf vor Ort.' },
    { id: 'fanclub', icon: '🚌', title: 'Mannschaft besucht Fanclubs', when: 'next', cost: 15000, revenue: 0, fan: 5, mot: 3, cooldown: 5, desc: 'Nach dem nächsten Ligaspiel. Die Spieler besuchen Fanclubs in der Region.' },
    { id: 'opentraining', icon: '👀', title: 'Öffentliches Training mit Fan-Fest', when: 'next', cost: 40000, revenue: 30000, fan: 6, mot: 1, cooldown: 6, desc: 'Nach dem nächsten Ligaspiel. Training vor Publikum mit Bratwurst & Hüpfburg.' },
    { id: 'xmas', icon: '🎄', title: 'Weihnachtsfeier mit Fans', when: 'winter', cost: 120000, revenue: 60000, fan: 8, mot: 6, windowBefore: 4, desc: 'Findet zu Beginn der Winterpause statt. Buchbar ab 4 Spieltagen vor der Winterpause.' },
    { id: 'seasonparty', icon: '🏆', title: 'Meisterschafts- & Saisonabschlussfeier', when: 'end', cost: 250000, revenue: 150000, fan: 6, mot: 5, windowBefore: 4, desc: 'Findet nach dem letzten Spieltag statt (bei Titel/Aufstieg als große Meisterfeier). Buchbar ab 4 Spieltagen vor Saisonende.' }
];

function ensureSeasonEvents() {
    if (!GameState.seasonEvents || GameState.seasonEvents.season !== GameState.meta.season) {
        GameState.seasonEvents = { season: GameState.meta.season, booked: [], last: {} };
    }
    return GameState.seasonEvents;
}

// Kann der Termin aktuell gebucht werden? -> { ok, reason }
function canBookSeasonEvent(ev) {
    const se = ensureSeasonEvents();
    const club = GameState.clubs[GameState.activeClubId];
    if (GameState.meta.phase !== 'season') return { ok: false, reason: 'Nur während der laufenden Saison' };
    const lid = club.leagueId;
    const md = GameState.meta.matchday;
    const total = getLeagueTotalMatchdays(lid);
    if (se.booked.some(b => b.evId === ev.id && b.status === 'booked')) return { ok: false, reason: 'Bereits gebucht' };
    if (club.budget < ev.cost) return { ok: false, reason: 'Budget reicht nicht' };
    if (ev.when === 'next') {
        if (md > total) return { ok: false, reason: 'Saison beendet' };
        const last = se.last[ev.id];
        if (typeof last === 'number' && md - last < ev.cooldown) return { ok: false, reason: `Wieder ab Spieltag ${last + ev.cooldown}` };
        return { ok: true };
    }
    if (ev.when === 'winter') {
        if (se.booked.some(b => b.evId === ev.id)) return { ok: false, reason: 'Diese Saison schon gebucht' };
        const half = getFirstHalfLastMatchday(lid);
        if (md > half) return { ok: false, reason: 'Winterpause vorbei' };
        if (md < half - ev.windowBefore + 1) return { ok: false, reason: `Buchbar ab Spieltag ${half - ev.windowBefore + 1}` };
        return { ok: true };
    }
    if (ev.when === 'end') {
        if (se.booked.some(b => b.evId === ev.id)) return { ok: false, reason: 'Diese Saison schon gebucht' };
        if (md < total - ev.windowBefore + 1) return { ok: false, reason: `Buchbar ab Spieltag ${total - ev.windowBefore + 1}` };
        return { ok: true };
    }
    return { ok: false, reason: '' };
}

function bookSeasonFanEvent(evId) {
    const ev = SEASON_FAN_EVENTS.find(e => e.id === evId);
    if (!ev) return;
    const chk = canBookSeasonEvent(ev);
    if (!chk.ok) { alert(chk.reason); return; }
    const se = ensureSeasonEvents();
    bookMoney('preseason', -ev.cost);
    se.booked.push({ evId: ev.id, status: 'booked', bookedMd: GameState.meta.matchday });
    se.last[ev.id] = GameState.meta.matchday;
    setStatus(`🎉 Gebucht: ${ev.title}`);
    saveGame();
}

function cancelSeasonFanEvent(evId) {
    const se = ensureSeasonEvents();
    const b = se.booked.find(x => x.evId === evId && x.status === 'booked');
    const ev = SEASON_FAN_EVENTS.find(e => e.id === evId);
    if (!b || !ev) return;
    bookMoney('preseason', ev.cost);
    se.booked = se.booked.filter(x => x !== b);
    delete se.last[evId];
    saveGame();
}

// Gebuchte Termine durchführen: trigger = 'md' | 'winter' | 'end'
function runSeasonFanEvents(trigger, extraCtx = {}) {
    const se = ensureSeasonEvents();
    const squad = getClubPlayers();
    se.booked.filter(b => b.status === 'booked').forEach(b => {
        const ev = SEASON_FAN_EVENTS.find(e => e.id === b.evId);
        if (!ev) return;
        const due = (trigger === 'md' && ev.when === 'next') || (trigger === 'winter' && ev.when === 'winter') || (trigger === 'end' && ev.when === 'end');
        if (!due) return;
        let fan = ev.fan;
        let mot = ev.mot;
        let title = ev.title;
        if (ev.id === 'seasonparty' && extraCtx.title) {
            fan += 10; mot += 5;
            title = `🏆 Meisterfeier: ${extraCtx.title}`;
        }
        squad.forEach(p => adjustPlayerMotivation(p, mot));
        changeFanMood(fan, ev.title);
        if (ev.revenue) bookMoney('preseason', ev.revenue);
        markFanEventHeld();
        b.status = 'done';
        addInbox(ev.icon, `${title} war ein Erfolg`, `${ev.title}: Die Fans und die Mannschaft hatten einen tollen Tag. Fan-Stimmung +${fan}, Motivation +${mot}%${ev.revenue ? `, Einnahmen +${formatMoneyShort(ev.revenue)}` : ''}.`, 'fans');
    });
}

function buildSeasonFanEventsHtml() {
    if (GameState.meta.phase !== 'season') return '';
    const se = ensureSeasonEvents();
    const rows = SEASON_FAN_EVENTS.map(ev => {
        const booked = se.booked.find(b => b.evId === ev.id && b.status === 'booked');
        const done = se.booked.filter(b => b.evId === ev.id && b.status === 'done').length;
        const chk = canBookSeasonEvent(ev);
        let action;
        if (booked) action = `<button type="button" class="mini-action-btn sell btn-cancel-fanev" data-ev="${ev.id}" data-ng-style="ng-45e7b992a0">✕ STORNO</button>`;
        else action = `<button type="button" class="mini-action-btn btn-book-fanev" data-ev="${ev.id}" data-ng-style="ng-45e7b992a0" ${chk.ok ? '' : 'disabled'}>BUCHEN</button>`;
        return `
            <div class="fanev-row ${booked ? 'booked' : ''}">
                <div data-ng-style="ng-725297c13d">
                    <strong>${ev.icon} ${ev.title}</strong> <span data-ng-style="ng-5fcc5996cb">(${formatMoneyShort(ev.cost)})</span><br>
                    <span data-ng-style="ng-1c4d84f36a">${ev.desc}</span><br>
                    <span style="font-size:var(--caption); color:${booked ? 'var(--ic-green)' : 'var(--bad)'}; font-weight:bold;">${booked ? '✅ Gebucht' : (chk.ok ? '' : chk.reason)}${done ? ` • diese Saison ${done}× durchgeführt` : ''}</span>
                </div>
                ${action}
            </div>`;
    }).join('');
    return `
        <div class="bmh-box" data-ng-style="ng-44cd1236df">
            <h3 data-ng-style="ng-6cd8392614">🎉 FAN-TERMINE WÄHREND DER SAISON</h3>
            <p data-ng-style="ng-5bf6b7c51e">Fan-Stimmung: <strong>${getFanMoodInfo().icon} ${Math.round(getFanMood())}% (${getFanMoodInfo().label})</strong>. Regelmäßige Aktionen halten die Fans bei Laune.</p>
            ${rows}
        </div>`;
}

function bindSeasonFanEvents(rerender) {
    document.querySelectorAll('.btn-book-fanev').forEach(btn => {
        btn.addEventListener('click', (e) => { bookSeasonFanEvent(e.currentTarget.dataset.ev); renderHeader(); rerender(); });
    });
    document.querySelectorAll('.btn-cancel-fanev').forEach(btn => {
        btn.addEventListener('click', (e) => { cancelSeasonFanEvent(e.currentTarget.dataset.ev); renderHeader(); rerender(); });
    });
}

// ==========================================
// 6. ZEITUNG: TOP-TRANSFERS
// ==========================================
const NEWSPAPER_NAMES = { DE: 'SPORT-KURIER', AT: 'SPORT-KURIER ÖSTERREICH', CH: 'SPORT-KURIER SCHWEIZ', EN: 'THE FOOTBALL TIMES', ES: 'DIARIO DEL GOL', IT: 'GAZZETTA DEL PALLONE', FR: 'LE JOURNAL DU FOOT', PT: 'JORNAL DA BOLA', NL: 'VOETBAL DAGBLAD', TR: 'FUTBOL GAZETESI' };
const TOP_TRANSFER_FEE = 50000000;
const OWN_TRANSFER_NEWS_FEE = 15000000;

function getLeagueTransferRecord(leagueId) {
    if (!GameState.transferRecords) GameState.transferRecords = {};
    return GameState.transferRecords[leagueId] || 0;
}

// Wird bei jedem Transfer mit Ablöse aufgerufen
function checkNewspaperTransfer(entry) {
    if (!entry || !entry.fee) return;
    if (!GameState.transferRecords) GameState.transferRecords = {};
    const uid = GameState.activeClubId;
    const buyerLeague = GameState.clubs[entry.toId]?.leagueId;
    const prevRecord = buyerLeague ? getLeagueTransferRecord(buyerLeague) : 0;
    const isRecord = buyerLeague && entry.fee > prevRecord && prevRecord > 0 && entry.fee >= 8000000;
    if (buyerLeague && entry.fee > prevRecord) GameState.transferRecords[buyerLeague] = entry.fee;
    const own = entry.toId === uid || entry.fromId === uid;
    const isTop = entry.fee >= TOP_TRANSFER_FEE;
    const isOwnBig = own && entry.fee >= OWN_TRANSFER_NEWS_FEE;
    if (!isTop && !isRecord && !isOwnBig) return;

    const userCountry = getLeagueCountry(GameState.clubs[uid]?.leagueId);
    const paper = NEWSPAPER_NAMES[userCountry] || 'SPORT-KURIER';
    const feeTxt = formatMoneyShort(entry.fee).replace(' Mio', ' Millionen €');
    let kicker = 'TRANSFER-HAMMER';
    let headline = `${entry.name} wechselt für ${feeTxt} zu ${entry.to}!`;
    if (entry.fee >= 100000000) kicker = 'JAHRHUNDERT-TRANSFER';
    else if (isRecord) kicker = `NEUER REKORD IN DER ${(GameState.leagues[buyerLeague]?.name || 'LIGA').toUpperCase()}`;
    else if (isTop) kicker = 'MEGA-DEAL';
    if (entry.toId === uid) { kicker = isRecord ? kicker : `${entry.to.toUpperCase()} SCHLÄGT ZU`; headline = `${entry.to} holt ${entry.name} für ${feeTxt}!`; }
    if (entry.fromId === uid) { kicker = isRecord ? kicker : 'ABSCHIED'; headline = `${entry.name} verlässt ${entry.from} – ${feeTxt} Ablöse!`; }
    const quotes = [
        `„Ein Traum geht in Erfüllung. Ich will hier Titel gewinnen“, sagte ${entry.name} bei seiner Vorstellung.`,
        `„Wir haben lange um ihn gekämpft“, erklärte der Sportdirektor von ${entry.to}.`,
        `Experten halten die Summe für ${entry.fee >= 80000000 ? 'überzogen – der Markt sei verrückt geworden' : 'angemessen für einen Spieler seiner Klasse'}.`,
        `Bei ${entry.from} herrscht Wehmut: „Er hat hier großartige Spuren hinterlassen.“`
    ];
    const body = `${entry.name} (${entry.age} J., ${entry.pos}, Stärke ${Number(entry.rating).toFixed(1)}) wechselt von ${entry.from} zu ${entry.to}. Die Ablöse beträgt ${feeTxt}${isRecord && prevRecord ? ` – der bisherige Rekord lag bei ${formatMoneyShort(prevRecord)}` : ''}.`;
    addInbox('🗞️', `${paper}: ${kicker}`, `${headline}\n${body}`, 'newspaper', null, {
        type: 'newspaper',
        paper, kicker, headline, body,
        quote: quotes[Math.floor(Math.random() * quotes.length)],
        price: '1,50 €'
    });
}

function buildNewspaperHtml(a, date) {
    return `
        <div class="newspaper">
            <div class="np-masthead">
                <span class="np-date">${date ? formatGameDate(date, true) : ''}</span>
                <span class="np-name">${a.paper}</span>
                <span class="np-price">${a.price}</span>
            </div>
            <div class="np-kicker">${a.kicker}!</div>
            <div class="np-headline">${a.headline}</div>
            <div class="np-body">${a.body}</div>
            <div class="np-quote">${a.quote}</div>
        </div>`;
}

// Neueste ungelesene Zeitungsmeldung (fürs Büro)
function getLatestUnreadNewspaper() {
    return (GameState.inbox || []).find(m => !m.read && m.action && m.action.type === 'newspaper') || null;
}

// ==========================================
// 7. INITIALISIERUNG
// ==========================================
// v1.49: persönliche Gespräche, begrenzt je Spieler und je Verein.
const PLAYER_TALK_COOLDOWN=4;
const PLAYER_TALK_WINDOW=4;
const PLAYER_TALK_LIMIT=3;
function getPlayerTalkHistory(){
    const c=ensureChronicle();
    if(!Array.isArray(c.playerTalks))c.playerTalks=[];
    return c.playerTalks;
}
function playerTalkStatus(p){
    if(!p||p.clubId!==GameState.activeClubId||p.pendingMove)return {ok:false,reason:'Spieler nicht verfügbar.'};
    if(typeof liveMatchState!=='undefined'&&liveMatchState||GameState.natCtx)return {ok:false,reason:'Während eines Spiels nicht möglich.'};
    const tick=Number(GameState.meta.tick)||0;
    const history=getPlayerTalkHistory(),recent=history.filter(e=>e.tick>tick-PLAYER_TALK_WINDOW&&e.tick<=tick);
    const last=history.find(e=>e.pid===p.id&&e.tick<=tick);
    if(last&&tick-last.tick<PLAYER_TALK_COOLDOWN)return {ok:false,reason:'Nächstes Gespräch in '+(PLAYER_TALK_COOLDOWN-(tick-last.tick))+' Runden.',last};
    if(recent.length>=PLAYER_TALK_LIMIT)return {ok:false,reason:'Gesprächsbudget ausgeschöpft (3 in 4 Runden).',last};
    return {ok:true,left:PLAYER_TALK_LIMIT-recent.length,last};
}
function getPlayerTalkChoices(p){
    const t=getMotivationTarget(p),trait=getPlayerTrait(p),unhappy=t.gap < -0.12&&!isPlayerUnavailable(p);
    const current=currentMotivationFloat(p);
    return [
        {key:'listen',label:'Zuhören & unterstützen',delta:current<65?3:1,text:current<65?'Danke, dass du meine Situation ernst nimmst.':'Gut, dass wir im Austausch bleiben.'},
        {key:'praise',label:'Leistung anerkennen',delta:(t.ema>=t.expected-0.1&&current>=60)?3:-1,text:(t.ema>=t.expected-0.1&&current>=60)?'Das Lob motiviert mich.':'Ich brauche eher eine ehrliche Perspektive als Lob.'},
        {key:'role',label:'Rolle ehrlich besprechen',delta:unhappy?(trait==='pro'||trait==='loyal'?1:-2):2,text:unhappy?'Ich verstehe deine Sicht, will aber mehr spielen.':'Ich weiß, woran ich bin. Das hilft mir.'}
    ];
}
function resolvePlayerTalk(pid,key){
    const p=getClubPlayers().find(x=>x.id===pid);
    const status=playerTalkStatus(p);
    if(!status.ok)return {ok:false,reason:status.reason};
    const choice=getPlayerTalkChoices(p).find(x=>x.key===key);
    if(!choice)return {ok:false,reason:'Ungültiges Gespräch.'};
    const before=currentMotivationFloat(p);
    adjustPlayerMotivation(p,choice.delta);
    const result={pid,key,tick:Number(GameState.meta.tick)||0,date:GameState.meta.currentDate||null,
        delta:Math.round((currentMotivationFloat(p)-before)*100)/100,text:choice.text};
    const history=getPlayerTalkHistory();history.unshift(result);if(history.length>80)history.length=80;
    // Keine erfundenen Einsatzversprechen und kein sofortiges Löschen von Wechselwünschen.
    return {ok:true,...result};
}
function buildPlayerTalkHtml(p){
    const st=playerTalkStatus(p),last=st.last;
    return `<div class="pc-trait"><strong>💬 PERSÖNLICHES GESPRÄCH</strong>
    ${last?`<p data-ng-style="ng-5fcc5996cb">Letztes Gespräch: ${escHtml(last.text)} (${last.delta>0?'+':''}${last.delta} Motivation)</p>`:''}
    ${st.ok?`<p data-ng-style="ng-5fcc5996cb">Noch ${st.left} Gespräche in diesem Zeitraum. Keine Einsatzgarantie.</p><div data-ng-style="ng-2430c7f848">${getPlayerTalkChoices(p).map(c=>`<button type="button" class="bmh-btn small-btn btn-player-talk" data-choice="${c.key}">${escHtml(c.label)}</button>`).join('')}</div>`:`<p data-ng-style="ng-5fcc5996cb">${escHtml(st.reason)}</p>`}</div>`;
}
function bindPlayerTalk(viewport,p,rerender){
    viewport.querySelectorAll('.btn-player-talk').forEach(b=>b.addEventListener('click',()=>{
        const res=resolvePlayerTalk(p.id,b.dataset.choice);
        if(!res.ok){setStatus(res.reason);rerender();return;}
        saveGame();setStatus('💬 '+p.name+': '+res.text);rerender();
    }));
}

// v1.49: Kabinenklima und Hierarchie ergänzen den bestehenden Kapitän.
function getDressingRoomHierarchy(squad=getClubPlayers()) {
    const cap=GameState.captain?.captainId,vice=GameState.captain?.viceId;
    const eligible=squad.filter(p=>!p.pendingMove);
    const ranked=eligible.slice().sort((a,b)=>captainCandidateScore(b)-captainCandidateScore(a)||String(a.id).localeCompare(String(b.id)));
    const lead=ranked.filter(p=>!p.loanFrom);
    const leaders=[...new Set([cap,vice,...lead.map(p=>p.id)])].filter(id=>eligible.some(p=>p.id===id)).slice(0,Math.min(3,eligible.length));
    return eligible.map(p=>({p,role:p.id===cap?'captain':p.id===vice?'vice':leaders.includes(p.id)?'leader':(p.age||25)<=21?'talent':(p.age||25)>=29?'veteran':'member',influence:leaders.includes(p.id)?3:1}));
}
function getDressingRoomClimate(squad=getClubPlayers()){
    const hierarchy=getDressingRoomHierarchy(squad);
    const total=hierarchy.reduce((s,x)=>s+x.influence,0);
    const mood=total?hierarchy.reduce((s,x)=>s+currentMotivationFloat(x.p)*x.influence,0)/total:78;
    const unrest=hierarchy.filter(x=>x.p.wantsOut||(x.p.unhappyWeeks||0)>=3&&currentMotivationFloat(x.p)<55);
    const score=Math.round(Math.max(0,Math.min(100,mood-Math.min(12,unrest.reduce((s,x)=>s+x.influence*2,0)))));
    return {score,hierarchy,unrest,leaders:hierarchy.filter(x=>x.influence===3)};
}
function getDressingRoomTargetFactor(climate){
    return Math.max(-3,Math.min(2,Math.round((climate.score-70)/12)));
}
function buildDressingRoomHtml(){
    const d=getDressingRoomClimate(),names={captain:'Kapitän',vice:'Vizekapitän',leader:'Führungskreis',talent:'Talent',veteran:'Routinier',member:'Mannschaft'};
    return `<div class="bmh-box" data-ng-style="ng-44cd1236df"><h3 data-ng-style="ng-5fcc5996cb">🤝 KABINENHIERARCHIE</h3>
    <p data-ng-style="ng-5fcc5996cb">Klima: <strong>${d.score}%</strong> • ${d.unrest.length} unzufriedene Spieler • Motivation-Zielwert ${getDressingRoomTargetFactor(d)>=0?'+':''}${getDressingRoomTargetFactor(d)}</p>
    <p data-ng-style="ng-5fcc5996cb">Der Führungskreis hat größeres Gewicht. Die bestehende Kapitänswahl bleibt unverändert.</p>
    ${d.hierarchy.slice().sort((a,b)=>b.influence-a.influence).map(x=>`<div class="fixture-row" data-ng-style="ng-7403818cb9"><span data-ng-style="ng-7623f05545">${escHtml(x.p.name)}</span><strong>${names[x.role]}</strong><span>${Math.round(currentMotivationFloat(x.p))}%${d.unrest.includes(x)?' ⚠️':''}</span></div>`).join('')}</div>`;
}

// v1.49: Vereinsprofil basiert auf der simulierten Saisonerwartung und der eigenen Historie.
function getClubIdentityProfile(){
    const club=GameState.clubs[GameState.activeClubId];
    if(!club)return null;
    const c=ensureChronicle();
    if(!c)return null;
    // In der Vorbereitung die offizielle Saisonerwartung nicht vorzeitig festschreiben.
    const existing=GameState.career?.expectation;
    const exp=existing?.season===GameState.meta.season&&existing.clubId===club.id?existing:
        GameState.meta.phase==='season'?ensureCareerSeasonExpectation():withClubIndex(()=>{
            const ranked=Object.values(GameState.clubs).filter(x=>x.leagueId===club.leagueId)
                .map(x=>({id:x.id,rating:getClubTop11Strength(x.id)}))
                .sort((a,b)=>b.rating-a.rating||String(a.id).localeCompare(String(b.id)));
            return {rank:Math.max(1,ranked.findIndex(x=>x.id===club.id)+1),size:ranked.length};
        });
    const tier=GameState.leagues[club.leagueId]?.tier||1;
    const rank=exp?.rank||1,size=Math.max(1,exp?.size||1),frac=rank/size;
    const key=frac<=.22?'ambition':frac>=.72?'survival':'stability';
    const squad=getClubPlayers(),homegrown=squad.filter(p=>p.isYouthProduct).length;
    const seasons=Array.isArray(c.seasons)?c.seasons.length:0;
    return {key,label:{ambition:'Spitzenanspruch',survival:'Klassenerhalt',stability:'Solide Entwicklung'}[key],rank,size,tier,homegrown,seasons,fanSensitivity:key==='ambition'?1.12:key==='survival'?.90:1};
}
function getIdentityFanReaction(delta,profile,derby=false){
    const multiplier=delta<0?(profile?.fanSensitivity||1):1;
    return delta*multiplier*(derby?1.12:1);
}
function getBoardMeetingState(){
    const c=ensureChronicle();
    if(!c.boardMeetings||typeof c.boardMeetings!=='object')c.boardMeetings={active:null,history:[],lastTick:null};
    const m=c.boardMeetings;
    if(!Array.isArray(m.history))m.history=[];
    return m;
}
function boardMeetingMatches(){
    const uid=GameState.activeClubId,club=GameState.clubs[uid];
    const out=[];
    for(const md of GameState.schedule?.[club?.leagueId]?.matchdays||[]){
        for(const m of md.matches||[]){
            if(m.homeId!==uid&&m.awayId!==uid)continue;
            if(!Number.isInteger(m.homeGoals)||!Number.isInteger(m.awayGoals)||m.homeGoals<0||m.awayGoals<0)continue;
            const key=String(md.matchday)+':'+m.homeId+':'+m.awayId;
            const h=m.homeId===uid,gf=h?m.homeGoals:m.awayGoals,ga=h?m.awayGoals:m.homeGoals;
            out.push({key,points:gf>ga?3:gf===ga?1:0});
        }
    }
    return out;
}
function getBoardMeetingOptions(){
    const identity=getClubIdentityProfile(),club=GameState.clubs[GameState.activeClubId];
    const target=identity?.key==='ambition'?6:identity?.key==='survival'?3:4;
    const floor=Math.min(club.budget||0,Math.max(0,Math.round((club.budget||0)*.75)));
    return [{key:'sport',target,label:'Sportlicher Kurs: '+target+' Punkte aus 3 neuen Ligaspielen'},
        {key:'finance',target:floor,label:'Finanzkurs: Kontostand nach 4 Runden mindestens '+formatMoneyShort(floor)},
        {key:'youth',target:180,label:'Nachwuchs fördern: 180 zusätzliche Saisonminuten für U21 im aktuellen Kader'}];
}
function startBoardMeeting(choice){
    if(GameState.natCtx||liveMatchState||GameState.meta.phase!=='season')return false;
    const m=getBoardMeetingState(),tick=Number(GameState.meta.tick)||0;
    if(m.active||m.lastTick!==null&&tick-m.lastTick<8)return false;
    const opt=getBoardMeetingOptions().find(o=>o.key===choice);
    if(!opt)return false;
    const youth=getClubPlayers().filter(p=>(p.age||25)<=21);
    if(choice==='youth'&&!youth.length)return false;
    m.active={choice,target:opt.target,label:opt.label,clubId:GameState.activeClubId,season:GameState.meta.season,tick,
        seen:boardMeetingMatches().map(x=>x.key),youth:youth.map(p=>({id:p.id,minutes:p.seasonMinutes||0}))};
    m.lastTick=tick;
    addInbox('🤝','Präsidium: Kurs vereinbart',opt.label+'. Nach vier Runden wird die Zusage überprüft; der sportliche Kurs benötigt drei neue Ligaspiele, spätestens nach acht Runden.','board');
    saveGame();return true;
}
function reviewBoardMeeting(){
    if(GameState.natCtx||!GameState.clubs[GameState.activeClubId])return null;
    const m=getBoardMeetingState(),a=m.active,tick=Number(GameState.meta.tick)||0;
    if(!a)return null;
    let value=null,success=null;
    if(a.clubId!==GameState.activeClubId||a.season!==GameState.meta.season){
        // Saisonwechsel: keine Bewertung mit zurückgesetzten Statistiken.
    }else{
        if(tick-a.tick<4)return null;
        if(a.choice==='sport'){
            const seen=new Set(a.seen),games=boardMeetingMatches().filter(x=>!seen.has(x.key));
            if(games.length<3&&tick-a.tick<8)return null;
            if(games.length>=3)value=games.slice(0,3).reduce((s,x)=>s+x.points,0);
        }else if(a.choice==='finance')value=GameState.clubs[a.clubId].budget||0;
        else if(a.choice==='youth'){
            const players=new Map(getClubPlayers().map(p=>[p.id,p]));
            value=a.youth.reduce((sum,y)=>sum+Math.max(0,(players.get(y.id)?.seasonMinutes??y.minutes)-y.minutes),0);
        }
        if(value!==null)success=value>=a.target;
    }
    const result={choice:a.choice,label:a.label,target:a.target,value,success,season:a.season,tick};
    m.active=null;m.history.unshift(result);m.history=m.history.slice(0,12);
    if(success!==null){
        changeBoardMood(success?3:-3,success?'Präsidiumszusage erfüllt':'Präsidiumszusage verfehlt');
        addInbox(success?'✅':'⚠️','Präsidium: Zwischenbilanz',a.label+'. Zusage '+(success?'erfüllt':'verfehlt')+'. Vertrauen '+(success?'+3':'−3')+'.','board');
    }else addInbox('📋','Präsidium: Zwischenbilanz',a.label+'. Nicht bewertbar, keine Änderung des Vertrauens.','board');
    if(success!==null){
        const club=GameState.clubs[a.clubId],headline='Zwischenbilanz bei '+club.name;
        const measured=a.choice==='finance'?formatMoneyShort(value):String(value)+(a.choice==='sport'?' Punkte':' Minuten');
        const target=a.choice==='finance'?formatMoneyShort(a.target):String(a.target)+(a.choice==='sport'?' Punkte':' Minuten');
        const body='Das Präsidium hat die vereinbarte Ausrichtung überprüft. Ziel: '+target+'. Erreicht: '+measured+'. Die Zusage wurde '+(success?'erfüllt':'verfehlt')+'.';
        addInbox('🗞️','Sportpresse: '+headline,body,'newspaper',null,{type:'newspaper',paper:NEWSPAPER_NAMES[getLeagueCountry(club.leagueId)]||'SPORT-KURIER',kicker:'VEREINSBILANZ',headline:careerEscape(headline),body:careerEscape(body),quote:'Bericht aus der simulierten Fußballwelt.',price:'1,50 €'});
    }
    return result;
}
function buildBoardMeetingHtml(){
    const p=getClubIdentityProfile(),m=getBoardMeetingState(),tick=Number(GameState.meta.tick)||0;
    const available=!m.active&&(m.lastTick===null||tick-m.lastTick>=8)&&GameState.meta.phase==='season'&&!GameState.natCtx;
    const last=m.history[0];
    return `<div class="bmh-box" data-ng-style="ng-44cd1236df"><h3 data-ng-style="ng-5fcc5996cb">🏛️ PRÄSIDIUM & VEREINSIDENTITÄT</h3>
    <p data-ng-style="ng-5fcc5996cb">Fan-Erwartung: <strong>${escHtml(p?.label||'–')}</strong> • Saisonerwartung Platz ${p?.rank||'–'}/${p?.size||'–'} • Eigengewächse: ${p?.homegrown||0} • dokumentierte Saisons: ${p?.seasons||0}</p>
    <p data-ng-style="ng-5fcc5996cb">Das Profil entsteht aus der Spielwelt; es behauptet keine echten historischen Vereinstraditionen. Derbys und hohe Ansprüche beeinflussen die Fanreaktion.</p>
    <p data-ng-style="ng-5fcc5996cb">${m.active?'Vereinbart: '+escHtml(m.active.label):available?'Lege einen überprüfbaren Kurs mit dem Präsidium fest.':'Keine neue Sitzung möglich – frühestens nach acht Runden in der Saison.'}</p>
    ${available?getBoardMeetingOptions().map(o=>`<button type="button" class="bmh-btn small-btn" data-ng-style="ng-5d0ee155b6" data-board-meeting="${o.key}" ${o.key==='youth'&&!getClubPlayers().some(p=>(p.age||25)<=21)?'disabled':''}>${escHtml(o.label)}</button>`).join(''):''}
    ${last?`<p data-ng-style="ng-5fcc5996cb">Letzte Bilanz: ${escHtml(last.label)} – ${last.success===null?'nicht bewertbar':last.success?'erfüllt':'verfehlt'}</p>`:''}</div>`;
}

function ensureLifeInitialized() {
    ensureFans();
    ensureSeasonEvents();
    if (!GameState.transferRecords) {
        GameState.transferRecords = {};
        (GameState.transferNews || []).forEach(t => {
            const lg = GameState.clubs[t.toId]?.leagueId;
            if (lg && t.fee > (GameState.transferRecords[lg] || 0)) GameState.transferRecords[lg] = t.fee;
        });
    }
}


// v1.44: Spieltagszeitung auf Basis tatsächlicher Ergebnisse der eigenen Liga.
// Nur ein Artikel je zuletzt abgeschlossenem Spieltag; keine erfundenen Transfermeldungen.
function publishLeagueWorldNews() {
    if (GameState.meta.phase !== 'season' || GameState.natCtx) return false;
    const uid = GameState.activeClubId;
    const club = GameState.clubs[uid];
    if (!club) return false;
    const lid = club.leagueId;
    const schedule = GameState.schedule?.[lid];
    const played = (schedule?.matchdays || []).filter(md=>md.played && Number.isInteger(md.matchday));
    if (!played.length) return false;
    const md = played.reduce((a,b)=>a.matchday>b.matchday?a:b);
    const key = GameState.meta.season+':'+lid+':'+md.matchday;
    if (GameState.meta.worldNewsLast === key) return false;
    const valid = (md.matches || []).filter(m=>m.homeId!==uid && m.awayId!==uid && GameState.clubs[m.homeId] && GameState.clubs[m.awayId] && Number.isInteger(m.homeGoals) && Number.isInteger(m.awayGoals) && m.homeGoals>=0 && m.awayGoals>=0);
    if (!valid.length) return false;
    const match = [...valid].sort((a,b)=>Math.abs(b.homeGoals-b.awayGoals)-Math.abs(a.homeGoals-a.awayGoals) || b.homeGoals+b.awayGoals-a.homeGoals-a.awayGoals)[0];
    const home = GameState.clubs[match.homeId].name, away = GameState.clubs[match.awayId].name;
    const table = computeLeagueStandings(lid);
    const leader = table[0] && GameState.clubs[table[0].clubId];
    const derby = isDerby(match.homeId,match.awayId);
    const paper = NEWSPAPER_NAMES[getLeagueCountry(lid)] || 'SPORT-KURIER';
    const headline = home+' '+match.homeGoals+':'+match.awayGoals+' '+away;
    const body = 'Am '+md.matchday+'. Spieltag der '+(GameState.leagues[lid]?.name || 'Liga')+' endete die Begegnung '+headline+'.'+(leader?' Aktuell führt '+leader.name+' die Tabelle an.':'');
    const kicker = derby?'DERBY-BERICHT':Math.abs(match.homeGoals-match.awayGoals)>=3?'KLARER SIEG':'LIGA-RUNDSCHAU';
    GameState.meta.worldNewsLast = key;
    addInbox('🗞️',paper+': '+kicker,body,'newspaper',null,{type:'newspaper',paper:careerEscape(paper),kicker,headline:careerEscape(headline),body:careerEscape(body),quote:'Ergebnisse aus deiner laufenden Spielwelt.',price:'1,50 €'});
    return true;
}


// Rumours are clearly labelled as fictional speculation, not completed transfers.
function publishWorldRumour() {
    const gs=GameState, own=gs.clubs[gs.activeClubId];
    if (!own || gs.natCtx || gs.meta.phase!=='season') return false;
    const tick=Number(gs.meta.tick)||0;
    if (gs.meta.worldRumorLast===gs.meta.season+':'+Math.floor(tick/4)) return false;
    const market=gs.players.filter(p=>p.clubId!==own.id && gs.clubs[p.clubId] && p.aiListed && !p.pendingMove && !p.loanFrom);
    if (!market.length) return false;
    const p=market[hashSeed32(gs.meta.season+':'+tick+':rumour')%market.length];
    const from=gs.clubs[p.clubId];
    const buyers=withClubIndex(()=>Object.values(gs.clubs).filter(c=>c.id!==from.id && !c.reserve && c.budget>0 &&
        getLeagueCountry(c.leagueId)===getLeagueCountry(from.leagueId) && getClubPlayers(c.id).length<MAX_SQUAD_SIZE));
    if(!buyers.length)return false;
    const target=buyers[hashSeed32(p.id+':'+tick)%buyers.length];
    gs.meta.worldRumorLast=gs.meta.season+':'+Math.floor(tick/4);
    const headline='Gerücht: '+p.name+' bei '+target.name+' im Gespräch';
    const body='Der Sport-Kurier spekuliert über einen möglichen Wechsel von '+from.name+'. Es gibt keine bestätigte Verhandlung oder Vereinbarung.';
    addInbox('🗞️','Transfergerücht',headline+'\n'+body,'newspaper',null,{type:'newspaper',paper:NEWSPAPER_NAMES[getLeagueCountry(own.leagueId)]||'SPORT-KURIER',kicker:'UNBESTÄTIGTES GERÜCHT',headline:careerEscape(headline),body:careerEscape(body),quote:'Spekulation – kein vollzogener Transfer.',price:'1,50 €'});
    return true;
}

// Small, deterministic locker-room events only when a clear trigger exists.
function processCareerTeamEvent() {
    const gs=GameState;
    if(gs.natCtx || gs.meta.phase!=='season')return false;
    const tick=Number(gs.meta.tick)||0, key=gs.meta.season+':'+Math.floor(tick/3);
    if(gs.meta.worldTeamLast===key)return false;
    const squad=getClubPlayers();
    const leader=squad.find(p=>hasTrait(p,'leader')&&(p.motivation??78)>=75);
    const unhappy=squad.filter(p=>p.id!==leader?.id && (p.unhappyWeeks||0)>=2 && (p.motivation??78)<55);
    if(!unhappy.length)return false;
    const c=ensureCareerInitialized();
    if(getActiveCareerTeamDecision())return false;
    gs.meta.worldTeamLast=key;
    if(leader && unhappy.length===1) {
        adjustPlayerMotivation(unhappy[0],2);
        addInbox('🤝','Führungsspieler vermittelt',leader.name+' hat mit einem unzufriedenen Mitspieler gesprochen. Der Betroffene gewinnt 2 Motivationspunkte.','mood');
    } else {
        c.worldDecision={clubId:gs.activeClubId,season:gs.meta.season,tick,players:unhappy.slice(0,3).map(p=>p.id)};
        addInbox('⚠️','Unruhe in der Kabine','Mehrere Reservisten oder ein unzufriedener Spieler suchen das Gespräch. Unter TRAINER → FUSSBALLWELT kannst du reagieren.','mood');
    }
    return true;
}


function publishCoachRumour() {
    const gs=GameState;
    if(gs.natCtx || gs.meta.phase!=='season' || !gs.clubs[gs.activeClubId])return false;
    const c=ensureCareerInitialized(), profile=careerProfile(c), mood=gs.board?.mood??70;
    const tick=Number(gs.meta.tick)||0, key=gs.meta.season+':'+Math.floor(tick/6);
    if(gs.meta.worldCoachRumorLast===key || (profile.rep<60 && mood>=30))return false;
    const own=gs.clubs[gs.activeClubId], name=gs.meta.managerName||'Der Trainer';
    let headline,body;
    if(mood<30){
        headline='Trainerfrage bei '+own.name;
        body='Die Medien spekulieren über die Zukunft von '+name+'. Das Präsidium hat keinen Trainerwechsel bestätigt.';
    }else{
        const target=withClubIndex(()=>getCareerMarketCandidates(profile,true))[0];
        if(!target)return false;
        headline=name+' im Gespräch bei '+target.name;
        body='Aufgrund der bisherigen sportlichen Bilanz wird über einen Vereinswechsel spekuliert. Ein konkretes Angebot ist nicht bestätigt.';
    }
    gs.meta.worldCoachRumorLast=key;
    addInbox('🗞️','Trainergerücht',headline+'\n'+body,'newspaper',null,{type:'newspaper',paper:NEWSPAPER_NAMES[getLeagueCountry(own.leagueId)]||'SPORT-KURIER',kicker:'UNBESTÄTIGTE SPEKULATION',headline:careerEscape(headline),body:careerEscape(body),quote:'Fiktiver Medienbericht aus der Spielwelt.',price:'1,50 €'});
    return true;
}

function getActiveCareerTeamDecision() {
    const d=GameState.career?.worldDecision;
    if(!d || d.clubId!==GameState.activeClubId || d.season!==GameState.meta.season ||
        (GameState.meta.tick||0)-d.tick>3 || d.resolved || GameState.natCtx)return null;
    if(!Array.isArray(d.players))return null;
    const ids=new Set(d.players);
    const players=getClubPlayers().filter(p=>ids.has(p.id));
    return players.length?{...d,players}:null;
}
function resolveCareerTeamDecision(choice) {
    const d=getActiveCareerTeamDecision();
    if(!d || !['talk','discipline'].includes(choice))return false;
    GameState.career.worldDecision.resolved=choice;
    d.players.forEach(p=>adjustPlayerMotivation(p,choice==='talk'?4:-1));
    if(choice==='discipline'){
        getClubPlayers().filter(p=>!d.players.some(q=>q.id===p.id) && hasTrait(p,'pro')).slice(0,3).forEach(p=>adjustPlayerMotivation(p,2));
    }
    addInbox('🤝','Kabinenentscheidung',choice==='talk'?'Du hast Einzelgespräche geführt. Die betroffenen Spieler gewinnen 4 Motivationspunkte.':'Du forderst Leistung ein. Betroffene verlieren einen Motivationspunkt; bis zu drei Musterprofis gewinnen zwei.','mood');
    saveGame();
    return true;
}
function buildCareerWorldHtml() {
    const d=getActiveCareerTeamDecision();
    const news=(GameState.inbox||[]).filter(m=>m.action?.type==='newspaper').slice(0,8);
    const decision=d?'<div class="bmh-box"><h3>⚠️ KABINENENTSCHEIDUNG</h3><p>'+d.players.map(p=>careerEscape(p.name)).join(', ')+' möchten mehr Einsatzzeit.</p><p data-ng-style="ng-12e1c604e5">Einzelgespräche stärken die Motivation (+4). Eine klare Leistungsansage kann Musterprofis motivieren, belastet aber die Betroffenen (−1).</p><button class="bmh-btn" type="button" data-team-choice="talk">EINZELGESPRÄCHE</button> <button class="bmh-btn" type="button" data-team-choice="discipline">LEISTUNG EINFORDERN</button></div>':'<div class="bmh-box"><h3>KABINE</h3><p>Keine offene Mannschaftsentscheidung.</p></div>';
    return buildBoardMeetingHtml()+buildDressingRoomHtml()+decision+buildClubReputationHtml()+buildAiCoachWorldHtml()+'<div class="bmh-box"><h3>SPORTPRESSE</h3><p>Nachrichten und ausdrücklich gekennzeichnete Gerüchte aus deiner simulierten Fußballwelt.</p></div>'+
        (news.length?news.map(m=>'<div class="bmh-box">'+buildNewspaperHtml(m.action,m.date)+'</div>').join(''):'<div class="bmh-box">Noch keine Zeitungsberichte.</div>');
}
