// ==========================================
// FC MANAGER 27 - MODUL: KADER, JUGEND, VERTRÄGE & SPIELERKARTE
// ==========================================
// ==========================================
// MARKTWERT, TRANSFER & JUGEND LOGIK
// ==========================================
function getCurrentSeasonEndYear() {
    const parts = (GameState.meta.season || "2026/27").split("/");
    if (parts.length === 2) {
        return parseInt("20" + parts[1], 10) || 2027;
    }
    return 2027;
}

function ensureFreeAgentsInitialized() {
    if (GameState.meta.freeAgentsSeeded) return; // nur einmal pro Datenbank (sonst kehren Karriereenden zurück)
    GameState.meta.freeAgentsSeeded = true;
    const existingIds = new Set(GameState.players.map(p => p.id));
    let added = false;
    (GameState.referenceData?.FREE_AGENT_POOL || []).forEach(fa => {
        if (!existingIds.has(fa.id)) {
            GameState.players.push({
                ...fa,
                seasonApps: 0,
                seasonMinutes: 0,
                seasonGoals: 0,
                seasonCleanSheets: 0,
                motivation: 78,
                talent: 1,
                campDevBonus: 0
            });
            added = true;
        }
    });
    if (added) saveGame();
}

// Marktwert: steile Kurve (Top-Spieler sehr teuer, Zweitliga-Spieler 1–3 Mio)
function calculateMarketValue(player) {
    if (!player) return 0;
    const r = Math.max(0.0, Math.min(10.0, player.rating || 5.0));
    let base = Math.pow(r / 10, 9) * 150000000;
    const age = player.age || 25;
    if (age <= 20) base *= 1.30;
    else if (age <= 23) base *= 1.15;
    else if (age >= 34) base *= 0.40;
    else if (age >= 31) base *= 0.62;
    else if (age >= 28) base *= 0.85;
    if (base < 100000) base = 100000;
    if (base >= 10000000) return Math.round(base / 500000) * 500000;
    if (base >= 1000000) return Math.round(base / 100000) * 100000;
    return Math.round(base / 50000) * 50000;
}

function calculateTransferFee(player) {
    if (!player) return 0;
    if (!player.clubId || player.clubId === "free") return 0;
    const seasonEnd = getCurrentSeasonEndYear();
    let val = calculateMarketValue(player);
    if ((player.contractUntil || seasonEnd + 1) <= seasonEnd) {
        // Vertrag läuft zum Saisonende aus: Verein gibt ihn günstig ab (sonst geht er im Sommer ablösefrei)
        return Math.max(50000, Math.round((val * 0.4) / 50000) * 50000);
    }
    if (player.contractUntil === seasonEnd + 1) {
        val = Math.round((val * 0.75) / 50000) * 50000;
    }
    return val;
}

// Rohformel Gehalt (vor Kalibrierung)
function rawExpectedSalary(player) {
    const r = Math.max(0.0, Math.min(10.0, player.rating || 5.0));
    let sal = Math.pow(r / 10, 8.5) * 40000000;
    const age = player.age || 25;
    if (age >= 34) sal *= 0.72;
    else if (age >= 31) sal *= 0.86;
    return sal;
}

// Gehaltsniveau einmalig an der eingespielten Datenbank ausrichten (Median der echten Gehälter)
function ensureSalaryCalibration() {
    if (typeof GameState.meta.salaryCalib === 'number') return;
    const ratios = GameState.players
        .filter(p => p.clubId && p.clubId !== 'free' && (p.salary || 0) > 0 && !String(p.id).startsWith('gen_') && !String(p.id).startsWith('pro_'))
        .map(p => p.salary / Math.max(1, rawExpectedSalary(p)))
        .sort((a, b) => a - b);
    let calib = 1;
    if (ratios.length >= 5) calib = ratios[Math.floor(ratios.length / 2)];
    GameState.meta.salaryCalib = Math.max(0.3, Math.min(3, calib));
}

// Marktübliches Jahresgehalt
function calculateExpectedSalary(player) {
    const calib = typeof GameState.meta.salaryCalib === 'number' ? GameState.meta.salaryCalib : 1;
    let sal = rawExpectedSalary(player) * calib;
    if (sal < 120000) sal = 120000;
    if (sal >= 1000000) return Math.round(sal / 50000) * 50000;
    return Math.round(sal / 10000) * 10000;
}

// Ein einzelnes Nachwuchstalent für das eigene Camp erzeugen
function generateYouthTalent(usedNames = new Set(), intakeAge = null, position = null) {
    const club = GameState.clubs[GameState.activeClubId];
    const league = club ? GameState.leagues[club.leagueId] : null;
    const isTopTier = !league || (league.tier || 1) === 1;
    const country = club ? getLeagueCountry(club.leagueId) : 'DE';
    const positions = ["TW", "IV", "LV", "RV", "DM", "ZM", "OM", "LM", "RM", "LA", "RA", "ST"];
    let fullName = "";
    let guard = 0;
    do {
        fullName = randomPlayerName(country);
    } while (usedNames.has(fullName) && guard++ < 30);
    usedNames.add(fullName);
    const pos = position || positions[Math.floor(Math.random() * positions.length)];
    const age = intakeAge ?? (16 + Math.floor(Math.random() * 4));
    const minR = isTopTier ? 5.2 : 4.4;
    const maxR = isTopTier ? 6.8 : 5.9;
    const youthCoachBonus = getStaffQuality('youth') * 0.12;
    const nlz = typeof getNlzInfo === 'function' ? getNlzInfo() : { quality: 0, potBonus: 0 };     // v1.35: NLZ-Stufe
    const rating = parseFloat(Math.min(9.0, minR + Math.random() * (maxR - minR) + youthCoachBonus + nlz.quality).toFixed(1));
    const potY = parseFloat(Math.min(9.4, rating + 0.35 + Math.random() * Math.random() * 1.9 + (19 - age) * 0.2 + nlz.potBonus * 0.6 + getStaffQuality('youth') * 0.05).toFixed(1));
    const fee = Math.round(((rating - 4.0) * 220000 + 120000) / 25000) * 25000;
    const salary = Math.round(((rating - 4.0) * 90000 + 120000) / 10000) * 10000;
    const potential = potY >= (isTopTier ? 8.6 : 7.8) ? "Jahrhundert-Talent" : (potY >= (isTopTier ? 7.7 : 6.9) ? "Hohes Potenzial" : "Entwicklungsfähig");
    const sequence = (GameState.meta.youthProspectSequence || 0) + 1;
    GameState.meta.youthProspectSequence = sequence;
    return prepareYouthProspect({
        id: `yth27_${club.id}_${sequence}`,
        pos,
        name: fullName,
        age,
        rating,
        fee: Math.max(100000, fee),
        salary: Math.max(100000, salary),
        potential,
        pot: potY
    });
}

function ensureYouthPool(scout = false) {
    if (!GameState.activeClubId) return [];
    if (GameState.youthAcademy?.clubId !== GameState.activeClubId) {
        GameState.youthAcademy = { clubId: GameState.activeClubId, players: [] };
    }
    const academy = GameState.youthAcademy;
    if (!academy.rosterVersion) {
        academy.players = (academy.players || []).map(prepareYouthProspect);
        populateYouthRoster(Math.max(0, YOUTH_TEAM_MIN - academy.players.length));
        academy.rosterVersion = 1;
    }
    return scout ? populateYouthRoster(2) : [];
}

function populateYouthRoster(count, intakeAge = null) {
    const roster = GameState.youthAcademy.players;
    const used = new Set(roster.map(y => y.name));
    const added = [];
    const need = { TW: 2, DEF: 5, MID: 5, FWD: 4 };
    const positionByGroup = { TW: ['TW'], DEF: ['IV', 'LV', 'RV'], MID: ['DM', 'ZM', 'OM', 'LM', 'RM'], FWD: ['ST', 'LA', 'RA'] };
    while (added.length < count && roster.length < YOUTH_TEAM_MAX) {
        const group = Object.keys(need).find(g => roster.filter(y => POS_GROUP_OF[y.pos] === g).length < need[g]);
        const positions = positionByGroup[group];
        const player = generateYouthTalent(used, intakeAge, positions ? pickOne(positions) : null);
        roster.push(player);
        added.push(player);
    }
    roster.sort((a, b) => b.rating - a.rating);
    return added;
}

function addYouthTalentsToAcademy(count) {
    ensureYouthPool();
    return populateYouthRoster(count);
}

// ==========================================
// MODUL: VERTRÄGE (SPIELER & TRAINERSTAB) – VERHANDLUNG PER KLICK
// ==========================================
function salaryForStep(player, step) {
    const v = calculateExpectedSalary(player) * step;
    return v >= 1000000 ? Math.round(v / 50000) * 50000 : Math.round(v / 10000) * 10000;
}

function computePlayerReservation(player, kind) {
    let r = negoRandomReservation(0.95, 1.08) - getPressNegoBonus() + getDifficulty().nego;
    const mot = player.motivation || 78;
    const ref = calculateExpectedSalary(player);
    if (kind === 'contract') {
        if (mot >= 85) r -= 0.05;
        else if (mot < 55) r += 0.08;
        if (player.isYouthProduct) r -= 0.03;
        // Wer aktuell mehr verdient als marktüblich, will keine großen Einbußen
        if ((player.salary || 0) > ref) r += Math.min(0.15, ((player.salary / ref) - 1) * 0.5);
        if (hasTrait(player, 'loyal')) r -= 0.06;
        if ((player.talkPrepUntil || -1) >= (GameState.meta.tick || 0)) r -= 0.04;     // v1.22: vorbereitetes Vertragsgespräch (Termin)
    } else {
        const myAvg = getClubAverageRating(GameState.activeClubId);
        if (player.rating > myAvg + 0.8) r += 0.06;
        if (player.clubId === 'free') r -= 0.03;
        r += getTransferOutlook(player).adjustment; // v1.49: sportliche Perspektive und Bindung
        if ((player.talkPrepUntil || -1) >= (GameState.meta.tick || 0)) r -= 0.05;     // v1.29: Transfergespräch (Termin)
    }
    if (hasTrait(player, 'diva')) r += 0.05;
    return r;
}

// Score eines Angebots (1.0 = marktüblich). Ohne Zufall -> Tipps sind exakt reproduzierbar.
function playerOfferScore(player, salaryStep, years, bonus) {
    const ref = calculateExpectedSalary(player);
    let score = salaryStep + (bonus / Math.max(1, ref * years)) * 0.9;
    const age = player.age || 25;
    if (age >= 30) score += 0.03 * (years - 2);   // Ältere wollen Sicherheit
    if (age <= 22) score -= 0.01 * Math.max(0, years - 3);
    return score;
}

function buildPlayerNegoOptions(player, kind) {
    const n = activeNegotiation;
    const seasonEnd = getCurrentSeasonEndYear();
    const yearOpts = (kind === 'contract' ? [1, 2, 3, 4] : [2, 3, 4]).map(y => ({
        value: y,
        label: kind === 'contract' ? `+${y} J. (bis ${seasonEnd + y})` : `${y} Jahre (bis ${seasonEnd + y})`
    }));
    const salOpts = SALARY_STEPS.map(s => ({ value: s.value, label: `${formatMoneyShort(salaryForStep(player, s.value))} (${s.label})` }));
    const bonusOpts = [0, 250000, 750000, 1500000, 3000000].map(b => ({ value: b, label: b === 0 ? 'Kein Handgeld' : `${formatMoneyShort(b)} Handgeld` }));
    return `
        <div data-ui="show-grid cols-1fr-1fr gap-6">
            ${negoSelectHtml('nego-years', 'LAUFZEIT', yearOpts, n.sel.years ?? (kind === 'contract' ? 2 : 3))}
            ${negoSelectHtml('nego-salary', 'GEHALT / JAHR', salOpts, n.sel.salary ?? 1.0)}
        </div>
        <div data-ui="mt-6">${negoSelectHtml('nego-bonus', 'HANDGELD (SOFORT FÄLLIG)', bonusOpts, n.sel.bonus ?? 0)}</div>
    `;
}

function readPlayerNegoSelection() {
    return {
        years: parseInt(document.getElementById('nego-years').value, 10) || 2,
        salary: parseFloat(document.getElementById('nego-salary').value) || 1.0,
        bonus: parseInt(document.getElementById('nego-bonus').value, 10) || 0
    };
}

// Berater-Tipp: bezieht sich auf die AKTUELL gewählte Laufzeit + Handgeld und nennt die kleinste
// Gehaltsstufe, die wirklich reicht. Diese liegt immer über dem gerade abgelehnten Angebot.
function playerHintBuilder(player, sel) {
    return (res, mood) => {
        const step = findSufficientStep(SALARY_STEPS, v => playerOfferScore(player, v, sel.years, sel.bonus), res);
        if (mood === 'positive' || mood === 'skeptical') {
            if (step) return `Berater-Tipp: Bei ${sel.years} J. Laufzeit${sel.bonus > 0 ? ' und gleichem Handgeld' : ''} würden ${formatMoneyShort(salaryForStep(player, step.value))}/J. reichen.`;
            return 'Berater-Tipp: Mit dieser Laufzeit reicht selbst das Höchstgehalt nicht – biete Handgeld an oder ändere die Laufzeit.';
        }
        return step && step.value <= 1.15
            ? 'Das Angebot liegt weit unter seinen Vorstellungen – er erwartet mindestens ein marktübliches Gehalt.'
            : 'Das Angebot liegt weit unter seinen Vorstellungen!';
    };
}

// Zentrale Sperre für Vertragsverlängerungen (gilt für Liste, Spielerkarte und Abschluss)
// Rückgabe: Grund als Text oder '' (Verlängerung erlaubt)
function contractExtensionBlockReason(player) {
    if (!player) return 'Spieler nicht gefunden.';
    if (player.clubId !== GameState.activeClubId) return `${player.name} steht nicht bei deinem Verein unter Vertrag.`;
    if (player.loanFrom) return `${player.name} ist nur ausgeliehen – den Vertrag kann nur ${getAnyClubName(player.loanFrom)} verlängern. Für eine feste Verpflichtung die Kaufoption ziehen.`;
    if (player.pendingMove) return `${player.name} hat bereits einen Wechsel vereinbart.`;
    return '';
}

function renderContractsView(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    const squad = getClubPlayers();
    const seasonEnd = getCurrentSeasonEndYear();
    const totalAnnualSalary = getUserPayroll();
    const staffCost = getStaffAnnualCost();
    const totalLeagueMds = getLeagueTotalMatchdays(club.leagueId);
    const perMatchSalary = Math.round((totalAnnualSalary + staffCost) / Math.max(1, totalLeagueMds));
    const expiringPlayers = squad.filter(p => (p.contractUntil || seasonEnd) <= seasonEnd);

    let bodyHtml = "";
        if (UI.contractsSubTab === 'coach') UI.contractsSubTab = 'players';      // Trainervertrag liegt jetzt im Modul 🎓 TRAINER
    if (UI.contractsSubTab === 'staff') {
        bodyHtml = buildStaffTabHtml();
    } else {
        let filtered = [...squad];
        if (UI.contractFilter === 'EXPIRING') filtered = filtered.filter(p => (p.contractUntil || seasonEnd) <= seasonEnd);
        if (UI.contractFilter === 'TOP') filtered.sort((a, b) => (b.salary || 0) - (a.salary || 0));
        else filtered.sort((a, b) => (a.contractUntil - b.contractUntil) || (b.rating - a.rating));

        let negotiationHtml = "";
        if (activeNegotiation && activeNegotiation.kind === 'contract') {
            const player = squad.find(p => p.id === activeNegotiation.targetId);
            if (player) {
                negotiationHtml = buildNegotiationPanelHtml({
                    title: `✍️ VERLÄNGERUNG: ${player.name}`,
                    infoHtml: `<p>Pos: <strong>${player.pos}</strong> | Alter: <strong>${player.age}</strong> | Stärke: <strong>${player.rating.toFixed(1)}</strong> | ${getMotivationIcon(player.motivation)} <strong>${player.motivation || 78}%</strong></p>
                               <p>Aktuell: <strong>${formatMoneyShort(player.salary)}/J.</strong> bis <strong>${player.contractUntil}</strong> • Marktüblich: <strong>${formatMoneyShort(calculateExpectedSalary(player))}/J.</strong></p>`,
                    optionsHtml: buildPlayerNegoOptions(player, 'contract'),
                    successText: `${player.name} hat verlängert – bis ${player.contractUntil} für ${formatMoneyShort(player.salary)}/J.`,
                    abortText: `${player.name} hat die Gespräche abgebrochen. Ein neuer Anlauf ist frühestens in 3 Wochen/Spielen möglich.`
                });
            }
        }

        bodyHtml = `
            ${expiringPlayers.length > 0 ? `
                <div class="bmh-box" data-ui="bg-bad-bg p-7-8 text-caption">
                    <strong><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#warn"/></svg> Achtung:</strong> ${expiringPlayers.length} Spieler-Verträge laufen am Saisonende (${seasonEnd}) aus und können ablösefrei wechseln!
                </div>
            ` : ''}
            ${negotiationHtml}
            <div class="bmh-box" data-ui="p-6">
                <div data-ui="show-grid cols-repeat-3-1fr gap-4 mb-6">
                    <button type="button" class="sort-btn ${UI.contractFilter === 'ALL' ? 'active' : ''}" data-cfilter="ALL">ALLE (${squad.length})</button>
                    <button type="button" class="sort-btn ${UI.contractFilter === 'EXPIRING' ? 'active' : ''}" data-cfilter="EXPIRING">AUSLAUFEND (${expiringPlayers.length})</button>
                    <button type="button" class="sort-btn ${UI.contractFilter === 'TOP' ? 'active' : ''}" data-cfilter="TOP">TOP-GEHALT</button>
                </div>
                ${filtered.length === 0 ? '<p data-ui="text-caption">Keine Spieler in dieser Filteransicht.</p>' : `
                <div class="sheet-scroll"><table class="bmh-table">
                    <thead><tr><th data-ui="width-11pct">POS</th><th data-ui="width-33pct">SPIELER</th><th data-ui="width-11pct">STÄ</th><th data-ui="width-17pct">GEHALT</th><th data-ui="width-13pct">BIS</th><th data-ui="width-15pct">AKT.</th></tr></thead>
                    <tbody>
                        ${filtered.map(p => {
                            const yrsLeft = (p.contractUntil || seasonEnd) - seasonEnd;
                            let pillClass = "long";
                            if (yrsLeft <= 0) pillClass = "expiring";
                            else if (yrsLeft === 1) pillClass = "medium";
                            const blocked = isNegoBlocked('player:' + p.id);
                            const noExt = Boolean(contractExtensionBlockReason(p));
                            return `
                            <tr>
                                <td><strong>${p.pos}</strong></td>
                                <td title="${escAttr(p.name)} (${p.age} J.)">${natFlagHtml(p, 10)} <strong>${getAbbrevName(p.name)}</strong><br><span data-ui="text-caption fg-muted">${p.age} Jahre • ${getMotivationIcon(p.motivation)}${p.motivation || 78}%</span></td>
                                <td><strong>${p.rating.toFixed(1)}</strong></td>
                                <td>${formatMoneyShort(p.salary)}</td>
                                <td><span class="contract-pill ${pillClass}">'${String(p.contractUntil).slice(-2)}</span></td>
                                <td>${noExt ? `<span data-ui="text-caption" title="${escAttr(contractExtensionBlockReason(p))}">${p.loanFrom ? '🔁 LEIHE' : '–'}</span>` : `<button type="button" class="mini-action-btn btn-open-contract" data-pid="${p.id}" ${blocked ? 'disabled title="Gesprächssperre"' : ''}>${blocked ? '🔒' : 'VERL.'}</button>`}</td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table></div>`}
            </div>
        `;
    }

    viewport.innerHTML = `
        
        <div class="kpi-grid">
            <div class="kpi-card"><span class="kpi-label">GEHÄLTER SPIELER / STAB & TRAINER</span><span class="kpi-value">${formatMoneyShort(totalAnnualSalary)} / ${formatMoneyShort(staffCost)}</span></div>
            <div class="kpi-card"><span class="kpi-label">KOSTEN PRO LIGA-SPIELTAG</span><span class="kpi-value">${formatMoneyShort(perMatchSalary)}</span></div>
        </div>
                <div class="sub-tab-bar two-tabs">
            <button type="button" class="sub-tab-btn ${UI.contractsSubTab === 'players' ? 'active' : ''}" data-ctab="players">Spieler</button>
            <button type="button" class="sub-tab-btn ${UI.contractsSubTab === 'staff' ? 'active' : ''}" data-ctab="staff">Personal</button>
        </div>
        <p data-ui="text-caption fg-muted margin-4-0-8-0-alt">Dein eigener Vertrag steht unter Verein → Trainerkarriere.</p>
        ${bodyHtml}
    `;

    viewport.querySelectorAll('[data-ctab]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.contractsSubTab = e.currentTarget.dataset.ctab;
            activeNegotiation = null;
            renderContractsView(viewport);
        });
    });

        if (UI.contractsSubTab === 'staff') {
        bindStaffTabEvents(viewport);
        return;
    }

    viewport.querySelectorAll('[data-cfilter]').forEach(btn => {
        btn.addEventListener('click', (e) => { UI.contractFilter = e.currentTarget.dataset.cfilter; renderContractsView(viewport); });
    });
    viewport.querySelectorAll('.btn-open-contract').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const pid = e.currentTarget.dataset.pid;
            const player = squad.find(p => p.id === pid);
            if (!player) return;
            const why = contractExtensionBlockReason(player);
            if (why) { alert(why); return; }
            if (isNegoBlocked('player:' + pid)) {
                alert(`${player.name} ist nach den gescheiterten Gesprächen vorerst nicht gesprächsbereit.`);
                return;
            }
            negoStart({ kind: 'contract', voice: 'player', key: 'player:' + pid, targetId: pid, name: player.name, reservation: computePlayerReservation(player, 'contract') });
            renderContractsView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });

    if (activeNegotiation && activeNegotiation.kind === 'contract') {
        bindNegotiationPanel({
            onClose: () => renderContractsView(viewport),
            onSubmit: () => {
                const player = squad.find(p => p.id === activeNegotiation.targetId);
                if (!club || !player) return;
                const why = contractExtensionBlockReason(player);
                if (why) { alert(why); activeNegotiation = null; renderContractsView(viewport); return; }
                const sel = readPlayerNegoSelection();
                activeNegotiation.sel = sel;
                if (club.budget < sel.bonus) {
                    alert("Nicht genügend Budget für dieses Handgeld!");
                    return;
                }
                if (player.age >= 35 && sel.years > 2) {
                    alert(`${player.name} (${player.age} J.): "In meinem Alter unterschreibe ich maximal für 1 oder 2 Jahre!" (kein Versuch verbraucht)`);
                    return;
                }
                const newSalary = salaryForStep(player, sel.salary);
                const offerLabel = `${formatMoneyShort(newSalary)}/J., +${sel.years} J.${sel.bonus > 0 ? ', ' + formatMoneyShort(sel.bonus) + ' HG' : ''}`;
                const n = negoSubmit(playerOfferScore(player, sel.salary, sel.years, sel.bonus), offerLabel, playerHintBuilder(player, sel));
                const mood = n.log[n.log.length - 1].mood;
                if (n.status === 'accepted') {
                    bookMoney('transfersOut', -sel.bonus);
                    player.salary = newSalary;
                    player.contractUntil = seasonEnd + sel.years;
                    adjustPlayerMotivation(player, 6);
                    setStatus(`✍️ ${player.name} verlängert bis ${player.contractUntil} (${formatMoneyShort(newSalary)}/J.)!`);
                } else if (n.status === 'aborted') {
                    adjustPlayerMotivation(player, -6);
                    addInbox('🚪', `Vertragsgespräche mit ${player.name} gescheitert`, `${player.name} hat die Verhandlungen über eine Vertragsverlängerung abgebrochen und ist enttäuscht (-6% Motivation). Ein neuer Versuch ist frühestens in 3 Wochen/Spielen möglich.`, 'contract');
                } else if (mood === 'angry') {
                    adjustPlayerMotivation(player, -2);
                }
                saveGame();
                renderHeader();
                renderContractsView(viewport);
            }
        });
    }
}

// ==========================================
// MODUL: KADER, SORTIERUNG, TRANSFERMARKT & JUGEND
// ==========================================
function renderSquadAndMarketView(viewport) {
    ensurePlayerStatsInitialized();
    ensureFreeAgentsInitialized();
    ensureYouthPool(false);
    ensureValidSquadAssignment();

    const mySquad = getClubPlayers();

    let tabContentHtml = "";
    if (UI.squadSubTab === 'roster') {
        tabContentHtml = buildRosterTabHtml(mySquad);
    } else if (UI.squadSubTab === 'market' || UI.squadSubTab === 'deals') {
        tabContentHtml = UI.squadSubTab==='market' ? buildPlayerSearchNavigation() + buildTransferMarketTabHtml() : buildTransferMarketTabHtml();
    } else if (UI.squadSubTab === 'scout') {
        tabContentHtml = buildPlayerSearchNavigation() + buildScoutingTabHtml();
    } else {
        tabContentHtml = buildYouthCampTabHtml();
    }

    viewport.innerHTML = `

        ${tabContentHtml}
    `;

    viewport.querySelectorAll('[data-player-search-tab]').forEach(button=>button.onclick=()=>{
        switchToView('squad',{subTab:button.dataset.playerSearchTab});
    });
    if (UI.squadSubTab === 'roster') {
        bindRosterTabEvents(viewport);
    } else if (UI.squadSubTab === 'market' || UI.squadSubTab === 'deals') {
        bindTransferMarketEvents(viewport);
        if (UI.squadSubTab === 'deals') {
            bindTransferOfferButtons(viewport, () => renderSquadAndMarketView(viewport));
            viewport.querySelectorAll('.btn-club-bid').forEach(b => b.addEventListener('click', (e) => startBidForPlayer(e.currentTarget.dataset.pid, () => renderSquadAndMarketView(viewport))));
        }
    } else if (UI.squadSubTab === 'scout') {
        bindScoutingTab(viewport, () => renderSquadAndMarketView(viewport));
    } else {
        bindYouthCampEvents(viewport);
    }
}

function buildPlayerSearchNavigation() {
    return `<nav class="player-search-nav" aria-label="Spielersuche und Scouting">
        ${[['market','Spieler suchen'],['scout','Scouting']].map(([key,label])=>
            `<button type="button" class="sub-tab-btn ${UI.squadSubTab===key?'active':''}" aria-pressed="${UI.squadSubTab===key}" data-player-search-tab="${key}">${label}</button>`).join('')}
    <button type="button" class="sub-tab-btn" data-standard-view="deals">Verhandlungen</button></nav>`;
}

function classicPosition(pos) {
    const group = pos==='TW'?'keeper': ['IV','LV','RV'].includes(pos)?'defence':
        ['ST','LA','RA'].includes(pos)?'attack':'middle';
    return `<b class="position-label ${group}">${escHtml(pos)}</b>`;
}
function buildRosterTabHtml(mySquad) {
    const activeIds = new Set(GameState.tactics.lineup.filter(Boolean));
    const benchIds = new Set(getActiveBench().filter(Boolean));

    const sortedSquad = [...mySquad].sort((a, b) => {
        let cmp = 0;
        if (UI.rosterSortBy === 'pos') {
            cmp = (POS_ORDER[a.pos] || 99) - (POS_ORDER[b.pos] || 99);
            if (cmp === 0) cmp = b.rating - a.rating;
        } else if (UI.rosterSortBy === 'rating') {
            cmp = a.rating - b.rating;
        } else if (UI.rosterSortBy === 'salary') {
            cmp = a.salary - b.salary;
        } else if (UI.rosterSortBy === 'contract') {
            cmp = a.contractUntil - b.contractUntil;
        } else if (UI.rosterSortBy === 'nat') {
            // nach Ländername (A–Z), innerhalb eines Landes nach Stärke
            cmp = natName(getPlayerNat(a)).localeCompare(natName(getPlayerNat(b)), 'de');
            if (cmp === 0) return b.rating - a.rating;
        }
        return UI.rosterSortDir === 'asc' ? cmp : -cmp;
    });

    const arrow = (key) => {
        if (UI.rosterSortBy !== key) return "";
        return UI.rosterSortDir === 'asc' ? " ↑" : " ↓";
    };

    const cardPlayer = UI.playerCardId ? mySquad.find(p => p.id === UI.playerCardId) : null;
    const sellDialogHtml = cardPlayer ? buildPlayerCardHtml(cardPlayer) : (activeNegotiation && activeNegotiation.kind === 'sale' ? buildSaleNegotiationHtml() : '');

    const numbers = squadShirtNumbers(mySquad);
    const average = key => mySquad.length ? new Intl.NumberFormat('de-DE',{maximumFractionDigits:1})
        .format(mySquad.reduce((sum,p)=>sum+Number(p[key]),0)/mySquad.length) : '–';
    const value = mySquad.reduce((sum,p)=>sum+calculateMarketValue(p),0);
    const sort = (key,label) => `<button type="button" class="sort-btn ${UI.rosterSortBy===key?'active':''}" data-sort="${key}">${label}${arrow(key)}</button>`;
    return `
        ${sellDialogHtml}
        <div class="fcm-layout-grid ng-roster" data-layout-region="roster">
        <section class="fcm-layout-section" data-layout-section="sort" data-layout-label="Kadersuche und Sortierung">
            <dl class="ng-roster-summary">
                ${[['Kader',mySquad.length],['Ø-Alter',average('age')],['Ø-Stärke',average('rating')],['Teamwert',formatMoneyShort(value)]]
                    .map(([label,number])=>`<div><dt>${label}</dt><dd>${number}</dd></div>`).join('')}
            </dl>
            <header class="squad-console"><div class="ng-roster-filters">
                <label class="player-query">${navigationIcon('scout')}<input aria-label="Name" placeholder="Spielername" type="search" class="bmh-input" id="fresh-roster-query" value="${escAttr(UI.freshRosterQuery || '')}"></label>
                <label><select aria-label="Position" class="bmh-select" id="fresh-roster-group">
                    ${[['ALL','Alle Positionen'],['TW','Tor'],['DEF','Abwehr'],['MID','Mittelfeld'],['FWD','Angriff'],...Object.keys(MARKET_POS_LABELS)
                        .filter(pos=>pos!=='TW').map(pos=>[pos,MARKET_POS_LABELS[pos]])].map(([value,label])=>
                        `<option value="${value}" ${UI.freshRosterGroup===value?'selected':''}>${label}</option>`).join('')}
                </select></label>
            </div>
            <div class="ng-roster-tools">
                <p class="fresh-roster-count" role="status" id="fresh-roster-count"></p>
                <details><summary>Sortierung</summary><div class="sort-bar">
                    ${sort('pos','Position')}${sort('rating','Stärke')}${sort('salary','Gehalt')}${sort('contract','Vertrag')}${sort('nat','Land')}
                </div></details>
            </div></header>
        </section>
        <section class="fcm-layout-section ng-squad-sheet" data-layout-section="squad" data-layout-label="Kaderliste">
            <div class="ng-roster-zones">${navigationIcon('squad')}<span>Startelf <b>${activeIds.size}</b></span><span>Bank <b>${benchIds.size}</b></span>
                <span>Tribüne <b>${Math.max(0,mySquad.length-activeIds.size-benchIds.size)}</b></span></div>
            <div class="sheet-scroll"><table class="ng-roster-table">
                <thead><tr><th scope="col">Nr.</th><th scope="col">Spieler</th><th scope="col">Pos.</th>
                    <th scope="col">Alter</th><th scope="col">Stärke</th><th scope="col">Form</th><th scope="col">Fitness</th>
                    <th scope="col" class="ng-roster-wide">Gehalt</th><th scope="col" class="ng-roster-wide">Spiele/Tore</th>
                </tr></thead>
                <tbody>${sortedSquad.map(p => {
                    const status = isPlayerUnavailable(p) ? getUnavailableLabel(p) : activeIds.has(p.id) ? 'Startelf' : benchIds.has(p.id) ? 'Ersatzbank' : 'Tribüne';
                    const fitness = Math.round(getFitness(p));
                    const note = [status,p.loanFrom?'Leihe':'',p.transferListed?'Transferliste':'',
                        isPlayerCalledUp(p)?'Nationalteam':'',p.isYouthProduct?'Eigengewächs':''].filter(Boolean).join(' · ');
                    const position = [p.pos,...getSecondPositions(p)].join(' / ');
                    return `<tr class="roster-row" tabindex="0" data-fresh-name="${escAttr(p.name)}"
                        data-fresh-position="${escAttr(p.pos)}" data-pid="${escAttr(p.id)}">
                        <td><span class="ng-shirt-number">${numbers.get(p.id) ?? '–'}</span></td>
                        <td data-shirt="${numbers.get(p.id) ?? '–'} · "><strong>${escHtml(p.name)}</strong><small class="${isPlayerUnavailable(p)?'ng-unavailable':''}">${escHtml(note)}</small></td>
                        <td title="${escAttr(position)}">${classicPosition(p.pos)}</td><td>${p.age}</td>
                        <td><b class="ng-rating">${p.rating.toFixed(1)}</b></td>
                        <td class="form-cell">${getFormArrow(p)}</td>
                        <td><span class="fitness-meter">${fitness}%<progress max="100" value="${fitness}"></progress></span></td><td class="ng-roster-wide">${formatMoneyShort(p.salary)}</td>
                        <td class="ng-roster-wide">${p.seasonApps || 0}/${p.seasonGoals || 0}</td>
                    </tr>`;
                }).join('')}</tbody>
            </table></div>
            ${mySquad.length ? '' : '<p>Keine Spieler vorhanden.</p>'}
        </section></div>`;
}

function bindRosterTabEvents(viewport) {
    const query=viewport.querySelector('#fresh-roster-query');
    const group=viewport.querySelector('#fresh-roster-group');
    const rows=[...viewport.querySelectorAll('.roster-row')];
    function filterRoster() {
        UI.freshRosterQuery=query.value;
        UI.freshRosterGroup=group.value;
        const name=query.value.trim().toLocaleLowerCase('de');
        let shown=0;
        for (const row of rows) {
            row.hidden=!row.dataset.freshName.toLocaleLowerCase('de').includes(name) || !matchesPosGroup(row.dataset.freshPosition,group.value);
            shown+=Number(!row.hidden);
        }
        viewport.querySelector('#fresh-roster-count').textContent=`${shown} von ${rows.length} Spielern`;
    }
    query.addEventListener('input',filterRoster);
    group.addEventListener('change',filterRoster);
    filterRoster();

    document.querySelectorAll('.sort-btn[data-sort]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const key = e.currentTarget.dataset.sort;
            if (UI.rosterSortBy === key) {
                UI.rosterSortDir = UI.rosterSortDir === 'asc' ? 'desc' : 'asc';
            } else {
                UI.rosterSortBy = key;
                UI.rosterSortDir = (key === 'pos' || key === 'contract' || key === 'nat') ? 'asc' : 'desc';
            }
            renderSquadAndMarketView(viewport);
        });
    });

    rows.forEach(row => {
        row.addEventListener('keydown',event=>{
            if (event.target===row && ['Enter',' '].includes(event.key)) {event.preventDefault();row.click();}
        });
        row.addEventListener('click', () => {
            rememberNavigationPoint();
            UI.playerCardId = row.dataset.pid;
            activeNegotiation = null;
            renderSquadAndMarketView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    const cardPlayer = UI.playerCardId ? getClubPlayers().find(p => p.id === UI.playerCardId) : null;
    if (cardPlayer) bindPlayerCard(viewport, cardPlayer, () => renderSquadAndMarketView(viewport));
    if (!cardPlayer && activeNegotiation && activeNegotiation.kind === 'sale') bindSaleNegotiation(() => renderSquadAndMarketView(viewport));
}

function matchesPosGroup(pos, filter) {
    if (filter === 'ALL') return true;
    if (filter === 'TW') return pos === 'TW';
    if (filter === 'DEF') return ['LV', 'IV', 'RV'].includes(pos);
    if (filter === 'MID') return ['DM', 'ZM', 'LM', 'RM', 'OM'].includes(pos);
    if (filter === 'FWD') return ['LA', 'RA', 'ST'].includes(pos);
    return pos === filter;
}

// ==========================================
// v1.30: TRANSFERMARKT – Namenssuche, Einzelpositionen & kombinierte Filter
// ==========================================
const MARKET_POS_LABELS = { TW: 'Torwart', LV: 'Linksverteidiger', IV: 'Innenverteidiger', RV: 'Rechtsverteidiger', DM: 'Defensives Mittelfeld', ZM: 'Zentrales Mittelfeld', LM: 'Linkes Mittelfeld', RM: 'Rechtes Mittelfeld', OM: 'Offensives Mittelfeld', LA: 'Linksaußen', RA: 'Rechtsaußen', ST: 'Stürmer' };

// Groß-/Kleinschreibung, Akzente und ß egal: „muller“ und „mueller“ finden „Müller“, „ozil“ findet „Özil“
const marketSearchNames = new WeakMap();
function normSearchText(s) {
    return String(s || '').toLocaleLowerCase('de').replace(/ß/g, 'ss')
        .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}

function getMarketFilteredPlayers() {
    const seasonEnd = getCurrentSeasonEndYear();
    const q = normSearchText(UI.marketNameSearch).trim();
    const useAll = UI.marketScope === 'all' || q.length >= 2;     // Namenssuche: alle Spieler weltweit
    const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
    const ageMin = num(UI.marketAgeMin), ageMax = num(UI.marketAgeMax), minR = num(UI.marketMinRating);
    const maxFee = num(UI.marketMaxFee), cMax = num(UI.marketContractMax);
    const exact = UI.marketExactPos || 'ALL';
    const st = UI.marketStatus || 'ALL';
    const list = [];
    for (const p of GameState.players) {
        if (!p.clubId || p.clubId === GameState.activeClubId) continue;
        if (q) {
            let item=marketSearchNames.get(p);
            if (!item || item.name!==p.name) {
                item={name:p.name,normalized:normSearchText(p.name)};
                marketSearchNames.set(p,item);
            }
            if (!item.normalized.includes(q)) continue;
        }
        const onMarket = isOnTransferMarket(p);
        if (!useAll && !onMarket) continue;
        if (useAll && (p.pendingMove || p.loanFrom)) continue;
        if (exact !== 'ALL') { if (p.pos !== exact && !getSecondPositions(p).includes(exact)) continue; }
        else if (!matchesPosGroup(p.pos, UI.marketPosFilter)) continue;
        if (ageMin !== null && (p.age || 0) < ageMin) continue;
        if (ageMax !== null && (p.age || 0) > ageMax) continue;
        if (minR !== null && p.rating < minR) continue;
        if (cMax !== null && p.clubId !== 'free' && (p.contractUntil || seasonEnd + 9) > cMax) continue;
        if (st === 'listed' && !p.aiListed) continue;
        if (st === 'free' && p.clubId !== 'free') continue;
        if (st === 'unlisted' && (p.clubId === 'free' || p.aiListed)) continue;
        if (st === 'expiring' && (p.clubId === 'free' || (p.contractUntil || seasonEnd + 9) > seasonEnd)) continue;
        if (UI.marketLeague && UI.marketLeague !== 'ALL') {
            if (UI.marketLeague === 'free') { if (p.clubId !== 'free') continue; }
            else if (GameState.clubs[p.clubId]?.leagueId !== UI.marketLeague) continue;
        }
        if (UI.marketNat && UI.marketNat !== 'ALL' && getPlayerNat(p) !== UI.marketNat) continue;
        list.push(p);
    }
    const rows = list.map(p => ({ p, fee: calculateTransferFee(p) }))
        .filter(r => maxFee === null || r.fee <= maxFee * 1000000);
    rows.sort((a, b) => {
        if (UI.marketSortBy === 'fee') return a.fee - b.fee;
        if (UI.marketSortBy === 'age') return (a.p.age || 0) - (b.p.age || 0);
        if (UI.marketSortBy === 'name') return a.p.name.localeCompare(b.p.name, 'de');
        return b.p.rating - a.p.rating;
    });
    return { rows, useAll, q };
}

function buildMarketResultsHtml() {
    const { rows, useAll } = getMarketFilteredPlayers();
    const limit = UI.marketLimit || 40;
    const shown = rows.slice(0, limit);
    const statusOf = (p) => p.clubId === 'free' ? 'vereinslos' : (p.aiListed ? 'gelistet' : 'nicht gelistet');
    return `
        <p data-ui="text-caption fg-muted margin-2-0-4-0"><strong>${rows.length}</strong> Treffer${useAll ? ' • gesucht in <strong>allen Spielern</strong>' : ' • nur Transfermarkt'}${rows.length > limit ? ` • ${limit} angezeigt` : ''}</p>
        ${rows.length === 0 ? '<p class="empty-note" data-ui="text-caption">Keine passenden Spieler gefunden. Tipp: Filter zurücksetzen oder „Alle Spieler“ wählen.</p>' : `
        <div class="sheet-scroll"><table class="bmh-table classic-market">
            <thead>
                <tr>
                    <th data-ui="width-11pct">POS</th>
                    <th data-ui="width-35pct">SPIELER</th>
                    <th data-ui="width-9pct">ALT</th>
                    <th data-ui="width-10pct">STÄ</th>
                    <th data-ui="width-21pct">ABLÖSE</th>
                    <th data-ui="width-14pct">AKT.</th>
                </tr>
            </thead>
            <tbody>
                ${shown.map(({ p, fee }) => {
                    const clubLabel = p.clubId === 'free' ? 'Ablösefrei' : (GameState.clubs[p.clubId]?.name || 'Ausland');
                    const blocked = isTransferBlocked(p.id);
                    return `
                    <tr class="mkt-row" data-pid="${p.id}" data-ui="cursor-pointer" title="Spielerkarte öffnen">
                        <td>${classicPosition(p.pos)}${getSecondPositions(p).length ? `<br><span data-ui="text-caption fg-muted">${getSecondPositions(p).join('/')}</span>` : ''}</td>
                        <td title="${escAttr(p.name)} (${escAttr(clubLabel)})">
                            ${getFormArrow(p)} ${natFlagHtml(p, 11)} <strong title="${escAttr(p.name)}">${escHtml(getAbbrevName(p.name))}</strong> ${skillIconsHtml(p)}<br>
                            <span data-ui="text-caption fg-muted">${escHtml(clubLabel)}${p.clubId !== 'free' ? ` • bis ${p.contractUntil || '–'}` : ''} • ${statusOf(p)}</span> ${scoutBadgeHtml(p)}
                        </td>
                        <td>${p.age}</td>
                        <td><strong class="ng-rating">${p.rating.toFixed(1)}</strong></td>
                        <td><strong>${fee === 0 ? 'FREI' : formatMoneyShort(fee)}</strong></td>
                        <td><div class="market-actions"><button type="button" class="mini-action-btn btn-open-transfer" data-pid="${p.id}" ${blocked ? 'disabled title="Gesprächssperre"' : ''}>${blocked ? '🔒' : 'KAUF'}</button>${p.clubId !== 'free' && !blocked ? `<button type="button" class="mini-action-btn btn-open-loan" data-pid="${p.id}" data-ui="mt-2">LEIHE</button>` : ''}</div></td>
                    </tr>`;
                }).join('')}
            </tbody>
        </table></div>
        ${rows.length > limit ? `<button type="button" id="btn-market-more" class="bmh-btn small-btn" data-ui="width-100pct mt-6">▼ WEITERE ${Math.min(40, rows.length - limit)} ANZEIGEN</button>` : ''}`}`;
}

function buildMarketFiltersHtml() {
    const sel = (id, val, opts) => `<select id="${id}" class="mkt-filter">${opts.map(([v, l]) => `<option value="${escAttr(String(v))}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${escHtml(l)}</option>`).join('')}</select>`;
    const posOpts = [['ALL', 'Alle Positionen'], ...Object.keys(POS_ORDER).sort((a, b) => POS_ORDER[a] - POS_ORDER[b]).map(k => [k, `${k} – ${MARKET_POS_LABELS[k] || k}`])];
    const leagues = Object.values(GameState.leagues).sort((a, b) => String(a.country || '').localeCompare(String(b.country || '')) || (a.tier || 1) - (b.tier || 1));
    const leagueOpts = [['ALL', 'Alle Ligen'], ['free', 'Vereinslos'], ...leagues.map(l => [l.id, `${COUNTRY_FLAGS[l.country || 'DE'] || ''} ${l.name}`])];
    if (!UI.marketNatList) UI.marketNatList = [...new Set(GameState.players.map(p => getPlayerNat(p)).filter(Boolean))].sort();
    const natOpts = [['ALL', 'Alle Länder'], ...UI.marketNatList.map(n => [n, `${COUNTRY_FLAGS[n] || ''} ${COUNTRY_LABELS[n] || n}`])];
    const seasonEnd = getCurrentSeasonEndYear();
    const active = ['marketAgeMin', 'marketAgeMax', 'marketMinRating', 'marketMaxFee', 'marketContractMax'].filter(k => UI[k] !== '' && UI[k] !== undefined && UI[k] !== null).length
        + ['marketStatus', 'marketLeague', 'marketNat'].filter(k => UI[k] && UI[k] !== 'ALL').length;
    return `
        <label class="player-query">${navigationIcon('scout')}<input id="market-name-search" type="search" class="bmh-input" placeholder="Spielername suchen" aria-label="Spielername" value="${escAttr(UI.marketNameSearch || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" data-ui="margin-6-0-2-0"></label>
        <details id="mkt-more-filters" ${UI.marketFiltersOpen ? 'open' : ''} data-ui="mb-4">
            <summary data-ui="text-caption weight-bold cursor-pointer">Suchfilter${active ? ` (${active} aktiv)` : ''}</summary>        <div class="market-filter-grid">
            <label>POSITION${sel('mkt-exact-pos', UI.marketExactPos || 'ALL', posOpts)}</label>
            <label>SUCHBEREICH${sel('mkt-scope', UI.marketScope || 'market', [['market', 'Nur Transfermarkt'], ['all', 'Alle Spieler']])}</label>
        </div>

            <div class="market-filter-grid">
                <label>ALTER VON<input id="mkt-age-min" type="number" inputmode="numeric" min="15" max="45" value="${escAttr(UI.marketAgeMin ?? '')}"></label>
                <label>ALTER BIS<input id="mkt-age-max" type="number" inputmode="numeric" min="15" max="45" value="${escAttr(UI.marketAgeMax ?? '')}"></label>
                <label>STÄRKE AB<input id="mkt-min-rating" type="number" inputmode="decimal" step="0.1" min="0" max="10" value="${escAttr(UI.marketMinRating ?? '')}"></label>
                <label>ABLÖSE BIS (MIO €)<input id="mkt-max-fee" type="number" inputmode="decimal" step="0.5" min="0" value="${escAttr(UI.marketMaxFee ?? '')}"></label>
                <label>VERTRAG BIS${sel('mkt-contract', UI.marketContractMax, [['', 'egal'], ...[0, 1, 2, 3].map(i => [seasonEnd + i, `spätestens ${seasonEnd + i}`])])}</label>
                <label>STATUS${sel('mkt-status', UI.marketStatus || 'ALL', [['ALL', 'Alle'], ['listed', 'Auf der Transferliste'], ['free', 'Vereinslos'], ['expiring', 'Vertrag läuft aus'], ['unlisted', 'Nicht gelistet']])}</label>
                <label>LIGA${sel('mkt-league', UI.marketLeague || 'ALL', leagueOpts)}</label>
                <label>LAND${sel('mkt-nat', UI.marketNat || 'ALL', natOpts)}</label>
            </div>
            <button type="button" id="btn-mkt-reset" class="sort-btn" data-ui="width-100pct">↺ FILTER ZURÜCKSETZEN</button>
        </details>`;
}

function buildTransferMarketTabHtml() {
    const negotiationHtml = buildTransferNegotiationPanelHtml();
    const club = GameState.clubs[GameState.activeClubId];

    const news = (GameState.transferNews || []).slice(0, 15);
    const newsHtml = `
        <details class="bmh-box transfer-news" data-ui="p-6">
            <summary data-ui="text-caption weight-bold cursor-pointer">📰 LETZTE TRANSFERS (${(GameState.transferNews || []).length}) ${isTransferWindowOpen() ? '• 🟢 Transferfenster offen' : ''}</summary>
            ${news.length === 0 ? '<p class="empty-note" data-ui="text-caption mt-4">Noch keine Wechsel. KI-Vereine kaufen in der Vorbereitung und in der Winterpause ein.</p>' : news.map(t => `
                <div class="fixture-row" data-ui="flow-wrap text-caption">
                    <span data-ui="flex-1 min-width-0"><strong>${t.pos}</strong> ${t.name} (${Number(t.rating).toFixed(1)})<br><span data-ui="fg-muted">${t.from} → <strong>${t.to}</strong></span></span>
                    <span data-ui="weight-bold ws-nowrap">${t.fee > 0 ? formatMoneyShort(t.fee) : 'ablösefrei'}</span>
                </div>`).join('')}
        </details>`;

    // v1.29: Eigene Vorgänge stehen im Reiter 📁 MEINE DEALS – der Markt zeigt direkt Filter & Spieler
    if (UI.squadSubTab === 'deals') {
        const offers = (GameState.transferOffers || []).filter(o => o.status === 'open');
        const talks = ensureAgenda().filter(a => !a.done && a.type === 'transfertalk');
        const commits = Object.keys(GameState.playerCommits || {}).map(pid => ({ c: getPlayerCommit(pid), p: GameState.players.find(x => x.id === pid) })).filter(x => x.c && x.p);
        const empty = !offers.length && !talks.length && !commits.length && !buildMyTransferListHtml() && !buildMyLoansHtml() && !buildPendingTransfersHtml();
        return `
            ${buildTransferWindowBannerHtml(true)}
            ${negotiationHtml}
            ${offers.length ? `<div class="bmh-box" data-ui="p-6"><h3 class="deals-h"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#finance"/></svg> OFFENE ANGEBOTE FÜR DEINE SPIELER (${offers.length})</h3>${offers.map(o => { const p = GameState.players.find(x => x.id === o.playerId); return p ? `<div class="fixture-row" data-ui="text-caption"><span data-ui="flex-1"><strong>${escHtml(p.name)}</strong> – ${escHtml(getAnyClubName(o.clubId))}</span><span>${formatMoneyShort(o.fee)}</span><button type="button" class="mini-action-btn btn-offer-negotiate" data-oid="${o.id}" data-ui="width-auto p-2-6">VERHANDELN</button></div>` : ''; }).join('')}</div>` : ''}
            ${talks.length || commits.length ? `<div class="bmh-box" data-ui="p-6"><h3 class="deals-h"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#deals"/></svg> LAUFENDE GESPRÄCHE</h3>
                ${commits.map(x => `<div class="fixture-row" data-ui="text-caption"><span data-ui="flex-1">✅ <strong>${escHtml(x.p.name)}</strong> hat zugesagt – Ablöse mit ${escHtml(getAnyClubName(x.p.clubId))} offen (${playerCommitLeftText(x.c)})</span><button type="button" class="mini-action-btn btn-club-bid" data-pid="${x.p.id}" data-ui="width-auto p-2-6">WEITER</button></div>`).join('')}
                ${talks.map(a => `<div class="fixture-row" data-ui="text-caption"><span data-ui="flex-1">📅 ${formatGameDate(a.iso)}: ${escHtml(a.title)}</span></div>`).join('')}</div>` : ''}
            <div class="fcm-layout-grid" data-layout-region="deals"><section class="fcm-layout-section" data-layout-section="listed" data-layout-label="Transferliste" data-layout-fold data-layout-half>${buildMyTransferListHtml()}</section><section class="fcm-layout-section" data-layout-section="loans" data-layout-label="Leihen" data-layout-fold data-layout-half>${buildMyLoansHtml()}</section><section class="fcm-layout-section" data-layout-section="scheduled" data-layout-label="Vereinbarte Transfers" data-layout-fold>${buildPendingTransfersHtml()}</section></div>
            ${empty ? '<div class="bmh-box" data-ui="text-caption">Gerade laufen keine eigenen Transfers. Spieler findest du unter 💰 TRANSFERMARKT.</div>' : ''}
            ${newsHtml}`;
    }
    return `
        <header class="ng-transfer-overview"><div>
            <h3>Transferbudget</h3></div><div class="available-funds"><p>${formatMoneyShort(getBoardBudgetStatus()?.left ?? club.budget)}</p>
        </div><span class="ng-rating">${isTransferWindowOpen()?'Fenster offen':'Fenster geschlossen'}</span></header>
        <details class="ng-live-more"><summary>Transferregeln und Termine</summary>${buildTransferWindowBannerHtml(true)}</details>
        ${isTransferEmbargo() ? `<div class="locked-banner"><strong>🔴 TRANSFERSPERRE</strong><p data-ui="text-caption mt-2">Kontostand ${formatMoneyShort(GameState.clubs[GameState.activeClubId].budget)} – nur ablösefreie Spieler möglich, bis der Kontostand wieder über ${formatMoneyShort(getFinanceStatus().lim.embargo)} liegt.</p></div>` : ''}
        ${negotiationHtml}
<div class="fcm-layout-grid" data-layout-region="market"><section class="fcm-layout-section" data-layout-section="search" data-layout-label="Spielersuche und Filter">        <div class="ng-transfer-search">
            ${buildMarketFiltersHtml()}
<details class="classic-market-more"><summary>Sortieren</summary>            <div class="filter-bar">
                <button class="filter-btn ${UI.marketPosFilter === 'ALL' && (UI.marketExactPos || 'ALL') === 'ALL' ? 'active' : ''}" data-posf="ALL">ALLE</button>
                <button class="filter-btn ${UI.marketPosFilter === 'TW' ? 'active' : ''}" data-posf="TW">TW</button>
                <button class="filter-btn ${UI.marketPosFilter === 'DEF' ? 'active' : ''}" data-posf="DEF">ABW</button>
                <button class="filter-btn ${UI.marketPosFilter === 'MID' ? 'active' : ''}" data-posf="MID">MIT</button>
                <button class="filter-btn ${UI.marketPosFilter === 'FWD' ? 'active' : ''}" data-posf="FWD">STU</button>
            </div>
            <div data-ui="show-flex gap-4 mb-6">
                <button class="sort-btn ${UI.marketSortBy === 'rating' ? 'active' : ''}" data-msort="rating" data-ui="flex-1">STÄRKE</button>
                <button class="sort-btn ${UI.marketSortBy === 'fee' ? 'active' : ''}" data-msort="fee" data-ui="flex-1">PREIS</button>
                <button class="sort-btn ${UI.marketSortBy === 'age' ? 'active' : ''}" data-msort="age" data-ui="flex-1">ALTER</button>
                <button class="sort-btn ${UI.marketSortBy === 'name' ? 'active' : ''}" data-msort="name" data-ui="flex-1">NAME</button>
            </div>

<p data-ui="text-caption fg-muted mb-4">Auf dem Transfermarkt stehen <strong>vereinslose</strong> Spieler und Spieler, die ihre Vereine <strong>zum Verkauf anbieten</strong> (📋). Mit der <strong>Namenssuche</strong> oder „Alle Spieler“ findest du jeden Spieler – auch nicht gelistete kannst du anfragen (der Verein verhandelt dann härter). Ist das Fenster zu, gibt es bei Einigung einen Vorvertrag. 👆 Tippe auf einen Spieler für die Spielerkarte.</p>
</details></div></section><section class="fcm-layout-section" data-layout-section="results" data-layout-label="Spieler und Ergebnisse"><div class="bmh-box" data-ui="p-6">            ${UI.viewedPlayerId && GameState.players.some(p => p.id === UI.viewedPlayerId) ? buildOtherPlayerCardHtml(GameState.players.find(p => p.id === UI.viewedPlayerId)) : ''}
            <div id="market-results">${buildMarketResultsHtml()}</div>
        </div>
</section></div>    `;
}

// Ergebnisliste binden (beim ersten Aufbau und nach jeder Sucheingabe – ohne das Suchfeld neu zu zeichnen)
function bindMarketResultEvents(root, viewport, withLoans) {
    const rerender = () => renderSquadAndMarketView(viewport);
    root.querySelectorAll('.btn-open-transfer').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            startBidForPlayer(e.currentTarget.dataset.pid, rerender);
        });
    });
    root.querySelectorAll('.mkt-row').forEach(row => {
        row.addEventListener('click', () => {
            if (UI.viewedPlayerId !== row.dataset.pid) rememberNavigationPoint();
            UI.viewedPlayerId = UI.viewedPlayerId === row.dataset.pid ? null : row.dataset.pid;
            rerender();
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    const more = root.querySelector('#btn-market-more');
    if (more) more.addEventListener('click', () => { UI.marketLimit = (UI.marketLimit || 40) + 40; refreshMarketResults(viewport); });
    if (withLoans) bindLoanButtons(root, rerender);
}

function refreshMarketResults(viewport) {
    const box = viewport.querySelector('#market-results');
    if (!box) return;
    box.innerHTML = buildMarketResultsHtml();
    bindMarketResultEvents(box, viewport, true);
}

const MARKET_PREFERENCES = ['marketExactPos','marketPosFilter','marketNameSearch','marketScope',
    'marketAgeMin','marketAgeMax','marketMinRating','marketMaxFee','marketContractMax',
    'marketStatus','marketLeague','marketNat','marketSortBy','marketFiltersOpen'];

function loadMarketPreferences() {
    const saved = getSetting('marketPreferences');
    if (!saved) return;
    for (const key of MARKET_PREFERENCES) {
        const value = saved[key];
        if (typeof value === 'string' || typeof value === 'boolean') UI[key] = value;
    }
}

function persistMarketPreferences() {
    setSetting('marketPreferences', Object.fromEntries(MARKET_PREFERENCES.map(key => [key, UI[key]])));
}

function bindTransferMarketEvents(viewport) {
    // v1.30: Namenssuche aktualisiert nur die Ergebnisliste – Tastatur & Fokus bleiben erhalten (iPhone)
    const search = viewport.querySelector('#market-name-search');
    if (search) {
        search.addEventListener('input', (e) => {
            UI.marketNameSearch = e.target.value;
            UI.marketLimit = 40;
            clearTimeout(UI.marketSearchTimer);
            UI.marketSearchTimer = setTimeout(() => { persistMarketPreferences(); refreshMarketResults(viewport); }, 180);
        });
        search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search.blur(); } });
    }
    const bindSel = (id, key) => {
        const el = viewport.querySelector('#' + id);
        if (!el) return;
        el.addEventListener('change', () => {
            UI[key] = el.value;
            UI.marketLimit = 40;
            if (key === 'marketExactPos' && el.value !== 'ALL') UI.marketPosFilter = 'ALL';
            persistMarketPreferences();
            renderSquadAndMarketView(viewport);
        });
    };
    bindSel('mkt-exact-pos', 'marketExactPos');
    bindSel('mkt-scope', 'marketScope');
    bindSel('mkt-age-min', 'marketAgeMin');
    bindSel('mkt-age-max', 'marketAgeMax');
    bindSel('mkt-min-rating', 'marketMinRating');
    bindSel('mkt-max-fee', 'marketMaxFee');
    bindSel('mkt-contract', 'marketContractMax');
    bindSel('mkt-status', 'marketStatus');
    bindSel('mkt-league', 'marketLeague');
    bindSel('mkt-nat', 'marketNat');
    const det = viewport.querySelector('#mkt-more-filters');
    if (det) det.addEventListener('toggle', () => { UI.marketFiltersOpen = det.open; persistMarketPreferences(); });
    const reset = viewport.querySelector('#btn-mkt-reset');
    if (reset) reset.addEventListener('click', () => {
        Object.assign(UI, { marketExactPos: 'ALL', marketPosFilter: 'ALL', marketNameSearch: '', marketScope: 'market', marketAgeMin: '', marketAgeMax: '', marketMinRating: '', marketMaxFee: '', marketContractMax: '', marketStatus: 'ALL', marketLeague: 'ALL', marketNat: 'ALL', marketLimit: 40, marketSortBy: 'rating', marketFiltersOpen: false });
        persistMarketPreferences();
        renderSquadAndMarketView(viewport);
    });
    bindTransferOfferButtons(viewport, () => renderSquadAndMarketView(viewport));
    if (activeNegotiation && activeNegotiation.kind === 'sale') bindSaleNegotiation(() => renderSquadAndMarketView(viewport));
    viewport.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.marketPosFilter = e.currentTarget.dataset.posf;
            UI.marketExactPos = 'ALL';
            UI.marketLimit = 40;
            persistMarketPreferences();
            renderSquadAndMarketView(viewport);
        });
    });
    viewport.querySelectorAll('[data-msort]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.marketSortBy = e.currentTarget.dataset.msort;
            persistMarketPreferences();
            renderSquadAndMarketView(viewport);
        });
    });
    const results = viewport.querySelector('#market-results');
    if (results) bindMarketResultEvents(results, viewport, false);
    bindOtherPlayerCard(viewport, () => renderSquadAndMarketView(viewport));
    bindLoanButtons(viewport, () => renderSquadAndMarketView(viewport));
    bindTransferNegotiationPanel(() => renderSquadAndMarketView(viewport));
}

function buildYouthCampTabHtml() {
    const youths = GameState.youthAcademy.players || [];

    return `
<div class="fcm-layout-grid" data-layout-region="youth"><section class="fcm-layout-section" data-layout-section="intake" data-layout-label="Akademie und Talentsichtung" data-layout-half>        <div class="bmh-box" data-ui="p-8">
            <div data-ui="show-flex justify-space-between items-center gap-6 mb-8">
                <div>
                    <h3 data-ui="text-table-text"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#youth"/></svg> NACHWUCHSAKADEMIE</h3>
                    <span data-ui="text-caption fg-muted">${escHtml(getNlzInfo().label)} (Stufe ${getNlzLevel()}) • Ausbau unter 💶 FINANZEN</span>
                </div>
                <button id="btn-scout-youth" class="bmh-btn small-btn" data-ui="bg-warn" ${youths.length >= YOUTH_TEAM_MAX ? "disabled" : ""}>
                    🔍 SCOUTEN (250k)
                </button>
            </div>

</div></section><section class="fcm-layout-section" data-layout-section="league" data-layout-label="Jugendliga" data-layout-fold data-layout-half>            ${buildYouthLeagueHtml()}
</section><section class="fcm-layout-section" data-layout-section="team" data-layout-label="Jugendkader"><div class="bmh-box" data-ui="p-8">            <p data-ui="text-caption">U19-Kader ${youths.length}/${YOUTH_TEAM_MAX} · Bis zu zwei zusätzliche Talente pro bezahlter Sichtung.</p>
            ${activeNegotiation && activeNegotiation.kind === 'youth' ? buildYouthNegotiationHtml() : (UI.youthCardId ? buildYouthCardHtml(youths.find(y => y.id === UI.youthCardId)) : '')}
            ${youths.length === 0 ? '<p data-ui="text-caption">Aktuell sind alle Jugendspieler hochgezogen. Starte eine neue Scouting-Runde!</p>' : `
            <div class="sheet-scroll"><table class="bmh-table">
                <thead>
                    <tr>
                        <th data-ui="width-11pct">POS</th>
                        <th data-ui="width-35pct">TALENT</th>
                        <th data-ui="width-10pct">ALT</th>
                        <th data-ui="width-11pct">STÄ</th>
                        <th data-ui="width-18pct">GEBÜHR</th>
                        <th data-ui="width-15pct">AKT.</th>
                    </tr>
                </thead>
                <tbody>
                    ${youths.map(y => `
                        <tr class="youth-row ${UI.youthCardId === y.id ? 'intl-sel' : ''}" data-yid="${y.id}" data-ui="cursor-pointer" title="Spielerprofil öffnen">
                            <td><strong>${y.pos}</strong></td>
                            <td title="${escAttr(y.name)}">
                                ${natFlagHtml(youthAsPlayer(y), 10)} <strong>${getAbbrevName(y.name)}</strong> ${skillIconsHtml(youthAsPlayer(y))}<br>
                                <span class="youth-badge">${y.potential}${typeof y.pot === 'number' ? ` • Pot. ca. ${(y.pot - 0.3).toFixed(1)}–${(y.pot + 0.3).toFixed(1)}` : ''}</span>
                            </td>
                            <td>${y.age}</td>
                            <td><strong>${y.rating.toFixed(1)}</strong></td>
                            <td>${formatMoneyShort(y.fee)}</td>
                            <td><button type="button" class="mini-action-btn youth btn-promote-youth" data-yid="${y.id}">PROFIL</button></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table></div>`}
        </div>
</section></div>    `;
}

function bindYouthCampEvents(viewport) {
    const scoutBtn = document.getElementById('btn-scout-youth');
    if (scoutBtn) {
        scoutBtn.addEventListener('click', () => {
            const club = GameState.clubs[GameState.activeClubId];
            if (!club) return;
            if (club.budget < 250000) {
                alert("Nicht genügend Budget für eine Scouting-Runde (250k € benötigt)!");
                return;
            }
            if (GameState.youthAcademy.players.length >= YOUTH_TEAM_MAX || !bookMoney('youth', -250000)) return;
            const added = ensureYouthPool(true);
            saveGame();
            renderHeader();
            setStatus(`${added.length} Jugendtalente gescoutet (−250k €).`);
            renderSquadAndMarketView(viewport);
        });
    }

    const plan = viewport.querySelector('#youth-plan');
    if (plan) plan.addEventListener('change', () => {
        const prospect = GameState.youthAcademy.players.find(y => y.id === plan.dataset.yid);
        if (!prospect || !Object.hasOwn(YOUTH_PLAN_LABELS, plan.value)) return;
        prospect.plan = plan.value;
        saveGame();
    });
    const openCard = (yid) => {
        if (UI.youthCardId !== yid) rememberNavigationPoint();
        UI.youthCardId = UI.youthCardId === yid ? null : yid;
        activeNegotiation = null;
        renderSquadAndMarketView(viewport);
        document.getElementById('main-viewport').scrollTop = 0;
    };
    viewport.querySelectorAll('.youth-row').forEach(row => row.addEventListener('click', () => openCard(row.dataset.yid)));
    viewport.querySelectorAll('.btn-promote-youth').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); openCard(e.currentTarget.dataset.yid); }));
    const closeBtn = document.getElementById('btn-youth-card-close');
    if (closeBtn) closeBtn.addEventListener('click', () => { UI.youthCardId = null; renderSquadAndMarketView(viewport); });
    const offerBtn = document.getElementById('btn-youth-offer');
    if (offerBtn) offerBtn.addEventListener('click', () => {
        const y = (GameState.youthAcademy.players || []).find(x => x.id === UI.youthCardId);
        if (!y) return;
        if (getClubPlayers().length >= MAX_SQUAD_USER) { alert(`Dein Kader ist voll (${MAX_SQUAD_USER} Spieler). Verkaufe zuerst einen Spieler!`); return; }
        if (getYouthPromotionBlock(y)) { alert(getYouthPromotionBlock(y)); return; }
        if (isNegoBlocked('youth:' + y.id)) { alert(`${y.name} ist nach den gescheiterten Gesprächen vorerst nicht gesprächsbereit.`); return; }
        startYouthNegotiation(y);
        renderSquadAndMarketView(viewport);
    });
    if (activeNegotiation && activeNegotiation.kind === 'youth') bindYouthNegotiation(() => renderSquadAndMarketView(viewport));
}

// ==========================================
// v1.21: NACHWUCHS – SPIELERPROFIL & PROFIVERTRAG
// ==========================================

// Das Talent als "künftiger Profi" (gleiche ID wie nach der Unterschrift -> gleiche Positionen/Fähigkeiten/Nationalität)
function youthAsPlayer(y) {
    if (!y) return null;
    const p = { ...y, id: `pro_${y.id}`, clubId: GameState.activeClubId, talent: 5, isYouthProduct: true, motivation: 90 };
    if (!y.nat) y.nat = getPlayerNat(p);
    p.nat = y.nat;
    return p;
}

function buildYouthCardHtml(y) {
    if (!y) return '';
    const p = youthAsPlayer(y);
    const club = GameState.clubs[GameState.activeClubId];
    const blocked = isNegoBlocked('youth:' + y.id);
    const promotionBlock = getYouthPromotionBlock(y);
    return `
        <div class="player-card" data-ui="mb-8">
            <header class="pc-head">
                <div class="pc-pos">${y.pos}${getSecondPositions(p).length ? `<br><span data-ui="text-caption">${getSecondPositions(p).join('/')}</span>` : ''}</div>
                <div data-ui="flex-1 min-width-0">
                    <div class="pc-name">🌱 ${y.name} ${skillIconsHtml(p)}</div>
                    <div class="pc-sub">${natFlagHtml(p, 14)} <strong>${natName(getPlayerNat(p))}</strong> • ${y.age} Jahre • Nachwuchs von ${club ? club.name : ''}</div>
                </div>
                <button id="btn-youth-card-close" type="button" class="mini-action-btn" data-ui="width-auto p-3-8">✕</button>
            </header>
            <div class="pc-grid">
                <div class="pc-cell"><span>STÄRKE</span><strong>${y.rating.toFixed(1)}</strong></div>
                <div class="pc-cell"><span>POTENZIAL</span><strong>${y.potential}</strong></div>
                <div class="pc-cell"><span>TALENT</span><strong>★★★★★</strong></div>
                <div class="pc-cell"><span>AUSBILDUNGSGEBÜHR</span><strong>${formatMoneyShort(y.fee)}</strong></div>
                <div class="pc-cell"><span>GEHALTSWUNSCH</span><strong>${formatMoneyShort(y.salary)}/J.</strong></div>
                <div class="pc-cell"><span>CHARAKTER</span><strong>${(PLAYER_TRAITS[getPlayerTrait(p)] || PLAYER_TRAITS.normal).icon || '🙂'} ${(PLAYER_TRAITS[getPlayerTrait(p)] || PLAYER_TRAITS.normal).label}</strong></div>
            </div>
            ${buildYouthDevelopmentHtml(y)}
            ${buildPositionsHtml(p, false)}
            ${buildSkillsHtml(p, false)}
            <p data-ui="text-caption fg-muted margin-4-0">Ein Profivertrag kostet einmalig die Ausbildungsgebühr. ${y.age >= 19 ? 'Nach dieser Saison endet die U19-Spielberechtigung.' : 'Der Förderplan bleibt bis zum Wechsel in den Profikader erhalten.'}</p>
            <button id="btn-youth-offer" type="button" class="bmh-btn primary" data-ui="width-100pct p-9" ${blocked || promotionBlock ? 'disabled' : ''}>${promotionBlock || (blocked ? '🔒 VORERST NICHT GESPRÄCHSBEREIT' : '✍️ PROFIVERTRAG ANBIETEN')}</button>
        </div>`;
}

const YOUTH_YEAR_FACTOR = { 2: 0.97, 3: 1.0, 4: 1.02, 5: 1.03 };   // Talente mögen Sicherheit
function startYouthNegotiation(y) {
    let r = negoRandomReservation(0.88, 1.06) + getDifficulty().nego - getPressNegoBonus();
    if (y.potential === 'Jahrhundert-Talent') r += 0.07;
    const p = youthAsPlayer(y);
    if (hasTrait(p, 'diva')) r += 0.06;
    if (hasTrait(p, 'loyal')) r -= 0.06;
    negoStart({ kind: 'youth', voice: 'player', key: 'youth:' + y.id, targetId: p.id, name: y.name, reservation: Math.max(0.8, r), sel: { years: 3, salary: 1.0 }, extra: { yid: y.id } });
}

function buildYouthNegotiationHtml() {
    const n = activeNegotiation;
    const y = (GameState.youthAcademy.players || []).find(x => x.id === n.extra.yid);
    const club = GameState.clubs[GameState.activeClubId];
    if (!y || !club) return '';
    const seasonEnd = getCurrentSeasonEndYear();
    const salOpts = SALARY_STEPS.filter(s => s.value <= 1.3).map(s => ({ value: s.value, label: `${formatMoneyShort(Math.round(y.salary * s.value / 10000) * 10000)}/J. (${s.label})` }));
    const yearOpts = [2, 3, 4, 5].map(v => ({ value: v, label: `${v} Jahre (bis ${seasonEnd + v})` }));
    return buildNegotiationPanelHtml({
        title: `🌱 PROFIVERTRAG: ${y.name}`,
        infoHtml: `<p>Pos: <strong>${y.pos}</strong> | Stärke: <strong>${y.rating.toFixed(1)}</strong> | Alter: <strong>${y.age}</strong> | ${y.potential}</p>
                   <p>Ausbildungsgebühr: <strong>${formatMoneyShort(y.fee)}</strong> (fällig bei Unterschrift) • Budget: ${formatMoneyShort(club.budget)} • Kader: ${getClubPlayers().length}/${MAX_SQUAD_USER}</p>`,
        optionsHtml: `<div data-ui="show-grid cols-1fr-1fr gap-6">
                ${negoSelectHtml('nego-ysalary', 'GEHALT', salOpts, n.sel.salary ?? 1.0)}
                ${negoSelectHtml('nego-yyears', 'LAUFZEIT', yearOpts, n.sel.years ?? 3)}
            </div>`,
        submitLabel: 'VERTRAG ANBIETEN',
        successText: n.extra.resultTxt || `${y.name} unterschreibt!`,
        abortText: `${y.name} hat abgelehnt. Ein neuer Versuch ist frühestens in 3 Wochen/Spielen möglich.`
    });
}

function bindYouthNegotiation(rerender) {
    bindNegotiationPanel({
        onClose: rerender,
        onSubmit: () => {
            const n = activeNegotiation;
            const y = (GameState.youthAcademy.players || []).find(x => x.id === n.extra.yid);
            const club = GameState.clubs[GameState.activeClubId];
            if (!y || !club) return;
            if (getClubPlayers().length >= MAX_SQUAD_USER) { alert(`Dein Kader ist voll (${MAX_SQUAD_USER} Spieler).`); return; }
            if (getYouthPromotionBlock(y)) { alert(getYouthPromotionBlock(y)); return; }
            if (club.budget < y.fee) { alert(`Nicht genügend Budget für die Ausbildungsgebühr (${formatMoneyShort(y.fee)})! (kein Versuch verbraucht)`); return; }
            const salary = parseFloat(document.getElementById('nego-ysalary').value) || 1.0;
            const years = parseInt(document.getElementById('nego-yyears').value, 10) || 3;
            n.sel = { salary, years };
            const sal = Math.round(y.salary * salary / 10000) * 10000;
            const res = negoSubmit(salary * (YOUTH_YEAR_FACTOR[years] || 1), `${formatMoneyShort(sal)}/J., ${years} J.`, (r, mood) => {
                if (mood === 'angry') return '';
                const ok = findSufficientStep(SALARY_STEPS, v => v * (YOUTH_YEAR_FACTOR[years] || 1), r);
                return ok ? `Berater-Tipp: Bei ${years} Jahren Laufzeit würde er ab ${formatMoneyShort(Math.round(y.salary * ok.value / 10000) * 10000)}/J. unterschreiben.` : 'Berater-Tipp: Biete eine längere Laufzeit an.';
            });
            if (res.status === 'accepted') {
                const p = promoteYouthTalent(y.id, years, sal);
                res.extra.resultTxt = p ? `${y.name} unterschreibt bis ${p.contractUntil} für ${formatMoneyShort(sal)}/J.!` : 'Der Profivertrag konnte nicht gebucht werden.';
                UI.youthCardId = null;
            }
            saveGame();
            renderHeader();
            rerender();
        }
    });
}

function getYouthPromotionBlock(talent) {
    const academy = GameState.youthAcademy;
    if (!talent || academy?.clubId !== GameState.activeClubId) return 'Talent ist nicht verfügbar.';
    if (getClubPlayers().length >= MAX_SQUAD_USER) return 'Der Profikader ist voll.';
    const league = academy.league;
    if (league && league.played >= league.matchdays.length) return '';
    if (academy.players.length <= 11) return 'Die U19 braucht mindestens elf Spieler.';
    if (talent.pos === 'TW' && academy.players.filter(y => y.pos === 'TW').length <= 1) {
        return 'Die U19 braucht einen Torwart.';
    }
    return '';
}

function promoteYouthTalent(yid, years = 3, salary = null) {
    const club = GameState.clubs[GameState.activeClubId];
    const yIndex = GameState.youthAcademy.players.findIndex(y => y.id === yid);
    if (!club || yIndex === -1) return null;
    const talent = GameState.youthAcademy.players[yIndex];
    const id = `pro_${talent.id}`;
    const wage = salary ?? talent.salary;
    if (getYouthPromotionBlock(talent) || !Number.isSafeInteger(talent.fee) || talent.fee < 0 ||
        talent.fee > club.budget || !Number.isSafeInteger(wage) || wage <= 0 ||
        !Object.hasOwn(YOUTH_YEAR_FACTOR, years) || GameState.players.some(p => p.id === id)) return null;
    const asP = youthAsPlayer(talent);
    if (!bookMoney('youth', -talent.fee)) return null;
    const p = {
        id,
        clubId: GameState.activeClubId,
        pos: talent.pos,
        name: talent.name,
        age: talent.age,
        rating: talent.rating,
        salary: wage,
        contractUntil: getCurrentSeasonEndYear() + years,
        isYouthProduct: true,
        clubSince: GameState.meta.season,
        seasonApps: 0, seasonMinutes: 0, seasonGoals: 0, seasonCleanSheets: 0,
        motivation: 90, talent: 5, campDevBonus: 0,
        nat: asP.nat,
        academyHistory: [...talent.history, {
            season: GameState.meta.season, rating: talent.rating, apps: talent.apps, minutes: talent.minutes
        }].slice(-4)
    };
    if (typeof talent.pot === 'number') p.pot = Math.max(talent.pot, talent.rating);   // v1.35: Potenzial aus dem NLZ
    GameState.players.push(p);
    GameState.youthAcademy.players.splice(yIndex, 1);
    setStatus(`🌱 ${talent.name} (${talent.pos}, ${talent.rating.toFixed(1)}) unterschreibt Profivertrag!`);
    addInbox('🌱', `Profivertrag: ${talent.name}`, `${talent.name} (${talent.pos}, ${talent.age} J., Stärke ${talent.rating.toFixed(1)}) hat seinen ersten Profivertrag unterschrieben: ${formatMoneyShort(p.salary)}/J. bis ${p.contractUntil}. Ausbildungsgebühr: ${formatMoneyShort(talent.fee)}.`, 'squad');
    return p;
}

// ==========================================
// SPIELERKARTE
// ==========================================
function buildPlayerCardHtml(p) {
    const seasonEnd = getCurrentSeasonEndYear();
    const yrsLeft = (p.contractUntil || seasonEnd) - seasonEnd;
    const yellows = p.seasonYellows || 0;
    const nextBan = 5 - (yellows % 5);
    let status = '✅ Einsatzbereit';
    let statusCls = 'long';
    if (isPlayerSuspended(p)) { status = getUnavailableLabel(p); statusCls = 'expiring'; }
    else if (isPlayerInjured(p)) { status = getUnavailableLabel(p); statusCls = 'expiring'; }
    const inLineup = GameState.tactics.lineup.includes(p.id);
    const onBench = getActiveBench().includes(p.id);
    const role = inLineup ? 'Startelf' : (onBench ? 'Ersatzbank' : 'Tribüne');
    const offers = getOpenOffersForPlayer(p.id);
    const club = GameState.clubs[GameState.activeClubId];
    const stars = '★'.repeat(p.talent || 3) + '☆'.repeat(Math.max(0, 5 - (p.talent || 3)));
    const blocked = isNegoBlocked('player:' + p.id);
    return `
        <div class="player-card">
            <header class="pc-head">
                <div class="pc-pos">${p.pos}${getSecondPositions(p).length ? `<br><span data-ui="text-caption">${getSecondPositions(p).join('/')}</span>` : ''}</div>
                <div data-ui="flex-1 min-width-0">
                    <div class="pc-name">${p.isYouthProduct ? '🌱 ' : ''}${p.name} ${skillIconsHtml(p)}</div>
                    <div class="pc-sub">${natFlagHtml(p, 14)} <strong>${natName(getPlayerNat(p))}</strong> • ${p.age} Jahre • ${club ? club.name : ''} • Talent ${stars}</div>
                </div>
                <div class="pc-rating">${p.rating.toFixed(1)}</div>
                <button id="btn-close-card" type="button" class="bmh-btn danger small-btn" data-ui="p-2-7 align-self-flex-start">✕</button>
            </header>
            <div class="pc-status"><span class="contract-pill ${statusCls}">${status}</span>${p.tAway ? ` <span class="contract-pill medium">🏖️ Turnierurlaub bis ${formatGameDate(p.tAway)}</span>` : ''} <span data-ui="text-caption">• ${role} • ${getMotivationIcon(p.motivation)} Motivation ${p.motivation || 78}%</span></div>
            <div class="pc-trait"><strong>${PLAYER_TRAITS[getPlayerTrait(p)].icon || '🙂'} Charakter: ${PLAYER_TRAITS[getPlayerTrait(p)].label}</strong><br><span>${PLAYER_TRAITS[getPlayerTrait(p)].desc}</span></div>
            ${buildLegendPathHtml(p)}
            ${buildYouthHistoryHtml(p.academyHistory)}
            ${buildPositionsHtml(p, true)}
            ${buildSkillsHtml(p, true)}
            ${buildMotivationCardHtml(p)}
            ${buildPlayerTalkHtml(p)}
            ${p.lifeEvent ? `<div class="pc-trait" style="background:${p.lifeEvent.mot >= 0 ? 'var(--good-bg)' : 'var(--bad-bg)'};"><strong>${p.lifeEvent.icon} Privat:</strong> ${p.name} ${p.lifeEvent.title}${p.lifeEvent.date ? ` (${formatGameDate(p.lifeEvent.date)})` : ''} • Motivation ${p.lifeEvent.mot > 0 ? '+' : ''}${p.lifeEvent.mot}%</div>` : ''}
            <div class="pc-grid">
                <div class="pc-cell"><span>LÄNDERSPIELE</span><strong>${natFlagHtml(p, 10)} ${p.caps || 0}</strong><em>${p.intlGoals || 0} Tore${isPlayerCalledUp(p) ? ' • 🌍 nominiert' : ''}</em></div>
                <div class="pc-cell"><span>SPIELE SAISON</span><strong>${p.seasonApps || 0}</strong><em>${p.seasonMinutes || 0} Min.</em></div>
                <div class="pc-cell"><span>TORE SAISON</span><strong>${p.seasonGoals || 0}</strong><em>+ ${p.cupGoals || 0} im Pokal</em></div>
                <div class="pc-cell"><span>SPIELE FÜR ${club ? club.name.toUpperCase() : 'VEREIN'}</span><strong>${p.clubApps || 0}</strong><em>seit ${p.clubSince || GameState.meta.season}</em></div>
                <div class="pc-cell"><span>TORE FÜR DEN VEREIN</span><strong>${p.clubGoals || 0}</strong><em>Pflichtspiele</em></div>
                <div class="pc-cell"><span>GELBE KARTEN</span><strong>🟨 ${yellows}</strong><em>${yellows > 0 && nextBan === 1 ? '<b data-ui="fg-bad">Nächste Gelbe = Sperre!</b>' : `Sperre nach ${nextBan} weiteren`}</em></div>
                <div class="pc-cell"><span>ZU-NULL-SPIELE</span><strong>${p.seasonCleanSheets || 0}</strong><em>${['TW', 'IV', 'LV', 'RV', 'DM'].includes(p.pos) ? 'Defensive' : '–'}</em></div>
                <div class="pc-cell"><span>Ø NOTE (SAISON)</span><strong>${p.gradeCount ? gradeAvgLabel(p.gradeSum / p.gradeCount) : '–'}</strong><em>${p.gradeCount || 0} bewertete Spiele</em></div>
                <div class="pc-cell"><span>AKTUELLE FORM</span><strong>${(p.form || 0) >= 0 ? '+' : ''}${(p.form || 0).toFixed(2)} ${getFormArrow(p)}</strong><em>Basis ${getBaseRating(p).toFixed(1)} • Sprung zur Winterpause / zum Saisonende</em></div>
                <div class="pc-cell"><span>MARKTWERT</span><strong>${formatMoneyShort(calculateMarketValue(p))}</strong><em>Notverkauf ${formatMoneyShort(getQuickSalePrice(p))}</em></div>
                <div class="pc-cell"><span>GEHALT / JAHR</span><strong>${formatMoneyShort(p.salary || 0)}</strong><em>marktüblich ${formatMoneyShort(calculateExpectedSalary(p))}</em></div>
                <div class="pc-cell"><span>KONDITION</span><strong style="${getFitness(p) < 70 ? 'color:var(--bad);' : ''}">⚡ ${Math.round(getFitness(p))}%</strong><em>${fitnessLabel(p)}${fitnessPenalty(p) > 0 ? ' • -' + fitnessPenalty(p).toFixed(2) + ' Stärke' : ''}</em></div>
                <div class="pc-cell"><span>POTENZIAL</span><strong>bis ca. ${getPotential(p).toFixed(1)}</strong><em>${getAgePhaseLabel(p)}${(getPotential(p) - getBaseRating(p)) > 0.15 ? ' • noch +' + (getPotential(p) - getBaseRating(p)).toFixed(1) : ' • ausgereizt'}</em></div>
            </div>
            ${p.loanFrom ? `<div class="pc-trait" data-ui="bg-subtle"><strong>🔁 Leihspieler von ${getAnyClubName(p.loanFrom)}</strong><br><span>Bis Saisonende ${p.loanUntil || ''} • du zahlst ${Math.round((p.loanShare ?? 1) * 100)}% des Gehalts (${formatMoneyShort(Math.round((p.salary || 0) * (p.loanShare ?? 1)))}/J.)${p.loanOption ? ` • Kaufoption ${formatMoneyShort(p.loanOption)}` : ''}</span>${p.loanOption ? `<br><button type="button" class="mini-action-btn btn-exercise-option" data-pid="${p.id}" data-ui="width-auto p-3-8 mt-3"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#check"/></svg> KAUFOPTION ZIEHEN (${formatMoneyShort(p.loanOption)})</button>` : ''}</div>` : ''}
            <div class="pc-contract">
                ✍️ Vertrag bis <strong>${p.contractUntil}</strong> <span class="contract-pill ${yrsLeft <= 0 ? 'expiring' : (yrsLeft === 1 ? 'medium' : 'long')}">${yrsLeft <= 0 ? 'läuft aus!' : `noch ${yrsLeft + 1} Saison${yrsLeft + 1 === 1 ? '' : 's'}`}</span>
                ${getPendingFor(p.id) ? `<br>⏳ <strong>Wechsel vereinbart</strong> – erfolgt am ${formatGameDate(getPendingFor(p.id).executeFrom, true)}` : ''}
                ${p.transferListed ? `<br>📋 <strong>Auf der Transferliste</strong> (Preisvorstellung ${formatMoneyShort(Math.round(calculateMarketValue(p) * (p.askingMult || 1) / 50000) * 50000)}) • ${offers.length} offene${offers.length === 1 ? 's Angebot' : ' Angebote'}` : ''}
            </div>
            ${offers.map(o => `
                <div class="pc-offer">
                    <span>💰 ${getAnyClubName(o.clubId)}: <strong>${formatMoneyShort(o.fee)}</strong></span>
                    <span data-ui="show-flex gap-4">
                        <button type="button" class="mini-action-btn btn-offer-negotiate" data-oid="${o.id}" data-ui="width-auto p-3-6">VERHANDELN</button>
                        <button type="button" class="mini-action-btn sell btn-offer-reject" data-oid="${o.id}" data-ui="width-auto p-3-6">✕</button>
                    </span>
                </div>`).join('')}
            ${p.loanFrom ? '<div class="pc-actions"><p data-ui="text-caption fg-muted">Leihspieler: Verlängerung, Transferliste und Verkauf sind nicht möglich.</p></div>' : `<div class="pc-actions">
                <button id="btn-card-contract" type="button" class="bmh-btn primary small-btn" ${blocked ? 'disabled' : ''}>${blocked ? '🔒 GESPRÄCHSSPERRE' : '✍️ VERTRAG VERLÄNGERN'}</button>
                ${p.transferListed
                    ? `<button id="btn-card-unlist" type="button" class="bmh-btn small-btn">↩ VON TRANSFERLISTE NEHMEN</button>`
                    : `<div data-ui="show-flex gap-4">
                        <select id="card-asking" class="bmh-select" data-ui="mb-0 text-caption p-3 flex-1">
                            ${[0.9, 1.0, 1.2, 1.4].map(m => `<option value="${m}" ${m === 1 ? 'selected' : ''}>${formatMoneyShort(Math.round(calculateMarketValue(p) * m / 50000) * 50000)} (${m === 1 ? 'Marktwert' : (m < 1 ? '-10%' : '+' + Math.round((m - 1) * 100) + '%')})</option>`).join('')}
                        </select>
                        <button id="btn-card-list" type="button" class="bmh-btn gold-btn small-btn"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#matchprep"/></svg> AUF TRANSFERLISTE</button>
                       </div>`}
                <button id="btn-card-quicksell" type="button" class="bmh-btn danger small-btn">⚡ SOFORT VERKAUFEN (${formatMoneyShort(getQuickSalePrice(p))})</button>
                <div data-ui="show-flex gap-4">
                    <select id="card-loan-share" class="bmh-select" data-ui="mb-0 text-caption p-3 flex-1">
                        <option value="0.5">Leih-Verein zahlt 50 % Gehalt</option>
                        <option value="0.75" selected>Leih-Verein zahlt 75 % Gehalt</option>
                        <option value="1">Leih-Verein zahlt 100 % Gehalt</option>
                    </select>
                    <button id="btn-card-loanout" type="button" class="bmh-btn small-btn">🔁 VERLEIHEN</button>
                </div>
            </div>`}
        </div>
    `;
}

function bindPlayerCard(viewport, p, rerender) {
    bindPlayerTalk(viewport,p,rerender);
    bindLoanButtons(viewport, rerender);
    const loanOutBtn = document.getElementById('btn-card-loanout');
    if (loanOutBtn) loanOutBtn.addEventListener('click', () => {
        const share = parseFloat(document.getElementById('card-loan-share').value) || 0.75;
        const res = loanOutPlayer(p, share);
        if (!res.ok) { alert(res.msg); return; }
        UI.playerCardId = null;
        saveGame();
        renderHeader();
        setStatus(`🔁 ${p.name} an ${res.buyer} verliehen (+${formatMoneyShort(res.fee)}).`);
        rerender();
    });
    const close = document.getElementById('btn-close-card');
    if (close) close.addEventListener('click', () => { UI.playerCardId = null; rerender(); });
    bindTransferOfferButtons(viewport, rerender);
    const contractBtn = document.getElementById('btn-card-contract');
    if (contractBtn) contractBtn.addEventListener('click', () => openContractNegotiationFor(p.id));
    const listBtn = document.getElementById('btn-card-list');
    if (listBtn) listBtn.addEventListener('click', () => {
        const mult = parseFloat(document.getElementById('card-asking').value) || 1;
        setTransferListed(p, true, mult);
        saveGame();
        setStatus(`📋 ${p.name} steht auf der Transferliste.`);
        rerender();
    });
    const unlistBtn = document.getElementById('btn-card-unlist');
    if (unlistBtn) unlistBtn.addEventListener('click', () => {
        setTransferListed(p, false);
        saveGame();
        rerender();
    });
    const quickBtn = document.getElementById('btn-card-quicksell');
    if (quickBtn) quickBtn.addEventListener('click', () => {
        if (getClubPlayers().length <= MIN_SQUAD_SIZE) {
            alert(`Dein Kader darf nicht unter ${MIN_SQUAD_SIZE} Spieler fallen! Verpflichte erst Ersatz.`);
            return;
        }
        const price = getQuickSalePrice(p);
        const w = getTransferWindow();
        if (!confirm(`${p.name} sofort für nur ${formatMoneyShort(price)} verkaufen?\n(Marktwert: ${formatMoneyShort(calculateMarketValue(p))})${w.open ? '' : `\n\nTransferfenster geschlossen: Der Wechsel erfolgt erst am ${formatGameDate(w.nextOpenISO, true)}.`}`)) return;
        const res = quickSellPlayer(p);
        if (!res) {
            alert('Aktuell findet sich kein Käufer für diesen Spieler.');
            return;
        }
        UI.playerCardId = null;
        saveGame();
        renderHeader();
        setStatus(res.state === 'done' ? `⚡ ${p.name} für ${formatMoneyShort(price)} verkauft.` : `📝 Verkauf von ${p.name} vereinbart – Wechsel zum Fensterstart.`);
        rerender();
    });
}

function openContractNegotiationFor(pid) {
    const player = GameState.players.find(p => p.id === pid);
    if (!player) return;
    const why = contractExtensionBlockReason(player);
    if (why) { alert(why); return; }
    UI.contractsSubTab = 'players';
    UI.contractFilter = 'ALL';
    switchToView('contracts');
    negoStart({ kind: 'contract', voice: 'player', key: 'player:' + pid, targetId: pid, name: player.name, reservation: computePlayerReservation(player, 'contract') });
    renderContractsView(document.getElementById('main-viewport'));
}

// Transferliste im Transfermarkt
function buildMyTransferListHtml() {
    const listed = getClubPlayers().filter(p => p.transferListed);
    const negoHtml = activeNegotiation && activeNegotiation.kind === 'sale' ? buildSaleNegotiationHtml() : '';
    return `
        ${negoHtml}
        <div class="bmh-box" data-ui="p-6">
            <h3 data-ui="text-table-text mb-4"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#matchprep"/></svg> MEINE TRANSFERLISTE (${listed.length})</h3>
            ${listed.length === 0 ? '<p data-ui="text-caption fg-muted">Keine Spieler gelistet. Tippe im Kader auf einen Spieler → Spielerkarte → „Auf Transferliste“.</p>' : listed.map(p => {
                const offers = getOpenOffersForPlayer(p.id);
                return `
                    <div class="pc-offer" data-ui="flow-wrap">
                        <span><strong>${p.pos}</strong> ${p.name} (${p.rating.toFixed(1)}) • Preis ${formatMoneyShort(Math.round(calculateMarketValue(p) * (p.askingMult || 1) / 50000) * 50000)}</span>
                        <span data-ui="text-caption">${offers.length === 0 ? '⏳ Noch kein Angebot' : ''}</span>
                        ${offers.map(o => `
                            <div data-ui="width-100pct show-flex justify-space-between items-center gap-4 mt-3">
                                <span>💰 ${getAnyClubName(o.clubId)}: <strong>${formatMoneyShort(o.fee)}</strong></span>
                                <span data-ui="show-flex gap-4">
                                    <button type="button" class="mini-action-btn btn-offer-negotiate" data-oid="${o.id}" data-ui="width-auto p-3-6">VERHANDELN</button>
                                    <button type="button" class="mini-action-btn sell btn-offer-reject" data-oid="${o.id}" data-ui="width-auto p-3-6">✕</button>
                                </span>
                            </div>`).join('')}
                    </div>`;
            }).join('')}
        </div>`;
}


// KI-Vertragsverlängerung: marktübliches Gehalt mit begrenzter Änderung.
function calculateAiRenewalSalary(p) {
    const expected = calculateExpectedSalary(p);
    const old = p.salary;
    if (!(Number.isFinite(old) && old > 0)) return expected;
    return Math.round(Math.max(old * 0.85, Math.min(old * 1.20, expected)) / 10000) * 10000;
}
