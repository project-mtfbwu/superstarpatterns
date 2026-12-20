// The eight v1 acceptance checks from docs/PLAN.md, at 1440 px and 390 px.
// Every test also fails on any uncaught page error.
const { test } = require('@playwright/test');
const { openApp, state, isPhone, box, expect } = require('./helpers');

let errors;
test.afterEach(() => expect(errors, 'page errors').toEqual([]));

const mid = page => page.locator('#mid');
const chip = (page, text) => page.locator('#left .chips .chip', { hasText: text });
const rowIds = page => page.locator('#mid .tbl').first().locator('tr.row').evaluateAll(rs => rs.map(r => r.dataset.row));

// On a phone the now-playing panel slides over the block; close it to reach the playlist again.
async function closePanelOnPhone(page) {
  if (!isPhone(page)) return;
  await page.locator('#right [data-act="panel"]').click();
  await expect(page.locator('#right')).not.toBeInViewport();
}

async function openSales(page) {
  await page.locator('#left .nowcard').click();
  await expect(page.locator('#app')).toHaveAttribute('data-open', 'true');
  await expect(mid(page).locator('h1')).toHaveText('Sales Awakening');
}

test('1. at 2:05 PM the timetable is centred with a Now card for 08 Sales Awakening, 115 min left', async ({ page }) => {
  errors = await openApp(page);
  await expect(page.locator('#app')).toHaveAttribute('data-open', 'false');
  const now = page.locator('#left .nowcard');
  await expect(now).toContainText('Sales Awakening');
  await expect(now).toContainText('Now · 115 min left');
  await expect(page.locator('#left .tt li.now')).toContainText('Sales Awakening');
  await expect(page.locator('#left .tt').first().locator('li')).toHaveCount(15); // 14 scheduled blocks + Sleep
  const l = await box(page.locator('#left')), vw = page.viewportSize().width;
  expect(Math.abs(l.x + l.width / 2 - vw / 2)).toBeLessThanOrEqual(2);
});

test('2. opening a block shows the player layout; on a phone the block fills the screen', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  const vw = page.viewportSize().width, vh = page.viewportSize().height;
  const [l, m, p] = await Promise.all(['#left', '#mid', '#player'].map(s => box(page.locator(s))));
  expect(p.y + p.height).toBeLessThanOrEqual(vh + 1);
  expect(p.y).toBeGreaterThan(m.y + m.height - 1);
  if (!isPhone(page)) {
    const r = await box(page.locator('#right'));
    expect(l.x).toBeLessThan(m.x);
    expect(m.x + m.width).toBeLessThanOrEqual(r.x);
    expect(r.x + r.width).toBeLessThanOrEqual(vw);
    await expect(page.locator('#right')).toBeInViewport();
  } else {
    await expect(page.locator('#left')).toBeHidden();
    expect(m.width).toBeGreaterThan(vw - 20);
    const back = mid(page).locator('.btn.back');
    await expect(back).toBeVisible();
    await expect(back).toHaveText(/Today/);
    // The now-playing panel waits off screen and slides over when a cue starts.
    await expect(page.locator('#right')).not.toBeInViewport();
    await mid(page).locator('[data-play]').first().click();
    await expect(page.locator('#right')).toBeInViewport();
    await page.locator('#right [data-act="panel"]').click();
    await expect(page.locator('#right')).not.toBeInViewport();
    await back.click();
    await expect(page.locator('#app')).toHaveAttribute('data-open', 'false');
    await expect(page.locator('#left')).toBeVisible();
  }
});

test('3. Done / Minimum / Rested log once, update streak and counts, and clear on a second tap', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  const seg = mid(page).locator('.seg');
  await expect(chip(page, 'streak')).toHaveText('0-day streak');

  await seg.getByRole('button', { name: 'Done' }).click();
  await expect(seg.getByRole('button', { name: 'Done' })).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(page, 'Done')).toHaveText('Done 1');
  await expect(chip(page, 'streak')).toHaveText('1-day streak');
  expect((await state(page)).days['2026-12-21'].blocks).toEqual({ m08: 'done' });

  await seg.getByRole('button', { name: 'Minimum' }).click();
  await expect(chip(page, 'Done')).toHaveText('Done 0');
  await expect(chip(page, 'Minimum')).toHaveText('Minimum 1');
  await seg.getByRole('button', { name: 'Rested' }).click();
  await expect(chip(page, 'Minimum')).toHaveText('Minimum 0');
  await expect(chip(page, 'Rested')).toHaveText('Rested 1');
  expect((await state(page)).days['2026-12-21'].blocks).toEqual({ m08: 'rest' });

  await seg.getByRole('button', { name: 'Rested' }).click();
  await expect(chip(page, 'Rested')).toHaveText('Rested 0');
  await expect(chip(page, 'streak')).toHaveText('0-day streak');
  expect((await state(page)).days['2026-12-21'].blocks).toEqual({});
});

test('4. pins cap at 2 per block and lead the playlist and the player queue', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  const before = await rowIds(page);
  const [a, b, c] = [before[4], before[7], before[9]];
  for (const id of [a, b]) await mid(page).locator(`[data-pin="${id}"]`).click();
  await expect(page.locator('#toast')).toHaveText('Pinned to rotation');
  await mid(page).locator(`[data-pin="${c}"]`).click();
  await expect(page.locator('#toast')).toHaveText('Two pins per block. Unpin one first.');
  expect((await state(page)).pins.m08).toEqual([a, b]);
  expect((await rowIds(page)).slice(0, 2)).toEqual([a, b]);
  await expect(mid(page).locator('.meta')).toContainText('2 pinned');

  await mid(page).locator('[data-act="play-block"]').click();
  await expect(page.locator('#player .np .open')).toHaveAttribute('data-cue', a);
  await page.locator('#player [data-act="next"]').click();
  await expect(page.locator('#player .np .open')).toHaveAttribute('data-cue', b);

  await closePanelOnPhone(page);
  await mid(page).locator(`[data-pin="${a}"]`).click();
  await expect(page.locator('#toast')).toHaveText('Unpinned');
  expect((await state(page)).pins.m08).toEqual([b]);
});

test('5a. a play counts once on the PLAYING event and shows by day, week, month and all time', async ({ page }) => {
  // Seed an earlier play this month (Monday 14 December, last week) to separate week from month.
  errors = await openApp(page, { storage: { pins: {}, marks: {}, ifthen: {}, times: {}, days: { '2026-12-14': { blocks: {}, cues: [], plays: { '08.01': 2 } } } } });
  await openSales(page);
  const stats = page.locator('#right .stats');
  await mid(page).locator('[data-play="08.01"]').click();
  await expect(page.locator('#yt.fake-yt')).toHaveAttribute('data-video', 'DeztSCCX6VY');
  await expect(stats).toContainText('1Today');
  await expect(stats).toContainText('1Week');
  await expect(stats).toContainText('3Month');
  await expect(stats).toContainText('3All time');

  // Pause and resume the same play: still one.
  await closePanelOnPhone(page);
  await mid(page).locator('[data-play="08.01"]').click();
  await expect(page.locator('#player .pp')).toHaveAttribute('aria-label', 'Play');
  await mid(page).locator('[data-play="08.01"]').click();
  await expect(page.locator('#player .pp')).toHaveAttribute('aria-label', 'Pause');
  expect((await state(page)).days['2026-12-21'].plays).toEqual({ '08.01': 1 });

  // When a cue ends, the app reminds the action and does not start the next cue.
  await page.evaluate(() => window.__ytPlayer.end());
  await expect(page.locator('#toast')).toContainText('Now: ');
  await expect(page.locator('#player .np .open')).toHaveAttribute('data-cue', '08.01');

  // Next and back again is a new play.
  await page.locator('#player [data-act="next"]').click();
  await page.locator('#player [data-act="prev"]').click();
  await expect(stats).toContainText('2Today');
  await expect(page.locator('#left .chips')).toContainText('3 plays today');
  await expect(page.locator('#right .week i.on')).toHaveCount(1);
});

test('5b. when the preview cannot load, Open on YouTube counts the play', async ({ page }) => {
  errors = await openApp(page, { youtube: 'blocked' });
  await openSales(page);
  await mid(page).locator('[data-play="08.01"]').click();
  const link = page.locator('#ph a[data-ytlink]');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=DeztSCCX6VY');
  const popup = page.waitForEvent('popup');
  await link.click();
  await (await popup).close();
  await expect(page.locator('#right .stats')).toContainText('1Today');
  expect((await state(page)).days['2026-12-21'].plays).toEqual({ '08.01': 1 });
});

test('6. search finds cues across blocks and songs; Escape returns to the block', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  if (isPhone(page)) await page.locator('.searchbtn').click();
  await page.locator('#q').fill('rocky');
  await expect(mid(page).locator('h1')).toHaveText('“rocky”');
  await expect(mid(page).locator('.hero .meta')).toHaveText('35 scenes · 14 songs') // 34 in timetable blocks + 1 Activate add-on;
  const ids = await mid(page).locator('tr.row').evaluateAll(rs => rs.map(r => r.dataset.row));
  expect(new Set(ids.filter(id => /^\d\d\./.test(id)).map(id => id.slice(0, 2))).size).toBeGreaterThan(1);
  expect(ids.some(id => id.startsWith('FM'))).toBe(true);
  await page.locator('#q').press('Escape');
  await expect(mid(page).locator('h1')).toHaveText('Sales Awakening');
  await expect(page.locator('#q')).toHaveValue('');
});

test('7. Share draws the day card in the reference styles and the link opens a read-only snapshot', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  await mid(page).getByRole('button', { name: 'Done' }).click();
  await page.locator('.topnav [data-act="share"]').click();
  const card = page.locator('#card');
  await expect(card).toBeVisible();
  const corner = () => card.evaluate(c => Array.from(c.getContext('2d').getImageData(20, 20, 1, 1).data.slice(0, 3)));
  await expect(page.locator('[data-sh="style"][data-v="stack"]')).toHaveAttribute('aria-pressed', 'true'); // Windows, the default
  await page.locator('[data-sh="style"][data-v="minimal"]').click();
  await expect.poll(corner).toEqual([243, 243, 243]);
  await page.locator('[data-sh="style"][data-v="word"]').click();
  await expect.poll(corner).toEqual([231, 231, 231]); // #E7E7E7, like the reference
  await page.locator('[data-sh="style"][data-v="collage"]').click();
  await expect.poll(corner).toEqual([138, 154, 107]); // olive #8A9A6B
  const dl = page.waitForEvent('download');
  await page.locator('[data-act="card-save"]').click();
  expect((await dl).suggestedFilename()).toBe('superstar-patterns-2026-12-21.png');

  const url = await page.locator('#share-url').inputValue();
  expect(url).toContain('?s=');
  await page.goto(url);
  await expect(page.locator('#shared')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#shared h1')).toHaveText('1-day streak');
  await expect(page.locator('#shared .chips')).toContainText('Done 1');

  // A block link carries the action and cues, read-only.
  await page.goto('/#m08');
  await mid(page).locator('[data-act="share-block"]').click();
  const burl = await page.locator('#share-url').inputValue();
  await page.goto(burl);
  await expect(page.locator('#shared h1')).toHaveText('Sales Awakening');
  await expect(page.locator('#shared .tt li')).toHaveCount(3);
  await expect(page.locator('#shared [data-out], #shared [contenteditable]')).toHaveCount(0);
});

test('8. Settings saves start times, restores V6 times, backs up and restores', async ({ page }) => {
  errors = await openApp(page);
  await page.locator('[data-act="settings"]').click();
  const t = page.locator('#t-m08');
  await expect(t).toHaveValue('13:30');
  await t.fill('13:45');
  await t.dispatchEvent('change');
  await expect.poll(async () => (await state(page)).times).toEqual({ m08: 825 });
  await expect(page.locator('#left .tt li', { hasText: 'Sales Awakening' })).toContainText('1:45 PM');

  await page.locator('[data-act="reset-times"]').click();
  await expect(page.locator('#t-m08')).toHaveValue('13:30');
  expect((await state(page)).times).toEqual({});

  const dl = page.waitForEvent('download');
  await page.locator('[data-act="export"]').click();
  const file = await (await dl).path();
  const backup = JSON.parse(require('fs').readFileSync(file, 'utf8'));
  expect(Object.keys(backup).sort()).toEqual(['at', 'days', 'ifthen', 'lists', 'marks', 'pins', 'times']);

  backup.ifthen.m08 = 'If it is 1:30, I call three leads.';
  backup.days['2026-12-21'] = { blocks: { m08: 'min' }, cues: [], plays: {} };
  await page.locator('input[data-act="import"]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('#toast')).toHaveText('Backup restored');
  await expect(page.locator('#left .nowcard')).toContainText('If it is 1:30, I call three leads.');
  await expect(chip(page, 'Minimum')).toHaveText('Minimum 1');

  await page.locator('input[data-act="import"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
  await expect(page.locator('#toast')).toHaveText('That file isn’t a Superstar Patterns backup');
});

test('5c. a YouTube API that arrives after the 6 s fallback still counts each play once', async ({ page }) => {
  test.slow();
  errors = await openApp(page);
  // Hold the IFrame API back for 7 s, past the app's 6 s fallback.
  await page.unroute(/youtube\.com\/iframe_api/);
  const { FAKE_YT } = require('./helpers');
  await page.route(/youtube\.com\/iframe_api/, async r => { await new Promise(res => setTimeout(res, 7000)); await r.fulfill({ contentType: 'text/javascript', body: FAKE_YT }); });
  await openSales(page);
  await mid(page).locator('[data-play="08.01"]').click();
  await expect(page.locator('#ph a[data-ytlink]')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#yt.fake-yt')).toBeAttached({ timeout: 8000 });
  await expect(page.locator('#right .stats')).toContainText('1Today');
  // The preview works now, so the YouTube link must not add a second play.
  const popup = page.waitForEvent('popup');
  await page.locator('#rp-info a[data-ytlink]').click();
  await (await popup).close();
  expect((await state(page)).days['2026-12-21'].plays).toEqual({ '08.01': 1 });
});

test('genres: Gym gets rock, hip hop and bass after its own songs; End Credits leads with Enigma', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  const genres = () => mid(page).locator('h3.genre').evaluateAll(hs => hs.map(h => h.firstChild.textContent.trim()));
  await expect(mid(page).locator('h1')).toHaveText('Rocky × Rambo Gym');
  expect(await genres()).toEqual(['Rocky, Rambo & physical activation', 'Rock & metal', 'Fast hip hop', 'Deep bass']);
  await expect(mid(page).locator('[data-play="FM11.01"]')).toContainText('Enter Sandman — Metallica');
  await page.goto('/#m14');
  await expect(mid(page).locator('h1')).toHaveText('End Credits');
  expect((await genres())[0]).toBe('Sleep — Enigma');
  // Songs from the add-ons are searchable too.
  if (isPhone(page)) await page.locator('.searchbtn').click();
  await page.locator('#q').fill('britney');
  await expect(mid(page).locator('.hero .meta')).toHaveText('0 scenes · 4 songs');
});

test('each cue list and genre opens as a YouTube playlist of its videos', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  const links = mid(page).locator('a.pl');
  await expect(links.first()).toHaveText(/Open cues as YouTube playlist/);
  const cues = await links.first().getAttribute('href');
  expect(cues).toMatch(/^https:\/\/www\.youtube\.com\/watch_videos\?video_ids=[\w-]{11}(,[\w-]{11})*$/);
  expect(cues.split('=')[1].split(',')).toHaveLength(18); // 18 playable Gym cues, pinned first
  const metal = mid(page).locator('a.pl', { hasText: 'Rock & metal' });
  expect(await metal.getAttribute('href')).toBe('https://www.youtube.com/watch_videos?video_ids=CD-E-LDc384,6xjJ2XIbGRk,kXYiU_JCYtU,eVTXPUF4Oz4,LYU-8IFcDPw,RYnFIRc0k6E,ZpUYjpKg9KY,Dn8vzTsnPps,X4bgXH3sJ2Q,86URGgqONvA,Xg9aQvjMS60');
});

test('QC: replaying a cue after it ends counts again; a bad share link falls back to the app', async ({ page }) => {
  errors = await openApp(page, { path: '/#m08' });
  await mid(page).locator('[data-play="08.01"]').click();
  await expect(page.locator('#right .stats')).toContainText('1Today');
  await page.evaluate(() => window.__ytPlayer.end());
  await page.locator('#player [data-act="toggle"]').click();
  await expect(page.locator('#right .stats')).toContainText('2Today');
  const bad = Buffer.from(JSON.stringify({ v: 1, t: 'block', m: 'zz', f: 'x', c: [] })).toString('base64url');
  await page.goto('/?s=' + bad);
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#toast')).toHaveText('That share link is damaged');
});

test('songs open as a Spotify search; the real YouTube script can load next to the app', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  const sp = mid(page).locator('[data-row="FM11.01"] a.sp');
  await expect(sp).toHaveAttribute('href', 'https://open.spotify.com/search/Enter%20Sandman%20Metallica');
  // The fake IFrame API declares a global `var YT`, like YouTube's own script: no clash means the embed can load.
  await mid(page).locator('[data-play="FM11.01"]').click();
  await expect(page.locator('#yt.fake-yt')).toHaveAttribute('data-video', 'CD-E-LDc384');
  await expect(page.locator('#rp-info a', { hasText: 'Open in Spotify' })).toBeVisible();
});

test('playlist versions: new version never overwrites, can be renamed, and old versions come back from Settings', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  const sel = mid(page).locator('select[data-ver="fm:11"]');
  const order = () => mid(page).locator('a.pl', { hasText: 'Rock & metal' }).getAttribute('href');
  const original = await order();
  await mid(page).locator('[data-newver="fm:11"]').click();
  await expect(page.locator('#toast')).toHaveText('Saved as v2. Older versions are kept in Settings.');
  await expect(sel).toHaveValue('2');
  const v2 = await order();
  expect(v2).not.toBe(original);
  expect(v2.split('=')[1].split(',').sort()).toEqual(original.split('=')[1].split(',').sort()); // same songs, new order
  await mid(page).locator('[data-newver="fm:11"]').click();
  await expect(sel).toHaveValue('3');
  await sel.selectOption('1');
  expect(await order()).toBe(original);

  await page.locator('[data-act="settings"]').click();
  const row = page.locator('.vrow', { hasText: 'v2' });
  await row.locator('input').fill('Leg day');
  await row.locator('input').dispatchEvent('change');
  await row.locator('[data-usever]').click();
  await expect(page.locator('.vrow.on')).toContainText('v2');
  await page.locator('[data-act="dlg-close"]').click();
  await expect(sel.locator('option:checked')).toHaveText('v2 · Leg day');
  expect(await order()).toBe(v2);
  const s = await state(page);
  expect(s.lists['fm:11'].versions.map(v => v.n)).toEqual([1, 2, 3]);
});

test('profile: signed out shows Sign in; signed in syncs both ways and saves the name', async ({ page }) => {
  errors = await openApp(page);
  await expect(page.locator('#avatar')).toHaveAttribute('aria-label', 'Sign in');
  await page.locator('#avatar').click();
  await expect(page.locator('#dlg a[href="/api/login"]')).toHaveText('Sign in');
  await page.locator('[data-act="dlg-close"]').click();

  // Sign in: the server holds a newer copy with an outcome logged on another device.
  const server = { data: { pins: {}, marks: {}, ifthen: {}, times: {}, lists: {}, days: { '2026-12-21': { blocks: { m01: 'done' }, cues: [], plays: {} } } }, at: Date.now() + 60_000 };
  const puts = [];
  await page.unroute('**/api/**');
  await page.route('**/api/me', r => r.request().method() === 'PUT'
    ? (puts.push(['me', JSON.parse(r.request().postData())]), r.fulfill({ json: { ok: true } }))
    : r.fulfill({ json: { email: 'jay@example.com', name: 'Jay', joined: Date.UTC(2026, 11, 20), syncedAt: server.at } }));
  await page.route('**/api/state', r => {
    if (r.request().method() === 'GET') return r.fulfill({ json: server });
    const b = JSON.parse(r.request().postData()); puts.push(['state', b]); return r.fulfill({ json: { ok: true, at: b.at } });
  });
  await page.reload();
  await expect(page.locator('#avatar')).toHaveText('J');
  await expect(chip(page, 'Done')).toHaveText('Done 1'); // pulled from the profile
  await expect(page.locator('#toast')).toHaveText('Synced from your profile');

  // A change here is pushed to the profile.
  await page.goto('/#m08');
  await mid(page).getByRole('button', { name: 'Minimum' }).click();
  await expect.poll(() => puts.filter(p => p[0] === 'state').length, { timeout: 5000 }).toBeGreaterThan(0);
  expect(puts.find(p => p[0] === 'state')[1].data.days['2026-12-21'].blocks).toEqual({ m01: 'done', m08: 'min' });

  await page.locator('#avatar').click();
  await expect(page.locator('.profile')).toContainText('jay@example.com');
  await page.locator('[data-profile-name]').fill('Anjay');
  await page.locator('[data-profile-name]').dispatchEvent('change');
  await expect.poll(() => puts.find(p => p[0] === 'me')?.[1]).toEqual({ name: 'Anjay' });
  await expect(page.locator('#avatar')).toHaveText('A');
});

test('layout: sidebar and video panel resize by drag and keyboard, stay after reload, reset on double-click', async ({ page }) => {
  test.skip(isPhone(page), 'one column on phones');
  errors = await openApp(page, { path: '/#m08' });
  const width = s => page.locator(s).evaluate(e => Math.round(e.getBoundingClientRect().width));
  const r0 = await width('#right'), v0 = await width('#video');
  const h = await page.locator('#rz-right').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down(); await page.mouse.move(h.x - 200, h.y + h.height / 2, { steps: 5 }); await page.mouse.up();
  expect(await width('#right')).toBeGreaterThan(r0 + 150);
  expect(await width('#video')).toBeGreaterThan(v0 + 150); // the video grows with its panel
  const l0 = await width('#left');
  await page.locator('#rz-left').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  expect(await width('#left')).toBe(l0 + 48);
  const saved = await width('#right');
  await page.reload();
  await expect(page.locator('#rz-right')).toBeVisible();
  expect(await width('#right')).toBe(saved);
  await page.locator('#rz-right').dblclick();
  expect(await width('#right')).toBe(r0);
});

test('every piece of text is at least 14 px', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  await mid(page).locator('[data-play="11.01"]').click();
  await page.locator('[data-act="settings"]').click();
  const small = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => {
    if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
    const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.fontSize) < 14;
  }).map(e => e.tagName + '.' + e.className + ' ' + getComputedStyle(e).fontSize + ' ' + e.textContent.trim().slice(0, 20)));
  expect(small).toEqual([]);
});

test('soundtrack groups show 6 songs and expand to all', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  const rows = mid(page).locator('tr.row[data-row^="FM11."]');
  await expect(rows).toHaveCount(6);
  await mid(page).locator('[data-allfm="11"]').click();
  await expect(rows).toHaveCount(11);
  await expect(mid(page).locator('[data-allfm="11"]')).toHaveText('Show fewer');
});

test('share: minimal card shows the day in modes, what helped, and an honest line; link carries it', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  await mid(page).getByRole('button', { name: 'Done' }).click();
  await mid(page).locator('[data-play]').first().click();
  await page.locator('#rp-info [data-helped="1"]').click();
  await closePanelOnPhone(page);
  await page.locator('.topnav [data-act="share"]').click();
  await expect(page.locator('[data-sh="style"][data-v="stack"]')).toHaveAttribute('aria-pressed', 'true');
  const url = await page.locator('#share-url').inputValue();
  const p = JSON.parse(Buffer.from(url.split('?s=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
  expect(p.h).toBe(1);
  expect(p.l).toMatch(/^I showed up for 1 of \d+ blocks today\. What actually helped me start: .+ before Sales Awakening\./);
  expect(p.l).not.toMatch(/game-chang|delve|unstoppable/i);
  await page.goto(url);
  await expect(page.locator('#shared .acos')).toHaveText(p.l);
  await expect(page.locator('#shared')).toContainText('1 cue helped me start');
  // the cue that helped plays inside the front window of the stack
  await expect(page.locator('#shared .sv-win.front iframe')).toHaveAttribute('src', /youtube\.com\/embed\//);
});

test('activate: I know what I want and Talk in a meeting (ACOS) add-ons', async ({ page }) => {
  errors = await openApp(page, { path: '/#act-authority' });
  await expect(mid(page).locator('h1')).toHaveText('I know what I want');
  await expect(mid(page).locator('table.plain')).toContainText('This is my call. I’m making it.'.replace('’', "'"));
  await page.goto('/#act-meeting');
  await expect(mid(page).locator('h1')).toHaveText('Talk in a meeting (ACOS)');
  await expect(mid(page).locator('ol li')).toHaveCount(6);
});

test('notifications: Settings lists blocks (work + End Credits by default), turning on subscribes and sends the schedule', async ({ page, browserName }) => {
  const calls = [];
  await page.addInitScript(() => {
    // a fake push subscription: the real one needs a push service this test can't reach
    const sub = { endpoint: 'https://push.example/abc', getKey: k => new Uint8Array(k === 'auth' ? 16 : 65).buffer, unsubscribe: async () => true };
    const pm = { getSubscription: async () => window.__sub || null, subscribe: async () => (window.__sub = sub) };
    const reg = { pushManager: pm };
    window.PushManager = function () {};
    Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => reg, getRegistration: async () => reg, ready: Promise.resolve(reg) } });
    window.Notification = { permission: 'default', requestPermission: async () => (window.Notification.permission = 'granted') };
  });
  errors = await openApp(page, { api: async route => {
    const u = new URL(route.request().url()).pathname; calls.push([route.request().method(), u, route.request().postData()]);
    if (u === '/api/me') return route.fulfill({ json: { email: 'jay@example.com', name: 'Jay', joined: 0 } });
    if (u === '/api/state') return route.fulfill({ json: route.request().method() === 'GET' ? { data: null, at: 0 } : { ok: true } });
    if (u === '/api/push/key') return route.fulfill({ json: { key: 'BAVYjvUPqiLsd6Gjr4Ks5Xqz7hnHXYHklyR5WuMTA5DCV7MgNLcsp7eNZa-SG31v3xkyKILDdIndsPdo0_F1uyw' } });
    return route.fulfill({ json: { ok: true } });
  } });
  await page.locator('[data-act="settings"]').click();
  const boxes = page.locator('[data-notify]');
  await expect(boxes).toHaveCount(14);
  await expect(page.locator('[data-notify="m08"]')).toBeChecked();
  await expect(page.locator('[data-notify="m14"]')).toBeChecked();
  await expect(page.locator('[data-notify="m03"]')).not.toBeChecked(); // breakfast is a life block
  await page.locator('[data-act="push-on"]').click();
  await expect(page.locator('#notify-box')).toContainText('On for this device');
  await expect.poll(() => calls.filter(c => c[1] === '/api/push/times').length).toBe(1);
  const sent = JSON.parse(calls.find(c => c[1] === '/api/push/times')[2]);
  expect(sent.items.find(i => i.rid === 'm08')).toMatchObject({ minute: 810, title: 'Sales Awakening starts now', url: '/#m08' });
  expect(sent.items.some(i => i.rid === 'm03')).toBe(false);
  await page.locator('[data-notify="m03"]').check();
  await expect.poll(() => calls.filter(c => c[1] === '/api/push/times').length).toBe(2);
  expect(JSON.parse(calls.filter(c => c[1] === '/api/push/times')[1][2]).items.some(i => i.rid === 'm03')).toBe(true);
});

test('share studio: formats, your photo and the line are drawn on the card', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  await mid(page).getByRole('button', { name: 'Done' }).click();
  await page.locator('.topnav [data-act="share"]').click();
  const card = page.locator('#card');
  await page.locator('[data-sh="fmt"][data-v="story"]').click();
  await expect.poll(() => card.evaluate(c => [c.width, c.height])).toEqual([1080, 1920]);
  await page.locator('[data-sh="fmt"][data-v="square"]').click();
  await expect.poll(() => card.evaluate(c => [c.width, c.height])).toEqual([1080, 1080]);
  // your photo becomes the background: the top-left corner is no longer plain grey
  await page.locator('[data-sh-file="photo"]').setInputFiles('tests/fixtures/photo.png');
  await expect.poll(() => card.evaluate(c => Array.from(c.getContext('2d').getImageData(5, 5, 1, 1).data.slice(0, 3)))).not.toEqual([243, 243, 243]);
  await page.locator('[data-sh="style"][data-v="stamp"]').click();
  await page.locator('[data-sh="tone"][data-v="#0B3A8C|#FFE55A"]').click();
  await expect(page.locator('[data-sh="tone"][data-v="#0B3A8C|#FFE55A"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-sh-line]').fill('I showed up. That counts.');
  await expect(page.locator('[data-sh-line]')).toHaveValue('I showed up. That counts.');
  const dl = page.waitForEvent('download');
  await page.locator('[data-act="card-save"]').click();
  expect((await dl).suggestedFilename()).toBe('superstar-patterns-2026-12-21.png');
});

test('share studio: a clip from your own video is trimmed and recorded as a video on the device', async ({ page }) => {
  errors = await openApp(page);
  test.skip(isPhone(page), 'recording is the same code on phone; one run is enough');
  await page.locator('.topnav [data-act="share"]').click();
  await page.locator('[data-sh-file="video"]').setInputFiles('tests/fixtures/clip.webm');
  await expect(page.locator('[data-trim="start"]')).toBeVisible();
  await page.locator('[data-trim="len"]').fill('1.5');
  await expect(page.locator('#tr-l')).toHaveText('1.5 s');
  await page.locator('[data-sh-sound]').uncheck();
  const dl = page.waitForEvent('download', { timeout: 20000 });
  await page.locator('[data-act="card-save"]').click();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/^superstar-patterns-2026-12-21\.(webm|mp4)$/);
  const size = require('fs').statSync(await d.path()).size;
  expect(size).toBeGreaterThan(5000);
});

test('refresh: any-time add-ons and the Activate screen get ↻ New version too', async ({ page }) => {
  errors = await openApp(page, { path: '/#act-one' });
  await mid(page).locator('[data-newver="cues:act-one"]').click();
  expect((await state(page)).lists['cues:act-one'].versions.length).toBe(2);
  await page.goto('/#m15');
  await expect(mid(page).locator('[data-newver="cues:m15"]')).toBeVisible();
  await page.locator('[data-act="activate"]').first().click();
  await mid(page).locator('[data-newver="cues:anytime"]').click();
  const L = (await state(page)).lists['cues:anytime'];
  expect(L.cur).toBe(2);
  expect(L.versions[1].ids.length).toBeGreaterThan(40);
});

test('share studio: Minimal puts the cue still behind the stack, or plain grey', async ({ page }) => {
  errors = await openApp(page);
  await openSales(page);
  await mid(page).getByRole('button', { name: 'Done' }).click();
  await page.locator('.topnav [data-act="share"]').click();
  await page.locator('[data-sh="style"][data-v="minimal"]').click();
  const corner = () => page.locator('#card').evaluate(c => Array.from(c.getContext('2d').getImageData(5, 5, 1, 1).data.slice(0, 3)));
  await page.locator('[data-sh-file="photo"]').setInputFiles('tests/fixtures/photo.png');
  await expect.poll(corner).not.toEqual([243, 243, 243]);
  await page.locator('[data-sh="bg"][data-v="plain"]').click();
  await expect.poll(corner).toEqual([243, 243, 243]);
});

test('share studio: picture picker offers videos and songs and picks one automatically', async ({ page }) => {
  errors = await openApp(page, { path: '/#m11' });
  await page.locator('.topnav [data-act="share"]').click();
  await expect(page.locator('.bgrow-h', { hasText: 'Videos' })).toBeVisible();
  await expect(page.locator('.bgrow-h', { hasText: 'Songs' })).toBeVisible();
  const first = page.locator('[data-sh="bg"][data-v^="cue:"]').first();
  await expect(first).toHaveAttribute('aria-pressed', 'true'); // shown behind the card without choosing
  const song = page.locator('[data-sh="bg"][data-v^="cue:FM"]').first();
  await song.click();
  await expect(song).toHaveAttribute('aria-pressed', 'true');
});
