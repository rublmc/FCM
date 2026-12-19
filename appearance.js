// The personal preview has a dedicated path and a separate career database.
const FCM_TEST_BUILD = /^\/test-v(1581?|1590|2000|2010|2020|2100|2200|2210)\//.exec(location.pathname)?.[1];
const FCM_TEST_MODE = Boolean(FCM_TEST_BUILD);
if (FCM_TEST_MODE) document.documentElement.dataset.fcmTest = 'true';

const FRESH_MODE_KEY = FCM_TEST_MODE ? `fcm-fresh-mode-${FCM_TEST_BUILD}` : 'fcm-fresh-mode';
function applyTheme() {
    let mode='light';
    try { if (localStorage.getItem(FRESH_MODE_KEY)==='dark') mode='dark'; } catch (_) {}
    document.documentElement.dataset.theme = 'next';
    document.documentElement.dataset.colorMode = mode;
    const meta=document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content=mode==='dark'?'#101319':'#f4f6f8';
}
function setFreshMode(mode) {
    if (!['light','dark'].includes(mode)) return;
    try { localStorage.setItem(FRESH_MODE_KEY,mode); } catch (_) {
        document.documentElement.dataset.colorMode=mode;
        return;
    }
    applyTheme();
}
applyTheme();
