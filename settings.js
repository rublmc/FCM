// ==========================================
// FC MANAGER 27 - MODUL: EINSTELLUNGEN, BILDSCHIRMSPERRE & ADMIN-ANSICHT
// Einstellungen gelten für alle Spielstände und liegen im Browser-Speicher.
// ==========================================

const CREST_KEY = 'fcm_crests_v1';
function readCrests() {
    try { return JSON.parse(storeGet(CREST_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function validateCrestPack(pack) {
    if (!pack || pack.version !== 1 || !pack.crests || typeof pack.crests !== 'object' || Array.isArray(pack.crests)) throw Error('Ungültiges Wappenpaket');
    const entries = Object.entries(pack.crests);
    if (entries.length > 2000) throw Error('Zu viele Wappen');
    const result = Object.create(null);
    let bytes = 0;
    for (const [id, src] of entries) {
        if (!/^[a-zA-Z0-9_.:-]{1,100}$/.test(id) || ['__proto__','constructor','prototype'].includes(id)) throw Error('Ungültige Vereins-ID');
        if (typeof src !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src) || src.length > 150000) throw Error('Nur PNG, JPEG oder WebP bis 150 KB je Wappen');
        bytes += src.length;
        if (bytes > 8000000) throw Error('Wappenpaket zu groß');
        result[id] = src;
    }
    return result;
}
function clubCrestSource(club) {
    if (!club) return 'logo.png';
    const custom = readCrests();
    if (Object.prototype.hasOwnProperty.call(custom, club.id)) {
        const src = custom[club.id];
        if (typeof src === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)) return src;
    }
    const label = String(club.name || 'FC').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9 ]/g,'').trim().split(/ +/).map(x=>x[0]).join('').slice(0,3).toUpperCase() || 'FC';
    const hue = Array.from(String(club.id || club.name)).reduce((a,c)=>(a*31+c.charCodeAt(0))%360,0);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72"><path d="M5 5H59V38Q59 57 32 68Q5 57 5 38Z" fill="hsl('+hue+',45%,28%)" stroke="#e8bd62" stroke-width="3"/><text x="32" y="39" text-anchor="middle" fill="white" font-family="sans-serif" font-size="17" font-weight="bold">'+label+'</text><path d="M19 48H45" stroke="#e8bd62" stroke-width="3"/></svg>';
    return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
function clubCrestHtml(club) {
    if (!club) return '';
    return '<img class="club-crest-inline" alt="" loading="lazy" width="22" height="24" src="'+clubCrestSource(club)+'">';
}
async function importCrestFile(file) {
    if (!file || file.size > 8500000) throw Error('Datei zu groß oder fehlt');
    const validated = validateCrestPack(JSON.parse(await file.text()));
    const merged = {...readCrests(),...validated};
    if (JSON.stringify(merged).length > 8500000) throw Error('Gesamtes Wappenarchiv zu groß');
    if (!(await storeSet(CREST_KEY, JSON.stringify(merged)))) throw Error('Wappen konnten nicht gespeichert werden');
    return Object.keys(validated).length;
}

const SETTINGS_KEY = 'fcm_settings';
const SETTINGS_DEFAULTS = {
    sound: true,       // Sounds an/aus
    wakeLock: true,    // Bildschirm bleibt an, solange das Spiel geöffnet ist
    interviews: true,  // Trainer-Interviews vor/nach manchen Spielen
    preTalk: true,     // Ansprache vor dem Spiel anbieten (überspringbar)
    transferNews: true, // v1.29: Transfernews der Konkurrenz im Postfach (gebündelt pro Woche)
    weekPlan: 'needed',  // v1.33: Wochenplanung: 'always' | 'needed' | 'co'
    matchPrep: 'always', // v1.33: Spielvorbereitung: 'always' | 'needed' | 'co'
    coLineup: false,     // v1.33: Co-Trainer stellt vor jedem Spiel auf (mit Rotation)
    dramaSlow: true,     // v1.36: knappe Schlussphase im Ticker langsamer
    difficulty: 'normal',  // 'easy' | 'normal' | 'hard'
    theme: 'modern',      // Erscheinungsbild: 'classic' | 'win31'
    openSections: {}       // aufgeklappte Abschnitte in den Einstellungen
};

// Erscheinungsbilder (Umsetzung per CSS: html[data-theme="…"])
const THEMES = {
    modern: { label: 'Modern', icon: '🟨', desc: 'Anthrazit und dezentes Grün im modernen App-Stil.' },
    win31:   { label: 'Windows 3.1', icon: '🟦', desc: 'Blaue Titelleisten, graue Fenster und Schaltflächen wie 1992.' }
};

// Schwierigkeitsstufen: str = Stärke-Zu-/Abschlag für DEIN Team, rev = Einnahmen-Faktor,
// nego = Aufschlag auf die Forderungen der Verhandlungspartner, inj = Verletzungsrisiko
const DIFFICULTY_LEVELS = {
    easy:   { label: 'Leicht',  icon: '🙂', str: 0.10,  rev: 1.05, nego: 0.00, inj: 0.90, desc: 'Entspannt: etwas mehr Einnahmen, großzügigere Verhandlungspartner.' },
    normal: { label: 'Normal',  icon: '⚽', str: -0.08, rev: 1.00, nego: 0.02, inj: 1.00, desc: 'Realistisch: Favoriten verlieren öfter, Verhandlungen sind härter.' },
    hard:   { label: 'Schwer',  icon: '🔥', str: -0.25, rev: 0.92, nego: 0.05, inj: 1.15, desc: 'Hart: Dein Team startet mit Nachteil, weniger Geld, mehr Verletzte.' }
};

function getSettings() {
    let s = {};
    try { s = JSON.parse(storeGet(SETTINGS_KEY) || '{}') || {}; } catch (e) { s = {}; }
    return { ...SETTINGS_DEFAULTS, ...s };
}

function getSetting(key) {
    return getSettings()[key];
}
function getTheme() {
    const t = getSetting('theme');
    return Object.prototype.hasOwnProperty.call(THEMES, t) ? t : 'modern';
}
function applyTheme() {
    const t = getTheme();
    try { document.documentElement.setAttribute('data-theme', t); } catch (e) { /* ignorieren */ }
    try { localStorage.setItem('fcm_theme', t); } catch (e) { /* ignorieren */ }   // damit auch der Startbildschirm sofort passt
}
function getDifficulty() {
    return DIFFICULTY_LEVELS[getSetting('difficulty')] || DIFFICULTY_LEVELS.normal;
}

function setSetting(key, value) {
    const s = getSettings();
    s[key] = value;
    storeSet(SETTINGS_KEY, JSON.stringify(s));
    if (key === 'wakeLock') applyWakeLock();
    if (key === 'theme') applyTheme();
    if (key === 'sound') SoundFX.onSettingChanged(value);
}

// ==========================================
// BILDSCHIRMSPERRE VERHINDERN (Screen Wake Lock API)
// iPhone: ab iOS 16.4 (als Web-App vom Home-Bildschirm ab iOS 18.4 zuverlässig)
// ==========================================
const WakeLockMgr = { sentinel: null, status: 'off' }; // 'on' | 'off' | 'unsupported' | 'pending'

function isWakeLockSupported() {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator && navigator.wakeLock && typeof navigator.wakeLock.request === 'function';
}

async function applyWakeLock() {
    if (!getSetting('wakeLock')) {
        if (WakeLockMgr.sentinel) {
            try { await WakeLockMgr.sentinel.release(); } catch (e) { /* ignorieren */ }
        }
        WakeLockMgr.sentinel = null;
        WakeLockMgr.status = 'off';
        return;
    }
    if (!isWakeLockSupported()) {
        WakeLockMgr.status = 'unsupported';
        return;
    }
    if (WakeLockMgr.sentinel || document.visibilityState !== 'visible') return;
    try {
        WakeLockMgr.sentinel = await navigator.wakeLock.request('screen');
        WakeLockMgr.status = 'on';
        WakeLockMgr.sentinel.addEventListener('release', () => {
            WakeLockMgr.sentinel = null;
            WakeLockMgr.status = getSetting('wakeLock') ? 'pending' : 'off';
        });
    } catch (e) {
        // z. B. Energiesparmodus oder noch keine Nutzer-Interaktion -> beim nächsten Tippen erneut versuchen
        WakeLockMgr.status = 'pending';
    }
}

function wakeLockStatusLabel() {
    if (!getSetting('wakeLock')) return 'aus';
    if (WakeLockMgr.status === 'on') return '✅ aktiv – der Bildschirm bleibt an';
    if (WakeLockMgr.status === 'unsupported') return '❌ von diesem Browser nicht unterstützt (iPhone: ab iOS 16.4)';
    return '⏳ wird beim nächsten Tippen aktiviert';
}

// Nach dem Zurückkehren in die App erneut anfordern (der Browser gibt die Sperre beim Verlassen frei)
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') applyWakeLock();
});
['pointerdown', 'touchend', 'keydown'].forEach(evt => {
    document.addEventListener(evt, () => {
        if (getSetting('wakeLock') && !WakeLockMgr.sentinel) applyWakeLock();
    }, { passive: true });
});

// ==========================================
// EINSTELLUNGEN IM BÜRO (ganz unten)
// ==========================================
function buildSettingsHtml() {
    const s = getSettings();
    const open = s.openSections || {};
    const toggle = (id, on) => `
        <button id="${id}" type="button" class="toggle-switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}">
            <span class="toggle-knob"></span>
        </button>`;
    // Aufklappbarer Abschnitt (Zustand wird gespeichert)
    const section = (id, icon, title, summary, body) => {
        const isOpen = Boolean(open[id]);
        return `
            <div class="set-section ${isOpen ? 'open' : ''}">
                <div class="set-head" data-sec="${id}" role="button" tabindex="0" aria-expanded="${isOpen}">
                    <span class="set-title">${icon} ${title}</span>
                    <span class="set-sum">${summary}</span>
                    <span class="set-arrow">${isOpen ? '▾' : '▸'}</span>
                </div>
                ${isOpen ? `<div class="set-body">${body}</div>` : ''}
            </div>`;
    };
    const soundBody = `
        <div class="setting-row">
            <div>
                <strong>Ton einschalten</strong><br>
                <span>Stadion, Torjubel, Pfiffe, Kabinen-Ansprache & Verhandlungen<br>Status: ${SoundFX.statusLabel()}</span>
            </div>
            ${toggle('set-sound', s.sound)}
        </div>
        ${s.sound && navigator.standalone ? `<p class="sound-warn">⚠️ Du hast das Spiel über den <strong>Home-Bildschirm</strong> gestartet. iOS blockiert dort oft den Ton. Öffne das Spiel stattdessen in <strong>Safari</strong> – dann klingt alles.</p>` : ''}
        ${s.sound ? `
            <div class="sound-preview">
                <strong style="font-size:0.70rem;">🏟️ STADION-KLÄNGE ANHÖREN</strong>
                <span style="font-size:0.60rem; color:#444; display:block; margin-bottom:4px;">Publikum: ${SoundFX.crowdStatusLabel()}</span>
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px;">
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="stadium">🏟️ STADION<br><span style="font-weight:normal; font-size:0.56rem;">14 Sek.</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="goal">⚽ TOR<br><span style="font-weight:normal; font-size:0.56rem;">Jubel</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="ooh">😮 CHANCE<br><span style="font-weight:normal; font-size:0.56rem;">Ooooh</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="groan">😞 GEGENTOR<br><span style="font-weight:normal; font-size:0.56rem;">Raunen</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="chant">🎶 GESANG<br><span style="font-weight:normal; font-size:0.56rem;">Fans</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="applause">👏 APPLAUS<br><span style="font-weight:normal; font-size:0.56rem;">&nbsp;</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="jeers">📣 PFEIFKONZERT<br><span style="font-weight:normal; font-size:0.56rem;">Rote Karte</span></button>
                    <button type="button" class="bmh-btn small-btn btn-prev" data-k="whistle">🟨 SCHIRI<br><span style="font-weight:normal; font-size:0.56rem;">Abpfiff</span></button>
                </div>
            </div>` : ''}
        <p style="font-size:0.60rem; color:#555; margin-top:4px;">Kein Ton? Lautstärke-Taste drücken (Medienlautstärke, nicht Klingelton) und einmal auf „Ton testen“ tippen. Ab iOS 17 klingt das Spiel auch bei eingeschaltetem Stummschalter, bei älteren iPhones bitte den Stummschalter ausschalten.</p>`;
    const screenBody = `
        <div class="setting-row">
            <div>
                <strong>Bildschirm anlassen</strong><br>
                <span>Keine automatische Bildschirmsperre, solange das Spiel geöffnet ist<br>Status: ${wakeLockStatusLabel()}</span>
            </div>
            ${toggle('set-wakelock', s.wakeLock)}
        </div>`;
    const diffBody = `
        <div class="setting-row" style="flex-direction:column; align-items:stretch;">
            <div>
                <strong>Stufe wählen</strong><br>
                <span>${getDifficulty().desc}</span>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; margin-top:5px;">
                ${Object.keys(DIFFICULTY_LEVELS).map(k => `<button type="button" class="bmh-btn small-btn btn-difficulty ${s.difficulty === k ? 'gold-btn' : ''}" data-d="${k}">${DIFFICULTY_LEVELS[k].icon} ${DIFFICULTY_LEVELS[k].label}</button>`).join('')}
            </div>
        </div>`;
    const mediaBody = `
        <div class="setting-row">
            <div>
                <strong>Trainer-Interviews</strong><br>
                <span>Pressekonferenzen vor oder nach manchen Spielen (5–6 Fragen)</span>
            </div>
            ${toggle('set-interviews', s.interviews)}
        </div>
        <div class="setting-row">
            <div>
                <strong>Ansprache vor dem Spiel</strong><br>
                <span>Vor jedem Anpfiff kannst du die Mannschaft einstimmen – oder direkt anpfeifen</span>
            </div>
            ${toggle('set-pretalk', s.preTalk)}
        </div>
        <div class="setting-row">
            <div>
                <strong>Transfernews der Konkurrenz</strong><br>
                <span>Wechsel anderer Vereine & Transferlisten – gebündelt in einem Wochen-Ticker im Postfach</span>
            </div>
            ${toggle('set-trnews', s.transferNews !== false)}
        </div>`;
    const sel = (id, val, opts) => `<select id="${id}" class="bmh-select" style="margin:2px 0 0 0; font-size:0.68rem; padding:3px;">${opts.map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const coBody = `
        <div class="setting-row" style="flex-direction:column; align-items:stretch;">
            <div><strong>📅 Wochenplanung (montags)</strong><br><span>Termine, Training, Belastung und Rotationsvorschläge für die Woche</span></div>
            ${sel('set-weekplan', s.weekPlan || 'needed', [['always', 'jeden Montag zeigen'], ['needed', 'nur bei Handlungsbedarf'], ['co', 'Co-Trainer übernimmt']])}
        </div>
        <div class="setting-row" style="flex-direction:column; align-items:stretch;">
            <div><strong>⚽ Spielvorbereitung</strong><br><span>Gegneranalyse und eigene Lage vor jedem Pflichtspiel</span></div>
            ${sel('set-matchprep', s.matchPrep || 'always', [['always', 'vor jedem Spiel zeigen'], ['needed', 'nur bei Handlungsbedarf'], ['co', 'überspringen']])}
        </div>
        <div class="setting-row">
            <div><strong>🧑‍🏫 Co-Trainer stellt auf</strong><br><span>Vor jedem Spiel stellt der Co-Trainer die beste Elf auf und schont müde Spieler</span></div>
            ${toggle('set-colineup', Boolean(s.coLineup))}
        </div>
        <div class="setting-row">
            <div><strong>🐢 Schlussphase in Zeitlupe</strong><br><span>Bei knappem Spielstand läuft der Live-Ticker ab der 85. Minute langsamer (nur bei 2x/4x)</span></div>
            ${toggle('set-dramaslow', s.dramaSlow !== false)}
        </div>
        <p style="font-size:0.6rem; color:#555;">Das Training plant der Co-Trainer unter 🏋️ TRAINING („Co-Trainer“).</p>`;
    const themeBody = `
        <div class="theme-grid">
            ${Object.keys(THEMES).map(k => `
                <button type="button" class="theme-card btn-theme ${getTheme() === k ? 'on' : ''}" data-theme-id="${k}" aria-pressed="${getTheme() === k}">
                    <span class="theme-sw sw-${k}"></span>
                    <strong>${THEMES[k].icon} ${THEMES[k].label}${getTheme() === k ? ' ✓' : ''}</strong>
                    <span class="theme-desc">${THEMES[k].desc}</span>
                </button>`).join('')}
        </div><div class="setting-row"><div><strong>Vereinswappen</strong><br><span>Lokales JSON-Paket (version: 1, crests: Vereins-ID → Bild-Data-URL). Nur Bilder mit Nutzungsrecht.</span></div></div><input id="crest-import" type="file" accept=".json,application/json" class="bmh-input"><button id="crest-clear" class="bmh-btn">Eigene Wappen entfernen</button>`;
    return `
        <div class="bmh-box settings-box">
            <h3 style="font-size:0.84rem; color:var(--ic-green); margin-bottom:4px;">⚙️ EINSTELLUNGEN</h3>
            ${section('sound', '🔊', 'Sound', s.sound ? 'an' : 'aus', soundBody)}
            ${section('screen', '📱', 'Bildschirm', s.wakeLock ? 'bleibt an' : 'normal', screenBody)}
            ${section('difficulty', '🎚️', 'Schwierigkeit', getDifficulty().label, diffBody)}
            ${section('media', '🎙️', 'Interviews & Ansprachen', `${s.interviews ? 'Interviews an' : 'Interviews aus'} • ${s.preTalk ? 'Ansprache an' : 'Ansprache aus'}`, mediaBody)}
            ${section('coach', '🧑‍🏫', 'Co-Trainer & Tempo', `${({ always: 'Woche: immer', needed: 'Woche: bei Bedarf', co: 'Woche: Co-Trainer' })[s.weekPlan || 'needed']}${s.coLineup ? ' • Co stellt auf' : ''}`, coBody)}
            ${section('theme', '🎨', 'Erscheinungsbild', THEMES[getTheme()].label, themeBody)}
        </div>`;
}
function bindSettings(rerender) {
    const crestInput = document.getElementById('crest-import');
    if (crestInput) crestInput.addEventListener('change', async () => {
        try { const n = await importCrestFile(crestInput.files[0]); renderHeader(); rerender(); setStatus(n+' Wappen importiert'); }
        catch(e) { alert(e.message); }
    });
    const crestClear = document.getElementById('crest-clear');
    if (crestClear) crestClear.addEventListener('click', async () => {
        if (confirm('Alle lokal importierten Wappen entfernen?') && await storeRemove(CREST_KEY)) { renderHeader(); rerender(); }
    });
    // Abschnitte auf- und zuklappen (Zustand bleibt gespeichert)
    document.querySelectorAll('.set-head').forEach(head => {
        const flip = () => {
            const cur = { ...(getSettings().openSections || {}) };
            cur[head.dataset.sec] = !cur[head.dataset.sec];
            setSetting('openSections', cur);
            rerender();
        };
        head.addEventListener('click', flip);
        head.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); flip(); } });
    });
    document.querySelectorAll('.btn-theme').forEach(btn => btn.addEventListener('click', (ev) => {
        setSetting('theme', ev.currentTarget.dataset.themeId);
        rerender();
    }));
    const wpS = document.getElementById('set-weekplan');
    if (wpS) wpS.addEventListener('change', (e) => { setSetting('weekPlan', e.currentTarget.value); rerender(); });
    const mpS = document.getElementById('set-matchprep');
    if (mpS) mpS.addEventListener('change', (e) => { setSetting('matchPrep', e.currentTarget.value); rerender(); });
    const dsS = document.getElementById('set-dramaslow');
    if (dsS) dsS.addEventListener('click', () => { setSetting('dramaSlow', getSetting('dramaSlow') === false); rerender(); });
    const clS = document.getElementById('set-colineup');
    if (clS) clS.addEventListener('click', () => { setSetting('coLineup', !getSetting('coLineup')); rerender(); });
    const tn = document.getElementById('set-trnews');
    if (tn) tn.addEventListener('click', () => { setSetting('transferNews', getSetting('transferNews') === false); rerender(); });
    const pt = document.getElementById('set-pretalk');
    if (pt) pt.addEventListener('click', () => {
        setSetting('preTalk', !getSetting('preTalk'));
        rerender();
    });
    const snd = document.getElementById('set-sound');
    if (snd) snd.addEventListener('click', () => {
        setSetting('sound', !getSetting('sound'));
        if (getSetting('sound')) SoundFX.playUi('on');
        rerender();
    });
    document.querySelectorAll('.btn-prev').forEach(btn => btn.addEventListener('click', (ev) => {
        const res = SoundFX.preview(ev.currentTarget.dataset.k);
        if (res === 'wait') setStatus('⏳ Die Stadion-Klänge werden noch berechnet – gleich noch einmal versuchen.');
        setTimeout(rerender, 600);
    }));
    document.querySelectorAll('.btn-difficulty').forEach(btn => btn.addEventListener('click', (ev) => {
        setSetting('difficulty', ev.currentTarget.dataset.d);
        rerender();
    }));
    const iv = document.getElementById('set-interviews');
    if (iv) iv.addEventListener('click', () => {
        setSetting('interviews', !getSetting('interviews'));
        rerender();
    });
    const wl = document.getElementById('set-wakelock');
    if (wl) wl.addEventListener('click', async () => {
        setSetting('wakeLock', !getSetting('wakeLock'));
        await applyWakeLock();
        rerender();
    });
}

// ==========================================
// EINSTELLUNGEN & ADMIN (Sound, Bildschirm, Schwierigkeit, Design, Backup, Datenbank)
// ==========================================
function renderAdminView(viewport) {
    viewport.innerHTML = `
        <h2 class="section-title">⚙️ EINSTELLUNGEN & ADMIN</h2>
        <div class="bmh-box version-box">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <span><strong>🎮 FC MANAGER 27</strong><br><span style="font-size:0.66rem; color:#444;">Spielversion</span></span>
                <span class="version-pill">v${GAME_VERSION}</span>
            </div>
            <p style="font-size:0.64rem; color:#444; margin-top:4px;">Stand: ${GAME_BUILD_DATE} • Spielstand-Format: v${GameState.meta.coreVersion || '-'} • Saison ${GameState.meta.season}</p>
        </div>
        ${buildSettingsHtml()}
        <div class="bmh-box">
            <h3>💾 Speichern & Backup</h3>
            <p style="font-size:0.72rem; margin:6px 0;">
                ✅ <strong>Autosave aktiv:</strong> nach jedem Spieltag, jeder Pausenwoche und jeder Aktion.<br>
                Letzter Autosave: <strong>${GameState.meta.lastAutosave ? new Date(GameState.meta.lastAutosave).toLocaleString('de-DE') + ' (' + (GameState.meta.lastAutosaveLabel || '') + ')' : '–'}</strong><br>
                Letztes Datei-Backup: <strong>${GameState.meta.lastFileBackup ? new Date(GameState.meta.lastFileBackup).toLocaleString('de-DE') : 'noch nie'}</strong><br>
                Dauerhafter Speicher vom Browser bestätigt: <strong>${FCMStore.persisted === true ? '✅ ja' : (FCMStore.persisted === false ? '❌ nein' : 'unbekannt')}</strong>
            </p>
            <p style="font-size:0.64rem; color:#a82424; margin-bottom:6px;">Löscht Safari die Website-Daten (Verlauf löschen, Speicher knapp oder 7 Tage nicht geöffnet), ist auch der Autosave weg. Sicher ist nur eine Backup-Datei in „Dateien“/iCloud.</p>
            <button id="btn-admin-backup" type="button" class="bmh-btn gold-btn" style="width:100%;">💾 JETZT BACKUP-DATEI ERSTELLEN</button>
        </div>
        <div class="bmh-box">
            <h3>🗄️ Datenbank</h3>
            <p style="font-size:0.72rem; margin:6px 0;">Spielwelt: ${Array.isArray(GameState.meta.playableCountries) ? GameState.meta.playableCountries.map(c => COUNTRY_FLAGS[c] || c).join(' ') + ' spielbar, Rest im Hintergrund' : 'alle Länder spielbar'}<br>Datenbank: ${Object.keys(GameState.leagues).length} Ligen • ${Object.keys(GameState.clubs).length} Vereine • ${GameState.players.length} Spieler<br>Spielstand & Datenbank: <strong>${storeUsageKB()} KB</strong><br>Speicherort: ${storeModeLabel()}</p>
            <button id="btn-reset-db" type="button" class="bmh-btn danger" style="width:100%;">🗑️ ALLES LÖSCHEN (alle Spielstände & Länderpakete)</button>
        </div>
        <div class="bmh-box">
            <button id="btn-back-to-start" type="button" class="bmh-btn" style="width:100%;">🏠 ZUM STARTBILDSCHIRM / SPIELSTÄNDE / NEUES SPIEL</button>
        </div>
    `;
    bindSettings(() => renderAdminView(viewport));
    document.getElementById('btn-reset-db').addEventListener('click', resetGame);
    document.getElementById('btn-admin-backup').addEventListener('click', () => { exportCurrentBackup().then(() => renderAdminView(viewport)); });
    document.getElementById('btn-back-to-start').addEventListener('click', () => saveAndNavigate('start.html'));
}

