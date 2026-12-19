const NAV_ITEMS = {
    menu: ['Menü','M3 11 12 3l9 8v10h-6v-7H9v7H3z'],
    office: ['Büro','M3 21V5h18v16z M8 8v2m4-2v2m4-2v2M8 13v2m8-2v2m-5 6v-5h2v5'],
    squad: ['Kader','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4'],
    tactics: ['Taktik','M2 4h20v16H2zM12 4v16M2 8h4v8H2m20 0h-4V8h4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
    matchprep: ['Spielvorbereitung','M8 5H5v16h14V5h-3M8 3h8v4H8zM8 13l3 3 5-6'],
    deals: ['Meine Deals','M2 9l5-3 5 2 5-2 5 3-5 9-4-2-2 2-6-4z M12 8l-3 4 3 1 3-2 4 4'],
    staff: ['Trainerstab','M4 4h16v12H4z M8 20h8m-4-4v4M8 12l3-4 3 3 2-2'],
    life: ['Vereinsleben','M20 5c-3-3-6-1-8 2-2-3-5-5-8-2-4 4 1 9 8 15 7-6 12-11 8-15z'],
    jobs: ['Trainerangebote','M3 7h18v13H3z M9 7V4h6v3m-12 5h18m-11 0v3h4v-3'],
    titles: ['Erfolge','M7 3h10v6a5 5 0 1 1-10 0z M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 14v5m-5 2h10'],
    profile: ['Trainerprofil','M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8'],
    training: ['Training','M3 9v6 M6 6v12 M18 6v12 M21 9v6 M6 12h12'],
    market: ['Transfermarkt','M3 7h17l-4-4 M21 17H4l4 4'],
    scout: ['Scouting','M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14m6-2 5 5'],
    youth: ['Nachwuchs','M12 21v-8M12 14c-6 0-9-3-9-8 5-1 9 2 9 7 0-7 4-10 9-10 0 6-4 10-9 10'],
    finance: ['Finanzen','M3 5h17v14H3z M20 9h-6v6h6'],
    contracts: ['Verträge','M5 3h11l3 3v15H5z M8 10h8m-8 4h8m-8 4h5'],
    sponsors: ['Sponsoren','M2 9l5-3 5 2 5-2 5 3-5 9-4-2-2 2-6-4z M12 8l-3 4 3 1 3-2 4 4'],
    stadium: ['Stadion','M3 9c0-6 18-6 18 0v7c0 6-18 6-18 0z M3 9c0 5 18 5 18 0m-9 4v7'],
    trainer: ['Trainer','M2 8l10-5 10 5-10 5z M6 10v6c3 3 9 3 12 0v-6m4-2v8'],
    league: ['Tabelle','M4 20V12h4v8 M10 20V7h4v13 M16 20V3h4v17'],
    cups: ['Pokal & Europa','M7 3h10v6a5 5 0 1 1-10 0z M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 14v5m-5 2h10'],
    intl: ['Nationalteam','M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z'],
    calendar: ['Kalender','M3 5h18v16H3z M3 10h18M8 2v6m8-6v6M7 14h2m3 0h2m-7 3h2'],
    inbox: ['Postfach','M3 5h18v14H3z M3 6l9 7 9-7'],
    statistics: ['Statistikzentrum','M3 3v18h18M7 16l4-5 4 2 5-7'],
    chronicle: ['Vereinschronik','M12 5c-3-2-6-3-10-2v16c4-1 7 0 10 2 3-2 6-3 10-2V3c-4-1-7 0-10 2zm0 0v16'],
    settings: ['Einstellungen','M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'],
    back: ['Zurück','M14 5l-7 7 7 7m-7-7h14']
};
const NAV_GROUPS = [
    ['team','Mannschaft','squad',['squad','tactics','training','matchprep']],
    ['planning','Kaderplanung','scout',['market','scout','youth','contracts','deals']],
    ['club','Vereinsführung','office',['finance','sponsors','stadium','staff','life']],
    ['world','Fußballwelt','intl',['league','cups','intl','calendar','statistics']],
    ['career','Karriere','profile',['profile','jobs','titles','chronicle']]
];
const NAV_DEFAULT = ['squad','tactics','calendar'];
const NAV_CUSTOM = [...NAV_GROUPS.flatMap(([, , ,items]) => items), 'trainer'];
const MENU_LABELS = { contracts: 'Spieler<wbr>verträge', league: 'Liga und Tabellen',
    intl: 'National<wbr>mannschaften', cups: 'Pokal und Europa', calendar: 'Kalender und Spieltage',
    matchprep: 'Spiel<wbr>vorbereitung', market: 'Transfer<wbr>markt', statistics: 'Statistik<wbr>zentrum',
    chronicle: 'Vereins<wbr>chronik' };
const MENU_ROUTES = {
    contracts: ['contracts','contractsSubTab','players'], staff: ['contracts','contractsSubTab','staff'],
    profile: ['trainer','trainerSubTab','career'], jobs: ['trainer','trainerSubTab','market'], titles: ['trainer','trainerSubTab','titles']
};
const OFFICE_VIEWS = ['office','inbox','statistics','chronicle'];
const SQUAD_LINKS = { squad:'roster', market:'market', deals:'deals', scout:'scout', youth:'youth' };
const NAV_STATE_KEYS = {
    squad: ['squadSubTab','playerCardId','viewedPlayerId','youthCardId'],
    league: ['leagueSubTab','selectedFixtureMatchday','openMatchKey'],
    contracts: ['contractsSubTab','contractFilter'],
    trainer: ['trainerSubTab'],
    intl: ['intlSubTab','intlViewNat','intlViewGroup'],
    statistics: ['statisticsFilters'],
    inbox: ['inboxFilter','inboxShowAll','openInboxMsgId','officeNpOpen'],
    office: ['officeFansOpen','officeReportOpen'],
    calendar: ['calendarSubTab','calendarOpenReportKey'],
    cups: ['cupsSubTab','selectedCupViewId'],
    training: ['trainingSubTab']
};
const navigationStack = [];

function navigationIcon(id) {
    const path = NAV_ITEMS[id]?.[1];
    return path ? `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>` : '';
}

function navigationLabel(id) {
    const label = NAV_ITEMS[id]?.[0] || '';
    const breaks = {statistics:'Statistik<wbr>zentrum',chronicle:'Vereins<wbr>chronik',market:'Transfer<wbr>markt',intl:'National<wbr>team'};
    return breaks[id] || label;
}

function navigationLocked() {
    return Boolean(liveMatchState || interviewState || GameState.natCtx);
}

function getNavShortcuts() {
    const saved = getSetting('shortcuts');
    const chosen = Array.isArray(saved) ? [...new Set(saved.filter(id => NAV_CUSTOM.includes(id)))].slice(0,3) : [];
    return [...new Set([...chosen,...NAV_DEFAULT])].slice(0,3);
}

function rememberNavigationPoint() {
    if (!UI.currentView || navigationLocked() || ['liveticker','interview','natlive'].includes(UI.currentView)) return;
    const view = UI.currentView;
    const state = {};
    for (const key of NAV_STATE_KEYS[view] || []) {
        if (UI[key] !== undefined) state[key] = typeof UI[key] === 'object' && UI[key] !== null ?
            JSON.parse(JSON.stringify(UI[key])) : UI[key];
    }
    navigationStack.push({view,state,top:document.getElementById('main-viewport').scrollTop});
    if (navigationStack.length > 45) navigationStack.shift();
    // The following render synchronizes navigation. In-place player panels only need Back.
    const back = document.getElementById('btn-navigation-back');
    if (back) back.disabled = false;
}

function goBack() {
    if (navigationLocked()) return;
    const entry = navigationStack.pop();
    if (entry) switchToView(entry.view, {restore:entry});
}

function openNavigationItem(id) {
    if (navigationLocked()) return;
    if (id === 'menu') { switchToView('search'); return; }
    if (FRESH_JUMPS[id]) {
        const [destination,selector] = FRESH_JUMPS[id];
        openNavigationItem(destination);
        freshJumpTo(selector);
        return;
    }
    if (id === 'fixtures' || id === 'league') {
        switchToView('league',{tabState:{leagueSubTab:id==='fixtures'?'fixtures':'table'}});
        return;
    }
    if (id === 'today') { openOfficeTab('office'); return; }
    if (id === 'cups' || id === 'eurocups') {
        ensureCompetitionsInitialized();
        const comps=GameState.cups.comps;
        const preferred=['cl','el','ecl'].find(key=>comps[key]?.teams.includes(GameState.activeClubId));
        switchToView('cups',{tabState:{selectedCupViewId:id==='cups'?'national':preferred || 'cl'}});
        return;
    }
    if (id === 'settings') { switchToView('admin'); return; }
    if (id === 'matchprep') {
        const event = getNextUserEvent();
        if (!event || !describeUserEvent(event)?.opp) { switchToView('calendar'); return; }
        UI.prepEv = event;
    }
    if (id === 'life') {
        UI.officeFansOpen = true;
        switchToView('office');
        document.querySelector('.office-overview .office-fans, #office-fans-detail')?.scrollIntoView({block:'start'});
        return;
    }
    const route = MENU_ROUTES[id];
    if (route) { switchToView(route[0], { tabState: { [route[1]]: route[2] } }); return; }
    const subTab = SQUAD_LINKS[id];
    const view = id === 'office' && OFFICE_VIEWS.includes(UI.officeLastView) ? UI.officeLastView : id;
    switchToView(subTab ? 'squad' : view, {subTab});
}

function openOfficeTab(id) {
    if (!OFFICE_VIEWS.includes(id) || navigationLocked()) return;
    switchToView(id);
}

const CLASSIC_LINKS = [
    ['today','Zentrale','menu'],['squad','Kader','squad'],['tactics','Aufstellung','tactics'],
    ['training','Training','training'],['market','Transfers','market'],['fixtures','Spieltage','calendar'],
    ['matches','Wettbewerbe','cups'],['clubhub','Verein','stadium'],['finance','Finanzen','finance'],
    ['settings','Einstellungen','settings']
];
function renderNavigationShortcuts() {
    const buttons = list => list.map(([target,label,icon])=>`<button type="button" class="nav-btn" data-view="${target}">
        <span class="nav-icon">${navigationIcon(icon)}</span><span>${label}</span></button>`).join('');
    document.querySelector('.bmh-nav').innerHTML = buttons(CLASSIC_LINKS.slice(0,6));
    document.querySelector('.standard-sidebar-nav').innerHTML = buttons(CLASSIC_LINKS);
    const drawer = document.getElementById('classic-drawer');
    document.getElementById('office-tabs').innerHTML =
        `<div class="drawer-tools">${FRESH_DIRECT.map(([id,label,icon])=>freshRow({id,label,icon})).join('')}</div>` +
        Object.entries(FRESH_SECTIONS).map(([group,section])=>`<section><h3>${section.label}</h3>
            <div class="drawer-group">${FRESH_DESTINATIONS.filter(item=>item.group===group).map(freshRow).join('')}</div></section>`).join('');
    document.getElementById('classic-menu').onclick = () => {
        if (!navigationLocked() && !drawer.open) drawer.showModal();
    };
    document.getElementById('drawer-close').onclick = () => drawer.close();
    drawer.onclick = event => {
        if (event.target===drawer || event.target.closest('[data-standard-view]')) drawer.close();
    };
    updateNavigationControls();
}

function updateClassicTitle(view,destination) {
    const club = GameState.clubs[GameState.activeClubId];
    const title = document.getElementById('classic-title');
    const custom = {office:'Zentrale',admin:'Einstellungen',inbox:'Postfach',search:'Suche',interview:'Interview',
        liveticker:'Live-Spiel',natlive:'Nationalteam',weekplan:'Wochenplan',tactics:'Aufstellung'};
    const label = custom[view] || (UI.squadSubTab==='scout' && view==='squad' ? 'Scouting' :
        destination==='market' ? 'Transfermarkt' : FRESH_SECTIONS[view]?.label || standardLabel(destination) || 'FC MANAGER 27');
    if (title.textContent!==label) title.textContent=label;
    const crest = document.getElementById('classic-club');
    if (club && crest.dataset.src!==clubCrestSource(club)) {
        crest.dataset.src=clubCrestSource(club);
        crest.innerHTML=clubCrestHtml(club);
    }
}

function updateNavigationControls() {
    const view = UI.currentView;
    const locked = navigationLocked();
    const unread = GameState.activeClubId ? getUnreadInboxCount() : 0;
    const back = document.getElementById('btn-navigation-back');
    if (back) back.disabled = locked || !navigationStack.length;
    const active = standardActiveSection(view);
    const destination = freshViewDestination(view);
    updateClassicTitle(view,destination);
    const selectedView = view==='admin' ? 'settings' : active==='planning' ? 'market' :
        CLASSIC_LINKS.some(([id])=>id===destination) ? destination : active;
    document.getElementById('classic-menu').disabled=locked;
    document.querySelectorAll('.nav-btn').forEach(button => {
        const selected = button.dataset.view === selectedView;
        button.classList.toggle('active',selected);
        if (selected && !button.hasAttribute('aria-current')) button.setAttribute('aria-current','page');
        else if (!selected) button.removeAttribute('aria-current');
        if (button.disabled !== locked) button.disabled = locked;
        if (button.getAttribute('aria-disabled') !== String(locked)) button.setAttribute('aria-disabled',String(locked));
    });
    const inboxButton = document.querySelector('.standard-tools [data-standard-view="inbox"]');
    inboxButton.setAttribute('aria-label',unread ? `Postfach · ${unread} ungelesen` : 'Postfach');
    if (inboxButton.dataset.unread !== String(unread || '')) inboxButton.dataset.unread = unread || '';
    document.querySelectorAll('.standard-tools button,.standard-shortcuts button').forEach(button=>{button.disabled=locked;});
    for (const id of ['btn-header-settings','header-budget-box']) {
        const control = document.getElementById(id);
        if (control) control.disabled=locked;
    }
}

const SUBMENU_STORAGE = FCM_TEST_MODE ? `fcm_test_${FCM_TEST_BUILD}_navigation_tabs` : 'fcm_navigation_tabs';
const SUBMENU_CHOICES = {
    squadSubTab:['roster','market','deals','scout','youth'],
    leagueSubTab:['table','fixtures','scorers'],
    calendarSubTab:['preseason','season_cal'],
    contractsSubTab:['players','staff'],
    cupsSubTab:['rounds','bracket','table'],
    intlSubTab:['overview','squad','games','tour','rank'],
    trainerSubTab:['career','titles','contract','market','world'],
    trainingSubTab:['plan','players','units']
};
const STATISTICS_TABS = ['alltime','seasons','clubs','compare','career','intl','tactics'];

function loadSubmenus() {
    try {
        const saved=JSON.parse(sessionStorage.getItem(SUBMENU_STORAGE) || '{}');
        for (const [key,allowed] of Object.entries(SUBMENU_CHOICES)) {
            if (allowed.includes(saved[key])) UI[key]=saved[key];
        }
        if (OFFICE_VIEWS.includes(saved.office)) UI.officeLastView=saved.office;
        if (STATISTICS_TABS.includes(saved.statistics)) UI.statisticsStartTab=saved.statistics;
    } catch (_) { /* Die Ansicht bleibt mit den Standardreitern bedienbar. */ }
}

function persistSubmenus() {
    try {
        const tabs=Object.fromEntries(Object.keys(SUBMENU_CHOICES).map(key=>[key,UI[key]]));
        tabs.statistics=UI.statisticsFilters?.tab || UI.statisticsStartTab;
        tabs.office=UI.officeLastView;
        sessionStorage.setItem(SUBMENU_STORAGE,JSON.stringify(tabs));
    } catch (_) { /* Die Ansichten bleiben auch ohne Browserablage nutzbar. */ }
}

function buildAppearanceSettings() {
    return `<section class="bmh-box appearance-settings">
        <h3>Persönliche Schnellzugriffe</h3>
        <p>Wähle die drei Schnellzugriffe auf der Zentrale.</p>
        <div class="shortcut-settings">${getNavShortcuts().map((id,i)=>
            `<div><label>Platz ${i+1}<select class="bmh-select" data-shortcut-position="${i}">
                ${NAV_CUSTOM.map(option=>`<option value="${option}"${option===id?' selected':''}>${NAV_ITEMS[option][0]}</option>`).join('')}
            </select></label><div class="fcm-shortcut-order">
                <button type="button" class="bmh-btn" data-shortcut-move="${i}:-1" aria-label="Schnellzugriff ${i+1} nach links" ${i===0?'disabled':''}>←</button>
                <button type="button" class="bmh-btn" data-shortcut-move="${i}:1" aria-label="Schnellzugriff ${i+1} nach rechts" ${i===2?'disabled':''}>→</button>
            </div></div>`).join('')}
        </div>
        <button type="button" class="bmh-btn small-btn" id="btn-shortcuts-reset">Standard wiederherstellen</button>
    </section>`;
}

function bindAppearanceSettings(viewport) {
    const applyShortcuts = (items,focus) => {
        const top=viewport.scrollTop;
        setSetting('shortcuts',items);
        renderNavigationShortcuts();
        renderAdminView(viewport);
        viewport.scrollTop=top;
        viewport.querySelector(focus)?.focus();
    };
    viewport.querySelectorAll('[data-shortcut-position]').forEach(select=>select.addEventListener('change',()=>{
        const index=Number(select.dataset.shortcutPosition);
        const shortcuts=getNavShortcuts();
        const previous=shortcuts.indexOf(select.value);
        if (previous>=0) shortcuts[previous]=shortcuts[index];
        shortcuts[index]=select.value;
        applyShortcuts(shortcuts,`[data-shortcut-position="${index}"]`);
    }));
    viewport.querySelectorAll('[data-shortcut-move]').forEach(button=>button.addEventListener('click',()=>{
        const [index,direction]=button.dataset.shortcutMove.split(':').map(Number);
        const next=getNavShortcuts();
        const target=index+direction;
        if (target<0 || target>=next.length) return;
        [next[index],next[target]]=[next[target],next[index]];
        applyShortcuts(next,`[data-shortcut-position="${target}"]`);
    }));
    viewport.querySelector('#btn-shortcuts-reset')?.addEventListener('click',()=>applyShortcuts(NAV_DEFAULT,'#btn-shortcuts-reset'));
}
