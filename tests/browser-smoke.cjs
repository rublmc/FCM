const { chromium, devices } = require('@playwright/test');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ ...devices['iPhone 13'], locale:'de-DE' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { console.log('Dialog:', d.message()); return d.accept(); });
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('Browser:', m.text()); });
    const base = 'http://127.0.0.1:8765';
    await page.goto(base + '/start.html');
    await page.locator('#btn-new-game').waitFor({ timeout: 90000 });
    await page.waitForFunction(() => packSync.done && !packSync.running, null, {timeout: 90000});
    const db = await page.evaluate(() => ({ sync:packSync.result, leagues:Object.keys(GameState.leagues).length }));
    console.log('League pack sync:', JSON.stringify(db));
    assert.ok(db.leagues > 0, 'No league data after initial sync');
    await page.locator('#btn-new-game').click({ timeout: 90000 });
    await page.locator('#input-manager-name').fill('Regression Test');
    await page.locator('#btn-step1-next').click();
    const worldNext=page.locator('#btn-world-next');
    await worldNext.click({ timeout: 30000 });
    await page.locator('.country-select-btn').first().click({ timeout: 90000 });
    await page.locator('.club-pick-btn').first().click({ timeout: 90000 });
    await page.waitForURL('**/index.html', {timeout: 90000});
    await page.waitForFunction(() => window.FCM_APP_LOADED && GameState.activeClubId, null, {timeout: 90000});
    assert.equal(await page.evaluate(() => GAME_VERSION), '1.44.0');
    const before = await page.evaluate(() => {
      const c=ensureCareerInitialized();
      return { club:GameState.activeClubId, station:c.stations.length, reputation:careerProfile(c).rep };
    });
    assert.ok(before.club && before.station >= 1 && before.reputation >= 0);
    await page.evaluate(() => switchToView('trainer'));
    await page.locator('[data-trtab="market"]').click();
    await page.locator('[data-trtab="world"]').click();
    assert.match(await page.locator('#main-viewport').innerText(), /SPORTPRESSE/);
    const saved = await page.evaluate(() => saveGameNow());
    assert.ok(saved, 'Save failed');
    await page.reload();
    await page.waitForFunction(() => window.FCM_APP_LOADED && GameState.activeClubId, null, {timeout: 90000});
    assert.equal(await page.evaluate(() => GameState.activeClubId), before.club);
    assert.deepEqual(errors, [], 'Browser runtime errors');
    console.log('Mobile setup, career UI, save and reload passed');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
