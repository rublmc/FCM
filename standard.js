const FRESH_SECTIONS = {
    central: {label:'Zentrale',icon:'office', entries:[
        ['today','Übersicht','office'], ['calendar','Kalender','calendar'], ['tasks','Aufgaben','office']]},
    team: {label:'Team',icon:'squad',entries:[
        ['squad','Kader','squad'], ['tactics','Aufstellung und Taktik','tactics'], ['training','Training','training'],
        ['standards','Standards','tactics'], ['leadership','Mannschaftsführung','tactics']]},
    planning: {label:'Transfers',icon:'market',entries:[
        ['market','Transfermarkt','market'], ['playersearch','Spielersuche','scout'], ['scout','Scouting','scout'],
        ['deals','Verhandlungen','deals'], ['contracts','Verträge','contracts'], ['loans','Leihen','deals']]},
    matches: {label:'Wettbewerb',icon:'cups',entries:[
        ['matchprep','Spieltag','matchprep'], ['fixtures','Spielplan','calendar'], ['league','Tabellen','league'],
        ['cups','Nationale Wettbewerbe','cups'], ['eurocups','Europapokale','cups'], ['intl','Nationalmannschaften','intl'],
        ['statistics','Statistiken','statistics'], ['reports','Spielberichte','chronicle']]},
    clubhub: {label:'Verein',icon:'stadium',entries:[
        ['finance','Finanzen','finance'], ['stadium','Stadion','stadium'], ['sponsors','Sponsoren','sponsors'],
        ['staff','Personal','staff'], ['youth','Jugendakademie','youth'], ['chronicle','Vereinschronik','chronicle'],
        ['life','Vereinsleben','life'], ['profile','Trainerkarriere','profile'], ['jobs','Trainerangebote','jobs'], ['titles','Erfolge','titles']]}
};
const FRESH_DIRECT = [
    ['inbox','Postfach','inbox'], ['search','Funktionssuche','scout'], ['settings','Einstellungen','settings']
];
const FRESH_DESTINATIONS = Object.entries(FRESH_SECTIONS).flatMap(([group,section]) =>
    section.entries.map(([id,label,icon])=>({id,label,icon,group})));
const STANDARD_SEARCH_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';
const FRESH_JUMPS = {
    tasks:['office','[data-layout-section="tasks"]'],
    standards:['tactics','#tactics-standards'],
    leadership:['tactics','#tactics-captain'],
    playersearch:['market','#market-name-search'],
    loans:['deals','[data-layout-section="loans"]']
};
function standardLabel(id) {
    return FRESH_DESTINATIONS.find(item=>item.id===id)?.label || NAV_ITEMS[id]?.[0] || '';
}
function freshRow(item) {
    return `<button type="button" class="fresh-destination" data-standard-view="${item.id}">
        <span class="fresh-destination-icon">${navigationIcon(item.icon)}</span>
        <span>${escHtml(item.label)}</span><span class="fresh-row-arrow" aria-hidden="true">→</span>
    </button>`;
}
function renderStandardSection(viewport,id) {
    const section = FRESH_SECTIONS[id];
    viewport.innerHTML = `<h2 class="section-title">${section.label}</h2><div class="fresh-destination-grid">
        ${FRESH_DESTINATIONS.filter(item=>item.group===id).map(freshRow).join('')}</div>`;
}
function renderFunctionSearch(viewport) {
    const destinations = FRESH_DESTINATIONS.concat(FRESH_DIRECT.map(([id,label,icon])=>({id,label,icon})));
    viewport.innerHTML = `<h2 class="section-title">Funktionssuche</h2>
        <input id="standard-search-input" class="bmh-input" type="search" aria-label="Funktion suchen" placeholder="z. B. Training oder Finanzen">
        <div class="fresh-destination-grid" id="standard-search-results"></div>`;
    const input=viewport.querySelector('input');
    const results=viewport.querySelector('#standard-search-results');
    function filter() {
        const query=input.value.trim().toLocaleLowerCase('de');
        results.innerHTML=destinations.filter(item=>`${item.label} ${FRESH_SECTIONS[item.group]?.label || ''}`.toLocaleLowerCase('de').includes(query))
            .map(freshRow).join('') || '<p>Keine passende Funktion.</p>';
    }
    input.addEventListener('input',filter);
    filter();
    input.focus({preventScroll:true});
}
function standardShortcutsHtml() {
    return `<nav class="standard-shortcuts" aria-label="Persönliche Schnellzugriffe">
         ${getNavShortcuts().map(id=>`<button class="bmh-btn" type="button" data-standard-view="${id}">${navigationIcon(id)}${escHtml(standardLabel(id))}</button>`).join('')}
    </nav>`;
}
function freshViewDestination(view) {
    if (view==='office') return 'today';
    if (view==='squad') return ({roster:'squad',youth:'youth'})[UI.squadSubTab] || UI.squadSubTab;
    if (view==='contracts' && UI.contractsSubTab==='staff') return 'staff';
    if (view==='cups' && UI.selectedCupViewId!=='national') return 'eurocups';
    if (view==='league' && UI.leagueSubTab==='fixtures') return 'fixtures';
    if (view==='trainer') return ({market:'jobs',titles:'titles'})[UI.trainerSubTab] || 'profile';
    if (view==='liveticker') return 'matchprep';
    return view;
}
function standardActiveSection(view) {
    return FRESH_SECTIONS[view] ? view : FRESH_DESTINATIONS.find(item=>item.id===freshViewDestination(view))?.group;
}
function freshJumpTo(selector) {
    requestAnimationFrame(()=>{
        const target=document.querySelector(selector);
        if (!target) return;
        const section=target.closest('.fcm-layout-section');
        if (section) section.querySelector('.fcm-layout-fold[aria-expanded="false"]')?.click();
        if (target.tagName==='DETAILS') target.open=true;
        target.scrollIntoView({block:'start'});
        if (target.matches('input,button,summary')) target.focus({preventScroll:true});
    });
}

function buildFreshMatchPreview() {
    const event=describeUserEvent(getNextUserEvent());
    if (!event?.opp) {
        return `<section class="fresh-fixture"><p class="fresh-eyebrow">Spielbetrieb</p>
            <h3>${GameState.meta.phase==='preseason'?'Saisonvorbereitung':GameState.meta.phase==='winter'?'Winterpause':'Nächste Termine'}</h3>
            <button type="button" class="bmh-btn" data-standard-view="calendar">Kalender öffnen</button></section>`;
    }
    const club=GameState.clubs[GameState.activeClubId];
    const rival=Object.values(GameState.clubs).find(team=>team.name===event.opp);
    const teams=[{name:club.name,crest:clubCrestHtml(club)},{name:event.opp,crest:rival?clubCrestHtml(rival):''}];
    if (event.isHome===false) teams.reverse();
    return `<section class="fresh-fixture"><p class="fresh-eyebrow">Nächste Begegnung</p>
      <p>${escHtml(formatGameDate(event.date,true))} · ${escHtml(event.title || '')}</p>
      <div class="fresh-fixture-teams">
        ${teams.map(({name,crest})=>`<strong>${crest}${escHtml(name)}</strong>`).join('<span>gegen</span>')}
      </div>
      <button type="button" class="bmh-btn" data-standard-view="matchprep">Spiel vorbereiten</button></section>`;
}


function renderFreshReports(viewport) {
    const saved=[...(GameState.matchReports || [])].reverse();
    viewport.innerHTML=`<h2 class="section-title">Spielberichte</h2>
      <div class="fresh-reports">${saved.length ? saved.map((report,index)=>{
        const m=report.match;
        const label=m ? `${m.homeName} ${m.homeGoals} : ${m.awayGoals} ${m.awayName}` : (report.label || 'Spieltag');
        return `<details class="bmh-box" data-fresh-report="${index}"><summary>${escHtml(label)}
            ${report.date?`<small>${escHtml(formatGameDate(report.date))}</small>`:''}</summary><div></div></details>`;
      }).join(''):'<p>Für diese Saison sind noch keine Spielberichte gespeichert.</p>'}</div>`;
    viewport.querySelectorAll('[data-fresh-report]').forEach(row=>row.addEventListener('toggle',()=>{
        const body=row.lastElementChild;
        if (row.open && !body.childElementCount) body.innerHTML=buildLastMatchReportHtml(saved[Number(row.dataset.freshReport)]);
    }));
}
