// The personal preview has a dedicated path and a separate career database.
const FCM_TEST_MODE = location.pathname.startsWith('/test-v158/');
if (FCM_TEST_MODE) document.documentElement.dataset.fcmTest = 'true';

const APPEARANCE_KEY = FCM_TEST_MODE ? 'fcm-test-158-theme' : 'fcm_theme';

function getTheme() {
    try { return localStorage.getItem(APPEARANCE_KEY) === 'modern-dark' ? 'modern-dark' : 'win31'; }
    catch (_) { return 'win31'; }
}

function applyTheme() {
    const theme = getTheme();
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'modern-dark' ? '#141414' : '#000080';
}

function selectTheme(theme) {
    if (!['win31', 'modern-dark'].includes(theme)) return false;
    try { localStorage.setItem(APPEARANCE_KEY, theme); }
    catch (_) { return false; }
    applyTheme();
    return true;
}

applyTheme();
