// ==========================================
// FC MANAGER - STARTBILDSCHIRM & SETUP-WIZARD
// ==========================================

// GameState, Speicher- & Datenbank-Funktionen kommen aus storage.js/data.js (wird in start.html vorher geladen)
let setupStep = 0; // 0 = Titelbildschirm, 1 = Managername, 2 = Land, 3 = Verein, 50 = Spielstände, 99 = Daten-Import
let setupNewGame = false; // true, solange ein neues Spiel eingerichtet wird (alter Spielstand wird nicht überschrieben)
let setupDataReturn = 0;
let worldChoice = { mode: 'all', custom: [] };                         // Spielwelt-Auswahl beim neuen Spiel

const COUNTRY_NAMES = {
    "DE": "🇩🇪 Deutschland",
    "EN": "🏴󠁧󠁢󠁥󠁮󠁧󠁿 England",
    "ES": "🇪🇸 Spanien",
    "IT": "🇮🇹 Italien",
    "FR": "🇫🇷 Frankreich",
    "AT": "🇦🇹 Österreich",
    "CH": "🇨🇭 Schweiz",
    "PT": "🇵🇹 Portugal",
    "NL": "🇳🇱 Niederlande",
    "BE": "🇧🇪 Belgien",
    "TR": "🇹🇷 Türkei",
    "GR": "🇬🇷 Griechenland",
    "NO": "🇳🇴 Norwegen",
    "CZ": "🇨🇿 Tschechien",
    "SK": "🇸🇰 Slowakei",
    "UA": "🇺🇦 Ukraine",
    "RU": "🇷🇺 Russland"
};

document.addEventListener('DOMContentLoaded', () => {
    FCMStart(startSetupAfterStorage);
});

function startSetupAfterStorage() {
    loadGameState();
    document.getElementById('btn-setup-admin').addEventListener('click', () => {
        setupDataReturn = 0;
        setupStep = 99;
        renderSetup();
    });
    const modeButton=document.getElementById('fresh-setup-mode');
    function updateModeButton() {
        const dark=document.documentElement.dataset.colorMode==='dark';
        modeButton.setAttribute('aria-pressed',String(dark));
        modeButton.textContent=dark?'Hell':'Dunkel';
    }
    modeButton.addEventListener('click',()=>{
        setFreshMode(document.documentElement.dataset.colorMode==='dark'?'light':'dark');
        updateModeButton();
    });
    updateModeButton();
    renderSetup();
}

const SETUP_EMPTY_STATE = JSON.stringify(GameState);

function loadGameState() {
    GameState = JSON.parse(SETUP_EMPTY_STATE);
    const id = getActiveSlotId();
    const saved = id ? storeGet(slotKey(id)) : null;
    if (saved) {
        try {
            const parsed = readSavedState(saved);
            GameState = { ...GameState, ...parsed };
            GameState.meta = { ...GameState.meta, ...(parsed.meta || {}) };
            return;
        } catch (e) {
            console.error(e);
        }
    }
}

function saveGameState() {
    const id = getActiveSlotId();
    if (setupNewGame || !id || !GameState.activeClubId) return Promise.resolve();
    try {
        return saveSlotAtomic(id, encodeSaveState(GameState), GameState).then(ok => {
            if (!ok) alert("⚠️ Der Spielstand konnte nicht gespeichert werden (Speicher voll oder privater Modus).");
            return ok;
        });
    } catch (e) {
        alert("⚠️ Browser-Speicher voll! Dein Browser unterstützt kein IndexedDB – bitte weniger Länderpakete laden.");
        return Promise.resolve(false);
    }
}

function setSetupStatus(msg) {
    document.getElementById('setup-status').textContent = msg;
}

function renderSetup() {
    const viewport = document.getElementById('setup-viewport');
    const slots = getSlotIndex();
    const activeId = getActiveSlotId();
    const activeMeta = slots.find(s => s.id === activeId) || null;
    const hasSavegame = Boolean(activeMeta);

    if (setupStep === 0) {
        viewport.innerHTML = `
            <div class="ng-career-home"><div class="opening-match">
                <section class="ng-career-hero">
                    
                    <div class="ng-career-info"><header class="season-heading">
                    <h2 class="kickoff-title">${hasSavegame ? 'Deine Karriere' : 'Saisonstart'}</h2></header>
                    <p>${hasSavegame ? escHtml(activeMeta.manager+' · '+activeMeta.club) : 'Übernimm einen Verein und plane deine Saison.'}</p>
                    ${hasSavegame ? `<button id="btn-continue-game" class="bmh-btn primary">Spielstand fortsetzen</button>` :
                        `<button id="btn-new-game" class="bmh-btn primary" >Neues Spiel</button>`}
                    ${hasSavegame ? `<p>${escHtml(describeSlotProgress(activeMeta))}</p>` : ''}
                    </div>
                </section>
                </div><section class="bmh-box fresh-start-actions">
                    <header class="panel-heading"><h3>Spielstände und Daten</h3></header>
                    <button id="btn-goto-slots" class="bmh-btn">Spielstände verwalten (${slots.length})</button>
                    ${hasSavegame ? `<button id="btn-new-game" class="bmh-btn" >Neues Spiel</button>` : ''}
                    <button id="btn-goto-import" class="bmh-btn">Datenverwaltung</button>
                </section>
                <div class="bmh-box fcm-app-entry">
                    <div><h3>App & Offline</h3><span data-fcm-mobile-summary>Installation und Offline-Status</span></div>
                    <button type="button" class="bmh-btn" data-fcm-mobile-open>Öffnen</button>
                </div>
            </div>`;
 
        if (hasSavegame) {
        document.getElementById('btn-continue-game').addEventListener('click', () => {
                storeFlush().then(() => { window.location.href = 'index.html'; });
            });
        }

        document.getElementById('btn-goto-slots').addEventListener('click', () => {
            setupStep = 50;
            renderSetup();
        });

        document.getElementById('btn-new-game').onclick = () => { setupStep = 10; renderSetup(); };
        document.getElementById('btn-goto-import').onclick = () => { setupDataReturn=0; setupStep=99; renderSetup(); };
        return;
    }

    if (setupStep === 10) {
        const installed=PackageStore.all().filter(item=>item.manifest.packageType==='database');
        const legacy=loadDatabaseSnapshot();
        viewport.innerHTML=`
            <section class="bmh-box">
                <header class="panel-heading"><h2>Datenbank für die neue Karriere</h2></header>
                <button class="bmh-btn primary" data-career-db="fictional">Mit fiktiven Spielern und Vereinen spielen</button>
                ${installed.map(item=>`<button class="bmh-btn" data-career-db="${escAttr(item.key)}">${escHtml(item.manifest.name)} · ${escHtml(item.manifest.version)}</button>`).join('')}
                ${legacy?.players?.length?`<button class="bmh-btn" data-career-db="legacy">Bisherige lokale Datenbank verwenden</button>`:''}
                <button class="bmh-btn" id="btn-career-db-import">Eigene Fußballdatenbank importieren</button>
                <button class="bmh-btn" id="btn-career-db-back">Zurück</button>
            </section>`;
        viewport.querySelectorAll('[data-career-db]').forEach(button=>button.onclick=()=>{
            const key=button.dataset.careerDb;
            const item=PackageStore.get(key);
            const db=key==='fictional'?buildFictionalDatabase():key==='legacy'?legacy:item?.data;
            if (!db) return;
            const manager=GameState.meta.managerName || '';
            GameState=JSON.parse(SETUP_EMPTY_STATE);
            GameState.meta.managerName=manager;
            useCareerDatabase(key==='fictional'?db:deepCopy(db), key==='fictional'?FICTIONAL_DB_ID:key==='legacy'?'legacy-2026-27':item.manifest.packageId);
            setupNewGame=true;
            setupStep=1;
            renderSetup();
        });
        document.getElementById('btn-career-db-import').onclick=()=>{setupDataReturn=10;setupStep=99;renderSetup();};
        document.getElementById('btn-career-db-back').onclick=()=>{setupStep=0;renderSetup();};
        return;
    }

    // SCHRITT 1: SPIELERNAME / MANAGERNAME
    if (setupStep === 1) {
        viewport.innerHTML = `
            <h2 class="section-title">SCHRITT 1 / 4: MANAGER-PROFIL</h2>
            <div class="bmh-box">
                <p data-ui="mb-8">Wie lautet dein Name als Trainer & Manager?</p>
                <input type="text" id="input-manager-name" class="bmh-input" placeholder="z.B. Michi" value="${escAttr(GameState.meta.managerName || '')}" maxlength="24">
                <p id="setup-name-hint" class="setup-hint" data-ui="show-none">⚠️ Bitte gib deinen Manager-Namen ein.</p>
                <div data-ui="show-flex gap-8 mt-8">
                    <button id="btn-step1-back" class="bmh-btn" data-ui="flex-1">‹ Zurück</button>
                    <button id="btn-step1-next" class="bmh-btn primary" data-ui="flex-2">WEITER ZUM LAND ›</button>
                </div>
            </div>
        `;

        const inputEl = document.getElementById('input-manager-name');
        inputEl.addEventListener('input', () => { document.getElementById('setup-name-hint').style.display = 'none'; });
        inputEl.focus();

        document.getElementById('btn-step1-back').addEventListener('click', () => {
            setupNewGame = false;
            loadGameState();
            setupStep = 0;
            renderSetup();
        });

        document.getElementById('btn-step1-next').addEventListener('click', () => {
            // Zeichen, die HTML auslösen könnten, gar nicht erst übernehmen (Name erscheint in vielen Texten)
            const name = inputEl.value.replace(/[<>"'`&]/g, '').trim();
            if (!name) {
                document.getElementById('setup-name-hint').style.display = 'block';
                inputEl.focus();
                return;
            }
            GameState.meta.managerName = name;
            saveGameState();
            setSetupStatus(`Manager: ${name}`);
            setupStep = 15;
            renderSetup();
        });
        return;
    }

    // SCHRITT 15: SPIELWELT – WELCHE LÄNDER SIND SELBST SPIELBAR?
    if (setupStep === 15) {
        renderWorldChoice(viewport);
        return;
    }

    // SCHRITT 2: LAND WÄHLEN
    if (setupStep === 2) {
        const countries = [...new Set(Object.values(GameState.leagues).map(l => l.country || "DE"))]
            .filter(c => isPlayableCountry(c))
            .sort((a, b) => (TOP_COUNTRIES.indexOf(a) + 1 || 99) - (TOP_COUNTRIES.indexOf(b) + 1 || 99));

        viewport.innerHTML = `
            <h2 class="section-title">SCHRITT 3 / 4: LAND WÄHLEN</h2>
            <div class="bmh-box">
                <p data-ui="mb-10">Hallo <strong>${escHtml(GameState.meta.managerName)}</strong>! In welchem Land möchtest du deine Karriere starten?</p>
                ${countries.map(code => {
                    const leagueCount = Object.values(GameState.leagues).filter(l => (l.country || "DE") === code).length;
                    const clubCount = Object.values(GameState.clubs).filter(c => {
                        const lg = GameState.leagues[c.leagueId];
                        return lg && (lg.country || "DE") === code;
                    }).length;
                    return `
                        <button class="bmh-btn country-select-btn" data-country="${code}" data-ui="width-100pct align-left mb-8 p-12 show-flex justify-space-between items-center">
                            <span>${COUNTRY_NAMES[code] || code}</span>
                            <span data-ui="text-caption fg-good">${leagueCount} Ligen • ${clubCount} Vereine ›</span>
                        </button>
                    `;
                }).join('')}
                <button id="btn-step2-back" class="bmh-btn" data-ui="width-100pct mt-4">‹ Zurück</button>
            </div>
        `;

        document.querySelectorAll('.country-select-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                GameState.meta.selectedCountry = e.currentTarget.dataset.country;
                saveGameState();
                setSetupStatus(`Land gewählt: ${COUNTRY_NAMES[GameState.meta.selectedCountry] || GameState.meta.selectedCountry}`);
                setupStep = 3;
                renderSetup();
            });
        });

        document.getElementById('btn-step2-back').addEventListener('click', () => {
            setupStep = 15;
            renderSetup();
        });
        return;
    }

    // SCHRITT 3: VEREIN WÄHLEN
    if (setupStep === 3) {
        const selectedCountry = GameState.meta.selectedCountry || "DE";
        const countryLeagues = Object.values(GameState.leagues)
            .filter(l => (l.country || "DE") === selectedCountry)
            .sort((a, b) => (a.tier || 1) - (b.tier || 1));

        const squadRatings = new Map();
        for (const { clubId, rating } of GameState.players) {
            const row = squadRatings.get(clubId) || { sum: 0, count: 0 };
            row.sum += rating;
            row.count++;
            squadRatings.set(clubId, row);
        }
        let leaguesHtml = countryLeagues.map(league => {
            const clubsInLeague = Object.values(GameState.clubs).filter(c => c.leagueId === league.id);
            return `
                <div class="bmh-box">
                    <h3 data-ui="mb-8"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#cups"/></svg> ${league.name}</h3>
                    ${clubsInLeague.map(c => {
                        const ratings = squadRatings.get(c.id);
                        const avgRating = ratings ? (ratings.sum / ratings.count).toFixed(1) : '-';
                        return `
                            <button class="bmh-btn club-pick-btn" data-club="${c.id}" data-ui="width-100pct align-left mb-6 p-9 show-flex justify-space-between items-center">
                                <span data-ui="ws-normal max-width-62pct">${c.name}</span>
                                <span data-ui="text-caption">Ø ${avgRating} | ${formatMoneyShort(c.budget)} ›</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            `;
        }).join('');

        viewport.innerHTML = `
            <h2 class="section-title">SCHRITT 4 / 4: VEREIN WÄHLEN</h2>
            ${leaguesHtml}
            <button id="btn-step3-back" class="bmh-btn" data-ui="width-100pct mb-12">‹ Zurück zur Länderauswahl</button>
        `;

        let creatingCareer = false;
        const choices = viewport.querySelectorAll('.club-pick-btn, #btn-step3-back');
        choices.forEach(btn => {
            if (btn.id === 'btn-step3-back') return;
            btn.addEventListener('click', (e) => {
                if (creatingCareer) return;
                creatingCareer = true;
                choices.forEach(choice => { choice.disabled = true; });
                const clubId = e.currentTarget.dataset.club;
                // Neues Spiel = neuer Spielstand (alte Spielstände bleiben erhalten)
                const newId = createSlotId();
                let pSave;
                try {
                    resetCareerFields(clubId);
                    pSave = saveSlotAtomic(newId, encodeSaveState(GameState), GameState, { activate: true });
                }
                catch (err) { pSave = Promise.resolve(false); }
                pSave.then(ok => {
                    if (!ok) {
                        creatingCareer = false;
                        choices.forEach(choice => { choice.disabled = false; });
                        alert('⚠️ Der neue Spielstand konnte nicht gespeichert werden (Speicher voll oder privater Modus). Bitte weniger Länderpakete laden oder Speicher freigeben.');
                        return;
                    }
                    setupNewGame = false;
                    storeFlush().then(() => { window.location.href = 'index.html'; });
                });
            });
        });

        document.getElementById('btn-step3-back').addEventListener('click', () => {
            setupStep = 2;
            renderSetup();
        });
        return;
    }

    // SCHRITT 50: SPIELSTÄNDE VERWALTEN
    if (setupStep === 50) {
        renderSlotsPage(viewport);
        return;
    }

    if (setupStep === 99) {
        viewport.innerHTML=packageManagerHtml(setupDataReturn===10?'database':undefined)+
            '<button id="btn-import-back" class="bmh-btn primary">Zurück</button>';
        bindPackageManager(viewport,renderSetup);
        document.getElementById('btn-import-back').onclick=()=>{ setupStep=setupDataReturn; renderSetup(); };
    }
}

function describeSlotProgress(s) {
    if (!s) return '';
    const ph = s.phase === 'preseason' ? `Vorbereitung W${s.preseasonWeek ?? "–"}` : (s.phase === 'winter' ? 'Winterpause' : `Spieltag ${s.matchday ?? "–"}`);
    return `Saison ${s.season || "–"} • ${ph}`;
}

function renderSlotsPage(viewport) {
    const slots = [...getSlotIndex()].sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
    const activeId = getActiveSlotId();
    const sizeKB = (id) => Math.round(((storeGet(slotKey(id)) || '').length) / 1024);
    viewport.innerHTML = `
        <h2 class="section-title"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#save"/></svg> SPIELSTÄNDE (${slots.length})</h2>
        <div class="bmh-box" data-ui="text-caption">
            Jedes neue Spiel bekommt einen eigenen Spielstand. Gespeichert wird automatisch nach jedem Spieltag und jeder Woche.
            <strong>Zum Schutz vor dem Löschen durch Safari</strong> sichere wichtige Spielstände zusätzlich als <strong>Backup-Datei</strong> (z. B. in „Dateien“ oder iCloud).
        </div>
        ${slots.length === 0 ? '<div class="bmh-box"><p class="empty-note" data-ui="text-caption">Noch keine Spielstände vorhanden.</p></div>' : slots.map(s => `
            <div class="slot-card ${s.id === activeId ? 'active' : ''}">
                <div class="slot-head">
                    <strong>${escHtml(s.club)}</strong>
                    ${s.id === activeId ? '<span class="sponsor-tag">ZULETZT GESPIELT</span>' : ''}
                </div>
                <div class="slot-info">
                    👤 ${escHtml(s.manager)} • ${escHtml(s.league || '')}<br>
                    📅 ${escHtml(describeSlotProgress(s))}${s.budget ? ` • 💶 ${formatMoneyShort(s.budget)}` : ''}<br>
                    💾 Gespeichert: ${s.savedAt ? new Date(s.savedAt).toLocaleString('de-DE') : '–'} • ${sizeKB(s.id)} KB
                </div>
                <div class="slot-actions">
                    <button type="button" class="bmh-btn primary small-btn btn-slot-load" data-id="${s.id}">› LADEN</button>
                    <button type="button" class="bmh-btn gold-btn small-btn btn-slot-backup" data-id="${s.id}"><svg class="ui-symbol" aria-hidden="true"><use href="symbols.svg#save"/></svg> BACKUP</button>
                    <button type="button" class="bmh-btn danger small-btn btn-slot-delete" data-id="${s.id}">Löschen</button>
                </div>
            </div>`).join('')}
        <div class="bmh-box">
            <header class="panel-heading"><h3 data-ui="mb-6">📂 BACKUP-DATEI LADEN</h3></header>
            <p data-ui="text-caption mb-6">Lädt einen gesicherten Spielstand (.json) als neuen Eintrag in die Liste – z. B. nachdem Safari die Daten gelöscht hat.</p>
            <input type="file" id="slot-backup-upload" accept=".json,application/json" class="bmh-input">
        </div>
        ${slots.length > 1 ? `<button id="btn-slots-delete-old" type="button" class="bmh-btn danger" data-ui="width-100pct mb-8">🗑️ ALLE AUSSER DEM ZULETZT GESPIELTEN LÖSCHEN</button>` : ''}
        <button id="btn-slots-back" type="button" class="bmh-btn primary" data-ui="width-100pct">‹ Zurück zum Hauptmenü</button>
    `;

    const back = () => { setupStep = 0; loadGameState(); renderSetup(); };
    document.getElementById('btn-slots-back').addEventListener('click', back);

    viewport.querySelectorAll('.btn-slot-load').forEach(btn => btn.addEventListener('click', (e) => {
        setActiveSlotId(e.currentTarget.dataset.id).then(ok => { if (ok) window.location.href = 'index.html'; else setSetupStatus('⚠️ Spielstand konnte nicht aktiviert werden.'); });
    }));
    viewport.querySelectorAll('.btn-slot-backup').forEach(btn => btn.addEventListener('click', (e) => {
        exportSlotBackup(e.currentTarget.dataset.id).then(ok => setSetupStatus(ok ? '💾 Backup-Datei erstellt.' : 'ℹ️ Backup abgebrochen – es wurde keine Datei erstellt.'));
    }));
    viewport.querySelectorAll('.btn-slot-delete').forEach(btn => btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const s = getSlotIndex().find(x => x.id === id);
        if (!s) return;
        if (!confirm(`Spielstand wirklich löschen?\n\n${s.club} (${s.manager})\n${describeSlotProgress(s)}\n\nDas kann nicht rückgängig gemacht werden.`)) return;
        deleteSlot(id).then(ok => {
            if (!ok) { setSetupStatus('⚠️ Löschen fehlgeschlagen.'); return; }
            loadGameState();
            setSetupStatus(`🗑️ Spielstand ${s.club} gelöscht.`);
            renderSlotsPage(viewport);
        });
    }));
    const delOld = document.getElementById('btn-slots-delete-old');
    if (delOld) delOld.addEventListener('click', () => {
        const keep = getActiveSlotId() || slots[0].id;
        const others = getSlotIndex().filter(s => s.id !== keep);
        if (!confirm(`${others.length} Spielstände löschen? Nur der zuletzt gespielte bleibt erhalten.`)) return;
        (async () => {
            let count = 0;
            for (const s of others) { if (!(await deleteSlot(s.id))) break; count++; }
            const active = await setActiveSlotId(keep);
            loadGameState(); setSetupStatus(count === others.length && active ? `🗑️ ${count} Spielstände gelöscht.` : `⚠️ Nur ${count} Spielstände gelöscht oder Aktivierung fehlgeschlagen.`); renderSlotsPage(viewport);
        })();
    });
    document.getElementById('slot-backup-upload').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            importSlotBackup(ev.target.result).then(id => {
                e.target.value = '';
                if (!id) { setSetupStatus('⚠️ Backup nicht importiert – der aktive Spielstand ist unverändert.'); return; }
                setActiveSlotId(id).then(ok => {
                    if (!ok) { setSetupStatus('⚠️ Backup importiert, Aktivierung fehlgeschlagen. Bitte in der Liste auswählen.'); renderSlotsPage(viewport); return; }
                    loadGameState();
                    setSetupStatus('📂 Backup geladen – der Spielstand steht oben in der Liste.');
                    renderSlotsPage(viewport);
                });
            });
        };
        reader.readAsText(file);
    });
}

// ==========================================
// SPIELWELT-AUSWAHL & HILFSFUNKTIONEN
// ==========================================
function getDbCountries() {
    return [...new Set(Object.values(GameState.leagues).map(l => l.country || 'DE'))]
        .sort((a, b) => (TOP_COUNTRIES.indexOf(a) + 1 || 99) - (TOP_COUNTRIES.indexOf(b) + 1 || 99) || a.localeCompare(b));
}

function countryStats(code) {
    const leagues = Object.values(GameState.leagues).filter(l => (l.country || 'DE') === code);
    const ids = new Set(leagues.map(l => l.id));
    const clubs = Object.values(GameState.clubs).filter(c => ids.has(c.leagueId)).length;
    return { leagues: leagues.length, clubs };
}

function renderWorldChoice(viewport) {
    const all = getDbCountries();
    const tops = all.filter(c => TOP_COUNTRIES.includes(c));
    if (worldChoice.custom.length === 0) worldChoice.custom = [...tops];
    const opt = (mode, title, desc) => `
        <button type="button" class="bmh-btn world-opt ${worldChoice.mode === mode ? 'primary' : ''}" data-mode="${mode}" data-ui="width-100pct align-left mb-6 p-10">
            <strong>${worldChoice.mode === mode ? '◉' : '○'} ${title}</strong><br>
            <span data-ui="text-caption">${desc}</span>
        </button>`;
    viewport.innerHTML = `
        <h2 class="section-title">SCHRITT 2 / 4: SPIELWELT</h2>
        <div class="bmh-box">
            <p data-ui="text-caption mb-8">Welche Länder sollen <strong>selbst spielbar</strong> sein? Alle anderen Länder laufen im Hintergrund mit – für den Europapokal, Transfers und die Tabellen.</p>
            ${opt('all', `ALLE LÄNDER (${all.length})`, all.map(c => COUNTRY_NAMES[c] || c).join(' • '))}
            ${opt('top', `NUR TOP-LIGEN (${tops.length})`, tops.map(c => COUNTRY_NAMES[c] || c).join(' • ') || 'Keine Top-Liga in der Datenbank')}
            ${opt('custom', 'EIGENE AUSWAHL', 'Wähle die Länder einzeln aus')}
            ${worldChoice.mode === 'custom' ? `
                <div class="world-grid">
                    ${all.map(c => {
                        const s = countryStats(c);
                        const on = worldChoice.custom.includes(c);
                        return `<label class="world-check ${on ? 'on' : ''}"><input type="checkbox" class="world-cb" value="${c}" ${on ? 'checked' : ''}> ${COUNTRY_NAMES[c] || c}<br><span>${s.leagues} Liga${s.leagues === 1 ? '' : 'en'} • ${s.clubs} Vereine</span></label>`;
                    }).join('')}
                </div>` : ''}
            <p id="world-hint" class="setup-hint" data-ui="show-none">⚠️ Bitte wähle mindestens ein Land aus.</p>
            <div data-ui="show-flex gap-8 mt-8">
                <button id="btn-world-back" type="button" class="bmh-btn" data-ui="flex-1">‹ Zurück</button>
                <button id="btn-world-next" type="button" class="bmh-btn primary" data-ui="flex-2">WEITER ZUM LAND ›</button>
            </div>
        </div>`;
    viewport.querySelectorAll('.world-opt').forEach(b => b.addEventListener('click', (e) => {
        worldChoice.mode = e.currentTarget.dataset.mode;
        renderWorldChoice(viewport);
    }));
    viewport.querySelectorAll('.world-cb').forEach(cb => cb.addEventListener('change', (e) => {
        const c = e.currentTarget.value;
        worldChoice.custom = e.currentTarget.checked ? [...new Set([...worldChoice.custom, c])] : worldChoice.custom.filter(x => x !== c);
        renderWorldChoice(viewport);
    }));
    document.getElementById('btn-world-back').addEventListener('click', () => { setupStep = 1; renderSetup(); });
    document.getElementById('btn-world-next').addEventListener('click', () => {
        let list = null;
        if (worldChoice.mode === 'top') list = tops;
        if (worldChoice.mode === 'custom') list = all.filter(c => worldChoice.custom.includes(c));
        if (Array.isArray(list) && list.length === 0) {
            const h = document.getElementById('world-hint');
            if (h) h.style.display = 'block';
            return;
        }
        GameState.meta.playableCountries = list && list.length < all.length ? list : null;
        setSetupStatus(`Spielwelt: ${list ? list.length + ' spielbare Länder' : 'alle Länder spielbar'} • ${all.length} Länder simuliert`);
        setupStep = 2;
        renderSetup();
    });
}

// v1.32: Versionsanzeige auf dem Startbildschirm immer aus data.js (nicht mehr fest im HTML)
document.addEventListener('DOMContentLoaded', () => { const v = document.getElementById('setup-version'); if (v) v.textContent = 'v' + GAME_VERSION; });
