import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

const app = resolve(import.meta.dirname, '..');
const root = resolve(app, 'dist/pickup-five');
const output = resolve(app, '../../test-results/pickup-five') + sep;
assert.ok(existsSync(resolve(root, 'index.html')), 'Run npm run build first.');

// Reuse the league rules and permission sets without starting a database or mail service.
const bundle = buildSync({
  stdin: {
    contents: `
    export { apply } from './domain/league';
    export { abilityReport } from './domain/leaders/standings';
    export { advancedReport } from './domain/advanced/report';
    export { startingAvatar, seasonBorder } from './domain/player-face/card';
    export { EMPTY } from './domain/pickup.constants';
    export { DEFAULT_ROLES } from './domain/organizer/access.constants';
  `,
    resolveDir: app,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const { apply, abilityReport, advancedReport, startingAvatar, seasonBorder, EMPTY, DEFAULT_ROLES } =
  await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  );

function fixture(role, mode = 'Quick') {
  const league = structuredClone(EMPTY);
  const owner = role === 'owner';
  const admin = owner || role === 'admin';
  const state = {
    league,
    revision: 1,
    owner,
    lockdown: false,
    role: admin ? 'admin' : role,
    access: DEFAULT_ROLES.find((r) => r.id === role),
  };
  if (role === 'public') return state;
  const run = (action) => apply(league, action, 'admin');
  run({ type: 'season', name: 'Winter', date: '2026-12-19' });
  run({
    type: 'night',
    season: 1,
    name: 'Saturday',
    date: '2026-12-20',
    historical: false,
    free: true,
  });
  for (const name of [
    'Casey',
    'Taylor',
    'Alex',
    'Sam',
    'Jordan',
    'Chris',
    'Robin',
    'Morgan',
    'Riley',
    'Lee',
    'Drew',
  ]) {
    run({ type: 'register', player: { name, positions: ['Wing'] }, checkIn: true });
  }
  run({ type: 'start', mode, basket: 2 });
  state.subject = league.players[0].id;
  if (owner)
    state.settings = {
      roles: DEFAULT_ROLES,
      assignments: league.players
        .filter((_, i) => i !== 1)
        .map(({ id }) => ({
          player: id,
          role: id === state.subject ? 'owner' : 'player',
        })),
    };
  state.membership = {
    email: 'casey@example.invalid',
    games: [],
    requests: [],
    attendance: [],
    directory: { [state.subject]: { nights: 1, games: 0, seasons: 1 } },
    members: admin
      ? league.players.map(({ id }, i) => ({
          player: id,
          status: i === 1 ? 'unclaimed' : 'claimed',
          roleName: i === 1 ? undefined : i ? 'Player' : state.access.name,
        }))
      : [],
  };
  if (role === 'player') {
    state.membership.attendance = ['2026-12-20'];
    state.membership.games = [true, true, false, true, false, true].map((won, i) => ({
      night: 1,
      season: 1,
      date: '2026-12-20',
      id: i + 1,
      won,
      published: i !== 5,
      stats:
        i === 5
          ? {}
          : { pts: 2 * i, reb: 3, ast: 2, stl: 0, blk: 1, tov: 1, fgm: i, fga: 5, ftm: 0, fta: 0 },
    }));
    state.membership.directory[state.subject].games = state.membership.games.length;
  }
  if (owner) {
    const helper = state.membership.members[3];
    Object.assign(helper, { roleName: 'Admin', temporary: true, expires: 'End of night' });
    state.settings.assignments.find((a) => a.player === helper.player).temporary = 'admin';
    const claim = state.membership.members.at(-1);
    Object.assign(claim, {
      status: 'pending',
      presetRole: 'player',
      email: 'drew@example.invalid',
    });
    state.settings.assignments = state.settings.assignments.filter(
      (a) => a.player !== claim.player,
    );
    state.membership.requests.push({
      id: 2,
      player: state.subject,
      details: { kind: 'profile', name: 'Casey', jersey: 12 },
      decision: null,
    });
    state.membership.requests.push({
      id: 1,
      player: helper.player,
      details: { kind: 'profile', name: 'Sam', jersey: 25 },
      decision: null,
    });
  }
  return state;
}

async function review(browser, theme, role) {
  const page = await browser.newPage({
    serviceWorkers: 'block',
    hasTouch: true,
    viewport: { width: 1280, height: 844 },
  });
  let state = fixture(role);
  const failures = [];
  let invitations = 0;
  let retriedProfile = false;
  let scoreAttempts = 0;
  const rejectPlay = Promise.withResolvers();
  let stage = 'initial';
  const access = role === 'public' ? Promise.withResolvers() : undefined;
  const button = (name) => page.getByRole('button', { name, exact: true });
  page.setDefaultTimeout(7000);
  page.on('pageerror', (e) => failures.push(e.message));
  await page.addInitScript(
    ({ t, role }) => {
      localStorage.setItem('pf-device-theme', t);
      // Exercise both outcomes without reading or modifying the machine clipboard.
      const clipboard =
        role === 'admin'
          ? undefined
          : {
              writeText: async (value) => {
                window.copiedLink = value;
              },
            };
      Object.defineProperty(navigator, 'clipboard', { value: clipboard });
    },
    { t: theme, role },
  );
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== 'http://localhost') return route.abort();
    if (url.pathname === '/api/pickup') {
      const body = req.postDataJSON();
      if (url.searchParams.has('auth')) return route.fulfill({ json: { lockdown: false } });
      if (url.searchParams.has('activity'))
        return route.fulfill({
          json: [
            {
              id: 1,
              actor: 'Casey',
              summary: 'Created Winter season',
              time: Date.UTC(2026, 11, 19),
            },
          ],
        });
      if (!body) {
        await access?.promise;
        if (req.headers()['x-pickup-preview'] === 'player') {
          assert.equal(role, 'owner');
          return route.fulfill({ json: fixture('player') });
        }
        return route.fulfill({ json: state });
      }
      switch (body.type) {
        case 'previewPlayer':
          assert.equal(role, 'owner');
          return route.fulfill({ json: state });
        case 'viewGame':
          assert.ok(
            state.league.nights[0].season === 0 || state.access.permissions.includes('allStats'),
          );
          assert.equal(body.id, state.league.nights[0].games[0].id);
          return route.fulfill({ json: state });
        case 'logout':
          state = fixture('public');
          return route.fulfill({ json: { role: 'public' } });
        case 'editInviteRole':
        case 'invite': {
          const row = state.membership.members.find((m) => m.player === body.id);
          row.status = 'invited';
          row.presetRole = body.role;
          row.roleName = DEFAULT_ROLES.find((r) => r.id === body.role).name;
          state.revision++;
          if (body.type === 'editInviteRole') return route.fulfill({ json: state });
          row.emailBound = !!body.email;
          return route.fulfill({ json: { ...state, key: 'synthetic-' + ++invitations } });
        }
        case 'viewRatings':
        case 'setInitialRating': {
          assert.ok(state.access.permissions.includes('ratings'));
          if (body.type === 'setInitialRating') {
            assert.ok(state.owner);
            state.league.players.find((p) => p.id === body.id).rating = body.rating;
          }
          const ids = state.league.players.slice(0, 10).map((p) => p.id);
          const games = Array.from({ length: 12 }, (_, i) => ({
            id: 800 + i,
            teams: [ids.slice(0, 5), ids.slice(5)],
            changes: [],
            winner: i < 8 ? 0 : 1,
            published:
              i < 9
                ? {
                    complete: true,
                    events: [],
                    totals: { [ids[0]]: { fgm: 3, fga: 4, tpm: 1, ftm: 0, fta: 0, ast: 2 } },
                  }
                : undefined,
          }));
          const abilities = abilityReport({
            ...state.league,
            nights: [{ ...state.league.nights[0], games }],
          });
          state.revision++;
          return route.fulfill({ json: { role: state.role, abilities } });
        }
        case 'viewAdvanced': {
          const ids = state.league.players.slice(0, 10).map((p) => p.id);
          const games = Array.from({ length: 6 }, (_, i) => ({
            id: 900 + i,
            teams: [ids.slice(0, 5), ids.slice(5)],
            winner: i === 0 ? 1 : 0,
            score: i === 0 ? [12, 17] : [17, 12],
            changes: [],
          }));
          // A complete History timeline can be published without ticking fullLog.
          games[1].score = [18, 16];
          games[1].published = {
            complete: true,
            fullLog: false,
            totals: {},
            events: Array.from({ length: 17 }, (_, i) => ({
              kind: 'two',
              player: ids[(i % 2) * 5],
            })),
          };
          const selected = state.league.nights.find((n) => n.id === body.night);
          const advanced = advancedReport(
            state.league,
            [{ ...selected, date: '2026-12-20', games }],
            { ...state, can: () => true },
            body.personal,
            body.night,
          );
          state.revision++;
          return route.fulfill({ json: { role: state.role, advanced } });
        }
        case 'viewStats':
          return route.fulfill({ json: { role: state.role, games: [] } });
        case 'viewBoard': {
          if (body.awards) {
            assert.ok(body.ranked);
            assert.equal(body.season, 1);
            assert.equal(body.night, 0);
          }
          const rows = body.ranked
            ? state.league.players.slice(0, 11).map(({ id }, i) => ({
                id,
                eligible: i < 9,
                rank: i + 1,
                movement: [0, 4, -2, 1][i] ?? 0,
                gp: i < 5 ? 7 : 6,
                wins: Math.max(0, 5 - i),
                complete: i < 5 ? 7 : i < 9 ? 6 : 3,
                attendance: 1,
                mvp: 74.25 - i * 3,
                raw: [12, 0.6, 0.5, 4, 1],
                percentiles: [80, 65, 70, 65, 90].map((value) => value - i * 3),
                weights: [40, 25, 15, 10, 10],
                averages: { pts: 10 - i },
                coverage: { pts: 10, reb: 10 },
                defense: { games: 10, average: 2 + i },
                advanced: { EFF: 12 - i, 'EFF games': 10 },
                awardStats: { clutch: [9, 4, 4, 1, 2][i] ?? 0, appearances: i ? 6 : 1, winners: i },
              }))
            : state.league.players.slice(0, 3).map(({ id }) => ({
                id,
                gp: 2,
                wins: 1,
                complete: 2,
                averages: { pts: 8 },
                totals: { pts: 16 },
                coverage: { pts: 2 },
                advanced: {},
              }));
          if (role === 'player') {
            assert.equal(body.personal, true);
            assert.equal(body.ranked, false);
          }
          return route.fulfill({
            json: {
              role: state.role,
              rows: rows.filter((r) => !body.personal || r.id === state.subject),
            },
          });
        }
        case 'score':
          if (++scoreAttempts === 1) {
            await rejectPlay.promise;
            return route.fulfill({ status: 500, json: { error: 'Could not save the play.' } });
          }
          apply(state.league, body, 'admin');
          state.revision++;
          return route.fulfill({ json: state });
        case 'sheet':
        case 'importDrafts':
        case 'night':
        case 'closeSeason':
        case 'closeNight':
        case 'swap':
        case 'rebalance':
        case 'undoSwap':
        case 'correctPlay':
        case 'start':
        case 'finish':
          apply(state.league, body, 'admin');
          state.revision++;
          return route.fulfill({ json: state });
        case 'editSelf': {
          if (!retriedProfile) {
            retriedProfile = true;
            return route.fulfill({
              status: 500,
              json: { error: 'Please retry your profile save.' },
            });
          }
          const player = state.league.players.find((v) => v.id === state.subject);
          Object.assign(player, body.appearance, { positions: body.positions });
          state.revision++;
          return route.fulfill({ json: state });
        }
        default:
          failures.push('Unexpected action ' + body.type);
          return route.fulfill({ status: 400, json: {} });
      }
    }
    const file = resolve(root, url.pathname.slice('/pickup-five/'.length) || 'index.html');
    if (
      !url.pathname.startsWith('/pickup-five/') ||
      !file.startsWith(root + sep) ||
      !existsSync(file)
    )
      return route.abort();
    return route.fulfill({ path: file });
  });

  async function open(hash, ready) {
    stage = hash;
    await page.goto('http://localhost/pickup-five/#' + hash);
    await ready.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('.shell.light').count(), theme === 'Light' ? 1 : 0);
  }

  async function measure(label, verify = async () => {}, widths = [1280, 862, 768, 390, 375]) {
    for (const width of widths) {
      stage = label + '-' + width;
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const overflow = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('.mast nav,dialog[open],.panel')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.tagName + '.' + e.className),
      );
      assert.deepEqual(overflow, [], stage + ' horizontal overflow');
      await verify(width);
      if (width === 375 || width === 1280) await capture(stage);
    }
  }
  async function checkInlineRefresh() {
    const refresh = button('Refresh');
    const box = await refresh.boundingBox();
    const heading = await refresh.locator('..').locator('h1,h2').boundingBox();
    assert.ok(box.width >= 44 && box.width <= 48 && box.height >= 44);
    assert.ok(box.y < heading.y + heading.height && box.y + box.height > heading.y, stage);
  }
  async function capture(name) {
    await page.screenshot({
      path: output + role + '-' + theme + '-' + name + '.png',
      animations: 'disabled',
    });
  }
  async function targets(selector) {
    const boxes = await page
      .locator(selector)
      .evaluateAll((elements) =>
        elements.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]),
      );
    assert.ok(
      boxes.length && boxes.every(([w, h]) => w >= 43.99 && h >= 43.99),
      selector + ' touch areas ' + JSON.stringify(boxes),
    );
  }
  async function checkSettingsHeader() {
    const header = page.locator('.settings-header');
    await header.getByRole('heading', { name: 'Settings' }).waitFor();
    assert.equal(await header.locator('a, button').count(), 0);
    // Let the tap feedback finish before measuring the avatar at the next width.
    await account.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await targets('.account');
  }
  const account = button('Account menu');
  const menu = page.locator('#accountMenu');
  async function openAccount() {
    await account.tap();
    await menu.waitFor();
    await targets('#accountMenu button');
    const options = menu.getByRole('button');
    assert.equal(await options.first().innerText(), 'My Profile');
    assert.equal(await options.nth(1).innerText(), 'My Account');
    assert.equal(await menu.getByText('My Progress').count(), 0);
    assert.equal(await options.last().innerText(), 'Sign out');
    assert.equal(await button('Preview as Player').count(), role === 'owner' ? 1 : 0);
  }
  async function aligned(input, submit) {
    const a = await input.boundingBox(),
      b = await submit.boundingBox();
    assert.ok(a.height >= 48 && b.height >= 48);
    if (Math.abs(a.y - b.y) < 1) assert.ok(Math.abs(a.height - b.height) <= 1);
    else
      assert.ok(
        b.y >= a.y + a.height && Math.abs(a.x - b.x) < 1 && Math.abs(a.width - b.width) < 1,
        'Stacked controls should match',
      );
  }
  async function cancelPrompt(action, pattern) {
    const prompt = page.waitForEvent('dialog');
    const pending = action();
    const dialog = await prompt;
    await dialog.dismiss();
    await pending;
    assert.match(dialog.message(), pattern);
  }
  async function checkMobileFocus(hash, target) {
    await open(hash, target);
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      if (await target.evaluate((el) => el === document.activeElement)) {
        const box = await target.boundingBox();
        const nav = await page.locator('.mast nav').boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height <= nav.y, hash + ' focused field obscured');
        await capture(hash.replace('/', '-') + '-focus-375');
        return;
      }
    }
    assert.fail(hash + ' field unreachable by keyboard');
  }
  async function checkCourtAndSettings() {
    await page.setViewportSize({ width: 375, height: 667 });
    await checkMobileFocus('settings/roles', page.locator('input[value="ownCheckIn"]'));
    await checkMobileFocus('check-in/register', page.getByLabel('Find a player'));

    const summary = page.getByText('Restore basketball records', { exact: true });
    await open('settings/backup', summary);
    await summary.click();
    const picker = page.locator('input[type=file]');
    const impact = /outstanding invitations, pending claims and unresolved requests/;
    assert.match(await summary.locator('..').innerText(), impact);
    const restore = page.getByRole('dialog', { name: 'Restore basketball records?' });
    for (const dismiss of ['Cancel', 'Escape']) {
      const name = dismiss === 'Cancel' ? 'test-backup.json' : 'second-backup.json';
      await picker.setInputFiles({
        name,
        mimeType: 'application/json',
        buffer: Buffer.from('{}'),
      });
      await restore.waitFor();
      assert.match(await restore.innerText(), impact);
      assert.equal(await restore.locator('#restore-impact strong').innerText(), name);
      assert.ok(await button('Cancel').evaluate((el) => el === document.activeElement));
      if (dismiss === 'Cancel') await capture('restore-confirmation-375');
      if (dismiss === 'Cancel') await button('Cancel').tap();
      else await page.keyboard.press('Escape');
      await restore.waitFor({ state: 'hidden' });
    }
    await open('court', button('Game actions'));
    for (const method of ['tap', 'Enter', 'click']) {
      if (method === 'click') await page.setViewportSize({ width: 1280, height: 844 });
      await button('Game actions').click();
      const link = page.getByRole('link', { name: 'Seasons' });
      if (method === 'Enter') await link.press('Enter');
      else await link[method]();
      await button('End night').waitFor();
      assert.ok(page.url().endsWith('#settings/games'));
      if (method === 'tap') await capture('court-seasons-375');
      await page.goBack();
      await button('Game actions').waitFor();
      assert.equal(await page.locator('dialog[open]').count(), 0);
    }

    state = fixture('admin');
    state.access = { id: 'helper', name: 'Helper', permissions: ['court', 'result'] };
    await page.reload();
    await page.locator('.roster .player').first().waitFor();
    assert.equal(await button('Game actions').count(), 0);
    state = fixture(role);
    state.subject = 0;
    state.membership.recovery = true;
    await page.reload();
    await button('Game actions').waitFor();
    assert.equal(await button('Check me in').count(), 0);
    assert.equal(await page.locator('.arrival-status').count(), 0);
    await page.setViewportSize({ width: 375, height: 667 });
    await capture('recovery-375');
    state = fixture(role, 'Live');
    await page.reload();
    await page.locator('.arrival-status').waitFor();
    assert.match(await page.locator('.game-id').innerText(), /in play.*live scoring/is);
    await button('Score game').tap();
    for (const side of ['White', 'Black']) await button(side + ' plus 1 free throw').waitFor();
    await capture('free-throws-375');
    await button('Close').click();
    state = fixture(role, 'Advanced');
    await page.reload();
    await button('Score game').tap();
    const sheet = page.getByRole('dialog', { name: 'Score game' });
    const white = sheet.locator('.lineup button').first();
    await white.tap();
    await sheet.locator('.entry [role=status]').filter({ hasText: /White.*Casey/ }).waitFor();
    assert.equal(await white.getAttribute('aria-pressed'), 'true');
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [375, 667],
    ]) {
      await page.setViewportSize({ width, height });
      const controls = sheet.locator('app-advanced-scoring button');
      const targets = await controls.evaluateAll((els) =>
        els.map((el) => ({
          ...el.getBoundingClientRect().toJSON(),
          // Measure layout independently of the tap animation.
          width: el.offsetWidth,
          height: el.offsetHeight,
        })),
      );
      assert.equal(targets.length, 16);
      for (const rect of targets) {
        assert.ok(rect.width >= 44 && rect.height >= 44, JSON.stringify(rect));
        assert.ok(
          rect.top >= 0 && rect.bottom <= height && rect.left >= 0 && rect.right <= width,
          JSON.stringify(rect),
        );
      }
    }
    await button('More plays').tap();
    await button('Foul').tap();
    const pending = sheet.locator('.feedback[role=status]');
    await pending.waitFor();
    assert.match(await pending.innerText(), /Saving Casey.*foul/);
    assert.ok(await button('Foul').isDisabled());
    await capture('score-pending-375');
    rejectPlay.resolve();
    const alert = sheet.getByRole('alert');
    await alert.waitFor();
    assert.match(await alert.innerText(), /Could not save the play.*Check event history/s);
    const message = await alert.boundingBox();
    assert.ok(message.y >= (await sheet.boundingBox()).y && message.y + message.height <= 667);
    assert.equal(scoreAttempts, 1);
    assert.equal(state.league.nights[0].active.tracker.events.length, 0);
    await capture('score-failure-375');
    await button('Foul').tap();
    await sheet.getByText('Event history · 1').waitFor();
    assert.equal(scoreAttempts, 2);
    assert.equal(state.league.nights[0].active.tracker.events.length, 1);
    await button('Undo').tap();
    await sheet.getByText('Event history · 0').waitFor();
    await button('Redo').tap();
    await sheet.getByText('Event history · 1').waitFor();
    const players = sheet.getByRole('button', { name: 'Players', exact: true });
    await players.press('Enter');
    await sheet.locator('.lineup [aria-pressed=true]:focus').waitFor();
    await sheet.locator('.lineup').last().locator('button').first().tap();
    await sheet.locator('.entry [role=status]').filter({ hasText: /Black.*Chris/ }).waitFor();
    assert.equal(await white.getAttribute('aria-pressed'), 'false');
    await button('+2 PTS').tap();
    await sheet.getByText('Event history · 2').waitFor();
    assert.deepEqual(await sheet.locator('.scores strong').allTextContents(), ['0', '2']);
    await button('Close').click();
    await page.setViewportSize({ width: 1280, height: 844 });
  }
  try {
    if (role === 'public') {
      const status = page.locator('app-owner-login .access-status');
      try {
        await open('court', status);
        await measure(
          'access-loading',
          async (width) => {
            assert.match(await status.innerText(), /Checking access/i);
            const card = await page.locator('app-owner-login section').boundingBox();
            assert.ok(card.height < 280, 'Access check should fit its content');
            if (width === 661) await capture(stage);
          },
          [1280, 661, 375, 320],
        );
      } finally {
        access.resolve();
      }
      await button('Sign in').waitFor();
      const googleHost = page.locator('app-sign-in .google');
      assert.equal(await googleHost.evaluate((el) => getComputedStyle(el).colorScheme), 'light');
      const password = page.locator('#sign-in-password');
      await measure(
        'login',
        async (width) => {
          await targets('app-sign-in button.text');
          await aligned(password, button('Sign in'));
          const card = page.locator('app-owner-login section');
          assert.equal(
            await card.evaluate((el) => getComputedStyle(el).boxShadow === 'none'),
            width <= 512,
          );
        },
        [1280, 768, 513, 512, 390, 375, 320],
      );
      await password.fill('sample');
      await button('Show password').tap();
      await button('Hide password').waitFor();
      assert.equal(await password.getAttribute('type'), 'text');
      await button('Hide password').press('Enter');
      await button('Show password').waitFor();
      assert.equal(await password.getAttribute('type'), 'password');
      assert.equal(await password.inputValue(), 'sample');
      await button('Sign in with an email code').tap();
      await button('Send email code').waitFor();
      await button('Use a password').tap();
      assert.equal(await password.inputValue(), '');
      await button('Sign in').tap();
      await page.getByText('Enter an email address.').waitFor();
      assert.equal(await page.locator('input[type=email]:focus').count(), 1);
      await measure('validation', () => targets('app-sign-in button.text'));
      await button('Forgot password?').tap();
      await page.getByRole('heading', { name: 'Reset password' }).waitFor();
      await page.locator('.field-error').waitFor({ state: 'hidden' });
    }
    if (role === 'owner' || role === 'player') {
      await open('court', page.locator('.roster .player'));
      const panel = page.getByRole('dialog', { name: 'Device preferences' });
      const compact = panel.getByRole('switch', { name: 'Compact spacing' });
      const large = panel.getByRole('switch', { name: 'Large text' });
      const lineup = page.locator('.roster .player').first();
      async function preferences() {
        await openAccount();
        await button('Device preferences').tap();
        await panel.waitFor();
      }
      async function spacing(dense) {
        await page.locator(dense ? '.shell.dense' : '.shell:not(.dense)').waitFor();
        assert.equal(await compact.getAttribute('aria-checked'), String(dense));
        await compact.evaluate((el) =>
          Promise.allSettled(el.getAnimations().map((a) => a.finished)),
        );
        const measurements = await panel
          .locator('.stack')
          .evaluate((el) => [
            getComputedStyle(el).paddingTop,
            getComputedStyle(el).rowGap,
            el.querySelector('.preference').offsetHeight,
          ]);
        assert.deepEqual(measurements, dense ? ['16px', '12px', 48] : ['24px', '20px', 60]);
        await targets('app-preferences button');
      }
      for (const width of [1280, 375]) {
        stage = 'preferences-' + width;
        await page.setViewportSize({ width, height: 844 });
        const before = await lineup.boundingBox();
        await preferences();
        await spacing(false);
        await capture(stage);
        await compact.tap();
        await spacing(true);
        await capture('compact-' + width);
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
        assert.ok(await account.evaluate((el) => el.matches(':focus')));
        assert.ok((await lineup.boundingBox()).height < before.height);
        await page.reload();
        await page.locator('.shell.dense').waitFor();
        await preferences();
        await large.tap();
        await page.locator('.shell.large').waitFor();
        await measure('large-compact', () => targets('app-preferences button'), [width, 320]);
        await large.tap();
        await compact.tap();
        await page.locator('.shell:not(.dense)').waitFor();
        await page.goBack();
        await panel.waitFor({ state: 'hidden' });
        assert.ok(page.url().endsWith('#court'));
      }
      await page.setViewportSize({ width: 1280, height: 844 });
      if (role === 'owner') {
        for (const [hash, selector] of [
          ['players', 'app-players > .stack'],
          ['history', 'app-history > .stack'],
          ['settings/games', '.settings-layout > .section'],
        ]) {
          const list = page.locator(selector);
          await open(hash, list);
          const gap = () => list.evaluate((el) => getComputedStyle(el).rowGap);
          assert.equal(await gap(), '20px', hash);
          await preferences();
          await compact.tap();
          await page.locator('.shell.dense').waitFor();
          assert.equal(await gap(), '12px', hash);
          await compact.tap();
          await page.locator('.shell:not(.dense)').waitFor();
          await button('Close preferences').tap();
          await panel.waitFor({ state: 'hidden' });
        }
      }
    }
    if (role === 'owner') {
      await open('settings/league', button('End night'));
      const links = page.locator('.settings-layout nav a');
      assert.deepEqual(
        (await links.allTextContents()).map((text) => text.trim()),
        ['Seasons', 'Awards', 'Members', 'Roles', 'Lockdown', 'Data', 'Activity'],
      );
      assert.equal(
        await page.locator('.settings-layout [aria-current]').getAttribute('href'),
        '#settings/games',
      );
      await capture('settings-home-1280');
      for (const [key, selector] of [
        ['games', 'app-organizer .panel'],
        ['awards', '.limits'],
        ['roles', 'app-role-settings .panel'],
        ['backup', 'app-organizer .panel'],
        ['activity', 'app-activity-log .item'],
        ['lockdown', '.lockdown'],
      ]) {
        await open('settings/' + key, page.locator(selector));
        await measure('settings-' + key, undefined, [1280, 862, 375, 320]);
      }
      await button('Enable lockdown').tap();
      const confirm = page.getByRole('dialog', { name: 'Enable lockdown?' });
      await confirm.waitFor();
      await button('Cancel').tap();
      await confirm.waitFor({ state: 'hidden' });
      await button('Court').tap();
      await button('End game').waitFor();
      await button('Settings').tap();
      await button('Enable lockdown').waitFor();
      await page.setViewportSize({ width: 1280, height: 844 });
    }
    if (role === 'owner' || role === 'admin') {
      await open('settings/membership', page.getByLabel('Search members'));
      const search = page.getByLabel('Search members');
      await measure(
        'members',
        () => targets('app-member-management button'),
        [1280, 862, 768, 390, 375, 320],
      );
      if (role === 'owner') {
        await button('Reviews (2)').tap();
        await button('Approve claim').waitFor();
        assert.equal(await page.getByLabel('Review reason (optional)').getAttribute('required'), null);
        await measure('reviews', undefined, [1280, 375, 320]);
        await button('All members').tap();
        await page.getByRole('button', { name: /More actions for .*Sam/ }).tap();
        await button('End temporary access').waitFor();
      }
      await search.fill('Alex');
      const editRole = page.getByRole('button', { name: /Edit role for .*Alex/ });
      if (role === 'admin') {
        assert.equal(await editRole.count(), 0);
      } else {
        await editRole.tap();
        await measure('assignment', () => aligned(page.locator('[name=duration]'), button('Save')));
        await page.locator('[name=duration]').selectOption('date');
        await page.locator('[name=until]').waitFor();
        await measure('custom-expiry', undefined, [1280, 862, 375, 320]);
        await button('Cancel').tap();
      }
      await search.fill('Taylor');
      await button('Invite').waitFor();
      assert.equal(await button('Save').count(), 0);
      await page
        .locator('select[aria-label="Filter by status"]')
        .selectOption('unclaimed', { force: true });
      await button('Invite').tap();
      const email = page.locator('input[name=email]');
      const preset = page.locator('select[name=presetRole]');
      const warning = page.locator('.invite-warning');
      if (role === 'owner') {
        assert.equal(await preset.inputValue(), 'player');
        await preset.selectOption('admin', { force: true });
        await warning.waitFor();
      } else {
        assert.equal(await preset.count(), 0);
      }
      const back = button('Back to Settings');
      await measure('invitation', async (width) => {
        await checkSettingsHeader();
        await aligned(email, button('Create invitation link'));
        if (width <= 820) {
          await targets('.settings-layout .pf-back');
          assert.equal(await back.locator('pf-icon[aria-hidden=true] svg path[d]').count(), 1);
        } else {
          assert.equal(await back.count(), 0);
        }
      });
      await email.fill('invalid');
      await button('Create invitation link').tap();
      await page.locator('input[name=email]:focus[aria-invalid=true]').waitFor();
      assert.equal(invitations, 0);
      await email.fill('test@example.invalid');
      await warning.waitFor({ state: 'hidden' });
      await email.press('Tab');
      await page.keyboard.press('Enter');
      const qr = page.locator('.invitation-result img');
      await qr.waitFor();
      await page.waitForSelector('.invitation-result button.primary:focus');
      await measure('sharing', async () => {
        const box = await qr.boundingBox();
        assert.ok(box.width > 0 && box.width <= 240 && Math.abs(box.width - box.height) < 1);
      });
      await page.keyboard.press('Enter');
      if (role === 'admin') await page.getByText(/copy the invitation manually/i).waitFor();
      else {
        await button('Copied').waitFor();
        assert.equal(
          await page.evaluate(() => window.copiedLink),
          await page.getByLabel('Private invitation', { exact: true }).inputValue(),
        );
      }
      assert.equal(invitations, 1);
      await cancelPrompt(() => search.fill('Sam'), /cannot display/);
      assert.equal(await search.inputValue(), 'Taylor');
      await cancelPrompt(() => button('Close').tap(), /cannot display/);
      await button('Hide').tap();
      await qr.waitFor({ state: 'hidden' });
      await page
        .locator('select[aria-label="Filter by status"]')
        .selectOption('invited', { force: true });
      await page.locator('app-member-management article').waitFor();
      if (await button('Manage').count()) await button('Manage').tap();
      if (role === 'owner') {
        assert.equal(await preset.inputValue(), 'admin');
        await warning.waitFor();
        await button('Edit preset role').tap();
        await warning.waitFor({ state: 'hidden' });
        assert.equal(await email.count(), 0);
        await preset.selectOption('player', { force: true });
        await button('Save preset role').tap();
        await button('Manage').tap();
        assert.equal(await preset.inputValue(), 'player');
        assert.equal(await qr.count(), 0);
      }
      await cancelPrompt(() => button('Replace invitation').tap(), /stop working/);
      assert.equal(invitations, 1);
      page.once('dialog', (d) => d.accept());
      await button('Replace invitation').tap();
      await qr.waitFor();
      assert.equal(invitations, 2);
      await button('Hide').tap();
      await qr.waitFor({ state: 'hidden' });
      await back.tap();
      await page.getByRole('navigation', { name: 'Settings sections' }).waitFor();
      await capture('settings-list-375');
      await openAccount();
      await capture('account-375');
      await page.keyboard.press('Tab');
      assert.ok(await button('My Profile').evaluate((el) => el.matches(':focus-visible')));
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      assert.ok(await account.evaluate((el) => el.matches(':focus-visible')));
      stage = 'settings-list-320';
      await page.setViewportSize({ width: 320, height: 844 });
      await checkSettingsHeader();
      await capture(stage);
      await openAccount();
      await button('My Profile').tap();
      await page.getByRole('heading', { name: 'My Profile', exact: true }).waitFor();
      await menu.waitFor({ state: 'hidden' });
      assert.equal(await button('Sign out').count(), 0);
      await page.setViewportSize({ width: 375, height: 844 });
    }
    if (role === 'player') {
      await open('players', page.locator('app-statistics tbody .player-name'));
      assert.equal(await page.locator('app-statistics tbody tr').count(), 1);
      assert.equal(await page.locator('select[aria-label="Period"]').inputValue(), 'Season');
      assert.equal(
        await page
          .locator('app-statistics .sort, .period-summary, [aria-label="Search statistics"]')
          .count(),
        0,
      );
      await measure('personal-statistics', checkInlineRefresh, [1280, 375, 320]);
    }
    if (role === 'owner') {
      await openAccount();
      await button('My Account').tap();
      await page.getByRole('heading', { name: 'My Account' }).waitFor();
      await page.getByText('League information', { exact: true }).tap();
      await button('Save jersey number').waitFor();
      await button('Save name').waitFor();
      await button('Apply').waitFor();
      await button('Dismiss').waitFor();
      await measure('my-account', undefined, [1280, 375, 320]);
      await open('players', page.locator('app-statistics'));
      assert.equal(await button('Manage roster').count(), 0);
      await page.locator('app-statistics + .period-summary').waitFor();
      const findPlayer = page.getByLabel('Search statistics');
      await findPlayer.fill('no such player');
      await page.getByText('No matching players.', { exact: true }).waitFor();
      assert.equal(await page.getByText('No games yet').count(), 0);
      await findPlayer.fill('');
      await measure('statistics', checkInlineRefresh, [1280, 375, 320]);
      await page.setViewportSize({ width: 375, height: 667 });
      const table = page.locator('app-statistics .scroll');
      await button('Statistics next columns').tap();
      assert.ok(await table.evaluate((el) => el.scrollLeft > 0));
      await button('Statistics previous columns').tap();
      assert.equal(await table.evaluate((el) => el.scrollLeft), 0);
      const headers = table.locator('thead button');
      await headers.first().focus();
      const count = await headers.count();
      for (let i = 1; i < count * 2 - 2; i++) {
        await page.keyboard.press(i < count ? 'Tab' : 'Shift+Tab');
        const visible = await table.evaluate((el) => {
          const active = document.activeElement;
          const rect = active.getBoundingClientRect();
          const pinned = el.querySelector('thead .player-name').getBoundingClientRect();
          const right = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth;
          return el.contains(active) && rect.left >= pinned.right - 1 && rect.right <= right + 1;
        });
        assert.ok(visible, 'Focused statistics heading obscured at step ' + i);
      }
      await page.getByLabel('Player view', { exact: true }).selectOption('Ability Ratings');
      const ratings = page.locator('app-ability-ratings');
      await ratings.locator('tr.entry').first().waitFor();
      assert.equal(await ratings.locator('tr.entry').count(), 11);
      assert.equal(await ratings.locator('tr.entry').last().locator('sup').innerText(), '*');
      const guide = ratings.getByText('How points are calculated', { exact: true });
      await guide.tap();
      await ratings.getByText(/Performance weights are/).waitFor();
      await guide.tap();
      await measure('ability-ratings', undefined, [1280, 768, 375, 320]);
      const firstRating = ratings.locator('tr.entry').first();
      await page.setViewportSize({ width: 1280, height: 844 });
      await firstRating.locator('td:nth-child(4)').tap();
      await ratings.locator('.detail').waitFor();
      await firstRating.locator('.score').tap();
      await ratings.locator('.detail').waitFor({ state: 'detached' });
      await firstRating.locator('button.player').press('Enter');
      await ratings.getByText(/Limited coverage/).waitFor();
      await measure(
        'ability-breakdown',
        async () => {
          await ratings.locator('tr.open').evaluate((el) => el.scrollIntoView({ block: 'start' }));
          const row = await ratings.locator('tr.open').boundingBox();
          assert.ok(row.height < 110, 'Expanded row should remain compact');
        },
        [1280, 375, 320],
      );
      await ratings.getByLabel('Filter players').selectOption('No games played');
      await page.setViewportSize({ width: 320, height: 844 });
      await ratings.locator('.score pf-icon').tap();
      await button('Edit initial rating').tap();
      await ratings.getByLabel('Initial rating', { exact: true }).selectOption('4');
      await ratings.getByText('Ability 50* → 75*').waitFor();
      await measure('ability-preview', undefined, [1280, 375, 320]);
      await button('Save initial rating').tap();
      await ratings.locator('.score').filter({ hasText: '75*' }).waitFor();
      await page.setViewportSize({ width: 375, height: 844 });
      await page.getByLabel('Player view', { exact: true }).selectOption('Roster', { force: true });
      await button('Manage roster').waitFor();
      await button('Manage roster').tap();
      await page.getByText('＋ Add player', { exact: true }).waitFor();
      const ownRow = page.locator('app-check-in .item').filter({ hasText: 'Casey' });
      await ownRow.getByRole('button', { name: 'Edit', exact: true }).tap();
      await ownRow.getByRole('button', { name: 'Save profile' }).waitFor();
      assert.equal(await ownRow.getByLabel('Registered name').inputValue(), 'Casey');
      await measure('owner-roster-edit', undefined, [1280, 375, 320]);
      await open('check-in/register', page.locator('.number-choice button'));
      await measure('registration', async () => {
        const submit = await button('Register & check in').boundingBox();
        assert.ok(submit.y + submit.height <= 779);
      });
      await page.locator('.number-choice button').tap();
      const picker = page.getByRole('dialog', { name: 'Preferred jersey number' });
      await picker.getByRole('button', { name: '00', exact: true }).tap();
      assert.match(await page.locator('.number-choice').innerText(), /#00/);
      await page.locator('.number-choice button').tap();
      await picker.getByRole('button', { name: '23', exact: true }).tap();
      await page.locator('.number-choice button').tap();
      await page.keyboard.press('Escape');
      assert.match(await page.locator('.number-choice').innerText(), /#23/);
      page.once('dialog', (d) => d.accept());
      await button('Court').tap();
      await button('End game').waitFor();
      await button('End game').tap();
      const dialog = page.locator('dialog[open]');
      const white = dialog.getByLabel('White score'),
        black = dialog.getByLabel('Black score');
      await button('White wins').waitFor();
      await white.fill('17');
      assert.equal(await button('Confirm result').count(), 0);
      await black.fill('17');
      await dialog.getByText(/tie cannot/).waitFor();
      await black.fill('15');
      await button('Confirm result').waitFor();
      await dialog.getByText(/White wins/).waitFor();
      assert.equal(await button('Black wins').count(), 0);
      await measure('winner');
      await button('Confirm result').tap();
      await dialog.waitFor({ state: 'hidden' });
      assert.deepEqual(state.league.nights[0].games[0].score, [17, 15]);
      await open('history', page.locator('app-history'));
      await page.locator('.scorecard').tap();
      await page.locator('app-history .lineups').waitFor();
      await measure('history', undefined, [1280, 960, 862, 768, 390, 375, 320]);
      const gameNight = state.league.nights[0];
      const gameToReview = gameNight.games[0];
      const saveManualChanges = async (priorEvents) => {
        await button('Add event').tap();
        await button('Box score').tap();
        const steals = page.locator('app-scorebook input[aria-label$=" STL"]').first();
        await steals.fill('3');
        await steals.blur();
        await button('Save draft').tap();
        await button('Edit stats').waitFor();
        assert.equal(gameToReview.draft.events.length, priorEvents + 1);
        assert.equal(gameToReview.draft.totals[gameToReview.teams[0][0]].stl, 3);
        assert.equal(gameToReview.published, undefined);
      };
      const resetDraft = async () => {
        delete gameToReview.draft;
        state.revision++;
        await page.reload();
        await page.locator('.scorecard').tap();
        await page.locator('app-history .lineups').waitFor();
      };
      stage = 'Manual scoring without importing';
      await button('Record stats').tap();
      await saveManualChanges(0);
      await resetDraft();
      stage = 'Import reviewed game';
      await button('Import play-by-play').tap();
      const uploader = page.locator('app-review-import input[type=file]');
      const starters = gameToReview.teams.map((team) =>
        team.map((id) => state.league.players.find((p) => p.id === id).name),
      );
      const reviewed = {
        format: 'pickup-five-review-v1',
        date: gameNight.date,
        games: [
          {
            number: 1,
            durationMs: 60000,
            starters,
            subs: [[], []],
            reviewedScore: [2, 0],
            events: [{ atMs: 5000, kind: 'two', player: starters[0][0], other: starters[0][1] }],
          },
        ],
      };
      const selectFile = (data) =>
        uploader.setInputFiles({
          name: 'review.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(data)),
        });
      await selectFile({ ...reviewed, date: '2020-01-01' });
      await page.locator('app-review-import [role=alert]').waitFor();
      await selectFile(reviewed);
      await button('Save 1 draft').waitFor();
      await page.locator('app-review-import summary').tap();
      await measure('history-import', undefined, [1280, 375, 320]);
      assert.equal(gameToReview.draft, undefined);
      await button('Save 1 draft').tap();
      await page.locator('app-scorebook').waitFor();
      assert.equal(gameToReview.draft.events.length, 1);
      assert.equal(gameToReview.published, undefined);
      stage = 'Manual scoring after importing';
      await saveManualChanges(1);
      await resetDraft();
      stage = 'History';
      await button('History actions').tap();
      await button('Add past night').tap();
      const pastFree = page.getByRole('switch', { name: 'Free throws' });
      assert.equal(await pastFree.isChecked(), false);
      await pastFree.check();
      await measure('history-add-night', undefined, [1280, 320, 375]);
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'hidden' });
      await button('Game 1 actions').tap();
      await button('Correct result').tap();
      await button('Apply correction').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'hidden' });
      const result = state.league.nights[0].games[0];
      result.published = {
        events: [],
        complete: false,
        totals: { [result.teams[0][0]]: { pts: 4 } },
      };
      state.revision++;
      await page.reload();
      await page.locator('.scorecard').tap();
      await button('Box Score').tap();
      await page.locator('app-history tfoot').first().waitFor();
      assert.equal(await page.locator('app-history tfoot').count(), 2);
      await measure('history-box-score', undefined, [1280, 375, 320]);
      delete result.published;
      state.revision++;
      await page.reload();
      await open('settings/games', button('End night'));
      page.once('dialog', (d) => d.accept());
      await button('End night').tap();
      await button('Start a night').waitFor();
      await page.getByText('Backfill a past night', { exact: true }).tap();
      const nightSwitches = page.getByRole('switch', { name: 'Free throws' });
      assert.equal(await nightSwitches.count(), 2);
      for (const control of await nightSwitches.all()) {
        assert.equal(await control.isChecked(), false);
        assert.equal(
          await control.evaluate((el) => el.ariaDescribedByElements[0]?.textContent),
          'Each make adds 1 point.',
        );
      }
      await measure(
        'night-dates',
        async (width) => {
          const pairs = page.locator('app-organizer form .pair:has(input[type=date]):visible');
          assert.equal(await pairs.count(), 2);
          for (const pair of await pairs.all()) {
            const row = await pair.boundingBox();
            const name = await pair.locator('input[name=name]').boundingBox();
            const date = await pair.locator('input[type=date]').boundingBox();
            assert.ok(date.x + date.width <= row.x + row.width + 1, stage + ' date overflow');
            if (width <= 560) {
              assert.ok(date.y >= name.y + name.height, stage + ' date below night name');
              assert.ok(Math.abs(date.width - row.width) <= 1, stage + ' full-width date');
            }
          }
        },
        [1280, 862, 821, 768, 561, 560, 430, 390, 375, 320],
      );
      await page.getByText('Backfill a past night', { exact: true }).tap();
      await page.getByText('Close Winter', { exact: true }).tap();
      await measure('season', () =>
        aligned(
          page.locator('details[open]').getByLabel('End date', { exact: true }),
          button('Close season'),
        ),
      );
      const liveForm = page.locator('app-organizer form').filter({ has: button('Start a night') });
      assert.equal(await liveForm.locator('[name=season]').inputValue(), '1');
      await liveForm.locator('select[name=season]').selectOption('0');
      await liveForm.locator('[name=name]').fill('Community');
      await button('Start a night').tap();
      await button('End night').waitFor();
      assert.equal(state.league.nights.at(-1).season, 0);
      assert.equal(state.league.nights.at(-1).free, false);
      await open('history', page.locator('app-history'));
      const filter = page.locator('app-history select').first();
      await filter.selectOption('0');
      await page.getByRole('heading', { name: /Community/ }).waitFor();
      assert.equal(await page.locator('app-history .night').count(), 1);
      await filter.selectOption('1');
      await page.getByRole('heading', { name: /Saturday/ }).waitFor();
      await measure('season-history', undefined, [375, 320]);
      await open('settings/games', button('End night'));
      page.once('dialog', (d) => d.accept());
      await button('End night').tap();
      await button('Start a night').waitFor();
      await page.getByText('Close Winter', { exact: true }).tap();
      await page.getByLabel('End date', { exact: true }).fill('2026-12-31');
      page.once('dialog', (d) => d.accept());
      await button('Close season').tap();
      await button('Create season').waitFor();
      await open('court', button('Start a night'));
      assert.equal(await page.locator('.upnext,.slots,.points').count(), 0);
      await measure('idle-court', undefined, [1280, 375]);
      await button('Start a night').tap();
      stage = 'start night on Court';
      const start = page.getByRole('dialog', { name: 'Start a night' });
      await start.locator('[name=name]').fill('Between seasons');
      await measure('start-night', undefined, [1280, 320, 375]);
      const free = start.getByRole('switch', { name: 'Free throws' });
      assert.equal(await free.isChecked(), false);
      await targets('dialog[open] pf-free-throws label');
      await start.getByText('Each make adds 1 point.').tap();
      assert.equal(await free.isChecked(), true);
      await free.press('Space');
      assert.equal(await free.isChecked(), false);
      await free.press('Space');
      await capture('start-night-enabled-375');
      await start.getByRole('button', { name: 'Start a night' }).tap();
      await page.getByText('Check-in open', { exact: true }).waitFor();
      assert.equal(state.league.nights.at(-1).free, true);
      assert.equal(await page.locator('.upnext,.points').count(), 0);
      assert.ok(page.url().endsWith('#court'));
      await measure(
        'arrivals',
        async () => {
          const boxes = await page
            .locator('.dock .btn')
            .evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
          assert.ok(
            boxes.every((diff) => diff <= 1),
            'Court actions fit',
          );
        },
        [1280, 375, 320],
      );
      assert.equal(state.league.nights.at(-1).season, 0);
    }
    if (role === 'player') {
      await open('court', page.locator('.roster .player'));
      assert.equal(await page.locator('.roster .played').count(), 0);
      assert.equal(
        await page
          .locator('.roster .player')
          .first()
          .evaluate((e) => getComputedStyle(e).opacity),
        '1',
      );
      await measure('lineup');
      state.league.players.forEach((v, i) => {
        v.avatar = startingAvatar(v.id);
        v.playstyle = 'All-around';
        v.level = 27 + i;
        v.border = seasonBorder([5, 2, 3, 0, 8, 10][i % 6]);
      });
      // Check each season in isolation without adding an in-app layout switch.
      const current = state.league.seasons.at(-1);
      const example = state.league.players[0];
      const saved = structuredClone(example);
      Object.assign(example, {
        name: 'Liam',
        jersey: '00',
        positions: ['Wing', 'Guard'],
        avatar: { skin: 5, hair: 2, color: 0, jersey: 4, shoes: 0 },
      });
      for (const [edition, design] of [
        [1, 'arena'],
        [2, 'ticket'],
        [3, 'blacktop'],
      ]) {
        current.cardEdition = edition;
        await page.reload();
        await open('profile', page.locator('.player-card[data-design="' + design + '"]'));
        await page.locator('.player-card').getByText('#00', { exact: true }).waitFor();
        await page.locator('pf-card-figure').getByText('00', { exact: true }).waitFor();
        await measure(
          'season-' + design,
          async () => {
            const card = page.locator('.player-card');
            assert.equal(await card.locator('.tier').count(), 0);
            const level = await card.locator('.level b').boundingBox();
            assert.ok(level.height > 18);
            const overlay = await card.locator('.level').boundingBox();
            const surface = await card.locator('.surface').boundingBox();
            assert.ok(Math.abs(overlay.x - surface.x) < 1 && Math.abs(overlay.y - surface.y) < 1);
            const imprint = await card.locator('.imprint').evaluate((el) => {
              const style = getComputedStyle(el);
              const rgb = style.color.match(/\d+/g).map(Number);
              const lum = rgb.reduce((sum, c, index) => {
                const x = c / 255;
                return (
                  sum +
                  [0.2126, 0.7152, 0.0722][index] *
                    (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
                );
              }, 0);
              return { lum, font: style.fontFamily };
            });
            assert.ok(
              design === 'ticket' ? imprint.lum < 0.045 : imprint.lum > 0.8,
              'Wordmark contrast',
            );
            assert.match(imprint.font, /Anton/);
            assert.match(
              await card.locator('strong').evaluate((el) => getComputedStyle(el).fontFamily),
              design === 'ticket' ? /Graduate/ : /Anton/,
            );
            assert.equal(await card.locator('.level b').innerText(), '27');
            const overflow = await card.locator('.surface').evaluate((el) => {
              const { left, right } = el.getBoundingClientRect();
              return Array.from(
                el.querySelectorAll(
                  '.art, .identity, .imprint, .number, .number span, .level, .back-number, strong, .style, .positions, .jersey',
                ),
              )
                .filter(
                  (node) =>
                    node.getBoundingClientRect().right > right + 1 ||
                    node.getBoundingClientRect().left < left - 1,
                )
                .map((node) => [
                  node.getAttribute('class'),
                  node.getBoundingClientRect().right - right,
                  node.getBoundingClientRect().left - left,
                ]);
            });
            assert.deepEqual(overflow, [], 'All player details fit inside the card');
          },
          [1280, 375, 320],
        );
        await page.setViewportSize({ width: 1280, height: 844 });
        if (theme === 'Dark')
          await page
            .locator('.player-card')
            .screenshot({ path: output + 'design-' + design + '.png' });
        const normal = structuredClone(example);
        Object.assign(example, {
          name: 'Alexandria Williams',
          jersey: 123,
          level: 105,
          positions: ['Guard', 'Wing', 'Big'],
          playstyle: 'Sharpshooter',
        });
        await page.setViewportSize({ width: 320, height: 844 });
        await page.reload();
        const edgeCard = page.locator('.player-card[data-design="' + design + '"]');
        await edgeCard.waitFor();
        await page.evaluate(() => document.fonts.ready);
        await capture('long-' + design);
        const fits = await edgeCard.locator('.surface').evaluate((el) => {
          const bounds = el.getBoundingClientRect();
          return Array.from(
            el.querySelectorAll('strong,.number span,.jersey,.level b,.positions,.style span'),
          ).every((node) => {
            const box = node.getBoundingClientRect();
            return (
              box.left >= bounds.left &&
              box.right <= bounds.right &&
              node.scrollWidth <= node.clientWidth + 1
            );
          });
        });
        assert.ok(fits, 'Long name and three-digit numbers fit on ' + design);
        Object.assign(example, normal);
      }
      current.cardEdition = 1;
      const teammate = state.league.players[1];
      const originalTeammate = structuredClone(teammate);
      Object.assign(example, { name: '大麦克', jersey: 28 });
      Object.assign(teammate, { name: 'Peicong', jersey: 29 });
      await page.reload();
      await open('roster', page.locator('.person .player-card'));
      await measure(
        'card-names',
        async () => {
          for (const name of ['大麦克', 'Peicong']) {
            const card = page.locator('.person').filter({ hasText: name });
            await card.scrollIntoViewIfNeeded();
            const heading = card.locator('.headline strong');
            await heading.waitFor();
            await page.evaluate(() => document.fonts.ready);
            const fits = await heading.evaluate((el) => {
              const row = el.parentElement;
              return (
                el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1 &&
                row.scrollWidth <= row.clientWidth + 1
              );
            });
            assert.ok(fits, name + ' and jersey fit on one line at ' + stage);
          }
        },
        [1280, 768, 375, 320],
      );
      Object.assign(teammate, originalTeammate);
      Object.assign(example, saved);
      const ids = state.league.players.map((p) => p.id);
      state.membership.directory[ids[2]] = { nights: 1, games: 10, seasons: 1 };
      state.league.nights[0].games = Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        changes: [],
        winner: i < 5 ? 0 : 1,
        teams: i < 5 ? [[ids[2], ids[1]], [ids[4]]] : [[ids[2]], [ids[3]]],
      }));
      await page.reload();
      await open('roster', page.locator('.person .player-card'));
      await page.locator('.person [data-border=Gold]').first().waitFor();
      await measure(
        'card-roster',
        async (width) => {
          assert.equal(
            await page.locator('.person button,.person .numbers,.person .controls').count(),
            0,
          );
          const first = page.locator('.person').first();
          await first.locator('pf-card-figure').waitFor();
          assert.ok(
            await first
              .locator('.art')
              .evaluate(
                (el) =>
                  el.querySelector('pf-card-figure').getBoundingClientRect().bottom <=
                  el.getBoundingClientRect().bottom + 1,
              ),
            'Full figure fits',
          );
          if (width === 375 || width === 1280)
            assert.equal(
              await page
                .locator('app-players .roster')
                .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
              width === 375 ? 1 : 3,
            );
        },
        [1280, 768, 390, 375, 320],
      );
      assert.equal(await page.locator('.person .motion').count(), 0);
      await page.locator('.person').first().tap();
      await page.locator('.highlights.with-card .player-card').waitFor();
      await page.locator('summary.attendance small').waitFor();
      assert.equal(await page.locator('app-my-progress pf-player-card .facts').count(), 0);
      for (const section of ['Progress', 'Game Log', 'Personal Bests']) {
        await page.locator('.view-options select').selectOption(section);
        await page
          .locator('.view-options button[aria-pressed=true]')
          .filter({ hasText: section })
          .waitFor({ state: 'attached' });
        assert.equal(await page.locator('app-players pf-player-card:visible').count(), 0);
      }
      await button('Back to Roster').tap();
      await page.locator('.person').nth(1).tap();
      await page.locator('app-players > .stack > pf-player-card').waitFor();
      assert.equal(await page.locator('app-my-progress').count(), 0);
      const totals = page.locator('app-player-attendance');
      assert.deepEqual(await totals.locator('dd').allTextContents(), ['1', '10', '1']);
      assert.equal(await totals.locator('details,.tag').count(), 0);
      const matchups = page.locator('app-player-matchups');
      assert.deepEqual(await matchups.locator('.match strong').allTextContents(), [
        'Taylor',
        'Sam',
      ]);
      await measure('shared-profile', async () => {}, [1280, 375, 320]);
      state.league.nights[0].games = [];
      await openAccount();
      await button('My Profile').tap();
      await page.locator('pf-avatar-editor').waitFor();
      assert.equal(await button('Customize').count(), 0);
      assert.equal(await button('Save').count(), 0);
      const cardWidths = [1280, 862, 768, 390, 320, 375];

      await measure(
        'editor',
        async () => {
          await targets('pf-avatar-editor button, app-member-profile .options button');
          const card = await page.locator('.player-card').boundingBox();
          assert.ok(card.width > card.height);
          const panel = await page.locator('app-member-profile form').boundingBox();
          assert.ok(
            card.x + card.width <= panel.x || card.y + card.height <= panel.y,
            'Card must not cover the editor',
          );
          assert.equal(await page.locator('pf-avatar-editor button').count(), 33);
        },
        cardWidths,
      );
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await button('Preview card').tap();
      const preview = page.getByRole('dialog', { name: 'Player card preview' });
      await preview.locator('.player-card').waitFor();
      await capture('preview-card');
      await button('Close preview').tap();
      await preview.waitFor({ state: 'hidden' });
      await button('Defender').tap();
      await button('Jersey color Violet').tap();
      const draft = page.locator('pf-player-card .style');
      assert.equal((await draft.textContent()).trim(), 'Defender');
      const violet = 'path[fill="#743bb9"]';
      assert.equal(await page.locator('.account pf-face ' + violet).count(), 0);
      await openAccount();
      await button('Device preferences').tap();
      const alternate = theme === 'Dark' ? 'Light' : 'Dark';
      await button(alternate).tap();
      await button('Close preferences').tap();
      assert.equal((await draft.textContent()).trim(), 'Defender');
      await button('Use ' + theme.toLowerCase() + ' theme').tap();
      await button('Use ' + alternate.toLowerCase() + ' theme').waitFor();
      await openAccount();
      await cancelPrompt(() => button('Sign out').tap(), /discard unsaved profile/i);
      await page.keyboard.press('Escape');
      assert.equal((await draft.textContent()).trim(), 'Defender');
      await button('Save').tap();
      await page.getByText('Please retry your profile save.').waitFor();
      assert.equal((await draft.textContent()).trim(), 'Defender');
      await capture('retry');
      await button('Save').tap();
      await button('Save').waitFor({ state: 'hidden' });
      await page
        .locator('.account pf-face ' + violet)
        .first()
        .waitFor();
      assert.equal((await draft.textContent()).trim(), 'Defender');

      await button('Playmaker').tap();
      page.once('dialog', (d) => d.accept());
      await button('Cancel').tap();
      await button('Save').waitFor({ state: 'hidden' });
      assert.equal((await draft.textContent()).trim(), 'Defender');
    }
    if (role === 'player' || role === 'owner') {
      await open(
        role === 'player' ? 'progress' : 'statistics',
        page.locator('.view-options button'),
      );
      const bar = page.locator('.view-options');
      const duplicate = page.getByText('My advanced stats', { exact: true });
      if (role === 'player') assert.equal(await duplicate.count(), 0);
      async function alignedWithBar(selector) {
        const row = await bar.boundingBox();
        const content = await page.locator(selector).boundingBox();
        assert.ok(
          Math.abs(content.x - row.x) < 1 && Math.abs(content.width - row.width) < 1,
          selector + ' aligned with section controls',
        );
      }
      if (role === 'player') {
        // Start a direct visit without carrying over the editor's success message.
        await page.reload();
        const card = page.locator('.highlights .player-card');
        await card.waitFor();
        await page.evaluate(() => window.scrollTo(0, 0));
        assert.equal(
          await page.locator('app-players a[href="#profile"], pf-player-card .facts').count(),
          0,
        );
        await measure(
          'overview',
          async (width) => {
            await alignedWithBar('.highlights');
            await alignedWithBar('app-progress-chart .panel');
            const art = await card.boundingBox();
            const stats = await page.locator('.metrics').boundingBox();
            if (width >= 896) {
              assert.ok(
                art.x + art.width <= stats.x &&
                  Math.abs(art.y - stats.y) < 2 &&
                  Math.abs(art.height - stats.height) < 2,
                JSON.stringify({ art, stats }),
              );
            } else assert.ok(art.y + art.height <= stats.y);
            const fields = await page
              .locator('.metrics article')
              .evaluateAll((cards) =>
                cards.map((c) => [c.offsetTop, c.offsetHeight, c.querySelector('h2').offsetTop]),
              );
            assert.equal(fields.length, 3);
            assert.deepEqual(fields[0], fields[1]);
            assert.deepEqual(fields[0], fields[2]);
          },
          [1280, 900, 768, 320, 375],
        );
        const attendance = page.locator('details:has(> summary.attendance)');
        for (const expanded of [false, true, false]) {
          if ((await attendance.locator('.tag').isVisible()) !== expanded)
            await attendance.locator('summary').tap();
          assert.equal(await attendance.locator('.tag').isVisible(), expanded);
          assert.equal(
            await page.getByText('1 night · 6 games · 1 season', { exact: true }).count(),
            1,
          );
        }
      }
      const choice = page.locator('.view-options button').nth(1);
      stage = 'select-player-view';
      await choice.tap();
      // Let Angular render the selection before changing the control at the breakpoint.
      await page.locator('.view-options button:nth-of-type(2)[aria-pressed="true"]').waitFor();
      if (role === 'player') {
        await page
          .locator('app-progress-chart select[aria-label="Statistic"]')
          .selectOption('Win%', { force: true });
        assert.equal(await duplicate.count(), 0);
        await page.locator('.readout button').tap();
        await page.getByText('Cumulative win rate 66.7%', { exact: true }).waitFor();
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      stage = 'retain-player-view-320';
      await page.setViewportSize({ width: 320, height: 844 });
      await page.locator('.view-options select:visible').waitFor();
      assert.equal(await page.locator('.view-options select').evaluate((s) => s.selectedIndex), 1);
      await measure('views', async (width) => {
        assert.equal(await choice.getAttribute('aria-pressed'), 'true');
        const rows = await page
          .locator('.view-options button:visible')
          .evaluateAll((els) => els.map((e) => e.offsetTop));
        assert.equal(rows.length, 4);
        assert.equal(new Set(rows).size, width <= 390 ? 2 : 1);
        assert.equal(rows[0], rows[1]);
        assert.equal(rows[2], rows[3]);
        if (role === 'player') {
          assert.equal(await page.locator('app-players pf-player-card').count(), 0);
          await alignedWithBar('app-progress-chart .panel');
        } else await alignedWithBar('app-players .listing');
      });
      if (role === 'player') {
        for (const section of ['Personal Bests', 'Game Log']) {
          await button(section).tap();
          await page
            .locator('.view-options button[aria-pressed="true"]')
            .filter({ hasText: section })
            .waitFor();
          assert.equal(await duplicate.count(), 0);
          assert.equal(await page.locator('app-players pf-player-card').count(), 0);
        }
        state.membership.directory[state.subject] = { nights: 1, games: 1, seasons: 0 };
        state.membership.games = [{ ...state.membership.games[0], season: 0 }];
        await page.reload();
        const summary = page.locator('summary.attendance');
        await summary.waitFor();
        const total = page.getByText('1 night · 1 game · 0 seasons', { exact: true });
        assert.equal(await total.count(), 1);
        assert.equal(await page.getByText('Personal notes', { exact: true }).count(), 0);
        await summary.tap();
        await page.locator('details:has(> summary.attendance) .tag').waitFor();
        assert.equal(await total.count(), 1);
        await capture('attendance');
        const night = state.league.nights[0];
        const ids = state.league.players.map((p) => p.id);
        night.season = 0;
        night.games = [
          {
            id: 1,
            teams: [ids.slice(0, 5), ids.slice(5, 10)],
            winner: 0,
            score: [17, 14],
            changes: [],
          },
          { id: 2, teams: [ids.slice(1, 5), ids.slice(5, 10)], winner: 1, changes: [] },
        ];
        state.revision++;
        await page.reload();
        const recent = page.locator('.results button').filter({ hasText: 'Game 1' });
        await open('court', recent);
        await recent.tap();
        await page.locator('.personal a').waitFor();
        assert.equal(await page.locator('#history-game-1').getAttribute('aria-expanded'), 'true');
        assert.equal(await page.locator('#history-game-2').getAttribute('aria-expanded'), 'false');
        await page.evaluate(() => window.scrollTo(0, 0));
        assert.equal(
          await page.locator('app-history .lineups button, app-history .status').count(),
          0,
        );
        await measure(
          'history',
          async () => {
            await targets('app-history button:visible, app-history a:visible');
            const badge = await page.locator('app-history .result').boundingBox();
            assert.ok(badge.width > badge.height);
          },
          [320, 375, 768, 960, 1280],
        );
        await button('Filter by date').tap();
        // Measure the resting layout after the button's pressed-state scale animation.
        await page.waitForFunction(
          () =>
            getComputedStyle(document.querySelector('app-history .calendar')).transform === 'none',
        );
        const checkDateRow = async () => {
          const field = await page.locator('app-history .date-field').boundingBox();
          const input = await page.getByLabel('Night date').boundingBox();
          const clear = await button('Clear date').boundingBox();
          const calendar = await button('Filter by date').boundingBox();
          const nights = await page.getByLabel('Filter nights').boundingBox();
          assert.ok(input.x >= field.x && input.x + input.width <= field.x + field.width, stage);
          assert.ok(
            Math.abs(input.y + input.height / 2 - (field.y + field.height / 2)) < 1,
            stage + ' date value vertically centered',
          );
          assert.ok(clear.x - field.x - field.width >= 8, stage + ' date and Clear gap');
          assert.ok(
            field.height >= 48 && field.height === clear.height && field.y === clear.y,
            stage + ' date and Clear heights ' + JSON.stringify({ field, clear }),
          );
          assert.ok(
            field.width === nights.width &&
              calendar.x === clear.x &&
              calendar.width === clear.width,
            stage + ' filter columns ' + JSON.stringify({ field, nights, calendar, clear }),
          );
        };
        const dateWidths = [320, 375, 428, 440, 960, 1280];
        await measure('history-date-empty', checkDateRow, dateWidths);
        await page.getByLabel('Night date').fill('2026-12-21');
        await button('Show all nights').waitFor();
        await measure('history-date-selected', checkDateRow, dateWidths);
        // Desktop browsers honor the input minimum. Simulate a shorter native iOS picker.
        const shortPicker = await page.addStyleTag({
          content: '#history-date { min-height: 0 !important; height: 29px !important; }',
        });
        await measure('history-date-short-picker', checkDateRow, [320, 375, 440, 1280]);
        await shortPicker.evaluate((style) => style.remove());
        await button('Clear date').tap();
        await page.getByLabel('Filter nights').selectOption('0');
        await button('My games').tap();
        await page.locator('#history-game-2').waitFor({ state: 'detached' });
        assert.equal(await page.locator('app-history .scorecard').count(), 1);
        await page.locator('.personal a').scrollIntoViewIfNeeded();
        const top = await page.evaluate(() => window.scrollY);
        await page.locator('.personal a').tap();
        await page.locator('details[data-section="progress-1"][open]').waitFor();
        await page.goBack();
        await page.locator('.personal a').waitFor();
        await page.waitForFunction((y) => Math.abs(window.scrollY - y) < 2, top);
        assert.equal(await page.getByLabel('Filter nights').inputValue(), '0');
        assert.equal(await button('My games').getAttribute('aria-pressed'), 'true');
        await page.locator('.personal a').tap();
        await page.locator('details[data-section="progress-1"][open]').waitFor();
        assert.equal(await page.locator('app-players pf-player-card').count(), 0);
        await page
          .getByLabel('Player view', { exact: true })
          .selectOption('Advanced Stats', { force: true });
        await page.getByText('Personal · Advanced Stats', { exact: true }).waitFor();
        assert.equal(await page.locator('app-advanced-stats .rank').count(), 0);
      }
    }
    if (role === 'owner') {
      stage = 'advanced stats';
      await page
        .getByLabel('Player view', { exact: true })
        .selectOption('Advanced Stats', { force: true });
      const analysis = page.locator('app-advanced-stats');
      await analysis.locator('.readiness').waitFor();
      const impact = analysis.getByLabel('Impact measure');
      await analysis.getByLabel('Advanced period').selectOption('Night');
      const seasonNight = state.league.nights.find((n) => n.season > 0);
      await analysis.getByLabel('Advanced night').selectOption(String(seasonNight.id));
      await impact.selectOption('Consistency');
      const refresh = analysis.getByRole('button', { name: 'Refresh' });
      for (const width of [390, 1280]) {
        stage = 'advanced-scroll-' + width;
        await page.setViewportSize({ width, height: 844 });
        const row = analysis.locator('.table details').last();
        await row.scrollIntoViewIfNeeded();
        const top = await page.evaluate(() => window.scrollY);
        assert.ok(top > 0);
        // A logged view alone no longer signals a stale report.
        state.league.advancedMinimums =
          width === 390 ? { box: 11, adjusted: 20, clutch: 5, small: 5, large: 3 } : undefined;
        state.revision++;
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await analysis.locator('button.updated').waitFor();
        assert.equal(await page.evaluate(() => window.scrollY), top);
        assert.equal(await impact.inputValue(), 'Consistency');
        assert.equal(await analysis.getByLabel('Advanced period').inputValue(), 'Night');
        assert.equal(await analysis.locator('.table .rank').count(), 10);
        await refresh.click();
        await analysis.locator('button.updated').waitFor({ state: 'detached' });
        assert.equal(await impact.inputValue(), 'Consistency');
      }
      await analysis.getByLabel('Advanced period').selectOption('Season');
      await analysis.locator('.readiness').waitFor();
      await impact.selectOption('Box Impact');
      await analysis.getByText(/Box Plus\/Minus/).waitFor();
      await impact.selectOption('Adjusted Impact');
      await analysis.getByText(/account for teammates and opponents/).waitFor();
      assert.equal(await analysis.locator('.table .rank').count(), 0);
      await analysis.getByRole('button', { name: 'Lineups', exact: true }).click();
      await analysis.getByText('83.3%', { exact: true }).first().waitFor();
      await measure('advanced-lineups', checkInlineRefresh, [1280, 375, 320]);
      await analysis.getByRole('button', { name: 'Clutch', exact: true }).click();
      await analysis.getByText(/Clutch Impact per appearance/).waitFor();
      const arrow = analysis.locator('.table summary').first();
      const marker = () => arrow.evaluate((el) => getComputedStyle(el, '::after').content);
      assert.equal(await marker(), '""');
      assert.equal(
        await analysis
          .locator('.identity small')
          .filter({ hasText: /1 clutch appearance/ })
          .count(),
        10,
      );
      await analysis
        .locator('details summary')
        .filter({ hasText: /1 clutch appearance/ })
        .first()
        .click();
      await analysis
        .getByText(/1 of 6 games verified/)
        .first()
        .waitFor();
      await measure('advanced-clutch', checkInlineRefresh, [1280, 375, 320]);
      assert.equal(await marker(), '""');
      await page.getByLabel('Player view', { exact: true }).selectOption('Awards');
      const clutch = page.locator('.awards details').filter({ hasText: 'Clutch Player' });
      await clutch.getByText('Taylor, Alex', { exact: true }).waitFor();
      const checkSeasonList = async (selector) => {
        await checkInlineRefresh();
        assert.equal(
          await page.locator('select[aria-label="Period"],select[aria-label="Night"]').count(),
          0,
        );
        assert.equal(await page.locator('select[aria-label="Season"]').count(), 1);
        const spacing = await page.locator(selector).evaluate((list) => {
          const item = list.querySelector('summary');
          const style = getComputedStyle(item);
          return [getComputedStyle(list).rowGap, style.paddingTop, style.paddingLeft];
        });
        assert.deepEqual(spacing, [
          '12px',
          '12px',
          page.viewportSize().width <= 540 ? '12px' : '16px',
        ]);
      };
      await measure(
        'awards',
        async () => {
          await checkSeasonList('.awards');
          const headings = await page
            .locator('.honor-roster h3')
            .evaluateAll((items) =>
              items.map((item) => item.clientHeight / parseFloat(getComputedStyle(item).fontSize)),
            );
          assert.equal(headings.length, 2);
          assert.ok(
            headings.every((height) => height < 2),
            'Team headings must fit on one line',
          );
        },
        [1280, 768, 375, 320],
      );
      await clutch.locator('summary').press('Enter');
      await clutch.locator('button').first().waitFor();
      await page.setViewportSize({ width: 1280, height: 844 });
      for (const selector of [
        '.mvp-card summary',
        '.awards button:visible',
        '.honor-roster button',
        '.podium button',
      ]) {
        const row = page.locator('app-leaders ' + selector).first();
        const background = () => row.evaluate((el) => getComputedStyle(el).background);
        await page.mouse.move(0, 0);
        const initial = await background();
        await row.hover();
        assert.equal(await background(), initial, selector + ' changed background on hover');
      }
      await clutch.locator('summary').press('Enter');
      const mvp = page.locator('.race > details.mvp-card > summary');
      await mvp.tap();
      const contenders = page.locator('.standings summary');
      await contenders.nth(4).waitFor();
      assert.equal(await contenders.count(), 10);
      assert.equal(await page.locator('.podium .place').count(), 10);
      const breakdown = page.locator('.standings .breakdown:visible');
      assert.equal(await breakdown.count(), 0);
      await contenders.first().tap();
      await breakdown.waitFor();
      assert.equal(await breakdown.locator('tbody tr').count(), 5);
      await measure(
        'mvp',
        async () => {
          await checkInlineRefresh();
          await targets('.race summary');
          const rowStyle = await page.locator('.standings details[open]').evaluate((row) => {
            const style = getComputedStyle(row);
            return [style.borderRadius, style.borderLeftWidth, style.paddingLeft];
          });
          assert.deepEqual(rowStyle, ['0px', '0px', '0px']);
          const spacing = await page.locator('.scoring').evaluate((section) => {
            const heading = section.querySelector('h3').getBoundingClientRect();
            const first = section.querySelector('p').getBoundingClientRect();
            const last = section.lastElementChild.getBoundingClientRect();
            return [
              first.top - heading.bottom,
              section.getBoundingClientRect().bottom - last.bottom,
            ];
          });
          assert.ok(
            spacing.every((gap) => gap >= 12),
            'Space around MVP scoring copy',
          );
          assert.ok(
            await breakdown
              .locator('table')
              .evaluate((table) => table.scrollWidth <= table.parentElement.clientWidth + 1),
          );
        },
        [1280, 768, 375, 320],
      );
      await page.locator('.scoring').scrollIntoViewIfNeeded();
      await capture('mvp-scores-320');
      await breakdown.scrollIntoViewIfNeeded();
      await capture('mvp-breakdown-320');
      await contenders.first().press('Enter');
      await breakdown.waitFor({ state: 'hidden' });
      await contenders.last().press('Space');
      await breakdown.locator('.progress').waitFor();
      await contenders.last().tap();
      await breakdown.waitFor({ state: 'hidden' });
      const showPlayers = page.locator('.standings .list-toggle');
      await showPlayers.tap();
      await contenders.nth(10).waitFor();
      assert.equal(await contenders.count(), 11);
      assert.equal(await page.locator('.podium .place').count(), 10);
      await showPlayers.press('Enter');
      await contenders.nth(10).waitFor({ state: 'detached' });
      assert.equal(await contenders.count(), 10);
      await mvp.press('Enter');
      await contenders.first().waitFor({ state: 'hidden' });
      stage = 'leaderboards';
      const places = page.locator('app-leaders .place');
      await places.nth(4).waitFor();
      await page.setViewportSize({ width: 1280, height: 844 });
      await page.getByRole('combobox', { name: 'Leaderboard metric' }).click();
      const metrics = page.getByRole('dialog', { name: 'Leaderboard metric' });
      await metrics.waitFor();
      assert.equal(await metrics.locator('input').count(), 0);
      assert.equal(await metrics.locator('button.option[aria-pressed=true]').count(), 1);
      await capture('metrics');
      await page.keyboard.press('Escape');
      await metrics.waitFor({ state: 'hidden' });
      await measure(
        'leaderboards',
        async (width) => {
          const boxes = await places.evaluateAll((items) =>
            items.map((item) => item.getBoundingClientRect()),
          );
          const gap = boxes[4].top - boxes[3].bottom;
          if (width > 680) assert.equal(boxes[0].top, boxes[2].top);
          for (let i = width > 680 ? 3 : 1; i < boxes.length; i++) {
            assert.equal(
              boxes[i].top - boxes[i - 1].bottom,
              gap,
              stage + ' gap before rank ' + (i + 1),
            );
          }
        },
        [1280, 681, 680, 430, 375],
      );
      stage = 'roster profile';
      await page.getByLabel('Player view', { exact: true }).selectOption('Roster');
      await page.locator('.person').nth(1).tap();
      await page.locator('.highlights.with-card .player-card').waitFor();
      await measure(
        'roster-profile',
        async () => {
          assert.equal(await page.locator('.highlights .metrics article').count(), 3);
          assert.equal(await page.locator('app-players pf-player-card:visible').count(), 1);
          assert.equal(await page.locator('app-reviews').count(), 0);
          assert.equal(await page.locator('.matchups h2').count(), 2);
        },
        [1280, 375, 320],
      );
      await page.locator('.view-options select').selectOption('Game Log');
      await page.locator('app-my-progress h2').filter({ hasText: 'Game log' }).waitFor();
      assert.equal(await page.locator('app-players pf-player-card:visible').count(), 0);
      await button('Back to Roster').tap();
      await page.locator('.person').first().waitFor();
    }
    if (role === 'owner') {
      stage = 'Lineup review';
      state = fixture(role);
      const night = state.league.nights[0];
      apply(state.league, { type: 'finish', winner: 0 }, 'admin');
      await page.reload();
      await open('court', button('Review lineups'));
      await button('Review lineups').tap();
      const review = page.locator('.review-teams');
      const start = page.locator('.start-bar button');
      await review.waitFor();
      await measure(
        'lineup-review',
        async () => {
          await targets('.review-teams button, .start-bar button');
          const box = await start.boundingBox();
          assert.ok(box.y >= 0 && box.y + box.height <= 844, 'Start game stays in reach');
        },
        [1280, 375, 320],
      );
      const original = structuredClone(night.proposal);
      const starter = review.locator('.lineup').first().locator('button').first();
      const opponent = review.locator('.lineup').nth(1).locator('button').first();
      await button('Live').tap();
      await button('1s & 2s').tap();
      await starter.tap();
      await review.getByText(/is protected by winner stays/).waitFor();
      await opponent.tap();
      await review.locator('.btn:enabled').first().waitFor();
      assert.equal(night.proposal[0][0], original[1][0]);
      await starter.tap();
      await review.locator('.waiting-list button:enabled').first().tap();
      await review.locator('button.active').waitFor({ state: 'hidden' });
      assert.ok(!night.proposal.flat().includes(original[1][0]));
      await button('Undo swap').tap();
      await button('Undo swap').tap();
      await review.locator('.btn[disabled]').waitFor();
      assert.deepEqual(night.proposal, original);
      await button('Rebalance').tap();
      await button('Undo rebalance').waitFor();
      assert.match(await start.innerText(), /Live.*1s & 2s/);
      await start.tap();
      await button('Score game').waitFor();
      assert.equal(night.active.tracker.basket, 1);
      assert.equal(night.active.tracker.mode, 'Live');
    }
    if (role === 'player') {
      stage = 'Open Night';
      state = fixture(role);
      const night = state.league.nights[0];
      const all = night.active.teams;
      night.season = 0;
      night.games = [
        {
          id: 99,
          teams: all,
          winner: 0,
          score: [17, 12],
          changes: [],
          sharedBox: {
            all,
            complete: false,
            lines: Object.fromEntries(all.flat().map((id) => [id, { pts: 2 }])),
          },
        },
      ];
      await page.reload();
      const shortcut = page.getByRole('link', { name: "Tonight's stats" });
      await open('court', shortcut);
      await shortcut.tap();
      await page.locator('app-statistics tbody tr').nth(9).waitFor();
      assert.equal(await page.locator('app-statistics .rank').count(), 0);
      assert.equal(await page.locator('select[aria-label="Period"]').inputValue(), 'Night');
      assert.equal(await page.locator('select[aria-label="Night"]').inputValue(), String(night.id));
      await measure('open-night-statistics', undefined, [1280, 375, 320]);
      stage = 'Open Night advanced stats';
      const views = page.getByLabel('Player view', { exact: true });
      await views.selectOption('Advanced Stats', { force: true });
      const report = page.locator('app-advanced-stats');
      await report.locator('.table details').nth(9).waitFor();
      assert.equal(await report.getByLabel('Advanced night').inputValue(), String(night.id));
      assert.equal(await report.locator('.rank, .readiness').count(), 0);
      assert.equal(await report.getByLabel('Sort order').count(), 0);
      await measure('open-night-advanced', undefined, [1280, 375, 320]);
      for (const metric of ['Box Impact', 'Adjusted Impact']) {
        await report.getByLabel('Impact measure').selectOption(metric);
        await report.getByText('Experimental', { exact: true }).first().waitFor();
        assert.equal(await report.locator('.rank, .readiness').count(), 0);
      }
      await measure('open-night-impact', undefined, [375, 320]);
      await report.getByRole('button', { name: 'Lineups' }).tap();
      await report.getByLabel('Lineup measure').selectOption('Duos');
      await report.locator('.table details').first().waitFor();
      await report.locator('.value sup').first().waitFor();
      await measure('open-night-provisional', undefined, [1280, 375, 320]);
      assert.equal(await report.locator('.rank').count(), 0);
      await views.selectOption('Statistics', { force: true });
      assert.equal(await page.locator('select[aria-label="Night"]').inputValue(), String(night.id));
      await open('history', page.locator('.scorecard'));
      await page.locator('.scorecard').tap();
      await button('Box Score').tap();
      await page.locator('app-history tfoot').first().waitFor();
      await measure('open-night-box', undefined, [1280, 375, 320]);
      await page.getByRole('link', { name: 'Night stats' }).tap();
      await page.locator('app-statistics').waitFor();
    }
    if (role === 'owner') {
      stage = 'Preview as Player';
      await openAccount();
      await button('Preview as Player').tap();
      await page.locator('.preview').waitFor();
      await page.locator('app-court').waitFor();
      assert.equal(await button('Settings').count(), 0);
      await account.tap();
      await button('My Profile').tap();
      await page.locator('pf-avatar-editor').waitFor();
      await button('Defender').tap();
      await button('Jersey color Violet').tap();
      await button('Guard').tap();
      assert.equal(await button('Save').isDisabled(), true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await measure('player-preview-editor', undefined, [1280, 375, 320]);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await button('Preview card').tap();
      const popup = page.getByRole('dialog', { name: 'Player card preview' });
      await popup.getByText('Defender', { exact: true }).waitFor();
      await button('Close preview').tap();
      await button('Exit preview').tap();
      await button('Settings').waitFor();
      await openAccount();
      await button('My Profile').tap();
      await page.locator('pf-avatar-editor').waitFor();
      assert.equal(await button('Save').count(), 0);
      assert.equal(await button('Defender').getAttribute('aria-pressed'), 'false');
    }
    if (role === 'owner') await checkCourtAndSettings();
    if (role !== 'public') {
      stage = 'sign-out';
      await page.setViewportSize({ width: 1280, height: 844 });
      await openAccount();
      await button('Sign out').tap();
      await button('Sign in').waitFor();
      assert.equal(await account.count(), 0);
    }
    assert.deepEqual(failures, []);
    console.log(theme, role, 'passed');
  } catch (error) {
    await capture('failure');
    console.error(role, theme, stage, failures);
    throw error;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
try {
  for (const role of ['owner', 'player', 'admin', 'public']) {
    await Promise.all(['Dark', 'Light'].map((theme) => review(browser, theme, role)));
  }
} finally {
  await browser.close();
}
