// The personal preview has a dedicated path and a separate career database.
const FCM_TEST_BUILD = /(?:^|\/)test-v(1581?|1590|2000|2010|2020|2100|2200|2210|2300|2301|2302|2303)\//.exec(location.pathname)?.[1] || (/\/FCM-TEST\//i.test(location.pathname) ? '2303' : undefined);
const FCM_TEST_MODE = Boolean(FCM_TEST_BUILD);
if (FCM_TEST_MODE) document.documentElement.dataset.fcmTest = 'true';

const FRESH_MODE_KEY = FCM_TEST_MODE ? `fcm-fresh-mode-${FCM_TEST_BUILD}` : 'fcm-fresh-mode';
function applyTheme() {
    let mode='dark';
    try { if (localStorage.getItem(FRESH_MODE_KEY)==='light') mode='light'; } catch (_) {}
    document.documentElement.dataset.theme = 'classic';
    document.documentElement.dataset.colorMode = mode;
    const meta=document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content='#090b0f';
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
