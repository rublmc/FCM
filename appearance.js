const APPEARANCE_KEY = 'fcm_theme';

function getTheme() {
    try { return localStorage.getItem(APPEARANCE_KEY) === 'modern-dark' ? 'modern-dark' : 'win31'; }
    catch (_) { return 'win31'; }
}

function applyTheme() {
    const theme = getTheme();
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'modern-dark' ? '#100a82' : '#000080';
}

function selectTheme(theme) {
    if (!['win31', 'modern-dark'].includes(theme)) return false;
    try { localStorage.setItem(APPEARANCE_KEY, theme); }
    catch (_) { return false; }
    applyTheme();
    return true;
}

applyTheme();
