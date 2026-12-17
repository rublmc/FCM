// The main sections link to the existing game views.
const STANDARD_GROUPS = {
    team: ['Mannschaft', 'squad', ['squad','tactics','training']],
    planning: ['Kaderplanung', 'market', ['market','scout','youth','contracts','deals']],
    matches: ['Spieltag', 'calendar', ['matchprep','calendar','league','cups','intl','reports']],
    clubhub: ['Verein', 'office', ['finance','sponsors','stadium','staff','life']]
};
const STANDARD_DOCK = [['today','Heute','office'],['team','Team','squad'],['planning','Planung','market'],
    ['matches','Spieltag','calendar'],['clubhub','Verein','stadium'],['menu','Mehr','menu']];
const STANDARD_LABELS = { reports:'Spielberichte', tactics:'Taktik & Aufstellung',
    contracts:'Spielerverträge', league:'Liga & Tabellen' };
const STANDARD_SEARCH_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>';

function standardLabel(id) {
    return STANDARD_LABELS[id] || NAV_ITEMS[id]?.[0] || '';
}
function standardRow(id, group = '') {
    return `<button type="button" class="standard-row" data-standard-view="${id}">${navigationIcon(id==='reports'?'chronicle':id)}
        <span>${escHtml(standardLabel(id))}${group ? `<small>${escHtml(group)}</small>` : ''}</span><span class="standard-arrow" aria-hidden="true">→</span></button>`;
}
function renderStandardSection(viewport, id) {
    const [label,,routes] = STANDARD_GROUPS[id];
    viewport.innerHTML = `<h2 class="section-title">${label}</h2><div class="standard-list">${routes.map(route=>standardRow(route)).join('')}</div>`;
}
function renderFunctionSearch(viewport) {
    const destinations = new Map();
    for (const [label,,routes] of Object.values(STANDARD_GROUPS)) {
        for (const route of routes) destinations.set(route,label);
    }
    for (const [,, ,routes] of NAV_GROUPS) {
        for (const route of routes) if (!destinations.has(route)) destinations.set(route,'Mehr');
    }
    destinations.set('inbox','Heute');
    destinations.set('settings','Mehr');
    viewport.innerHTML = `<h2 class="section-title">Funktion suchen</h2>
        <input id="standard-search-input" class="bmh-input" type="search" aria-label="Funktion suchen" placeholder="z. B. Training oder Finanzen">
        <div class="standard-list" id="standard-search-results"></div>`;
    const input = viewport.querySelector('input');
    const results = viewport.querySelector('#standard-search-results');
    function filter() {
        const query = input.value.trim().toLocaleLowerCase('de');
        results.innerHTML = [...destinations].filter(([route,label])=>`${standardLabel(route)} ${label}`.toLocaleLowerCase('de').includes(query))
            .map(([route,label])=>standardRow(route,label)).join('') || '<p>Keine passende Funktion.</p>';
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
function standardActiveSection(view) {
    if (view === 'office' || view === 'inbox') return 'today';
    if (view === 'squad') {
        return ['market','deals','scout','youth'].includes(UI.squadSubTab) ? 'planning' : 'team';
    }
    if (view === 'contracts') return UI.contractsSubTab==='staff' ? 'clubhub' : 'planning';
    if (view === 'liveticker') return 'matches';
    return Object.entries(STANDARD_GROUPS).find(([id,[,,routes]])=>id===view || routes.includes(view))?.[0] || 'menu';
}
