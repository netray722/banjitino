import { test } from 'node:test';
import { pbkdf2Sync } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

const migrationsDir = resolve(import.meta.dirname, '../migrations');
const base = 'https://league.test';
const api = base + '/api/pickup';
const password = 'sample phrase for local tests';
const mail = new Map();
let deliver = true;
const { privateKey, publicKey } = await generateKeyPair('RS256');
const publicJwk = { ...(await exportJWK(publicKey)), kid: 'mock', alg: 'RS256', use: 'sig' };
const token = (email, audience = 'test-client') =>
  new SignJWT({ email, email_verified: true })
    .setProtectedHeader({ alg: 'RS256', kid: 'mock' })
    .setIssuer('https://accounts.google.com')
    .setAudience(audience)
    .setSubject('test-' + email)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);

async function emulator(t, useR2 = true, seedPending = false) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import {onRequest} from './pickup.ts';
 export default {fetch:(request,env)=>onRequest({request,env})}`,
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2023',
  });
  const mf = new Miniflare({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate: '2026-04-20',
    d1Databases: ['PICKUP'],
    r2Buckets: useR2 ? ['PHOTOS'] : [],
    bindings: {
      PICKUP_PASSWORD: 'owner-local',
      GOOGLE_CLIENT_ID: 'test-client',
      AUTH_PEPPER: crypto.randomUUID(),
      RESEND_API_KEY: ' test-only\r\n',
      EMAIL_FROM: 'league@example.test\n',
    },
    outboundService: async (request) => {
      if (request.url === 'https://www.googleapis.com/oauth2/v3/certs')
        return Response.json({ keys: [publicJwk] });
      assert.equal(request.url, 'https://api.resend.com/emails');
      assert.match(request.headers.get('User-Agent'), /^PickupFive\//);
      assert.equal(request.headers.get('Authorization'), 'Bearer test-only');
      if (!deliver) return new Response('', { status: 503 });
      const body = await request.json();
      assert.equal(body.from, 'league@example.test');
      assert.ok(body.html.includes(body.text.match(/\d{6}/)[0]));
      mail.set(body.to[0], body.text.match(/\d{6}/)[0]);
      return Response.json({ id: 'stub' });
    },
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database('PICKUP');
  const bucket = useR2 ? await mf.getR2Bucket('PHOTOS') : null;
  const migrations = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of migrations) {
    if (file.startsWith('0005')) {
      await db.prepare("INSERT INTO organizers VALUES (3,'discarded','admin')").run();
      await db
        .prepare("INSERT INTO court_sessions VALUES ('legacy','admin',?,3)")
        .bind(Date.now() + 60000)
        .run();
      const old = {
        serial: 7,
        players: [
          { id: 3, name: 'Jordan', positions: ['Wing'], jersey: 0, rating: 4, nickname: 'Jay' },
          { id: 4, name: 'Jordan', positions: [], jersey: 12, rating: 3 },
          { id: 5, name: 'Former', positions: [], jersey: 12, archived: true },
        ],
        seasons: [{ id: 1, name: 'Winter', start: '2026-01-01' }],
        nights: [
          {
            id: 2,
            name: 'Friday',
            date: '2026-01-01',
            season: 1,
            free: true,
            closed: true,
            serial: 0,
            spots: [],
            departed: [],
            stay: [],
            color: 0,
            attendance: [3, 4],
            games: [
              {
                id: 6,
                teams: [[3], [4]],
                changes: [],
                score: [17, 14],
                winner: 0,
                published: {
                  events: [],
                  totals: { 3: { pts: 7, ast: 2 }, 4: { pts: 14, reb: 3 } },
                  acknowledged: false,
                  fullLog: false,
                  complete: false,
                },
              },
            ],
          },
        ],
        previous: { 1: [4, 3] },
        minimums: [
          { games: 2, field: 5, three: 3, win: 3 },
          { games: 5, field: 30, three: 20, win: 10 },
        ],
      };
      await db
        .prepare('INSERT INTO court_parts VALUES(0,?)')
        .bind(new TextEncoder().encode(JSON.stringify(old)).buffer)
        .run();
    }
    if (seedPending && file.startsWith('0007')) {
      for (const id of [3, 4, 5]) {
        await db
          .prepare("INSERT INTO members(player,email,status) VALUES(?,?,'pending')")
          .bind(id, id + '@example.test')
          .run();
        await db
          .prepare("INSERT INTO court_activity(id,actor,summary,time) VALUES(?, 'Applicant',?,0)")
          .bind(100 + id, 'Requested claim for player ' + id)
          .run();
      }
      await db.prepare('INSERT INTO unclaimed_history VALUES(4)').run();
      await db
        .prepare('UPDATE court_version SET roles=?')
        .bind(
          JSON.stringify([
            { id: 'owner', permissions: ['history'] },
            { id: 'player', permissions: ['history'] },
            { id: 'public', permissions: [] },
          ]),
        )
        .run();
    }
    if (seedPending && file.startsWith('0008')) {
      await db.prepare('UPDATE members SET avatar=CASE WHEN player=3 THEN 1 ELSE 40 END').run();
    }
    if (seedPending && file.startsWith('0009'))
      await db.prepare("INSERT INTO invitations VALUES(99,'old-link',2000000000000,'bound')").run();
    if (seedPending && file.startsWith('0013')) {
      await db
        .prepare(
          "INSERT INTO member_sessions(token,player,expires,elevated,kiosk) VALUES ('shared',0,4000000000000,4000000000000,2),('personal',3,4000000000000,0,NULL)",
        )
        .run();
      await db
        .prepare("UPDATE court_version SET roles=json_insert(roles,'$[#]',json(?),'$[#]',json(?))")
        .bind(
          JSON.stringify({ id: 'kiosk', permissions: ['register'] }),
          JSON.stringify({ id: 'helper', permissions: ['checkIn'] }),
        )
        .run();
    }
    const sql = await readFile(resolve(migrationsDir, file), 'utf8');
    for (const stmt of sql
      .replace(/^--.*$/gm, '')
      .split(';')
      .filter((s) => s.trim()))
      await db.prepare(stmt).run();
  }
  let clientId = 0;
  function client() {
    const ip = '192.0.2.' + ++clientId;
    let cookie = '';
    const call = async (path, body, status = 200, photo = false, preview = false) => {
      const res = await mf.dispatchFetch(api + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(preview ? { 'X-Pickup-Preview': 'player' } : {}),
          Origin: base,
          Cookie: cookie,
          'CF-Connecting-IP': ip,
          'Content-Type': photo ? 'image/jpeg' : 'application/json',
        },
        body: photo ? body : JSON.stringify(body),
      });
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
      const text = await res.text();
      assert.equal(res.status, status, (body?.type ?? path) + ' ' + text.slice(0, 170));
      return res.headers.get('content-type')?.includes('application/json')
        ? JSON.parse(text)
        : text;
    };
    const post = async (type, data = {}, status = 200) => {
      if (type !== 'login' && data.password) {
        const { password, ...rest } = data;
        data = {
          ...rest,
          passwordKey: pbkdf2Sync(
            password,
            'pickup-five:v1:' + data.email.toLowerCase(),
            600000,
            32,
            'sha256',
          ).toString('base64'),
        };
      }
      return call(
        '',
        {
          type,
          revision: await db.prepare('SELECT revision FROM court_version').first('revision'),
          ...data,
        },
        status,
      );
    };
    return {
      post,
      preview: (data, status = 200) => call('', data, status, false, true),
      raw: (data, status) => call('', data, status),
      get: (path = '', status = 200) => call(path, undefined, status),
      upload: (body = new Uint8Array([255, 216, 255, 217]), status = 200) =>
        call('', body, status, true),
    };
  }
  const owner = client();
  await owner.post('login', { password: 'owner-local' });
  return { db, owner, client, bucket };
}
async function claim(owner, player, id, email) {
  const { key: invite } = await owner.post('invite', { id });
  const a = { purpose: 'claim', email, invite };
  await player.post('sendCode', a);
  const result = await player.post('signIn', { ...a, password, code: mail.get(email) });
  if (result.pending) {
    await player.get('', 403);
    await owner.post('approve', { id });
    await player.post('signIn', { email, password });
  }
  assert.equal((await player.get()).subject, id);
}
test('imports the documented night and individual game as unpublished History drafts', async (t) => {
  const { owner } = await emulator(t);
  const sample = async (name) =>
    JSON.parse(
      await readFile(
        resolve(import.meta.dirname, '../docs/' + name + '-review.example.json'),
        'utf8',
      ),
    );
  const file = await sample('nightly');
  const one = await sample('game');
  assert.deepEqual(one.games, [file.games[1]]);
  await owner.post('night', {
    season: 0,
    name: 'Film',
    date: file.date,
    historical: true,
    free: false,
  });
  for (const name of [...file.games[0].starters.flat(), 'Kai']) {
    await owner.post('register', { player: { name, positions: [] } });
  }
  const { league } = await owner.get();
  const id = league.nights.at(-1).id;
  for (const game of file.games) {
    const teams = game.starters.map((team) =>
      team.map((name) => league.players.find((p) => p.name === name).id),
    );
    await owner.post('backfill', { id, teams, winner: game.number - 1, score: game.reviewedScore });
  }
  const read = async () => (await owner.get()).league.nights.at(-1).games;
  const targets = (await read()).map((g) => ({ id: g.id, replace: false }));
  const invalid = structuredClone(file);
  invalid.games[1].events[0].player = 'Unknown name';
  await owner.post('importDrafts', { id, file: invalid, targets }, 400);
  assert.ok((await read()).every((g) => !g.draft));
  await owner.post('importDrafts', { id, file, targets });
  const [first, second] = await read();
  assert.equal(first.draft.events.length, 2);
  assert.equal(second.draft.events.length, 4);
  assert.equal(second.draft.events[3].player, league.players.find((p) => p.name === '安').id);
  assert.equal(second.draft.fullLog, true);
  assert.equal(second.draft.complete, false);
  assert.equal(second.published, undefined);
  assert.deepEqual(second.score, [2, 3]);
  await owner.post('importDrafts', { id, file, targets }, 400);
  await owner.post('importDrafts', { id, file: one, targets: [{ id: second.id, replace: true }] });
  assert.deepEqual(await read(), [first, second]);
  await owner.post('sheet', {
    id: second.id,
    sheet: { ...second.draft, complete: true },
    publish: true,
  });
  assert.equal((await read())[1].published.events.length, 4);
  await owner.post('importDrafts', { id, file: one, targets: [targets[1]] }, 400);
});
test('preset roles follow the invitation through editing, claiming and owner-reviewed reclaims', async (t) => {
  const { owner, db, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const id = 4;
  const member = client();
  await owner.post('invite', { id, role: 'admin' }, 400);
  await claim(owner, client(), 3, 'owner@example.test');
  await owner.post('transfer', { id: 3 });
  await owner.post('login', { password: 'owner-local' });
  for (const role of ['owner', 'public', 'missing']) await owner.post('invite', { id, role }, 400);
  await owner.post('saveRole', { name: 'Helper', permissions: ['court'] });
  const role = (await owner.get()).settings.roles.find((r) => r.name === 'Helper').id;
  const { key: first } = await owner.post('invite', { id, role: 'admin' });
  const { key: invite } = await owner.post('invite', { id });
  assert.equal((await member.get('?auth&invite=' + first)).invalid, true);
  assert.equal((await member.get('?auth&invite=' + invite)).roleName, 'Admin');
  const email = 'helper@example.test';
  const a = { purpose: 'claim', email, invite };
  await member.post('sendCode', a);
  const link = db.prepare('SELECT digest,expires,recipient FROM invitations WHERE player=4');
  const before = await link.first();
  await owner.post('editInviteRole', { id, role });
  assert.deepEqual(await link.first(), before);
  await owner.post('deleteRole', { role }, 400);
  await owner.post('saveRole', { role, name: 'Coach', permissions: ['court', 'teams'] });
  const preview = await member.get('?auth&invite=' + invite);
  assert.equal(preview.roleName, 'Coach');
  assert.equal(preview.permissions, undefined);
  const row = (await owner.get()).membership.members.find((m) => m.player === id);
  assert.equal(row.roleName, 'Coach');
  assert.equal(row.emailBound, false);
  await member.post('signIn', { ...a, password, code: mail.get(email), role: 'owner' });
  const view = await member.get();
  assert.equal(view.access.id, role);
  assert.deepEqual(view.access.permissions, ['court', 'teams']);
  assert.equal(view.owner, false);
  const session = await db
    .prepare('SELECT expires,elevated FROM member_sessions WHERE player=4')
    .first();
  assert.equal(session.expires, session.elevated);
  assert.ok(session.expires <= Date.now() + 43200000);
  assert.equal((await member.get('?auth&invite=' + invite)).invalid, true);
  await owner.post('assign', { id, role: 'player' });
  await member.post('signIn', { email, password });
  assert.equal((await member.get()).role, 'player');
  await member.post('deleteAccount');
  const reclaim = await owner.post('invite', { id, role, email });
  const returning = { ...a, invite: reclaim.key };
  await member.post('sendCode', { ...returning, email: 'different@example.test' }, 400);
  await member.post('sendCode', returning);
  assert.equal(
    (await member.post('signIn', { ...returning, password, code: mail.get(email) })).pending,
    true,
  );
  await member.get('', 403);
  await owner.post('deleteRole', { role }, 400);
  const pending = (await owner.get()).membership.members.find((m) => m.player === id);
  assert.equal(pending.presetRole, role);
  assert.equal(pending.status, 'pending');
  await owner.post('approve', { id });
  await member.post('signIn', { email, password });
  assert.equal((await member.get()).access.id, role);
  const activity = await owner.get('?activity');
  assert.ok(activity.some((e) => e.summary.includes('Admin → Helper')));
  assert.ok(activity.some((e) => e.summary.includes('Approved claim for player 4 · Coach')));
  for (const secret of [first, invite, reclaim.key])
    assert.ok(!JSON.stringify(activity).includes(secret));
});

test('delegated inviters cannot grant roles or manage protected invitations', async (t) => {
  const { owner, db, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  await claim(owner, client(), 3, 'owner@example.test');
  await owner.post('transfer', { id: 3 });
  await owner.post('login', { password: 'owner-local' });
  const delegate = client();
  const { key: invite } = await owner.post('invite', { id: 4, role: 'admin' });
  const a = { purpose: 'claim', email: 'admin@example.test', invite };
  await delegate.post('sendCode', a);
  await delegate.post('signIn', { ...a, code: mail.get(a.email) });
  assert.equal((await delegate.get()).access.id, 'admin');
  await owner.post('register', { player: { name: 'Taylor', positions: ['Wing'] }, checkIn: false });
  const id = (await owner.get()).league.players.find((p) => p.name === 'Taylor').id;
  await delegate.post('invite', { id, role: 'admin' }, 403);
  await delegate.post('invite', { id });
  await delegate.post('editInviteRole', { id, role: 'admin' }, 403);
  await delegate.post('cancelInvite', { id });
  const elevated = await owner.post('invite', { id, role: 'admin' });
  const row = (await delegate.get()).membership.members.find((m) => m.player === id);
  assert.equal(row.roleName, 'Admin');
  assert.equal(row.emailBound, undefined);
  await delegate.post('invite', { id }, 403);
  await delegate.post('invite', { id, role: 'player' }, 403);
  await delegate.post('editInviteRole', { id, role: 'player' }, 403);
  await delegate.post('cancelInvite', { id }, 403);
  assert.equal((await delegate.get('?auth&invite=' + elevated.key)).roleName, 'Admin');
  await owner.post('cancelInvite', { id });
  assert.equal((await delegate.get('?auth&invite=' + elevated.key)).invalid, true);
  await owner.post('invite', { id, role: 'admin' });
  await db.prepare('UPDATE invitations SET expires=0').run();
  await owner.post('editInviteRole', { id, role: 'player' }, 400);
  await delegate.post('invite', { id });
});

test('migrate, invite, auto-approve, sign in, isolate records and protect owner controls', async (t) => {
  const { owner, client, db } = await emulator(t);
  const member = client(),
    other = client();
  const start = await owner.get();
  assert.equal(start.lockdown, true);
  assert.deepEqual(start.settings.prior, [{ player: 3, role: 'admin' }]);
  assert.equal(start.settings.assignments.length, 0);
  assert.equal(await db.prepare('SELECT count(*) FROM court_sessions').first('count(*)'), 0);
  await member.get('', 403);
  await owner.post('setLockdown', { enabled: false });
  await member.get('', 403);
  const email = 'jordan@example.test';
  const first = await owner.post('invite', { id: 3 });
  const { key: invite } = await owner.post('invite', { id: 3 });
  assert.equal((await member.get('?auth&invite=' + first.key)).invalid, true);
  assert.equal((await member.get('?auth&invite=' + invite)).player, 'Jordan #0');
  const a = { invite, email, purpose: 'claim' };
  await member.post('sendCode', a);
  const code = mail.get(email);
  assert.ok(code);
  await member.post('signIn', { ...a, code, password });
  await member.post('signIn', { ...a, code, password }, 400);
  assert.equal((await owner.get()).membership.members[0].status, 'claimed');
  assert.equal((await member.get()).subject, 3);
  await member.raw({ type: 'signIn', email, password }, 400);
  await member.raw({ type: 'signIn', email, passwordKey: 'invalid' }, 400);
  await member.post('signIn', { email, password });
  const s = await member.get();
  assert.equal(s.subject, 3);
  assert.equal(s.role, 'player');
  assert.equal(s.membership.games[0].stats.pts, 7);
  assert.equal(s.membership.games[0].stats.reb, undefined);
  assert.equal(s.league.players.length, 3);
  assert.ok(!s.league.players.some((p) => 'rating' in p));
  assert.deepEqual(s.league.previous, {});
  assert.deepEqual(s.league.nights[0].games[0].teams, [[3], [4]]);
  assert.equal(s.league.nights[0].games[0].published, undefined);
  assert.equal(s.league.nights[0].games[0].recordingStatus, undefined);
  assert.deepEqual(s.league.nights[0].attendance, []);
  await member.get('?backup', 403);
  await member.get('?activity', 403);
  await member.post('mode', { elevate: true }, 403);
  await member.post('assign', { id: 3, role: 'admin' }, 400);
  await member.post('profile', { id: 4, player: { name: 'New', positions: [] } }, 403);
  await member.post('sendCode', { email });
  const loginCode = mail.get(email);
  await other.post('signIn', { email, code: loginCode });
  await other.post('signIn', { email, code: loginCode }, 400);
  assert.equal((await other.get()).subject, 3);
  await member.post('sendCode', { purpose: 'reset', email });
  await member.post('signIn', {
    purpose: 'reset',
    code: mail.get(email),
    email,
    password: password + '!',
  });
  await other.get('', 403);
  await member.post('signIn', { email, password }, 400);
  await member.post('signIn', { email, password: password + '!' });
  await owner.post('suspend', { id: 3 });
  await member.get('', 403);
  await member.post('signIn', { email, password: password + '!' }, 400);
  await owner.post('reinstate', { id: 3 });
  await member.post('signIn', { email, password: password + '!' });
  await owner.post('setLockdown', { enabled: true });
  await member.get('', 403);
});
test('changing email clears the old password and allows verified code sign-in', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client(),
    email = 'new@example.test';
  await claim(owner, p, 3, 'before@example.test');
  await p.post('sendCode', { purpose: 'link', email });
  await p.post('linkAccount', { purpose: 'link', email, code: mail.get(email) });
  await p.get('', 403);
  assert.equal(
    await db.prepare('SELECT password FROM members WHERE player=3').first('password'),
    null,
  );
  await p.post('signIn', { email, password }, 400);
  await p.post('sendCode', { email });
  await p.post('signIn', { email, code: mail.get(email) });
  assert.equal((await p.get()).subject, 3);
});
test('verify Google, reject unlinked identities, link a password, handle provider errors and expiration', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const user = client(),
    email = 'member@gmail.com';
  const { key: invite } = await owner.post('invite', { id: 3 });
  const google = await token(email);
  const a = { purpose: 'claim', invite };
  await user.post('signIn', { ...a, google: await token(email, 'wrong-client') }, 400);
  await user.post('signIn', { ...a, google });
  assert.equal((await user.get()).role, 'player');
  await user.post('signIn', { google });
  assert.equal((await user.get()).subject, 3);
  await user.post('sendCode', { purpose: 'link', email });
  await user.post('linkAccount', { purpose: 'link', email, code: mail.get(email), password });
  await user.get('', 403);
  await user.post('signIn', { email, password });
  assert.equal((await user.get()).membership.google, true);
  const expired = await owner.post('invite', { id: 4 });
  await db.prepare('UPDATE invitations SET expires=0').run();
  await user.post('signIn', { ...a, invite: expired.key, google }, 400);
  deliver = false;
  try {
    await user.post('sendCode', { email }, 400);
  } finally {
    deliver = true;
  }
  await user.post('signIn', { email, code: mail.get(email) }, 400);
  await user.post('sendCode', { email });
  await db.prepare('UPDATE verification SET expires=0').run();
  await user.post('signIn', { email, code: mail.get(email) }, 400);
});
const newAppearance = {
  avatar: { skin: 7, hair: 2, color: 4, jersey: 3, shoes: 2 },
  playstyle: 'Rebounder',
};

test('only the owner can edit their own full roster profile and use the jersey shortcut', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const me = client();
  const admin = client();
  const email = 'jersey@example.test';
  await claim(owner, me, 3, email);
  await claim(owner, admin, 4, 'reviewer@example.test');
  const player = {
    name: 'Jordan Lee',
    nickname: 'Jo',
    positions: ['Guard', 'Big'],
    rating: 5,
    jersey: 23,
  };
  await me.post('profile', { id: 3, player }, 403);
  await me.post('setOwnJersey', { jersey: 21 }, 403);
  await owner.post('assign', { id: 4, role: 'admin' });
  await admin.post('profile', { id: 4, player }, 403);
  await admin.post('setOwnJersey', { jersey: 21 }, 403);
  await owner.post('transfer', { id: 3 });
  await me.post('signIn', { email, password });
  const before = (await me.get()).league.players[0];
  await me.post('setOwnJersey', { jersey: 12 }, 400);
  await me.post('setOwnJersey', { jersey: 21, name: 'Ignored', rating: 1, id: 4 });
  const saved = await me.get();
  assert.deepEqual(saved.league.players[0], { ...before, jersey: 21 });
  assert.equal(saved.league.players[1].jersey, 12);
  assert.deepEqual(saved.membership.requests, []);
  await me.post('profile', { id: 3, player: { ...player, jersey: 12 } }, 400);
  await me.post('profile', { id: 3, player });
  const edited = await me.get();
  assert.deepEqual(edited.league.players[0], { ...before, ...player });
  assert.deepEqual(edited.league.players[1], saved.league.players[1]);
  assert.deepEqual(edited.membership.requests, []);
  await me.preview({ type: 'profile', id: 3, player, revision: edited.revision }, 403);
  await me.post('profile', {
    id: 4,
    player: { name: 'Jordan', positions: [], jersey: 0, rating: 3 },
  });
  assert.equal((await me.get()).league.players[1].jersey, 0);
  await me.post('requestProfile', { name: 'New Name', jersey: 0 }, 400);
  await me.post('requestProfile', { name: 'New Name', jersey: 22 });
  const direct = await me.get();
  assert.deepEqual(direct.membership.requests, []);
  assert.deepEqual(direct.league.players[0], {
    ...edited.league.players[0],
    name: 'New Name',
    jersey: 22,
  });
  await me.post('setOwnJersey', { jersey: 12 });
  await me.post('requestProfile', { name: 'Newer Name' });
  const renamed = (await me.get()).league.players[0];
  assert.equal(renamed.name, 'Newer Name');
  assert.equal(renamed.jersey, 12);
  await me.post('setOwnJersey', { jersey: '00' });
  assert.deepEqual((await me.get()).league.players.slice(0, 2).map((p) => p.jersey), ['00', 0]);
  await admin.post('requestProfile', { name: 'Jordan', jersey: '00' });
  const [request] = (await me.get()).membership.requests;
  assert.equal(request.details.jersey, '00');
  const approval = { id: request.id, approve: true };
  await me.post('reviewRequest', approval, 400);
  await me.post('setOwnJersey', { jersey: 12 });
  await me.post('reviewRequest', approval);
  assert.equal((await admin.get()).league.players[1].jersey, '00');
});

test('owners resolve previous requests and correct their published statistics directly', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const me = client();
  const email = 'owner@example.test';
  await claim(owner, me, 3, email);
  const correction = { game: 6, stat: 'ast', value: 3 };
  await me.post('requestStat', correction, 400);
  await me.post('requestStat', { ...correction, explanation: '  ' }, 400);
  await me.post('requestStat', { ...correction, explanation: 'Missing assist' });
  await me.post('requestProfile', { name: 'Jordan', jersey: 24 });
  const [profile, stat] = (await me.get()).membership.requests;
  await me.post('reviewRequest', { id: profile.id, approve: true }, 403);
  await owner.post('transfer', { id: 3 });
  await me.post('signIn', { email, password });
  const apply = { id: profile.id, approve: true };
  await me.post('reviewRequest', apply);
  await me.post('reviewRequest', apply, 400);
  assert.equal((await me.get()).league.players[0].jersey, 24);
  await me.post('requestStat', { ...correction, value: 5 });
  const saved = await me.get();
  assert.equal(saved.membership.games[0].stats.ast, 5);
  assert.equal(saved.membership.requests.length, 2);
  assert.ok((await me.get('?activity')).some((e) => e.summary.includes('game 6 ast')));
  await me.post('reviewRequest', { id: stat.id, approve: true }, 400);
  await me.post('reviewRequest', { id: stat.id, approve: false });
  const resolved = await me.get();
  assert.deepEqual(
    resolved.membership.requests.map((r) => r.decision),
    ['approved', 'rejected'],
  );
  assert.equal(resolved.membership.games[0].stats.ast, 5);
  const sheet = resolved.league.nights[0].games[0].published;
  sheet.totals[3].ast = 7;
  await me.post('sheet', { id: 6, sheet, publish: false });
  await me.post('requestStat', correction, 400);
  assert.equal((await me.get()).membership.games[0].stats.ast, 5);
});

test('delegated reviewers can omit reasons, but cannot decide their own requests', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const player = client();
  const admin = client();
  await claim(owner, player, 3, 'player@example.test');
  await claim(owner, admin, 4, 'admin@example.test');
  await owner.post('assign', { id: 4, role: 'admin' });
  await admin.post('requestProfile', { name: 'Different' });
  const own = (await admin.get()).membership.requests[0];
  await admin.post('reviewRequest', { id: own.id, approve: false }, 403);
  await player.post('requestProfile', { name: 'Jordan Lee' });
  await player.post('requestStat', { game: 6, stat: 'ast', value: 3, explanation: 'Missed pass' });
  const [stat, profile] = (await player.get()).membership.requests;
  await admin.post(
    'reviewRequest',
    { id: profile.id, approve: true, reason: 'x'.repeat(401) },
    400,
  );
  await admin.post('reviewRequest', { id: profile.id, approve: true });
  await admin.post('reviewRequest', { id: stat.id, approve: false, reason: '   ' });
  const result = await player.get();
  assert.equal(result.league.players[0].name, 'Jordan Lee');
  assert.deepEqual(
    result.membership.requests.map((r) => [r.decision, r.reason]),
    [
      ['rejected', null],
      ['approved', null],
    ],
  );
});

test('a ratings-only grant exposes the same breakdown as the owner without granting edits or game records', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const reader = client();
  await claim(owner, reader, 3, 'ratings@example.test');
  await reader.post('viewRatings', {}, 403);
  const original = (await owner.get()).league.players[0];
  const { abilities } = await owner.post('viewRatings');
  assert.deepEqual(Object.keys(abilities.ratings), ['3', '4']);
  assert.equal(abilities.ratings[3].gp, 1);
  assert.equal(abilities.ratings[3].components.length, 4);
  const role = (await owner.get()).settings.roles.find((r) => r.id === 'player');
  const grant = (permissions) =>
    owner.post('saveRole', { role: role.id, name: role.name, permissions });
  await grant(['ratings']);
  assert.deepEqual((await reader.post('viewRatings')).abilities, abilities);
  await reader.post('viewStats', { id: 4 }, 403);
  await reader.post('setInitialRating', { id: 4, rating: 5 }, 403);
  await reader.post(
    'profile',
    { id: 4, player: { name: 'Jordan', positions: [], rating: 5 } },
    403,
  );
  for (const rating of [0, 6, 2.5, '3', null])
    await owner.post('setInitialRating', { id: 3, rating }, 400);
  await owner.post('setInitialRating', { id: 5, rating: 4 }, 400);
  const saved = await owner.post('setInitialRating', {
    id: 3,
    rating: 5,
    name: 'Ignored',
    jersey: 77,
  });
  assert.deepEqual((await owner.get()).league.players[0], { ...original, rating: 5 });
  assert.ok(
    Math.abs(saved.abilities.ratings[3].ability - abilities.ratings[3].ability - 22.5) < 1e-8,
  );
  assert.deepEqual((await reader.post('viewRatings')).abilities, saved.abilities);
  assert.ok((await owner.get('?activity')).some((row) => row.summary === 'Viewed ability ratings'));
  await grant(role.permissions);
  await reader.post('viewRatings', {}, 403);
});

test('revoking roster edits removes Reviews immediately and keeps personal saves', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const member = client(),
    other = client();
  await claim(owner, member, 3, 'personal@example.test');
  await claim(owner, other, 4, 'request@example.test');
  const role = (await owner.get()).settings.roles.find((r) => r.id === 'player');
  const saveRole = (permissions) =>
    owner.post('saveRole', { role: role.id, name: role.name, permissions });
  await saveRole([...role.permissions, 'profile']);
  await other.post('requestProfile', { name: 'New Name', jersey: 14 });
  const elevated = await member.get();
  assert.equal(elevated.role, 'admin');
  const request = elevated.membership.requests.find((r) => r.player === 4);
  assert.ok(request);
  await saveRole(role.permissions);
  const player = await member.get();
  assert.equal(player.role, 'player');
  assert.deepEqual(player.membership.requests, []);
  assert.equal(player.settings, undefined);
  await member.post('reviewRequest', { id: request.id, approve: true, reason: 'Reviewed' }, 403);
  await member.post('editSelf', { appearance: newAppearance, positions: ['Wing'] });
  assert.equal((await member.get()).membership.appearance.playstyle, 'Rebounder');
});

test('start all players with stable characters, ignoring retired looks and reactions', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const guest = (await owner.get()).league.players[0];
  const p = client();
  await claim(owner, p, 3, 'studio@example.test');
  await db
    .prepare('UPDATE members SET appearance=? WHERE player=3')
    .bind(JSON.stringify({ key: 'custom', card: 'Blacktop', design: { playstyle: 'Defender' } }))
    .run();
  const state = await p.get();
  const player = state.league.players[0];
  assert.deepEqual(player.avatar, guest.avatar);
  assert.deepEqual(player.positions, ['Wing']);
  assert.equal(player.playstyle, 'All-around');
  assert.equal(player.level, 1);
  assert.equal(player.border, 'Standard');
  assert.equal(state.membership.cardProgress, undefined);
  assert.deepEqual(state.membership.appearance, { avatar: guest.avatar, playstyle: 'All-around' });
  await p.post('cardReaction', { kind: 'Fist bump', recipient: 4 }, 400);
  await p.post('pickAnimation', { season: 1, value: 'Galaxy' }, 400);
  await p.post('allowReactions', { enabled: true }, 400);
});

test('bind invites, reject uploads and validate appearance preferences', async (t) => {
  const { owner, client } = await emulator(t, false);
  await owner.post('setLockdown', { enabled: false });
  const p = client(),
    email = 'avatar@example.test';
  const { key: invite } = await owner.post('invite', { id: 3, email });
  const a = { purpose: 'claim', invite, email };
  await p.post('sendCode', { ...a, email: 'other@example.test' }, 400);
  await p.post('sendCode', a);
  await p.post('signIn', { ...a, code: mail.get(email) });
  await p.upload(undefined, 415);
  const edit = { nickname: '', positions: [] };
  await p.post('editSelf', { ...edit, avatar: 41 }, 400);
  const appearance = newAppearance;
  for (const invalid of [
    { ...appearance, playstyle: 'Unknown' },
    { ...appearance, level: 42 },
    { ...appearance, border: 'Gold' },
    { ...appearance, avatar: { ...appearance.avatar, hair: 8 } },
    { ...appearance, avatar: { ...appearance.avatar, number: 99 } },
    { ...appearance, avatar: { ...appearance.avatar, shoes: 4 } },
    { ...appearance, avatar: { ...appearance.avatar, color: 5 } },
    { ...appearance, avatar: { ...appearance.avatar, jersey: 8 } },
    { ...appearance, avatar: { ...appearance.avatar, skin: -1 } },
  ])
    await p.post('editSelf', { ...edit, appearance: invalid }, 400);
  await p.post('editSelf', { positions: ['Guard', 'Guard'], appearance }, 400);
  await p.post('editSelf', { positions: ['Guard', 'Big'], appearance });
  assert.deepEqual((await p.get()).membership.appearance, appearance);
  const shared = await owner.get();
  const player = shared.league.players[0];
  assert.deepEqual(player.avatar, appearance.avatar);
  assert.equal(player.playstyle, appearance.playstyle);
  assert.equal(player.name, 'Jordan');
  assert.deepEqual(player.positions, ['Guard', 'Big']);
  assert.equal(shared.membership.appearance, undefined);
  assert.equal((await p.get()).league.players[0].jersey, 0);
});
test('separate suspension, deletion and archive, reset avatars and defend against old backups', async (t) => {
  const { owner, client, bucket, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client(),
    email = 'return@example.test';
  await claim(owner, p, 3, email);
  const photo = 'legacy';
  const initial = (await p.get()).membership.appearance;
  await p.post('editSelf', { appearance: newAppearance, positions: ['Guard'] });
  await p.get('?photo=' + photo, 404);
  await client().get('?photo=' + photo, 403);
  const old = await owner.get('?backup');
  await p.post('deleteAccount');
  assert.equal(await db.prepare('SELECT appearance FROM members WHERE player=3').first(), null);
  await p.get('', 403);
  await p.post('signIn', { email, password }, 400);
  const view = await owner.get();
  assert.equal(view.membership.members[0].status, 'unclaimed');
  assert.equal(view.membership.members[0].reclaim, true);
  assert.deepEqual(view.league.players[0], {
    ...initial,
    level: 1,
    border: 'Standard',
    name: 'Jordan',
    id: 3,
    jersey: 0,
    positions: ['Guard'],
    rating: 4,
  });
  assert.equal(await bucket.get(photo), null);
  await owner.post('restore', { data: old });
  const restored = await owner.get();
  assert.equal(restored.league.players[0].nickname, undefined);
  assert.equal(restored.league.players[0].photo, undefined);
  await owner.get('?photo=' + photo, 404);
  await claim(owner, p, 3, email);
  assert.equal((await p.get()).membership.games.length, 1);
  assert.deepEqual((await p.get()).membership.appearance, initial);
  await owner.post('deletePlayer', { id: 3 });
  assert.equal((await p.get()).membership.games.length, 1);
  const archived = await owner.get();
  assert.ok(archived.league.players[0].archived);
  assert.equal(archived.membership.members.find((m) => m.player === 3).status, 'claimed');
});
test('temporary privileges, custom roles, independent corrections, activity and recovery', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client(),
    q = client();
  await claim(owner, p, 3, 'first@example.test');
  await claim(owner, q, 4, 'second@example.test');
  for (const member of [p, q])
    await member.post('editSelf', { positions: [], appearance: newAppearance });
  const shared = (await q.get()).league.players.slice(0, 2);
  assert.deepEqual(
    shared.map((v) => v.jersey),
    [0, 12],
  );
  assert.deepEqual(
    shared.map((v) => v.avatar),
    [newAppearance.avatar, newAppearance.avatar],
  );
  assert.ok(shared.every((v) => v.playstyle === 'Rebounder' && !v.appearance));
  await owner.post('assign', { id: 3, role: 'admin', duration: 'day' });
  const view = await p.get();
  assert.equal(view.role, 'admin');
  assert.equal(view.league.players[0].rating, undefined);
  assert.equal(view.league.nights[0].games[0].published.totals[4].pts, 14);
  await p.post('viewStats', { id: 4 });
  const table = (await p.post('viewBoard')).rows;
  assert.ok(table.length > 0);
  assert.equal(table[0].rank, undefined);
  assert.equal(table[0].games, undefined);
  assert.equal(table[0].mvp, undefined);
  assert.ok((await p.post('viewBoard', { awards: true })).rows.every((r) => !r.awardStats));
  assert.equal(view.membership.members.find((m) => m.player === 3).roleName, 'Admin');
  await p.post('viewBoard', { ranked: true }, 403);
  await q.post('viewBoard', {}, 403);
  for (const period of [{ night: 2 }, { season: 1 }, {}]) {
    const { rows } = await q.post('viewBoard', { ...period, personal: true, id: 3 });
    const full = (await p.post('viewBoard', period)).rows;
    assert.deepEqual(
      rows,
      full.filter((row) => row.id === 4),
    );
    assert.equal(rows[0].totals.pts, 14);
  }
  await q.post('viewBoard', { personal: true, ranked: true }, 403);
  await q.post('viewBoard', { personal: true, awards: true }, 403);
  for (const member of [p, q]) {
    const { advanced } = await member.post('viewAdvanced', { ranked: true, owner: true, id: 3 });
    assert.equal(advanced.ranked, false);
    assert.deepEqual(
      advanced.players.map((x) => x.id),
      [member === p ? 3 : 4],
    );
    assert.equal(advanced.validation, undefined);
    assert.equal(advanced.coverage, undefined);
    assert.deepEqual(advanced.comparisons, []);
    assert.deepEqual(advanced.teams, []);
    await member.post(
      'advancedMinimums',
      { limits: { box: 2, adjusted: 3, clutch: 1, small: 1, large: 1 } },
      403,
    );
  }
  const limits = { box: 11, adjusted: 21, clutch: 4, small: 4, large: 2 };
  await owner.post('advancedMinimums', { limits });
  const analysis = (await owner.post('viewAdvanced')).advanced;
  assert.equal(analysis.ranked, true);
  assert.ok(analysis.coverage.length > 0);
  assert.deepEqual(analysis.limits, limits);
  const standings = (await owner.post('viewBoard', { ranked: true })).rows;
  assert.equal(typeof standings[0].mvp, 'number');
  assert.deepEqual(standings[0].games, []);
  assert.ok(standings.every((r) => !r.awardStats));
  const requestAwards = (period) =>
    owner.post('viewBoard', { ranked: true, awards: true, ...period });
  for (const period of [{}, { night: 2 }, { season: 1, night: 2 }]) {
    const { rows } = await requestAwards(period);
    assert.ok(rows.length && rows.every((row) => !row.awardStats));
  }
  const { rows: awards } = await requestAwards({ season: 1 });
  for (const player of analysis.players) {
    const row = awards.find((r) => r.id === player.id);
    assert.deepEqual(row.games, []);
    assert.equal(row.awardStats?.appearances ?? 0, player.appearances);
    assert.equal(row.awardStats?.clutch, player.clutch);
    assert.equal(row.awardStats?.winners ?? 0, player.winners);
    assert.equal(row.awardStats?.logs, undefined);
  }
  await p.post(
    'minimums',
    { minimums: view.league.minimums, mvpMinimums: { games: 1, attendance: 1, coverage: 1 } },
    400,
  );
  await p.post('requestStat', { game: 6, stat: 'ast', value: 3, explanation: 'Missed pass' });
  const request = (await p.get()).membership.requests[0];
  const decision = { id: request.id, approve: true, reason: 'Reviewed' };
  await p.post('reviewRequest', decision, 403);
  const sheet = structuredClone(view.league.nights[0].games[0].published);
  sheet.totals[3].ast = 5;
  await p.post('sheet', { id: 6, sheet, publish: true }, 400);
  await owner.post('reviewRequest', decision);
  await owner.post('reviewRequest', decision, 400);
  assert.equal((await p.get()).membership.games[0].stats.ast, 3);
  await p.post('requestProfile', { name: 'Jay Jordan', jersey: 12 });
  const profile = (await p.get()).membership.requests[0];
  await owner.post('reviewRequest', { ...decision, id: profile.id }, 400);
  await owner.post('reviewRequest', { ...decision, id: profile.id, approve: false });
  assert.equal((await p.get()).membership.requests[0].decision, 'rejected');
  await db.prepare('UPDATE members SET until_ms=1 WHERE player=3').run();
  assert.equal((await p.get()).role, 'player');
  await owner.post('saveRole', {
    name: 'Coach',
    permissions: ['court', 'history', 'teams', 'lineups', 'recordStats'],
  });
  const custom = (await owner.get()).settings.roles.find((r) => r.name === 'Coach');
  await owner.post('assign', { id: 3, role: custom.id });
  const recorded = (await p.get()).league.nights[0].games[0];
  assert.equal(recorded.recordingStatus, 'Partial');
  assert.equal(recorded.published, undefined);
  await owner.post('deleteRole', { role: custom.id }, 400);
  await p.post('saveRole', { role: custom.id, name: 'Coach', permissions: ['ratings'] }, 400);
  await owner.post('assign', { id: 3, role: 'player' });
  await owner.post('deleteRole', { role: custom.id });
  assert.ok(
    (await owner.get('?activity')).some((e) => e.summary === 'Viewed statistics for player 4'),
  );
  await owner.post('transfer', { id: 4 });
  await owner.get('', 403);
  await q.post('signIn', { email: 'second@example.test', password });
  assert.equal((await q.get()).role, 'admin');
  assert.equal((await q.get()).owner, true);
  await q.post('deleteAccount', {}, 400);
  await q.post('previewPlayer');
  const preview = await q.preview();
  assert.equal(preview.membership.appearance, undefined);
  await q.preview(
    {
      type: 'editSelf',
      positions: [],
      appearance: newAppearance,
    },
    403,
  );
  assert.equal(preview.subject, 4);
  assert.equal(preview.role, 'player');
  assert.equal(preview.owner, false);
  assert.equal(preview.settings, undefined);
  assert.equal(preview.league.nights[0].games[0].published, undefined);
  await q.preview({ type: 'selfCheckIn', revision: preview.revision }, 403);
  await q.preview({ type: 'setOwnJersey', jersey: 7, revision: preview.revision }, 403);
  await q.preview({ type: 'logout' }, 403);
  assert.equal((await q.get()).owner, true);
  assert.ok((await q.get('?activity')).some((e) => e.summary.includes('Player preview')));
  await q.post('saveRole', { role: 'player', name: 'Player', permissions: ['court'] });
  assert.deepEqual((await q.preview()).access.permissions, ['court']);
  await q.post('setLockdown', { enabled: true });
  await q.preview(undefined, 403);
  assert.equal((await q.get()).owner, true);
  const again = client();
  await again.post('signIn', { email: 'second@example.test', password });
  assert.equal((await again.get()).owner, true);
  await p.get('', 403);
  await owner.post('login', { password: 'owner-local' });
  assert.equal((await owner.get()).owner, true);
});
test('Open Nights increase level without advancing the season border and corrections undo credit', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const member = client();
  await claim(owner, member, 3, 'rewards@example.test');
  const before = await owner.get('?backup');
  const card = async () => (await member.get()).league.players[0];
  const initial = (await card()).level;
  assert.equal(initial, 1);
  await owner.post('night', {
    season: 0,
    name: 'Open',
    free: false,
    date: '2026-02-10',
    historical: false,
  });
  await owner.post('checkIn', { id: 3 });
  await owner.post('closeNight');
  assert.equal((await card()).level, initial + 1);
  assert.equal((await card()).border, 'Standard');
  await owner.post('restore', { data: before });
  const { membership } = await member.get();
  assert.equal(membership.directory[3]?.nights ?? 0, initial);
  assert.equal((await card()).level, initial);
});
test('shares only published Open Night lines and never its leaderboard', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const member = client();
  await claim(owner, member, 3, 'open@example.test');
  const change = (season) =>
    owner.post('editNight', { id: 2, season, date: '2026-01-01', name: 'Friday' });
  await change(0);
  const game = async () => (await member.get()).league.nights[0].games[0];
  const shared = await game();
  assert.equal(shared.sharedBox.lines[4].pts, 14);
  assert.equal(shared.sharedBox.complete, false);
  assert.deepEqual(Object.keys(shared.sharedBox).sort(), ['all', 'complete', 'lines']);
  assert.equal(shared.published, undefined);
  assert.equal(shared.draft, undefined);
  await member.post('viewGame', { id: 6 });
  const { rows } = await member.post('viewBoard', { night: 2, season: 0 });
  assert.equal(rows.find((r) => r.id === 4).averages.pts, 14);
  assert.ok(rows.every((r) => !('mvp' in r || 'rank' in r || 'games' in r || 'percentiles' in r)));
  for (const args of [
    {},
    { night: 0 },
    { night: 2, season: 1 },
    { night: 99 },
    { night: 2, ranked: true },
  ])
    await member.post('viewBoard', args, 403);
  await owner.post('viewBoard', { night: 2, ranked: true }, 403);
  await client().post('viewBoard', { night: 2 }, 403);
  await client().post('viewAdvanced', { night: 2 }, 403);
  const openReport = async () =>
    (await member.post('viewAdvanced', { night: 2, season: 0 })).advanced;
  const report = await openReport();
  assert.equal(report.openNight, 2);
  assert.equal(report.ranked, false);
  assert.ok(report.players.some((p) => p.id === 4));
  assert.equal(report.validation, undefined);
  assert.equal((await owner.post('viewAdvanced', { night: 2 })).advanced.ranked, false);
  await owner.post('saveRole', { role: 'player', name: 'Player', permissions: ['history'] });
  const limited = await openReport();
  assert.equal(limited.lineupComparisons, false);
  assert.deepEqual(
    limited.players.map((p) => p.id),
    report.players.map((p) => p.id),
  );
  for (const args of [{}, { night: 0 }, { night: 2, season: 1 }, { night: 99 }, { night: [2] }])
    await member.post('viewAdvanced', args, 403);
  await member.post('viewStats', { id: 4 }, 403);
  await change(1);
  await member.post('viewAdvanced', { night: 2, openNight: 2 }, 403);
  assert.equal((await game()).sharedBox, undefined);
  await member.post('viewGame', { id: 6 }, 403);
  await member.post('viewBoard', { night: 2 }, 403);
  await owner.post('viewBoard', { ranked: true, night: 2 });
});
test('personal statistics distinguish a missed night from an unrecorded appearance', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const member = client();
  await claim(owner, member, 3, 'player@example.test');
  await owner.post('night', {
    season: 1,
    name: 'League',
    free: false,
    date: '2026-01-14',
    historical: false,
  });
  const night = (await owner.get()).league.nights.at(-1).id;
  await owner.post('closeNight');
  const personal = async (period) =>
    (await member.post('viewBoard', { personal: true, ...period })).rows;
  assert.deepEqual(await personal({ night }), []);
  await owner.post('backfill', { id: night, teams: [[3], [4]], winner: 0 });
  const [row] = await personal({ night });
  assert.equal(row.gp, 1);
  assert.equal(row.wins, 1);
  assert.deepEqual(row.totals, {});
  await owner.post('editNight', { id: night, season: 0, date: '2026-01-14', name: 'Open' });
  assert.equal((await personal({ season: 1 }))[0].gp, 1);
  assert.equal((await personal({}))[0].gp, 2);
});
test('keeps Open Night results in Career across corrections and backup restore', async (t) => {
  const { owner } = await emulator(t);
  const start = {
    season: 0,
    name: 'Community',
    free: false,
    date: '2026-01-14',
    historical: false,
  };
  await owner.post('night', start);
  await owner.post('register', { player: { name: 'Robin', positions: [] }, checkIn: true });
  const { league } = await owner.get();
  const id = league.serial,
    open = league.nights.at(-1).id;
  await owner.post('closeNight');
  await owner.post('backfill', { id: open, teams: [[3], [id]], winner: 1 });
  const backup = await owner.get('?backup');
  await owner.post('restore', { data: backup });
  const games = async (season, night = 0) =>
    (await owner.post('viewBoard', { season, night })).rows.find((r) => r.id === id)?.gp ?? 0;
  assert.equal(await games(1), 0);
  assert.equal(await games(0), 1);
  assert.equal(await games(0, open), 1);
  await owner.post('editNight', { id: open, season: 1, date: '2026-01-14', name: 'League' });
  assert.equal(await games(1), 1);
  assert.equal(await games(0), 1);
});
test('run guest registration and server-balanced games with a temporary organizer', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client();
  await claim(owner, p, 3, 'p@example.test');
  await owner.post('night', {
    season: 1,
    name: 'Friday',
    free: true,
    date: '2026-02-01',
    historical: false,
  });
  await owner.post('assign', { id: 3, role: 'admin', duration: 'tonight' });
  await p.post('selfCheckIn');
  await p.post('selfCheckIn', {}, 400);
  await owner.post('kiosk', {}, 400);
  await p.post('checkIn', { id: 4 });
  for (let n = 0; n < 8; n++)
    await p.post('register', {
      player: { name: 'Guest ' + n, positions: ['Big'], rating: 5 },
      checkIn: true,
    });
  const league = (await p.get()).league;
  const court = league.nights.at(-1);
  assert.equal(new Set(court.proposal.flat()).size, 10);
  assert.ok(league.players.every((p) => !('rating' in p)));
  await p.post('start', { mode: 'Live' });
  await p.post('score', { event: { kind: 'two', side: 0, substitutions: 0 } });
  const spectator = client();
  await claim(owner, spectator, 4, 'spectator@example.test');
  const live = (await spectator.get()).league.nights.at(-1).active;
  assert.deepEqual(live.score, [2, 0]);
  assert.equal(live.tracker.events.length, 0);
  await p.post('finish', { winner: 0, score: [2, 0] });
  const recorded = (await owner.get()).league.nights.at(-1).games.at(-1);
  assert.deepEqual(recorded.scoringRun, [2]);
  assert.equal(Object.keys(recorded.composition).length, 10);
  assert.equal((await spectator.get()).league.nights.at(-1).games.at(-1).composition, undefined);
  assert.equal((await owner.post('viewAdvanced', { night: court.id })).advanced.teams[0].run, 2);
  await p.post('register', { player: { name: 'Late guest', positions: [] }, checkIn: true });
  const before = (await p.get()).league.nights.at(-1);
  assert.deepEqual(before.setup, { mode: 'Live', basket: 2 });
  const incoming = before.spots.find((s) => !before.proposal.flat().includes(s.id)).id;
  await p.post('swap', { a: before.stay[0], b: incoming });
  const changed = (await p.get()).league.nights.at(-1);
  assert.ok(changed.proposal.flat().includes(incoming));
  assert.equal(changed.review.history.length, 1);
  const publicCourt = (await spectator.get()).league.nights.at(-1);
  assert.deepEqual(publicCourt.proposal, changed.proposal);
  assert.equal(publicCourt.review, undefined);
  await spectator.post('undoSwap', {}, 403);
  await p.post('undoSwap');
  assert.deepEqual((await p.get()).league.nights.at(-1).proposal, before.proposal);
  await p.post('closeNight');
  assert.equal((await p.get()).role, 'player');
  await p.post('checkIn', { id: 4 }, 403);
});
test('reject stale invitations and concurrent claims without transferring prior privileges', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const one = client(),
    two = client();
  const { key: invite } = await owner.post('invite', { id: 3 });
  const purpose = 'claim';
  const email = 'first@example.test',
    second = 'other@example.test';
  await one.post('sendCode', { purpose, invite, email });
  await two.post('sendCode', { purpose, invite, email: second });
  await one.post('signIn', { purpose, invite, email, code: mail.get(email) });
  await two.post('signIn', { purpose, invite, email: second, code: mail.get(second) }, 400);
  await owner.post('reject', { id: 3 }, 403);
  await one.post('deleteAccount');
  await owner.post('approve', { id: 3 }, 403);
  const stale = (await owner.get()).revision;
  await owner.post('invite', { id: 3 });
  await owner.post('cancelInvite', { id: 3, revision: stale }, 409);
  await owner.post('cancelInvite', { id: 3 });
  assert.equal(await db.prepare('SELECT count(*) FROM invitations').first('count(*)'), 0);
  assert.equal(await db.prepare('SELECT count(*) FROM members').first('count(*)'), 0);
  await claim(owner, two, 3, second);
  const previous = await two.get();
  assert.equal(previous.membership.elevated, undefined);
  await one.post('signIn', { email: second, password });
  await one.post('requestProfile', { name: 'Jordan Two', jersey: 24 });
  const pending = await one.get();
  assert.equal(pending.league.players[0].jersey, 0);
  assert.equal(pending.league.players[0].name, 'Jordan');
  const request = pending.membership.requests[0];
  await owner.post('reviewRequest', { id: request.id, approve: true, reason: 'Verified' });
  assert.equal((await one.get()).league.players[0].jersey, 24);
});
test('enforce expiry boundaries, protected roles and immediate permission changes', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client();
  await claim(owner, p, 3, 'grant@example.test');
  const admin = (await owner.get()).settings.roles.find((r) => r.id === 'admin');
  assert.ok(admin.permissions.includes('allStats'));
  assert.ok(!admin.permissions.includes('ratings'));
  await owner.post('saveRole', { name: 'Changed', role: 'owner', permissions: [] }, 400);
  for (const role of ['player', 'admin', 'owner']) await owner.post('deleteRole', { role }, 400);
  await owner.post('assign', { id: 3, role: 'owner' }, 400);
  await owner.post(
    'assign',
    { id: 3, role: 'admin', duration: 'date', until: Date.now() - 5000 },
    400,
  );
  await owner.post('assign', {
    id: 3,
    role: 'admin',
    duration: 'date',
    until: Date.now() + 3600000,
  });
  await owner.post(
    'saveRole',
    { role: 'admin', name: 'Admin', permissions: ['viewRankings'] },
    400,
  );
  const roles = (await owner.get()).settings.roles;
  const legacy = roles.find((r) => r.id === 'admin');
  legacy.permissions = ['viewRankings'];
  await db.prepare('UPDATE court_version SET roles=?').bind(JSON.stringify(roles)).run();
  await p.post('viewBoard', { ranked: true }, 403);
  await owner.post('saveRole', {
    role: 'admin',
    name: 'Admin',
    permissions: ['allStats', 'viewRankings'],
  });
  const privateView = (await p.get()).league;
  assert.equal(privateView.nights.length, 0);
  const version = privateView.seasons[0].awardVersion;
  assert.ok(version);
  const ranked = await p.post('viewBoard', { ranked: true, awards: true, season: 1 });
  assert.ok(ranked.rows.length && ranked.rows.every((row) => row.defense && !row.games.length));
  assert.equal((await p.get()).league.seasons[0].awardVersion, version);
  await owner.post('backfill', { id: 2, teams: [[3], [4]], winner: 0 });
  assert.notEqual((await p.get()).league.seasons[0].awardVersion, version);
  await owner.post('saveRole', { role: 'admin', name: 'Admin', permissions: ['court'] });
  assert.equal((await p.get()).league.seasons[0].awardVersion, undefined);
  await p.post('viewBoard', { ranked: true }, 403);
  await p.post('viewBoard', {}, 403);
  await p.post('viewBoard', { personal: true }, 403);
  const elevated = await p.get();
  const poll = '?role=admin&subject=3&permissions=admin&since=' + elevated.revision;
  assert.equal(await p.get(poll), null);
  await db.prepare('UPDATE member_sessions SET elevated=0 WHERE player=3').run();
  await p.get(poll, 403);
  await p.post('signIn', { email: 'grant@example.test', password });
  await owner.post('saveRole', {
    role: 'admin',
    name: 'League helper',
    permissions: ['court', 'export', 'profile', 'teams'],
  });
  const filtered = await p.get();
  assert.equal(filtered.membership.appearance, undefined);
  await p.post(
    'editSelf',
    {
      positions: [],
      appearance: newAppearance,
    },
    403,
  );
  assert.equal((await owner.get()).league.players[0].playstyle, 'All-around');
  assert.equal(filtered.access.name, 'League helper');
  assert.equal(filtered.league.players[0].rating, undefined);
  assert.equal(filtered.league.nights.length, 0);
  const exported = await p.get('?backup');
  assert.equal(exported.players[0].rating, undefined);
  assert.equal(exported.nights.length, 0);
  await p.post('restore', { data: exported }, 400);
  await owner.post('assign', { id: 3, duration: 'cancel' });
  await p.post('mode', { elevate: true }, 403);
  await owner.post('assign', { id: 3, role: 'admin', duration: 'season' });
  await owner.post('closeSeason', { id: 1, date: '2026-02-01' });
  assert.equal((await p.get()).role, 'player');
  await db.prepare('UPDATE member_sessions SET expires=0 WHERE player=3').run();
  await p.get('', 403);
});
test('reject a stale correction and never apply an approved value twice', async (t) => {
  const { owner, client } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client();
  await claim(owner, p, 3, 'player@example.test');
  await p.post('requestStat', { game: 6, stat: 'ast', value: 3, explanation: 'Review assist' });
  const view = await owner.get();
  const sheet = view.league.nights[0].games[0].published;
  await owner.post('sheet', { id: 6, sheet, publish: true }, 400);
  const line = {
    pts: 0,
    reb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
  };
  sheet.totals = {
    3: { ...line, ast: 4, pts: 18, fgm: 9, fga: 9 },
    4: { ...line, pts: 14, fgm: 7, fga: 7 },
  };
  sheet.complete = true;
  await owner.post('sheet', { id: 6, sheet, publish: true }, 400);
  sheet.acknowledged = true;
  await owner.post('sheet', { id: 6, sheet, publish: true });
  const review = { id: view.membership.requests[0].id, approve: true, reason: 'Recorded' };
  await owner.post('reviewRequest', review, 400);
  assert.equal((await p.get()).membership.games[0].stats.ast, 4);
  await owner.post('reviewRequest', { ...review, approve: false });
  await owner.post('reviewRequest', review, 400);
});

test('upgrade verified first claims only and preserve returning and archived claims', async (t) => {
  const { db } = await emulator(t, false, true);
  assert.equal(
    await db.prepare("SELECT player FROM member_sessions WHERE token='shared'").first(),
    null,
  );
  assert.equal(
    await db
      .prepare("SELECT player FROM member_session_access WHERE token='personal'")
      .first('player'),
    3,
  );
  const roles = JSON.parse(await db.prepare('SELECT roles FROM court_version').first('roles'));
  assert.deepEqual(
    roles.map((r) => r.id),
    ['owner', 'player', 'public', 'helper'],
  );
  assert.deepEqual(roles.at(-1).permissions, ['checkIn']);
  assert.deepEqual(await db.prepare('SELECT * FROM invitations WHERE player=99').first(), {
    player: 99,
    digest: 'old-link',
    expires: 2000000000000,
    recipient: 'bound',
    role: 'player',
  });
  const rows = (await db.prepare('SELECT status,avatar FROM members ORDER BY player').all())
    .results;
  assert.deepEqual(
    rows.map((r) => r.status),
    ['claimed', 'pending', 'pending'],
  );
  assert.ok(rows.every((r) => r.avatar === null));
  assert.equal(
    await db.prepare('SELECT count(*) FROM members WHERE appearance IS NOT NULL').first('count(*)'),
    0,
  );
  const saved = JSON.stringify({ key: 'pickup-five', card: 'Minimal', favorites: [], recent: [] });
  await db.prepare('UPDATE members SET appearance=? WHERE player=3').bind(saved).run();
  // Rehearse the conversion again independently of D1's schema migration ledger.
  const sql = await readFile(resolve(migrationsDir, '0008_member_appearance.sql'), 'utf8');
  await db.prepare(sql.slice(sql.indexOf('UPDATE members'))).run();
  assert.equal(
    await db.prepare('SELECT appearance FROM members WHERE player=3').first('appearance'),
    saved,
  );
  assert.deepEqual(roles[1].permissions, ['history', 'lineups']);
});
test('adopt recorded totals only after review and retain official score on acknowledgement', async (t) => {
  const { owner } = await emulator(t);
  const line = {
    reb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    fgm: 7,
    fga: 7,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
  };
  const sheet = {
    complete: true,
    events: [],
    totals: { 3: { ...line, fgm: 9, fga: 9 }, 4: line },
    fullLog: false,
    acknowledged: true,
  };
  const args = { id: 6, sheet, publish: true };
  await owner.post('sheet', args);
  assert.deepEqual((await owner.get()).league.nights[0].games[0].score, [17, 14]);
  await owner.post('sheet', { ...args, useRecorded: true });
  assert.deepEqual((await owner.get()).league.nights[0].games[0].score, [18, 14]);
  sheet.totals[3] = { ...line, fgm: 6 };
  await owner.post('sheet', { ...args, useRecorded: true }, 400);
});

test('season border follows completed check-ins, corrections and rollover without changing archives', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const me = client();
  await claim(owner, me, 3, 'seasons@example.test');
  const legacy = JSON.stringify({ archives: { 99: { name: 'Prior' } } });
  await db
    .prepare('UPDATE members SET card_rewards=?,card_nights=80 WHERE player=3')
    .bind(legacy)
    .run();
  const card = async () => (await me.get()).league.players[0];
  await me.post('editSelf', { appearance: newAppearance, positions: ['Wing'] });
  await owner.post('night', {
    season: 1,
    date: '2026-01-02',
    name: 'League',
    historical: false,
    free: true,
  });
  await me.post('selfCheckIn');
  await owner.post('checkIn', { id: 4 });
  assert.equal((await card()).border, 'Standard');
  const id = (await owner.get()).league.nights.at(-1).id;
  await owner.post('closeNight');
  assert.equal((await card()).border, 'Bronze');
  const guest = (await me.get()).league.players[1];
  assert.equal(guest.level, 2);
  assert.equal(guest.border, 'Bronze');
  const correct = (season) =>
    owner.post('editNight', { id, season, name: 'League', date: '2026-01-02' });
  await correct(0);
  assert.equal((await card()).border, 'Standard');
  assert.equal((await card()).level, 2);
  await correct(1);
  await owner.post('closeSeason', { id: 1, date: '2026-01-10' });
  assert.equal((await card()).border, 'Bronze');
  await owner.post('season', { name: 'Spring', date: '2026-02-01' });
  const player = await card();
  assert.equal(player.border, 'Standard');
  assert.equal(player.level, 2);
  assert.equal((await me.get()).league.seasons.at(-1).cardEdition, 2);
  const backup = await owner.get('?backup');
  await owner.post('restore', { data: backup });
  assert.equal((await me.get()).league.seasons.at(-1).cardEdition, 2);
  assert.deepEqual(player.avatar, newAppearance.avatar);
  assert.equal(player.playstyle, newAppearance.playstyle);
  assert.equal(
    await db.prepare('SELECT card_rewards FROM members WHERE player=3').first('card_rewards'),
    legacy,
  );
});

test('picker migration clears old ownership and only retired fields in every saved look', async (t) => {
  const { owner, client, db } = await emulator(t);
  await owner.post('setLockdown', { enabled: false });
  const p = client();
  await claim(owner, p, 3, 'retired@example.test');
  const saved = ['Sunset', 'Neon', 'Orchid', 'Lagoon'].map((border, i) => ({
    name: 'Look ' + i,
    design: { border, finish: i === 2 ? 'Matte' : 'Stardust' },
  }));
  const appearance = { design: { border: 'Orchid', finish: 'Holographic' }, saved };
  const seasons = { 1: { name: 'Winter', nights: 5, earned: ['streak-3'] } };
  await db
    .prepare('UPDATE members SET appearance=?,card_rewards=? WHERE player=3')
    .bind(JSON.stringify(appearance), JSON.stringify({ seasons, picked: ['Orchid'] }))
    .run();
  const migration = await readFile(resolve(migrationsDir, '0012_retire_card_picks.sql'), 'utf8');
  for (const statement of migration.split(';').filter((x) => x.trim()))
    await db.prepare(statement).run();
  const updated = await db
    .prepare('SELECT appearance,card_rewards FROM members WHERE player=3')
    .first();
  assert.deepEqual(JSON.parse(updated.card_rewards), { seasons });
  const result = JSON.parse(updated.appearance);
  assert.deepEqual(result.design, { border: 'Steel', finish: 'Holographic' });
  assert.deepEqual(
    result.saved.map((x) => x.design.border),
    ['Steel', 'Neon', 'Steel', 'Steel'],
  );
  assert.deepEqual(
    result.saved.map((x) => x.design.finish),
    ['Satin', 'Satin', 'Matte', 'Satin'],
  );
});
