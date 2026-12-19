// Display helpers shared by the dashboard, lineup and match views.
function stadiumVisualHtml(club, { compact = false, caption = '' } = {}) {
    const source = club && PackageStore.image('stadiums', club.id);
    return `<figure class="ng-stadium${compact ? ' ng-stadium-compact' : ''}">
        <img src="${escAttr(source || 'stadium-neutral.svg')}" alt="" width="960" height="540" data-stadium-image>
        ${caption ? `<figcaption>${escHtml(caption)}</figcaption>` : ''}
    </figure>`;
}

document.addEventListener('error', event => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.hasAttribute('data-stadium-image') && image.src.startsWith('blob:')) {
        image.src = 'stadium-neutral.svg';
    }
}, true);

function squadShirtNumbers(players) {
    const numbers = new Map(), used = new Set();
    for (const player of players) {
        const number = Number(player.shirtNumber ?? player.jerseyNumber ?? player.squadNumber);
        if (!Number.isInteger(number) || number < 1 || number > 99 || used.has(number)) continue;
        numbers.set(player.id, number);
        used.add(number);
    }
    let next = 1;
    for (const player of players) {
        if (numbers.has(player.id)) continue;
        while (used.has(next)) next++;
        if (next > 99) break;
        numbers.set(player.id, next++);
    }
    return numbers;
}

function kitPalette(club, { goalkeeper = false, away = false, rival = null } = {}) {
    const color = (value, fallback) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
    const values = team => PackageStore.clubColors(team?.id) || team?.colors || {};
    const kit = values(club);
    const home = color(kit.primary ?? club?.primaryColor, '#2467AD');
    const trim = color(kit.secondary ?? club?.secondaryColor, '#E7EDF5');
    const luminance = hex => [1,3,5].map(i => {
        const channel = parseInt(hex.slice(i,i+2),16) / 255;
        return channel <= .04045 ? channel / 12.92 : ((channel+.055)/1.055)**2.4;
    }).reduce((sum, channel, i) => sum + channel * [.2126,.7152,.0722][i], 0);
    const contrast = (a,b) => (Math.max(a,b)+.05) / (Math.min(a,b)+.05);
    const opponent = luminance(color(values(rival).primary ?? rival?.primaryColor, '#2467AD'));
    const first = goalkeeper ? color(kit.goalkeeper,'#F9CA48') : (away ? color(kit.away,trim) : home);
    const primary = rival && contrast(luminance(first),opponent) < 1.65
        ? (opponent > .23 ? '#182336' : '#F4F6F8') : first;
    const light = luminance(primary);
    const number = contrast(light,1) >= contrast(light,0) ? '#FFFFFF' : '#000000';
    return {primary, trim:primary === trim || contrast(light,luminance(trim)) < 1.4 ? number : trim, number};
}

function lineupJerseyHtml(club, number, options) {
    const palette = kitPalette(club, options);
    return `<svg class="ng-jersey" viewBox="0 0 56 48" aria-hidden="true" focusable="false">
        <path d="M19 4 12 7 3 19l10 7 5-6v24h20V20l5 6 10-7L44 7 37 4c-2 5-16 5-18 0Z" fill="${palette.primary}" stroke="${palette.trim}" stroke-width="1.25" stroke-linejoin="round"/>
        <path d="M19 4c2 7 16 7 18 0M7 16l9 6m24 0 9-6M19 42h18" fill="none" stroke="${palette.trim}" stroke-width="1.7"/>
        <text x="28" y="34" text-anchor="middle" fill="${palette.number}">${number ?? '–'}</text>
    </svg>`;
}

function sectionHeaderHtml(title, icon, detail = '') {
    return `<header class="ng-page-heading"><div><h2>${escHtml(title)}</h2>
        ${detail ? `<p>${escHtml(detail)}</p>` : ''}</div>${navigationIcon(icon)}</header>`;
}

function sectionPickerHtml(label, control, entries, active) {
    return `<nav class="ng-section-picker" aria-label="${escAttr(label)}">
        ${entries.map(([key,text])=>`<button type="button" class="bmh-btn" ${control}="${escAttr(key)}"
            aria-pressed="${active===key}">${escHtml(text)}</button>`).join('')}
    </nav>`;
}
