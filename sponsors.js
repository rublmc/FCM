// ==========================================
// FC MANAGER 27 - MODUL: SPONSOREN & STADIONNAME (v1.24)
// Sponsorenangebote, Trikotsponsor, Namensrechte am Stadion und Sponsoren-Verhandlung. Vorher in club.js.
// ==========================================

// ==========================================
// SPONSOREN & STADION INITIALISIERUNG
// ==========================================
function ensureSponsorOffersInitialized(forceRegenerate = false) {
    if (!GameState.activeClubId) return;
    if (!forceRegenerate &&
        GameState.sponsors.clubId === GameState.activeClubId &&
        Array.isArray(GameState.sponsors.offersMain) && GameState.sponsors.offersMain.length > 0 &&
        Array.isArray(GameState.sponsors.offersBoards) && GameState.sponsors.offersBoards.length > 0) {
        return;
    }

    const club = GameState.clubs[GameState.activeClubId];
    const league = club ? GameState.leagues[club.leagueId] : null;
    const isTopTier = !league || (league.tier || 1) === 1;
    const squad = getClubPlayers();
    const avgStrength = squad.length > 0
        ? squad.reduce((sum, p) => sum + p.rating, 0) / squad.length
        : (isTopTier ? 7.2 : 6.2);

    const galaMult = GameState.preseason?.sponsorBonusMult || 1.0;
    // Größere / stärkere Vereine sind für Sponsoren deutlich attraktiver
    const scale = (isTopTier ? Math.max(0.8, Math.pow(avgStrength / 7.0, 6) * 1.2) : Math.max(0.3, (avgStrength / 6.5) * 0.45)) * galaMult * getRevCalib(club.id);
    const pickThree = (pool) => [...pool].sort(() => Math.random() - 0.5).slice(0, 3);

    const mainBrands = pickThree(SPONSOR_BRANDS_MAIN);
    const offersMain = mainBrands.map((b, idx) => {
        const basePerMatch = Math.round((320000 * scale) / 10000) * 10000;
        if (b.style === "Sicher") {
            return {
                id: `sp_main_${Date.now()}_${idx}`,
                slot: "main",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: Math.round(basePerMatch * 1.15),
                winBonus: Math.round(basePerMatch * 0.25),
                signOnBonus: Math.round(basePerMatch * 2.2)
            };
        } else if (b.style === "Erfolg") {
            return {
                id: `sp_main_${Date.now()}_${idx}`,
                slot: "main",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: Math.round(basePerMatch * 0.78),
                winBonus: Math.round(basePerMatch * 0.85),
                signOnBonus: Math.round(basePerMatch * 3.5)
            };
        } else {
            return {
                id: `sp_main_${Date.now()}_${idx}`,
                slot: "main",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: basePerMatch,
                winBonus: Math.round(basePerMatch * 0.50),
                signOnBonus: Math.round(basePerMatch * 2.8)
            };
        }
    });

    const boardBrands = pickThree(SPONSOR_BRANDS_BOARDS);
    const offersBoards = boardBrands.map((b, idx) => {
        const baseHomeMatch = Math.round((160000 * scale) / 5000) * 5000;
        if (b.style === "Sicher") {
            return {
                id: `sp_brd_${Date.now()}_${idx}`,
                slot: "boards",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: Math.round(baseHomeMatch * 1.15),
                winBonus: Math.round(baseHomeMatch * 0.20),
                signOnBonus: Math.round(baseHomeMatch * 1.8)
            };
        } else if (b.style === "Erfolg") {
            return {
                id: `sp_brd_${Date.now()}_${idx}`,
                slot: "boards",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: Math.round(baseHomeMatch * 0.80),
                winBonus: Math.round(baseHomeMatch * 0.75),
                signOnBonus: Math.round(baseHomeMatch * 2.6)
            };
        } else {
            return {
                id: `sp_brd_${Date.now()}_${idx}`,
                slot: "boards",
                name: b.name,
                sector: b.sector,
                style: b.style,
                perMatch: baseHomeMatch,
                winBonus: Math.round(baseHomeMatch * 0.45),
                signOnBonus: Math.round(baseHomeMatch * 2.2)
            };
        }
    });

    GameState.sponsors.clubId = GameState.activeClubId;
    GameState.sponsors.offersMain = offersMain;
    GameState.sponsors.offersBoards = offersBoards;
    GameState.sponsors.offersKit = generateKitOffers(scale);
    saveGame();
}

// Ausrüster & Fanartikel: Fixum je Ligaspiel + Beteiligung an den Fanartikel-Einnahmen
function generateKitOffers(scale) {
    const pick = [...SPONSOR_BRANDS_KIT].sort(() => Math.random() - 0.5).slice(0, 3);
    const base = Math.round((140000 * scale) / 5000) * 5000;
    return pick.map((b, idx) => {
        const m = b.style === 'Sicher' ? 1.15 : (b.style === 'Erfolg' ? 0.8 : 1.0);
        return {
            id: `sp_kit_${Date.now()}_${idx}`,
            slot: 'kit', name: b.name, sector: b.sector, style: b.style,
            perMatch: Math.round(base * m / 5000) * 5000,
            winBonus: Math.round(base * (b.style === 'Erfolg' ? 0.6 : 0.25) / 5000) * 5000,
            signOnBonus: Math.round(base * (b.style === 'Erfolg' ? 3.0 : 2.2) / 5000) * 5000
        };
    });
}

function ensureKitOffers() {
    if (!Array.isArray(GameState.sponsors.offersKit) || (GameState.sponsors.offersKit.length === 0 && !GameState.sponsors.kit)) {
        const club = GameState.clubs[GameState.activeClubId];
        const lg = club ? GameState.leagues[club.leagueId] : null;
        const avg = getClubAverageRating(GameState.activeClubId);
        const top = !lg || (lg.tier || 1) === 1;
        const scale = (top ? Math.max(0.8, Math.pow(avg / 7.0, 6) * 1.2) : Math.max(0.3, (avg / 6.5) * 0.45)) * getRevCalib(club.id);
        GameState.sponsors.offersKit = generateKitOffers(scale);
    }
}

function sponsorPoolKey(slot) {
    if (slot === 'naming') return 'offersNaming';
    return slot === 'main' ? 'offersMain' : (slot === 'kit' ? 'offersKit' : 'offersBoards');
}

// ==========================================
// v1.22: STADIONNAMEN-SPONSOR
// Zahlt pro Heimspiel und eine hohe Antrittsprämie. Das Stadion trägt solange den Sponsornamen.
// Je größer & bekannter das Stadion, desto mehr Geld. Traditionsfans mögen das nicht (Fan-Stimmung sinkt beim Abschluss).
// ==========================================
function getStadiumDisplayName(club) {
    if (!club) return 'Stadion';
    const n = GameState.sponsors && GameState.sponsors.naming;
    if (club.id === GameState.activeClubId && n && n.stadiumName) return n.stadiumName;
    return (club.stadium && club.stadium.name) || `${club.name} Arena`;
}

function generateNamingOffers() {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return [];
    const cap = (club.stadium && club.stadium.capacity) || 15000;
    const lg = GameState.leagues[club.leagueId];
    const top = !lg || (lg.tier || 1) === 1;
    const base = Math.round((cap * (top ? 9 : 4.5)) * getRevCalib(club.id) / 5000) * 5000;      // pro Heimspiel
    const pick = [...SPONSOR_BRANDS_NAMING].sort(() => Math.random() - 0.5).slice(0, 3);
    return pick.map((b, idx) => {
        const m = b.style === 'Sicher' ? 1.1 : (b.style === 'Erfolg' ? 0.85 : 1.0);
        return {
            id: `sp_nam_${Date.now()}_${idx}`, slot: 'naming', name: b.name, sector: b.sector, style: b.style,
            stadiumName: `${b.short} ${b.suffix}`,
            perMatch: Math.max(10000, Math.round(base * m / 5000) * 5000),
            winBonus: b.style === 'Erfolg' ? Math.round(base * 0.35 / 5000) * 5000 : 0,
            signOnBonus: Math.round(base * (b.style === 'Erfolg' ? 6 : 4.5) / 10000) * 10000
        };
    });
}

function ensureNamingOffers() {
    if (!Array.isArray(GameState.sponsors.offersNaming) || (GameState.sponsors.offersNaming.length === 0 && !GameState.sponsors.naming)) {
        GameState.sponsors.offersNaming = GameState.sponsors.naming ? [] : generateNamingOffers();
    }
}

const KIT_SHARE_STEPS = [
    { value: 0.10, label: '10% Fanartikel-Beteiligung (+20% Fanartikel-Erlös)' },
    { value: 0.15, label: '15% Fanartikel-Beteiligung (+30% Fanartikel-Erlös)' },
    { value: 0.20, label: '20% Fanartikel-Beteiligung (+40% Fanartikel-Erlös)' },
    { value: 0.25, label: '25% Fanartikel-Beteiligung (+50% Fanartikel-Erlös)' }
];

function ensureClubStadiumInitialized() {
    const club = GameState.clubs[GameState.activeClubId];
    if (!club) return;
    if (!club.stadium) {
        club.stadium = {
            name: `${club.name} Arena`,
            capacity: 18000,
            standing: 6000,
            seated: 12000,
            roof: false,
            ticketPrice: 22,
            vipLevel: 0
        };
    }
    if (typeof club.stadium.vipLevel !== 'number') {
        club.stadium.vipLevel = 0;
    }
    if (!club.stadium.name) club.stadium.name = `${club.name} Arena`;
    // Stadien aus Datenpaketen haben oft nur "capacity" -> in Steh-/Sitzplätze aufteilen
    if (typeof club.stadium.standing !== 'number' || typeof club.stadium.seated !== 'number') {
        const cap = club.stadium.capacity || 18000;
        club.stadium.standing = Math.round(cap * 0.35);
        club.stadium.seated = cap - club.stadium.standing;
        club.stadium.capacity = cap;
    }
    if (typeof club.stadium.ticketPrice !== 'number') {
        club.stadium.ticketPrice = 24;
    }
    if (typeof club.stadium.baseCapacity !== 'number') club.stadium.baseCapacity = club.stadium.capacity;
}

// weatherKey: Wetter am Spieltag • compId: Pokal/Europapokal (mehr Nachfrage, höhere Preise)
function calculateStadiumForecast(club, weatherKey = null, compId = null) {
    ensureClubStadiumInitialized();
    const st = club.stadium;
    const league = GameState.leagues[club.leagueId];
    const isTopTier = !league || (league.tier || 1) === 1;
    const idealPrice = isTopTier ? 28 : 19;
    const fanOcc = club.id === GameState.activeClubId ? getFanOccupancyBonus() : 0;
    const priceDiff = (st.ticketPrice || idealPrice) - idealPrice;
    const eventFanBoost = GameState.preseason?.fanBonus || 0;

    let occupancy = (isTopTier ? 0.88 : 0.76) + eventFanBoost + fanOcc;
    if (st.roof) occupancy += 0.06;
    if (st.vipLevel > 0) occupancy += st.vipLevel * 0.015;
    occupancy -= priceDiff * 0.018;
    if (weatherKey) occupancy += getWeather(weatherKey).crowd * (st.roof ? 0.4 : 1.0);
    const compBoost = { cl: 0.12, el: 0.06, ecl: 0.03, national: 0.05 }[compId] || 0;
    occupancy += compBoost;
    occupancy = Math.max(0.25, Math.min(1.0, occupancy));

    const expectedStanding = Math.round((st.standing || 0) * occupancy);
    const expectedSeated = Math.round((st.seated || 0) * occupancy);
    const totalVisitors = expectedStanding + expectedSeated;

    const basePrice = (st.ticketPrice || 24) * ({ cl: 1.6, el: 1.3, ecl: 1.15, national: 1.1 }[compId] || 1);
    const vipMult = 1 + (st.vipLevel || 0) * 0.15;
    const standingRev = expectedStanding * (basePrice * 0.65);
    const seatedRev = expectedSeated * (basePrice * 1.30 * vipMult);
    // Catering, Parken & Fanartikel am Spieltag
    const cateringRev = totalVisitors * (isTopTier ? 9 : 6);
    const totalMatchRevenue = Math.round(((standingRev + seatedRev + cateringRev) * getRevCalib(club.id)) / 1000) * 1000;

    return {
        occupancyPct: Math.round(occupancy * 100),
        totalVisitors,
        totalMatchRevenue
    };
}

// ==========================================
// MODUL: SPONSOREN (NUR IN DER SAISONVORBEREITUNG VERHANDELBAR!)
// ==========================================
const SPONSOR_DEMAND_STEPS = [
    { value: 1.00, label: "Angebot annehmen (100%)" },
    { value: 1.05, label: "+5% fordern" },
    { value: 1.10, label: "+10% fordern" },
    { value: 1.15, label: "+15% fordern" },
    { value: 1.20, label: "+20% fordern" },
    { value: 1.25, label: "+25% fordern" },
    { value: 1.30, label: "+30% fordern" }
];
const sponsorScore = (demand, years) => (1 + 0.03 * (years - 1)) / demand;
const sponsorYearsMult = (years) => (years >= 5 ? 1.25 : (years === 3 ? 1.16 : (years === 2 ? 1.08 : 1.0)));

function renderSponsorsView(viewport) {
    ensureSponsorOffersInitialized(false);
    ensureKitOffers();
    ensureNamingOffers();
    const club = GameState.clubs[GameState.activeClubId];
    const seasonEnd = getCurrentSeasonEndYear();
    const mainDeal = GameState.sponsors.main;
    const boardsDeal = GameState.sponsors.boards;
    const isPreseason = GameState.meta.phase === 'preseason';
    if (!isPreseason && activeNegotiation && activeNegotiation.kind === 'sponsor') activeNegotiation = null;

    const windowBannerHtml = isPreseason ? `
        <div class="open-window-banner">
            <strong>✅ SAISONVORBEREITUNG: VERHANDLUNGSFENSTER GEÖFFNET</strong>
            <p style="font-size:0.7rem; margin-top:2px;">Du kannst das Angebot direkt annehmen oder mehr fordern – aber Vorsicht: Überzogene Forderungen verärgern den Sponsor, nach 3 Runden ist Schluss!</p>
        </div>
    ` : `
        <div class="locked-banner">
            <strong>🔒 VERHANDLUNGSFENSTER GESCHLOSSEN</strong>
            <p style="font-size:0.7rem; margin-top:2px;">Sponsorenverträge können ausschließlich während der <strong>Saisonvorbereitung</strong> verhandelt werden.</p>
        </div>
    `;

    let negotiationHtml = "";
    if (isPreseason && activeNegotiation && activeNegotiation.kind === 'sponsor') {
        const slot = activeNegotiation.extra.slot;
        const pool = GameState.sponsors[sponsorPoolKey(slot)] || [];
        const offer = pool.find(o => o.id === activeNegotiation.targetId);
        if (offer) {
            const n = activeNegotiation;
            const slotLabel = offer.slot === 'main' ? 'Trikot- & Hauptsponsor' : (offer.slot === 'kit' ? 'Ausrüster & Fanartikel' : (offer.slot === 'naming' ? `Stadionname „${offer.stadiumName}“ – die Fans werden murren` : 'Bandenwerbung & Stadion'));
            const yearOpts = (offer.slot === 'naming' ? [2, 3, 5] : [1, 2, 3]).map(y => ({ value: y, label: `${y} ${y === 1 ? 'Jahr' : 'Jahre'} (bis ${seasonEnd + y - 1})${y > 1 ? ` • +${Math.round((sponsorYearsMult(y) - 1) * 100)}% Treue` : ''}` }));
            negotiationHtml = buildNegotiationPanelHtml({
                title: `💼 ${offer.name}`,
                infoHtml: `<p>${slotLabel} • ${offer.sector}</p>
                           <p>Basisangebot: Antritt <strong>${formatMoneyShort(offer.signOnBonus)}</strong> • Fix <strong>${formatMoneyShort(offer.perMatch)}/${['boards', 'naming'].includes(offer.slot) ? 'HS' : 'ST'}</strong> • Sieg <strong>+${formatMoneyShort(offer.winBonus)}</strong></p>
                           ${offer.slot === 'kit' ? `<p style="font-size:0.66rem;">👕 Zusätzlich verhandelbar: <strong>Beteiligung an den Fanartikel-Einnahmen</strong> (aktuell ca. ${formatMoneyShort(getAnnualMerchMoney(GameState.activeClubId))}/Saison). Mehr Beteiligung = höhere Einnahmen, aber der Ausrüster wird zögerlicher.</p>` : ''}
                           <p style="font-size:0.64rem; color:var(--ic-mint);">Das Basisangebot (100%${offer.slot === 'kit' ? ', 10% Beteiligung' : ''}) nimmt der Sponsor immer an.</p>`,
                optionsHtml: `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                        ${negoSelectHtml('nego-sp-demand', 'DEINE FORDERUNG', SPONSOR_DEMAND_STEPS, n.sel.demand ?? 1.0)}
                        ${negoSelectHtml('nego-sp-years', 'LAUFZEIT', yearOpts, n.sel.years ?? 2)}
                    </div>
                    ${offer.slot === 'kit' ? `<div style="margin-top:6px;">${negoSelectHtml('nego-sp-share', 'FANARTIKEL-BETEILIGUNG', KIT_SHARE_STEPS, n.sel.share ?? 0.10)}</div>` : ''}`,
                submitLabel: 'FORDERUNG STELLEN',
                successText: `Vertrag mit ${offer.name} unterschrieben!`,
                abortText: `${offer.name} hat das Angebot zurückgezogen.`
            });
        }
    }

    // v1.29: Abgeschlossene Verträge kompakt in EINER Liste, offene Plätze nur in der Vorbereitung aufgeklappt
    const activeRows = [];
    if (!UI.sponsorOpen) UI.sponsorOpen = {};
    const renderSlotSection = (slotKey, title, unitLabel, activeDeal, offersList) => {
        if (activeDeal && !UI.sponsorOpen[slotKey]) {
            activeRows.push(`<button type="button" class="sponsor-row btn-sp-toggle" data-slot="${slotKey}"><span>${title.split(' ')[0]} <strong>${escHtml(activeDeal.name)}</strong></span><span>${formatMoneyShort(activeDeal.perMatch)}/${unitLabel} • bis ${activeDeal.untilYear} ▸</span></button>`);
            return '';
        }
        if (!activeDeal && !isPreseason && !UI.sponsorOpen[slotKey]) {
            return `<button type="button" class="sponsor-row open btn-sp-toggle" data-slot="${slotKey}"><span>${title}</span><span>unbesetzt • ${offersList.length} Angebote ▸</span></button>`;
        }
        if (activeDeal) {
            return `
                <div class="bmh-box">
                    <h3 style="font-size:0.84rem; margin-bottom:6px;">${title}</h3>
                    <div class="sponsor-card active-deal">
                        <div class="sponsor-card-header"><strong>✅ ${activeDeal.name}</strong><span class="sponsor-tag">BIS ${activeDeal.untilYear}</span></div>
                        <p style="font-size:0.72rem; color:#333;">Branche: ${activeDeal.sector} (${activeDeal.years} J. Laufzeit)</p>
                        ${activeDeal.stadiumName ? `<p style="font-size:0.72rem;">🏟️ Stadionname: <strong>${escHtml(activeDeal.stadiumName)}</strong></p>` : ''}
                        <p style="font-size:0.75rem; margin-top:4px;">Fixum: <strong>${formatMoneyShort(activeDeal.perMatch)}/${unitLabel}</strong> • Siegprämie: <strong>+${formatMoneyShort(activeDeal.winBonus)}</strong>${typeof activeDeal.share === 'number' ? ` • 👕 Fanartikel-Beteiligung <strong>${Math.round(activeDeal.share * 100)}%</strong>` : ''}</p>
                    </div>
                </div>
            `;
        }
        return `
            <div class="bmh-box">
                <h3 style="font-size:0.84rem; margin-bottom:6px;">${title} ${isPreseason ? `(${offersList.length} Angebote)` : '(Unbesetzt)'}</h3>
                ${offersList.length === 0 ? '<p style="font-size:0.72rem;">Keine Angebote mehr – hol neue Angebote über die Agentur ein.</p>' : ''}
                ${offersList.map(o => {
                    const blocked = isNegoBlocked('sponsor:' + o.name);
                    return `
                    <div class="sponsor-card" style="${!isPreseason ? 'opacity:0.72;' : ''}">
                        <div class="sponsor-card-header"><strong>${o.name}</strong><span class="sponsor-tag">${o.style.toUpperCase()}</span></div>
                        <p style="font-size:0.68rem; color:#444;">${o.sector}${o.stadiumName ? ` • 🏟️ Stadion heißt dann <strong>„${escHtml(o.stadiumName)}“</strong>` : ''}</p>
                        <p style="font-size:0.73rem; margin-top:4px;">Antritt: <strong style="color:var(--ic-green);">+${formatMoneyShort(o.signOnBonus)}</strong> | Fix: <strong>${formatMoneyShort(o.perMatch)}/${unitLabel}</strong> | Sieg: <strong>+${formatMoneyShort(o.winBonus)}</strong></p>
                        <button type="button" class="bmh-btn ${isPreseason ? 'primary' : ''} small-btn btn-open-sponsor" data-slot="${slotKey}" data-oid="${o.id}" style="width:100%; margin-top:6px;" ${!isPreseason || blocked ? 'disabled' : ''}>
                            ${!isPreseason ? '🔒 NUR IN SAISONVORBEREITUNG MÖGLICH' : (blocked ? '🔒 GESPRÄCHSSPERRE' : '✍️ VERHANDELN')}
                        </button>
                    </div>`;
                }).join('')}
            </div>
        `;
    };

    const slotHtml = [
        renderSlotSection('main', '👕 TRIKOT- & HAUPTSPONSOR', 'ST', mainDeal, GameState.sponsors.offersMain),
        renderSlotSection('boards', '📺 BANDENWERBUNG & PARTNER', 'HS', boardsDeal, GameState.sponsors.offersBoards),
        renderSlotSection('kit', '🧢 AUSRÜSTER & FANARTIKEL', 'ST', GameState.sponsors.kit, GameState.sponsors.offersKit || []),
        renderSlotSection('naming', '🏟️ STADIONNAME', 'HS', GameState.sponsors.naming, GameState.sponsors.offersNaming || [])
    ].join('');
    viewport.innerHTML = `
        <h2 class="section-title">💼 SPONSOREN & WERBEPARTNER</h2>
        ${windowBannerHtml}
        ${negotiationHtml}
        ${activeRows.length ? `<div class="bmh-box" style="padding:6px;"><h3 style="font-size:0.80rem; color:var(--ic-green); margin-bottom:4px;">✅ LAUFENDE VERTRÄGE</h3>${activeRows.join('')}</div>` : ''}
        ${slotHtml}
        <div class="bmh-box" style="padding:6px; font-size:0.66rem;">📅 Persönlicher Termin mit den Sponsoren (Angebote +6 %): <button type="button" class="sort-btn btn-open-agenda" data-grp="talks">TERMIN PLANEN</button></div>
        ${(isPreseason && (!mainDeal || !boardsDeal || !GameState.sponsors.kit || !GameState.sponsors.naming)) ? `
            <div class="bmh-box">
                <button id="btn-refresh-sponsors" type="button" class="bmh-btn" style="width:100%; background:var(--ib-gold);">🔄 NEUE SPONSOREN-ANGEBOTE EINHOLEN (100k €)</button>
            </div>
        ` : ''}
    `;

    if (!isPreseason) return;

    viewport.querySelectorAll('.btn-sp-toggle').forEach(b => b.addEventListener('click', (e) => { const k = e.currentTarget.dataset.slot; UI.sponsorOpen[k] = !UI.sponsorOpen[k]; renderSponsorsView(viewport); }));
    viewport.querySelectorAll('.btn-open-sponsor').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (GameState.meta.phase !== 'preseason') return;
            const slot = e.currentTarget.dataset.slot;
            const oid = e.currentTarget.dataset.oid;
            const pool = GameState.sponsors[sponsorPoolKey(slot)] || [];
            const offer = pool.find(o => o.id === oid);
            if (!offer) return;
            const maxMult = negoRandomReservation(1.02, 1.24) + (offer.style === 'Erfolg' ? 0.04 : 0);
            // reservation <= 1 -> das eigene Basisangebot (100%, 1 Jahr) ist immer annehmbar
            negoStart({ kind: 'sponsor', voice: 'sponsor', key: 'sponsor:' + offer.name, targetId: oid, name: offer.name, reservation: 1 / maxMult, maxReservation: 1.0, extra: { slot } });
            renderSponsorsView(viewport);
            document.getElementById('main-viewport').scrollTop = 0;
        });
    });

    if (activeNegotiation && activeNegotiation.kind === 'sponsor') {
        bindNegotiationPanel({
            onClose: () => renderSponsorsView(viewport),
            onSubmit: () => {
                if (GameState.meta.phase !== 'preseason' || !club) return;
                const slot = activeNegotiation.extra.slot;
                const poolKey = sponsorPoolKey(slot);
                const offer = GameState.sponsors[poolKey].find(o => o.id === activeNegotiation.targetId);
                if (!offer) return;
                const demand = parseFloat(document.getElementById('nego-sp-demand').value) || 1.0;
                const years = parseInt(document.getElementById('nego-sp-years').value, 10) || 2;
                const shareEl = document.getElementById('nego-sp-share');
                const share = shareEl ? (parseFloat(shareEl.value) || 0.10) : null;
                activeNegotiation.sel = { demand, years, share };
                const shareFactor = share !== null ? (1 + (share - 0.10) * 2.5) : 1;
                const n = negoSubmit(sponsorScore(demand * shareFactor, years), `${Math.round(demand * 100)}% • ${years} J.${share !== null ? ` • ${Math.round(share * 100)}% Fanartikel` : ''}`, (res, mood) => {
                    if (mood === 'angry') return '';
                    const step = findMaxAcceptableStep(SPONSOR_DEMAND_STEPS, v => sponsorScore(v * shareFactor, years), res);
                    if (!step && share !== null && share > 0.10) return 'Bei dieser Fanartikel-Beteiligung sind wir raus – bitte weniger Beteiligung fordern.';
                    return step ? `Bei ${years} J. Laufzeit${share !== null ? ` und ${Math.round(share * 100)}% Beteiligung` : ''} ist höchstens „${step.label}“ drin.` : '';
                });
                if (n.status === 'accepted') {
                    const mult = demand * sponsorYearsMult(years);
                    const finalSignOn = Math.round((offer.signOnBonus * mult) / 5000) * 5000;
                    bookMoney('sponsors', finalSignOn);
                    GameState.sponsors[slot] = {
                        name: offer.name,
                        sector: offer.sector,
                        years,
                        untilYear: seasonEnd + (years - 1),
                        stadiumName: offer.stadiumName || undefined,
                        perMatch: Math.round((offer.perMatch * mult) / 5000) * 5000,
                        winBonus: Math.round((offer.winBonus * mult) / 5000) * 5000,
                        share: share !== null ? share : undefined
                    };
                    if (slot === 'naming') changeFanMood(-6, `Stadion wird umbenannt in „${offer.stadiumName}“`);
                    addInbox('💼', `Sponsorvertrag: ${offer.name}`, `${offer.name} ist neuer ${slot === 'main' ? 'Trikotsponsor' : (slot === 'kit' ? 'Ausrüster' : (slot === 'naming' ? `Namenssponsor – das Stadion heißt ab sofort „${offer.stadiumName}“. Viele Fans sind wenig begeistert (−6 Fan-Stimmung)` : 'Bandenpartner'))} bis ${seasonEnd + years - 1}. Antrittsprämie: +${formatMoneyShort(finalSignOn)}.${share !== null ? ` Fanartikel-Beteiligung: ${Math.round(share * 100)}%.` : ''}`, 'sponsor');
                    setStatus(`💼 Vertrag mit ${offer.name} unterschrieben (+${formatMoneyShort(finalSignOn)} Antritt)!`);
                } else if (n.status === 'aborted') {
                    GameState.sponsors[poolKey] = GameState.sponsors[poolKey].filter(o => o.id !== offer.id);
                }
                saveGame();
                renderHeader();
                renderSponsorsView(viewport);
            }
        });
    }

    const refreshSpBtn = document.getElementById('btn-refresh-sponsors');
    if (refreshSpBtn) {
        refreshSpBtn.addEventListener('click', () => {
            if (GameState.meta.phase !== 'preseason' || !club) return;
            if (club.budget < 100000) {
                alert("Nicht genügend Budget für die Agentur-Gebühr (100k €)!");
                return;
            }
            bookMoney('other', -100000);
            activeNegotiation = null;
            ensureSponsorOffersInitialized(true);
            if (GameState.sponsors.kit) GameState.sponsors.offersKit = [];
            GameState.sponsors.offersNaming = GameState.sponsors.naming ? [] : generateNamingOffers();
            renderHeader();
            setStatus("Neue Sponsoren-Angebote eingetroffen (-100k €)!");
            renderSponsorsView(viewport);
        });
    }
}

