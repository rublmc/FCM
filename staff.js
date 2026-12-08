// ==========================================
// FC MANAGER 27 - MODUL: TRAINERSTAB (v1.24)
// Qualität, Verträge und Ansicht des Trainerstabs. Vorher in world.js und squad.js.
// ==========================================

// ==========================================
// TRAINERSTAB
// ==========================================
function getStaffQuality(role) {
    const s = GameState.staff && GameState.staff[role];
    return s ? (s.quality || 0) : 0;
}

function getStaffAnnualCost() {
    // Trainerstab + dein eigenes Trainergehalt
    return Object.values(GameState.staff || {}).filter(Boolean).reduce((s, st) => s + (st.salary || 0), 0) + getCoachSalary();
}

function getStaffSalaryTierFactor() {
    const club = GameState.clubs[GameState.activeClubId];
    const lg = club ? GameState.leagues[club.leagueId] : null;
    return lg && (lg.tier || 1) > 1 ? 0.5 : 1.0;
}

function generateStaffCandidate(role, quality) {
    const fn = STAFF_FIRST_NAMES[Math.floor(Math.random() * STAFF_FIRST_NAMES.length)];
    const ln = STAFF_LAST_NAMES[Math.floor(Math.random() * STAFF_LAST_NAMES.length)];
    const base = STAFF_ROLES[role].baseSalary * getStaffSalaryTierFactor();
    // v1.30: Gehaltsforderung streut (±15 %), dazu Wunsch-Laufzeit
    const salary = Math.round((base * (0.45 + 0.35 * quality) * (0.85 + Math.random() * 0.30)) / 10000) * 10000;
    return {
        id: `staff_${role}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5)}`,
        role,
        name: `${fn} ${ln}`,
        age: 30 + Math.floor(Math.random() * 34),
        quality,
        salary,
        prefYears: 1 + Math.floor(Math.random() * 3),
        since: GameState.meta.currentDate || null
    };
}

// Zufällige Qualität: meist Mittelmaß, selten Spitzenkräfte
function randomStaffQuality() {
    const r = Math.random();
    return r < 0.20 ? 1 : (r < 0.50 ? 2 : (r < 0.80 ? 3 : (r < 0.95 ? 4 : 5)));
}

// v1.30: Für eine frei gewordene Stelle melden sich SOFORT neue, zufällige Bewerber (alte Bewerbungen der Rolle verfallen).
function refreshStaffApplicants(role, count = 3) {
    if (!STAFF_ROLES[role]) return [];
    if (!Array.isArray(GameState.staffOffers)) GameState.staffOffers = [];
    GameState.staffOffers = GameState.staffOffers.filter(o => o.role !== role);
    const fresh = [];
    const qs = [randomStaffQuality(), randomStaffQuality(), Math.min(5, randomStaffQuality() + 1)];
    for (let i = 0; i < count; i++) fresh.push(generateStaffCandidate(role, qs[i % qs.length]));
    GameState.staffOffers.push(...fresh);
    return fresh;
}

function ensureStaffOffersInitialized(force = false) {
    if (!Array.isArray(GameState.staffOffers)) GameState.staffOffers = [];
    if (!GameState.staff || typeof GameState.staff !== 'object') GameState.staff = {};
    if (force || GameState.staffOffersSeason !== GameState.meta.season) {
        GameState.staffOffers = [];
        GameState.staffOffersSeason = GameState.meta.season;
    }
    // Jede FREIE Stelle hat immer mindestens 2 Bewerber (auf 3 aufgefüllt). Besetzte Stellen brauchen keine Bewerber.
    Object.keys(STAFF_ROLES).forEach(role => {
        if (GameState.staff[role]) {
            GameState.staffOffers = GameState.staffOffers.filter(o => o.role !== role);
            return;
        }
        const n = GameState.staffOffers.filter(o => o.role === role).length;
        if (n < 2) for (let i = n; i < 3; i++) GameState.staffOffers.push(generateStaffCandidate(role, randomStaffQuality()));
    });
}

// v1.30: Bewerbermarkt lebt – etwa wöchentlich zieht mal jemand zurück und neue Bewerber kommen hinzu (nur freie Stellen)
function processStaffApplicants(oldISO, newISO) {
    if (!GameState.activeClubId) return;
    ensureStaffOffersInitialized(false);
    const weeks = Math.max(1, Math.round((fromISODate(newISO) - fromISODate(oldISO)) / (7 * 86400000)));
    const fresh = [];
    Object.keys(STAFF_ROLES).forEach(role => {
        if (GameState.staff[role]) return;
        for (let w = 0; w < Math.min(weeks, 4); w++) {
            if (Math.random() >= 0.12) continue;
            // Kandidaten mit vereinbartem Vorstellungsgespräch ziehen nicht zurück
            const booked = new Set(ensureAgenda().filter(x => !x.done && x.playerId).map(x => x.playerId));
            const list = GameState.staffOffers.filter(o => o.role === role && !booked.has(o.id));
            if (list.length >= 3) {
                const leave = list.sort((a, b) => String(a.since || '').localeCompare(String(b.since || '')))[0];
                GameState.staffOffers = GameState.staffOffers.filter(o => o.id !== leave.id);
            }
            const c = generateStaffCandidate(role, randomStaffQuality());
            GameState.staffOffers.push(c);
            fresh.push(c);
        }
    });
    // Postfach nicht fluten: höchstens alle 3 Wochen eine Sammelmeldung
    const lastMsg = GameState.meta.lastStaffApplicantMsg || '';
    if (fresh.length && (!lastMsg || (fromISODate(newISO) - fromISODate(lastMsg)) >= 21 * 86400000)) {
        GameState.meta.lastStaffApplicantMsg = newISO;
        addInbox('📨', `${fresh.length} neue Bewerbung${fresh.length === 1 ? '' : 'en'} für den Stab`, `Neue Bewerber für deine freien Stellen:\n${fresh.map(c => `• ${STAFF_ROLES[c.role].icon} ${STAFF_ROLES[c.role].title}: ${c.name} (${c.age}) ${'★'.repeat(c.quality)} – ${formatMoneyShort(c.salary)}/J.`).join('\n')}\nZu finden unter ✍️ VERTRÄGE → STAB.`, 'staff', newISO);
    }
}

// Abfindung: halbes Jahresgehalt je verbleibender Saison (mindestens ein halbes Jahresgehalt)
function getStaffSeverance(s) {
    if (!s) return 0;
    const remaining = Math.max(1, (s.untilYear || getCurrentSeasonEndYear()) - getCurrentSeasonEndYear() + 1);
    return Math.round((s.salary || 0) * 0.5 * remaining / 10000) * 10000;
}

function processStaffContractsAtSeasonEnd(seasonEnd) {
    Object.keys(GameState.staff || {}).forEach(role => {
        const s = GameState.staff[role];
        if (s && (s.untilYear || 0) <= seasonEnd) {
            addInbox(STAFF_ROLES[role].icon, `${STAFF_ROLES[role].title} verabschiedet`, `Der Vertrag von ${s.name} (${'★'.repeat(s.quality)}) ist ausgelaufen. Die Position ist ab sofort unbesetzt – stelle unter ✍️ VERTRÄGE → STAB einen Nachfolger ein (jederzeit möglich).`, 'staff');
            GameState.staff[role] = null;
            refreshStaffApplicants(role);
        }
    });
}

// ==========================================
// TRAINERSTAB
// ==========================================
const STAFF_SALARY_STEPS = [0.85, 0.90, 0.95, 1.00, 1.05, 1.10, 1.15, 1.20, 1.30].map(v => ({ value: v, label: v === 1 ? 'Forderung' : `${v > 1 ? '+' : '-'}${Math.round(Math.abs(v - 1) * 100)}%` }));
const staffScore = (step, years) => step + 0.02 * (years - 1);

function buildStaffTabHtml() {
    ensureStaffOffersInitialized(false);
    const seasonEnd = getCurrentSeasonEndYear();
    let negotiationHtml = "";
    if (activeNegotiation && activeNegotiation.kind === 'staff') {
        const cand = GameState.staffOffers.find(o => o.id === activeNegotiation.targetId);
        if (cand) {
            const role = STAFF_ROLES[cand.role];
            const n = activeNegotiation;
            const salOpts = STAFF_SALARY_STEPS.map(s => ({ value: s.value, label: `${formatMoneyShort(Math.round(cand.salary * s.value / 10000) * 10000)} (${s.label})` }));
            const yearOpts = [1, 2, 3].map(y => ({ value: y, label: `${y} ${y === 1 ? 'Jahr' : 'Jahre'} (bis ${seasonEnd + y - 1})` }));
            negotiationHtml = buildNegotiationPanelHtml({
                title: `${role.icon} ${role.title.toUpperCase()}: ${cand.name}`,
                infoHtml: `<p>Qualität: <strong>${'★'.repeat(cand.quality)}${'☆'.repeat(5 - cand.quality)}</strong> • Alter: ${cand.age} • Gehaltsforderung: <strong>${formatMoneyShort(cand.salary)}/J.</strong>${cand.prefYears ? ` • Wunsch: ${cand.prefYears} ${cand.prefYears === 1 ? 'Jahr' : 'Jahre'}` : ''}</p><p style="font-size:0.66rem; color:var(--ic-mint);">${role.desc}</p>`,
                optionsHtml: `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                        ${negoSelectHtml('nego-staff-salary', 'GEHALT / JAHR', salOpts, n.sel.salary ?? 1.0)}
                        ${negoSelectHtml('nego-staff-years', 'LAUFZEIT', yearOpts, n.sel.years ?? (cand.prefYears || 2))}
                    </div>`,
                successText: `${cand.name} ist ab sofort dein neuer ${role.title}!`,
                abortText: `${cand.name} hat abgesagt und steht nicht mehr zur Verfügung.`
            });
        }
    }

    const roleCard = (roleKey) => {
        const role = STAFF_ROLES[roleKey];
        const cur = GameState.staff[roleKey];
        const offers = GameState.staffOffers.filter(o => o.role === roleKey);
        return `
            <div class="sponsor-card ${cur ? 'active-deal' : ''}">
                <div class="sponsor-card-header"><strong>${role.icon} ${role.title}</strong><span class="sponsor-tag">${cur ? 'BESETZT' : 'VAKANT'}</span></div>
                <p style="font-size:0.66rem; color:#444;">${role.desc}</p>
                ${cur ? `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px; font-size:0.72rem;">
                        <span><strong>${cur.name}</strong> ${'★'.repeat(cur.quality)} • ${formatMoneyShort(cur.salary)}/J. • bis ${cur.untilYear}</span>
                        <button type="button" class="mini-action-btn sell btn-fire-staff" data-role="${roleKey}" style="width:auto; padding:3px 6px;" title="Abfindung ${formatMoneyShort(getStaffSeverance(cur))}">ENTLASSEN</button>
                    </div>
                ` : (offers.length ? offers.map(o => {
                    const blocked = isNegoBlocked('staff:' + o.id);
                    return `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px; font-size:0.70rem; background:#fff; border:1px solid #b5bab7; padding:4px 6px;">
                        <span><strong>${o.name}</strong> (${o.age}) ${'★'.repeat(o.quality)}${'☆'.repeat(5 - o.quality)} • ${formatMoneyShort(o.salary)}/J.</span>
                        <button type="button" class="mini-action-btn btn-open-staff" data-sid="${o.id}" style="width:auto; padding:3px 6px;" ${blocked ? 'disabled' : ''}>${blocked ? '🔒' : 'VERHANDELN'}</button>
                    </div>`;
                }).join('') : `<p style="font-size:0.66rem; color:#555; margin-top:4px;">Aktuell keine Bewerber – neue Kandidaten melden sich in Kürze.</p>`)}
            </div>
        `;
    };
    const coachKeys = Object.keys(STAFF_ROLES).filter(k => STAFF_ROLES[k].group !== 'emp');
    const empKeys = Object.keys(STAFF_ROLES).filter(k => STAFF_ROLES[k].group === 'emp');
    const roleCards = `
        <h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:6px;">🧑‍🏫 TRAINERSTAB</h3>
        ${coachKeys.map(roleCard).join('')}
        <h3 style="font-size:0.80rem; color:var(--ic-green); margin:10px 0 6px 0;">🏢 MITARBEITER</h3>
        <p style="font-size:0.64rem; color:#444; margin-bottom:6px;">Gute Mitarbeiter (viele ★) sorgen öfter für positive Ereignisse, schlechte auch mal für Ärger.</p>
        ${empKeys.map(roleCard).join('')}`;

    return `
        <div class="bmh-box" style="padding:6px; font-size:0.66rem;">📅 Vorstellungsgespräch mit einem Kandidaten (Gehalt −10 %) oder Stabsbesprechung (Training +8 %): <button type="button" class="sort-btn btn-open-agenda" data-grp="talks">TERMIN PLANEN</button></div>
        <p style="font-size:0.64rem; color:#444; margin-bottom:6px;">Trainerstab und Mitarbeiter kannst du jederzeit einstellen und entlassen – auch während der Saison. Das Gehalt wird pro Liga-Spieltag abgerechnet.</p>
        ${negotiationHtml}
        <div class="bmh-box" style="padding:8px;">${roleCards}</div>
    `;
}

function bindStaffTabEvents(viewport) {
    const club = GameState.clubs[GameState.activeClubId];
    viewport.querySelectorAll('.btn-open-staff').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const sid = e.currentTarget.dataset.sid;
            const cand = GameState.staffOffers.find(o => o.id === sid);
            if (!cand) return;
            negoStart({ kind: 'staff', voice: 'staff', key: 'staff:' + sid, targetId: sid, name: cand.name, reservation: negoRandomReservation(0.90, 1.08) + 0.02 * (cand.quality - 3) });
            renderContractsView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });
    viewport.querySelectorAll('.btn-fire-staff').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const roleKey = e.currentTarget.dataset.role;
            const cur = GameState.staff[roleKey];
            if (!cur || !club) return;
            const severance = getStaffSeverance(cur);
            if (!confirm(`${cur.name} wirklich entlassen?\nVertrag bis ${cur.untilYear} • Abfindung: ${formatMoneyShort(severance)}`)) return;
            bookMoney('staff', -severance);
            GameState.staff[roleKey] = null;
            const fresh = refreshStaffApplicants(roleKey);       // v1.30: sofort neue, zufällige Bewerber
            addInbox(STAFF_ROLES[roleKey].icon, `${STAFF_ROLES[roleKey].title} entlassen`, `${cur.name} wurde freigestellt. Abfindung: ${formatMoneyShort(severance)}.\nFür die Stelle haben sich bereits ${fresh.length} neue Kandidaten gemeldet.`, 'staff');
            saveGame();
            renderHeader();
            renderContractsView(viewport);
        });
    });
    if (activeNegotiation && activeNegotiation.kind === 'staff') {
        bindNegotiationPanel({
            onClose: () => renderContractsView(viewport),
            onSubmit: () => {
                const cand = GameState.staffOffers.find(o => o.id === activeNegotiation.targetId);
                if (!cand || !club) return;
                const salMult = parseFloat(document.getElementById('nego-staff-salary').value) || 1.0;
                const years = parseInt(document.getElementById('nego-staff-years').value, 10) || 2;
                activeNegotiation.sel = { salary: salMult, years };
                const salary = Math.round(cand.salary * salMult / 10000) * 10000;
                const n = negoSubmit(staffScore(salMult, years), `${formatMoneyShort(salary)}/J., ${years} J.`, (res, mood) => {
                    if (mood === 'angry') return '';
                    const step = findSufficientStep(STAFF_SALARY_STEPS, v => staffScore(v, years), res);
                    return step ? `Bei ${years} J. Laufzeit wäre er mit ${formatMoneyShort(Math.round(cand.salary * step.value / 10000) * 10000)}/J. dabei.` : 'Er erwartet mehr, als du maximal bieten kannst – versuche eine längere Laufzeit.';
                });
                if (n.status === 'accepted') {
                    GameState.staff[cand.role] = { ...cand, salary, untilYear: getCurrentSeasonEndYear() + years - 1 };
                    GameState.staffOffers = GameState.staffOffers.filter(o => o.id !== cand.id);
                    ensureStaffOffersInitialized();
                    addInbox(STAFF_ROLES[cand.role].icon, `Neuer ${STAFF_ROLES[cand.role].title}`, `${cand.name} (${'★'.repeat(cand.quality)}) hat unterschrieben: ${formatMoneyShort(salary)}/J. bis ${getCurrentSeasonEndYear() + years - 1}.`, 'staff');
                    setStatus(`🤝 ${cand.name} eingestellt!`);
                } else if (n.status === 'aborted') {
                    GameState.staffOffers = GameState.staffOffers.filter(o => o.id !== cand.id);
                    ensureStaffOffersInitialized();                 // freie Stelle: Bewerberliste wird wieder aufgefüllt
                }
                saveGame();
                renderHeader();
                renderContractsView(viewport);
            }
        });
    }
}

