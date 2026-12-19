// ==========================================
// FC MANAGER 27 - MODUL: CORE ENGINE & NAVIGATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    Promise.all([storeInit(), PackageStore.init()]).then(startGameAfterStorage);
});

// Ausstehende Änderungen sichern, bevor Safari die Seite pausiert oder schließt
function flushPendingSaveOnHide() {
    if (document.visibilityState === 'hidden') PackageAudio.stopAll();
    if (hasPendingSave() && (!saveInFlight || saveInFlight.revision !== saveRevision)) saveGameNow();
}
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSaveOnHide();
});
window.addEventListener('pagehide', () => { PackageAudio.stopAll(); flushPendingSaveOnHide(); });

function startGameAfterStorage() {
    applyWakeLock();
    applyTheme();
    migrateExistingCrests();
    if (!getActiveSlotId()) {
        window.location.href = 'start.html';
        return;
    }
    if (loadGame() === false) { window.location.href = 'start.html'; return; }
    if (!GameState.activeClubId || !GameState.meta.managerName) {
        window.location.href = 'start.html';
        return;
    }
    initGameWorld();
    setupNavigation();
    renderHeader();
    switchToView('office');
}

// Alle Initialisierungen (auch für alte Spielstände)
function initGameWorld() {
    if (GameState.natCtx) natCtxExit();      // Sicherheitsnetz (alte Spielstände)
    // Bestehender Spielstand (schon Nachrichten/Spieltage): gilt als bereits begrüßt
    if (GameState.meta.welcomedClubId === undefined && ((GameState.inbox || []).length > 0 || (GameState.meta.tick || 0) > 0)) {
        GameState.meta.welcomedClubId = GameState.activeClubId;
    }
    ensurePlayerStatsInitialized();
    ensureFreeAgentsInitialized();
    ensureSalaryCalibration();
    ensureWorldInitialized();
    ensureYouthPool();
    advanceYouthLeague(GameState.meta.currentDate);
    getStatisticsSeason();
    ensureInternationalLeagues();
    ensureSponsorOffersInitialized();
    ensureClubStadiumInitialized();
    ensureValidSquadAssignment();
    ensureAllSchedulesInitialized();
    ensurePreseasonInitialized();
    ensureStaffOffersInitialized();
    ensureCompetitionsInitialized();
    ensureLifeInitialized();
    ensureTransferState();
    ensureAiListingsSeeded();
    ensureInterviewInitialized();
    ensureCoachInitialized();
    ensureTrainingInitialized();
    ensureCareerInitialized();
    ensureCareerSeasonExpectation();
    ensureIntlInitialized();
    ensureCaptain();
    ensureScouting(); ensureNlz(); ensureCredit(); setBoardBudgetForSeason(false);   // v1.35
    syncGameClock();
    // Willkommensnachricht nur beim ersten Start bei einem Verein (nicht bei jedem Neuladen der Seite)
    if (GameState.meta.welcomedClubId !== GameState.activeClubId) {
        GameState.meta.welcomedClubId = GameState.activeClubId;
        const club = GameState.clubs[GameState.activeClubId];
        addInbox('🤝', 'Willkommen beim Verein!', `Hallo ${GameState.meta.managerName}, der Vorstand von ${club ? club.name : 'deinem neuen Verein'} heißt dich herzlich willkommen! In der Saisonvorbereitung kannst du Testspiele (live im Ticker), mehrtägige Trainingslager und Events buchen, Sponsoren verhandeln (auch später in der Saison) und deinen Trainerstab (✍️ 🏠 MENÜ → VERTRÄGE → STAB) zusammenstellen. Viel Erfolg!`, 'board');
    }
    saveGame();
}

// ==========================================
// SPEICHER-SYSTEM (LOCAL STORAGE)
// ==========================================
// Standardwerte werden beim Speichern weggelassen (spart viel Platz bei vielen Ligen)
const PLAYER_DEFAULTS = {
    seasonApps: 0, seasonMinutes: 0, seasonGoals: 0, seasonCleanSheets: 0, cupGoals: 0,
    seasonYellows: 0, clubApps: 0, clubGoals: 0, motivation: 78, campDevBonus: 0,
    suspendedMatches: 0, suspensionReason: "", injuredMatches: 0, injuryReason: "",
    transferListed: false, askingMult: 1, freeSeasons: 0, lastMoveSeason: undefined,
    form: 0, gradeSum: 0, gradeCount: 0, pendingMove: false, aiListed: false,
    unhappyWeeks: 0, wantsOut: false
};

function compactPlayerTuple(player) {
    // Kompakte Pflichtfelder und Extras direkt schreiben. Das Tupelformat bleibt gleich.
    const tuple = SAVE_PLAYER_KEYS.map(key => key === 'motivation' && player.motivation === PLAYER_DEFAULTS.motivation ? null : player[key] ?? null);
    let extra;
    for (const key in player) {
        if (SAVE_PLAYER_KEY_SET.has(key)) continue;
        const value = player[key];
        if (Object.hasOwn(PLAYER_DEFAULTS,key) && value === PLAYER_DEFAULTS[key]) continue;
        if (key === 'birthday' && value === generateBirthday(player.id)) continue;
        if (key === 'nat' && value === natClubCountry(player)) continue;
        (extra ??= {})[key] = value;
    }
    if (extra) tuple.push(extra);
    return tuple;
}

// v1.29: Während der Aufstellung/des Spiels einer Nationalmannschaft wird immer der echte Vereinsstand gespeichert
function natSaveView() {
    const c = GameState.natCtx;
    if (!c) return GameState;
    const clubs = {};
    Object.keys(GameState.clubs).forEach(k => { if (!k.startsWith('NAT_')) clubs[k] = GameState.clubs[k]; });
    return { ...GameState, activeClubId: c.realClubId, tactics: c.realTactics, natCtx: null, clubs, players: GameState.players.filter(p => !p.virtual) };
}
function serializeGameState() {
    return encodeSaveState(natSaveView(), compactPlayerTuple);
}

let saveWarnedFull = false;
// Speichern wird gebündelt: Viele Aktionen kurz hintereinander lösen nur EINEN Schreibvorgang aus
// (der Spielstand ist mit vielen Ligen über 1 MB groß – das spart auf dem iPhone spürbar Zeit).
let saveTimer = null;
let saveDirty = false;
let saveRevision = 0;
let saveInFlight = null;
const SAVE_DEBOUNCE_MS = 600;

function saveGame() {
    saveDirty = true;
    saveRevision++;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveGameNow, SAVE_DEBOUNCE_MS);
}

function hasPendingSave() {
    return Boolean(saveTimer) || saveDirty;
}

// Sofort speichern (Autosave nach Spieltagen, Seitenwechsel, App geht in den Hintergrund)
// Spielstand und Slot-Index werden gemeinsam (atomar) geschrieben.
// Rückgabe: Promise<boolean> – true erst, wenn der Browser den Schreibvorgang bestätigt hat.
function saveGameNow() {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    const id = getActiveSlotId();
    if (!id) return Promise.resolve(false);
    const revision = saveRevision;
    saveDirty = false;
    let p;
    try {
        p = saveSlotAtomic(id, serializeGameState(), natSaveView());
    } catch (e) {
        p = Promise.resolve(false);
    }
    const promise = p.then(ok => {
        if (!ok) {
            if (revision === saveRevision) saveDirty = true;
            setStatus("⚠️ Speichern fehlgeschlagen – bitte Datei-Backup erstellen!");
            if (!saveWarnedFull) {
                saveWarnedFull = true;
                alert("⚠️ Der Spielstand konnte nicht gespeichert werden (Speicher voll oder privater Modus)!\n\nTipp: Sofort ein Datei-Backup erstellen. Unter ⚙️ ADMIN kann die Datenbank zurückgesetzt und mit weniger Länderpaketen neu geladen werden.");
            }
        } else {
            saveWarnedFull = false;
        }
        return ok;
    });
    const flight = { revision, promise };
    saveInFlight = flight;
    promise.then(() => { if (saveInFlight === flight) saveInFlight = null; });
    return promise;
}

// ==========================================
// AUTOSAVE NACH JEDEM SPIELTAG / JEDER PAUSENWOCHE
// ==========================================
const BACKUP_REMINDER_EVERY = 5;   // nach so vielen Spielen/Wochen ohne Datei-Backup wird erinnert

// isGame = true: nur gespielte Partien zählen für die Backup-Erinnerung (alle 5 Spiele)
function autosaveAfterRound(label, isGame = false) {
    if (isGame) GameState.meta.roundsSinceBackup = (GameState.meta.roundsSinceBackup || 0) + 1;
    GameState.meta.lastAutosave = new Date().toISOString();
    GameState.meta.lastAutosaveLabel = label;
    return saveGameNow().then(ok => {
        if (!ok) return false;   // Fehlermeldung kommt aus saveGameNow()
        const t = new Date();
        setStatus(`💾 Autosave (${label}) • ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')} Uhr`);
        return true;
    });
}

function needsBackupReminder() {
    return (GameState.meta.roundsSinceBackup || 0) >= BACKUP_REMINDER_EVERY;
}

// Datei-Backup des aktuellen Spielstands (aus dem Spiel heraus)
// Erinnerungszähler wird erst zurückgesetzt, wenn das Backup wirklich erstellt/geteilt wurde.
function exportCurrentBackup() {
    const id = getActiveSlotId();
    if (!id) return Promise.resolve(false);
    let snapshot;
    try {
        snapshot = { save: serializeGameState(), meta: buildSlotMeta(natSaveView()) };
    } catch (error) {
        console.error('Backup konnte nicht erstellt werden:', error);
        setStatus('⚠️ Die Backup-Datei konnte nicht erstellt werden.');
        return Promise.resolve(false);
    }
    // Dateisicherung bleibt möglich, wenn der Browser keinen weiteren Speicherplatz hat.
    return exportSlotBackup(id, snapshot).then(ok => {
        if (!ok) { setStatus('ℹ️ Backup abgebrochen – es wurde keine Datei erstellt.'); return false; }
        GameState.meta.roundsSinceBackup = 0;
        GameState.meta.lastFileBackup = new Date().toISOString();
        saveGame();
        setStatus('💾 Backup-Datei erstellt – bitte in „Dateien“ / iCloud aufbewahren.');
        return true;
    });
}

function buildBackupReminderHtml() {
    if (!needsBackupReminder()) return '';
    return `
        <div class="backup-banner">
            <div><strong>💾 SPIELSTAND EXTERN SICHERN</strong><br>
            <span>Seit ${GameState.meta.roundsSinceBackup} Spielen kein Datei-Backup. Die Datei heißt immer gleich – beim Sichern in „Dateien“ einfach „Ersetzen“ wählen. Löscht Safari die Website-Daten, rettet nur diese Datei deinen Spielstand.</span></div>
            <button id="btn-backup-now" type="button" class="bmh-btn gold-btn small-btn">💾 BACKUP</button>
        </div>`;
}

function bindBackupReminder(rerender) {
    const b = document.getElementById('btn-backup-now');
    if (b) b.addEventListener('click', () => { exportCurrentBackup().then(() => { if (rerender) rerender(); }); });
}

// Speichern & dann zu einer anderen Seite wechseln (wartet auf IndexedDB)
function saveAndNavigate(url) {
    saveGameNow().then(ok => storeFlush().then(flushed => {
        if ((!ok || !flushed) && !confirm('⚠️ Der Spielstand konnte nicht gespeichert werden.\n\nTrotzdem die Seite wechseln? Ungespeicherte Fortschritte gehen dann verloren.')) return;
        window.location.href = url;
    }));
}

function loadGame() {
    PackageAudio.stopAll();
    const id = getActiveSlotId();
    const saved = id ? storeGet(slotKey(id)) : null;
    if (!saved) {
        alert('Der ausgewählte Spielstand fehlt. Bitte wähle auf dem Startbildschirm einen anderen Spielstand oder importiere ein Backup.');
        return false;
    }
    try {
        const parsed = readSavedState(saved);
        GameState = { ...GameState, ...parsed };
        GameState.meta = { ...GameState.meta, ...(parsed.meta || {}) };
        GameState.meta.coreVersion = GAME_VERSION;
        GameState.meta.databaseId ||= 'legacy-2026-27';
        if (GameState.meta.managerName) GameState.meta.managerName = String(GameState.meta.managerName).replace(/[<>"'`&]/g, '');
        if (!GameState.meta.phase) {
            GameState.meta.phase = (GameState.meta.matchday && GameState.meta.matchday > 1) ? 'season' : 'preseason';
        }
        if (!GameState.meta.preseasonWeek) GameState.meta.preseasonWeek = 1;
        GameState.schedule = parsed.schedule || {};
        GameState.preseason = parsed.preseason || null;
        GameState.lastMatchReport = parsed.lastMatchReport || null;
        GameState.lastSeasonDevelopmentReport = parsed.lastSeasonDevelopmentReport || null;
        GameState.tactics = { formation: "4-4-2", mentality: "normal", aggression: "normal", lineup: [], bench: [], ...(parsed.tactics || {}) };
        GameState.youthAcademy = { clubId: null, players: [], ...(parsed.youthAcademy || {}) };
        GameState.sponsors = { clubId: null, main: null, boards: null, kit: null, offersMain: [], offersBoards: [], offersKit: [], ...(parsed.sponsors || {}) };
        GameState.stadiumProject = parsed.stadiumProject || null;
        GameState.inbox = Array.isArray(parsed.inbox) ? parsed.inbox : [];
        GameState.catchUps = Array.isArray(parsed.catchUps) ? parsed.catchUps : [];
        GameState.staff = parsed.staff || {};
        GameState.staffOffers = Array.isArray(parsed.staffOffers) ? parsed.staffOffers : [];
        GameState.negoBlocks = parsed.negoBlocks || {};
        GameState.winterBreak = parsed.winterBreak || null;
        GameState.lastBreakReport = parsed.lastBreakReport || null;
        GameState.cups = parsed.cups || null;
        GameState.prevStandings = parsed.prevStandings || {};
        GameState.cupHistory = parsed.cupHistory || {};
        GameState.finance = parsed.finance || null;
        GameState.matchReports = Array.isArray(parsed.matchReports) ? parsed.matchReports : [];
        GameState.transferOffers = Array.isArray(parsed.transferOffers) ? parsed.transferOffers : [];
        GameState.transferNews = Array.isArray(parsed.transferNews) ? parsed.transferNews : [];
        GameState.pendingTransfers = Array.isArray(parsed.pendingTransfers) ? parsed.pendingTransfers : [];
        GameState.board = parsed.board || null;
        GameState.press = parsed.press || null;
        GameState.interviews = parsed.interviews || null;
        GameState.coach = parsed.coach || null;
        setStatus("Spielstand geladen.");
    } catch (e) {
        console.error("Fehler beim Laden:", e);
        alert('⚠️ Spielstand konnte nicht geladen werden. Die gespeicherten Daten bleiben erhalten.');
        return false;
    }
}

function resetGame() {
    if (confirm("Wirklich ALLE Spielstände und alle eingespielten Länderpakete löschen?\n\nTipp: Einzelne Spielstände kannst du im Startmenü unter „Spielstände“ löschen.")) {
        getSlotIndex().forEach(s => storeRemove(slotKey(s.id)));
        storeRemove(SLOT_INDEX_KEY);
        storeRemove(ACTIVE_SLOT_KEY);
        storeRemove(DB_STORAGE_KEY);
        storeFlush().then(() => { window.location.href = 'start.html'; });
    }
}

function switchToView(viewName, {subTab,restore,tabState} = {}) {
    if (GameState.natCtx && !['tactics','liveticker'].includes(viewName)) viewName = liveMatchState ? 'liveticker' : 'tactics';
    if (!restore && (UI.currentView !== viewName || (subTab && UI.squadSubTab !== subTab) || (tabState && Object.keys(tabState).some(key => UI[key] !== tabState[key])))) rememberNavigationPoint();
    if (UI.currentView === 'liveticker' && viewName !== 'liveticker') PackageAudio.stopAll();
    if (UI.currentView !== viewName) {
        if (UI.marketSearchTimer) { clearTimeout(UI.marketSearchTimer); UI.marketSearchTimer=null; persistMarketPreferences(); }
        if (viewName !== 'stadium') closeStadiumPreview();
    }
    UI.currentView = viewName;
    if (OFFICE_VIEWS.includes(viewName)) UI.officeLastView=viewName;
    UI.selectedSwapSource = null;
    activeNegotiation = null;
    UI.playerCardId = null;
    UI.youthCardId = null;
    UI.viewedPlayerId = null;
    UI.openMatchKey = null;
    UI.calendarOpenReportKey = null;
    UI.tacticsEditMode = false;
    if (subTab) UI.squadSubTab = subTab;
    if (tabState) Object.assign(UI, tabState);
    if (restore) Object.assign(UI, restore.state);
    const viewport = document.getElementById('main-viewport');
    renderView(viewName);
    viewport.scrollTop = restore?.top || 0;
    persistSubmenus();
}

// ==========================================
// SPIELER-STATISTIKEN, MOTIVATION & TALENT
// ==========================================
function computeDefaultTalent(player) {
    const age = player.age || 25;
    const r = player.rating || 6.5;
    if (player.isYouthProduct) return 5;
    if (age <= 20) return r >= 7.2 ? 5 : 4;
    if (age <= 23) return r >= 7.5 ? 5 : (r >= 6.4 ? 4 : 3);
    if (age <= 27) return r >= 8.0 ? 4 : 3;
    if (age <= 31) return 2;
    return 1;
}

function ensurePlayerStatsInitialized() {
    GameState.players.forEach(p => {
        if (typeof p.seasonApps !== 'number') p.seasonApps = 0;
        if (typeof p.seasonMinutes !== 'number') p.seasonMinutes = 0;
        if (typeof p.seasonGoals !== 'number') p.seasonGoals = 0;
        if (typeof p.seasonCleanSheets !== 'number') p.seasonCleanSheets = 0;
        if (typeof p.cupGoals !== 'number') p.cupGoals = 0;
        if (typeof p.motivation !== 'number') p.motivation = 78;
        if (typeof p.talent !== 'number') p.talent = computeDefaultTalent(p);
        if (typeof p.campDevBonus !== 'number') p.campDevBonus = 0;
        if (typeof p.suspendedMatches !== 'number') p.suspendedMatches = 0;
        if (typeof p.suspensionReason !== 'string') p.suspensionReason = "";
        if (typeof p.injuredMatches !== 'number') p.injuredMatches = 0;
        if (typeof p.injuryReason !== 'string') p.injuryReason = "";
        if (typeof p.seasonYellows !== 'number') p.seasonYellows = 0;
        if (typeof p.clubApps !== 'number') p.clubApps = 0;
        if (typeof p.clubGoals !== 'number') p.clubGoals = 0;
        if (typeof p.transferListed !== 'boolean') p.transferListed = false;
        if (typeof p.askingMult !== 'number') p.askingMult = 1;
    });
}

// Die Motivation wird intern als Kommazahl (motF) geführt, damit kleine Wochenschritte nicht verloren gehen.
function adjustPlayerMotivation(player, delta) {
    if (!player) return;
    const base = (typeof player.motF === 'number' && Math.round(player.motF) === player.motivation)
        ? player.motF
        : (typeof player.motivation === 'number' ? player.motivation : 78);
    const next = Math.max(25, Math.min(100, base + delta));
    player.motF = parseFloat(next.toFixed(2));
    player.motivation = Math.round(next);
}

function getMotivationIcon(mot) {
    const m = typeof mot === 'number' ? mot : 78;
    if (m >= 82) return "😊";
    if (m >= 60) return "😐";
    return "😞";
}

// ==========================================
// NAVIGATION & ZEIT-FORTSCHRITT
// ==========================================
function setupNavigation() {
    loadSubmenus();
    loadMarketPreferences();
    renderNavigationShortcuts();
    document.querySelector('.standard-tools [data-standard-view="search"]').innerHTML = STANDARD_SEARCH_ICON;
    document.querySelector('.standard-tools [data-standard-view="inbox"]').innerHTML = navigationIcon('inbox');
    document.getElementById('app-container').addEventListener('click', event => {
        const button = event.target.closest('.nav-btn,[data-standard-view]');
        if (button && !button.disabled) openNavigationItem(button.dataset.standardView || button.dataset.view);
    });
    document.getElementById('office-tabs').addEventListener('change',event=>{
        if (event.target.matches('.fresh-context-select')) openNavigationItem(event.target.value);
    });
    const back = document.getElementById('btn-navigation-back');
    back.innerHTML = navigationIcon('back');
    back.addEventListener('click',goBack);
    document.getElementById('header-budget-box').addEventListener('click',()=>openNavigationItem('finance'));
    document.addEventListener('click', event => {
        if (event.target.closest('.sub-tab-btn,[data-stat-tab]')) persistSubmenus();
    });

    const gear = document.getElementById('btn-header-settings');
    if (gear) gear.innerHTML = navigationIcon('settings');
    if (gear) gear.addEventListener('click', () => {
        if (liveMatchState || GameState.natCtx || interviewState) { setStatus('🔒 Einstellungen sind während eines Spiels gesperrt.'); return; }
        switchToView('admin');
    });
    const dateBox = document.getElementById('header-date-box');
    if (dateBox) {
        dateBox.addEventListener('click', () => {
            if (liveMatchState) {
                switchToView('liveticker');
                return;
            }
            if (GameState.natCtx) { switchToView('tactics'); return; }
            if (!navigationLocked()) switchToView('calendar');
        });
    }

    document.getElementById('btn-next-day').addEventListener('click', () => {
        if (interviewState) {
            setStatus('🎙️ Bitte erst das Interview beenden.');
            return;
        }
          // v1.29: Länderspiel – Aufstellung steht, jetzt anpfeifen
          if (GameState.natCtx && !liveMatchState) { natCtxKickoff(); return; }
          if (!liveMatchState && natLiveHasPending()) { natLiveOpenNext(); return; }
          if (liveMatchState) {
              if (liveMatchState.phase === 'FULLTIME') finalizeLiveMatchday();
              else if (liveMatchState.phase === 'PREMATCH') startMatchFromPrematch();
              else if (liveMatchState.phase === 'HALFTIME') startSecondHalf();
              else toggleLivePause();
              return;
          }
        if (UI.currentView==='matchprep') { startFromMatchPreparation(); return; }
        if (GameState.meta.phase === 'preseason' || GameState.meta.phase === 'winter') {
            advanceBreakWeek();
        } else {
            startLiveMatchday();
        }
    });
}

function renderHeader() {
    const club = GameState.clubs[GameState.activeClubId];
    const crest = document.querySelector('.header-logo');
    if (crest && typeof clubCrestSource === 'function') { crest.src = clubCrestSource(club); crest.alt = club ? club.name : 'FC Manager'; }
    const clubNameEl = document.getElementById('header-club-name');
    const leagueInfoEl = document.getElementById('header-league-info');
    const budgetEl = document.getElementById('header-budget');
    const dateEl = document.getElementById('header-date');
    const phaseLabelEl = document.getElementById('header-phase-label');
    const nextBtn = document.getElementById('btn-next-day');
    const phase = GameState.meta.phase;
    const dateISO = (liveMatchState && liveMatchState.dateISO) || (GameState.natCtx && GameState.natCtx.date) || GameState.meta.currentDate || getCurrentGameDate();
    if (phaseLabelEl) phaseLabelEl.textContent = formatGameDate(dateISO).toUpperCase();

    if (GameState.natCtx && !liveMatchState) {
        dateEl.textContent = `🌍 LÄNDERSPIEL`;
        if (nextBtn) nextBtn.textContent = 'Spiel starten';
    } else if (liveMatchState) {
        dateEl.textContent = `🔴 ${liveMatchState.shortLabel || 'ST ' + liveMatchState.matchday}`;
        if (nextBtn) {
            if (liveMatchState.phase === 'FULLTIME') nextBtn.textContent = liveMatchState.mode === 'intl' ? "✔ ÜBERNEHMEN ▶" : (liveMatchState.mode === 'friendly' ? "📅 ABSCHLIESSEN ▶" : "🏢 INS BÜRO ▶");
            else if (liveMatchState.phase === 'PREMATCH') nextBtn.textContent = "Spiel starten";
            else if (liveMatchState.phase === 'HALFTIME') nextBtn.textContent = "Zweite Halbzeit starten";
            else if (liveMatchState.isPaused) nextBtn.textContent = "Spiel fortsetzen";
            else nextBtn.textContent = "Spiel pausieren";
        }
    } else if (phase === 'preseason') {
        dateEl.textContent = `VORB. W${GameState.meta.preseasonWeek}/4`;
        if (nextBtn) nextBtn.textContent = `Vorbereitungswoche starten`;
    } else if (phase === 'winter' && GameState.winterBreak) {
        dateEl.textContent = `❄️ WP W${GameState.winterBreak.currentWeek}/${GameState.winterBreak.totalWeeks}`;
        if (nextBtn) nextBtn.textContent = `Winterwoche starten`;
    } else {
        const ev = getNextUserEvent();
        const desc = describeUserEvent(ev);
        if (desc) {
            dateEl.textContent = desc.short;
            if (nextBtn) nextBtn.textContent = natLiveQueue().length ? 'Zum Länderspiel' : (UI.currentView === 'weekplan' ? 'Woche starten' : (UI.currentView === 'matchprep' ? 'Spiel starten' : (ev.type === 'league' ? "Weiter zum Spieltag" : `${desc.short} ▶`)));
        } else {
            const pending = getPendingEvents().length;
            dateEl.textContent = pending > 0 ? "RESTSPIELE" : "SAISONENDE";
            if (nextBtn) nextBtn.textContent = pending > 0 ? "WEITER ▶" : (isSeasonComplete() ? "Saison abschließen" : "ABSCHLUSS ▶");
        }
    }

    if (club) {
        const league = GameState.leagues[club.leagueId];
        clubNameEl.textContent = club.name.toUpperCase();
        leagueInfoEl.textContent = `${league ? league.name : ''} • Mgr: ${GameState.meta.managerName}`;
        budgetEl.textContent = formatMoneyShort(club.budget);
    }

    syncDashboardAdvance();
    SoundFX.syncAmbience();
    // Während eines Live-Spiels oder Interviews sind die Kacheln unten gesperrt
    const locked = Boolean(liveMatchState) || Boolean(interviewState) || Boolean(GameState.natCtx);
    const nav = document.querySelector('.bmh-nav');
    if (nav) nav.classList.toggle('nav-locked', locked);
    const dateBoxEl = document.getElementById('header-date-box');
    if (dateBoxEl) dateBoxEl.classList.toggle('locked', locked);
    updateNavigationControls();
}

function renderView(viewName) {
    document.getElementById('app-container').dataset.view = viewName;
    const viewport = document.getElementById('main-viewport');
    switch (viewName) {
        case 'inbox':
        case 'office': renderOfficeView(viewport); break;
        case 'calendar': renderCalendarView(viewport); break;
        case 'squad': renderSquadAndMarketView(viewport); break;
        case 'tactics': renderTacticsView(viewport); if (GameState.natCtx) natCtxDecorateTactics(viewport); break;
        case 'contracts': renderContractsView(viewport); break;
        case 'sponsors': renderSponsorsView(viewport); break;
        case 'stadium': renderStadiumView(viewport); break;
        case 'liveticker': renderLiveTickerView(viewport); break;
        case 'league': renderLeagueView(viewport); break;
        case 'cups': renderCupsView(viewport); break;
        case 'admin': renderAdminView(viewport); break;
                case 'interview': renderInterviewView(viewport); break;
        case 'menu': renderFunctionSearch(viewport); break;
        case 'central':
        case 'team':
        case 'planning':
        case 'matches':
        case 'clubhub': renderStandardSection(viewport,viewName); break;
        case 'search': renderFunctionSearch(viewport); break;
        case 'reports': renderFreshReports(viewport); break;
        case 'training': renderTrainingView(viewport); break;
        case 'trainer': renderTrainerView(viewport); break;
        case 'intl': renderIntlView(viewport); break;
        case 'natlive': renderTacticsView(viewport); break;
        case 'finance': renderFinanceView(viewport); break;
        case 'weekplan': renderWeekPlanView(viewport); break;
        case 'statistics': renderStatisticsView(viewport); break;
        case 'chronicle': renderChronicleView(viewport); break;    // v1.34: Vereinschronik     // v1.33: Wochenplanung
        case 'matchprep': renderMatchPrepView(viewport); break;   // v1.33: Spielvorbereitung
        default: renderOfficeView(viewport);
    }
    updateNavigationControls();
    // Titel gewonnen? Feier mit Pokalbild zeigen – liegt über einer anschließenden Pressekonferenz (erst feiern, dann Interview)
    if (!liveMatchState) showPendingCelebration();
    if (!liveMatchState && viewName !== 'interview') showDayRunOverlay();
}

function setStatus(msg) {
    const el = document.getElementById('status-message');
    if (el) el.textContent = msg;
}
