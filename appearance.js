// The personal preview has a dedicated path and a separate career database.
const FCM_TEST_BUILD = /^\/test-v(1581?|1590)\//.exec(location.pathname)?.[1];
const FCM_TEST_MODE = Boolean(FCM_TEST_BUILD);
if (FCM_TEST_MODE) document.documentElement.dataset.fcmTest = 'true';

function applyTheme() {
    document.documentElement.dataset.theme = 'standard';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = '#204d38';
}
applyTheme();
