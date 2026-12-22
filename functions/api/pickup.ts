import type { Env } from '../../server/pickup-env.types';
import type { Context, Transaction } from '../../server/member.types';
import { context, response, changeSession, switchMode } from '../../server/member-session';
import { authenticate, invitation, limit } from '../../server/member-auth';
import { load, persist, snapshot } from '../../server/member-store';
import { memberAction } from '../../server/member-actions';
import {
  leagueAction,
  protectPhotos,
  cleanPhotos,
  expireGrants,
} from '../../server/league-actions';
import { leagueView, personalGames } from '../../server/member-privacy';
import { requireRule } from '../../src/app/scorebook/box-score';
import type { Command } from '../../src/app/pickup.types';
import { EMPTY } from '../../src/app/pickup.constants';

function stale() {
  return response(
    { error: 'Another device made a change. Review the updated court and retry.' },
    409,
  );
}
function blocked(c: Context) {
  return response(
    { lockdown: c.lockdown, error: c.lockdown ? 'Owner access required.' : 'Sign in first.' },
    403,
  );
}
async function get(c: Context, url: URL) {
  const { db, request, env, role, owner, subject, revision, can } = c;
  const params = url.searchParams;
  if (params.has('auth')) {
    const value = params.get('invite');
    const id = !c.lockdown && value ? await invitation(c, value) : null;
    const player = id
      ? (await load(db)).league.players.find((p) => p.id === id && !p.archived)
      : null;
    return response({
      lockdown: c.lockdown,
      googleClient: c.lockdown ? undefined : env.GOOGLE_CLIENT_ID,
      player: player ? player.name + ' #' + player.jersey : undefined,
      invalid: !!value && !player,
    });
  }
  if (c.lockdown && !owner) return blocked(c);
  if (role === 'public') return blocked(c);
  if (params.has('activity')) {
    if (!owner) return blocked(c);
    const before = Number(params.get('before') || Number.MAX_SAFE_INTEGER);
    return response(
      (
        await db
          .prepare('SELECT * FROM court_activity WHERE id<? ORDER BY id DESC LIMIT 50')
          .bind(before)
          .all()
      ).results,
    );
  }
  const photo = params.get('photo');
  const backup = params.has('backup');
  const permissionsKey = c.assigned!.id;
  if (
    !photo &&
    !backup &&
    params.get('role') === role &&
    (params.get('subject') || '') === (role === 'kiosk' ? '' : String(subject)) &&
    params.get('permissions') === permissionsKey &&
    params.get('since') === String(revision)
  )
    return response(null);
  const s = await load(db);
  if (s.revision !== revision) return stale();
  if (photo) {
    if (
      role === 'kiosk' ||
      !/^[a-f0-9-]{36}$/.test(photo) ||
      !s.league.players.some(
        (p) =>
          p.photo === photo &&
          (!p.archived || p.id === subject || owner || can('lineups', 'restorePlayer')),
      )
    )
      return response({}, 404);
    const stored = await env.PHOTOS?.get(photo);
    const bytes = stored
      ? null
      : await db
          .prepare('SELECT body FROM profile_photos WHERE photo=?')
          .bind(photo)
          .first<number[]>('body');
    const image = stored?.body ?? (bytes && new Uint8Array(bytes));
    return image
      ? new Response(image, {
          headers: {
            'Content-Type': 'image/jpeg',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, no-store',
          },
        })
      : response({}, 404);
  }
  if (backup) {
    if (!can('export')) return blocked(c);
    if (
      !(await persist(
        db,
        undefined,
        revision,
        crypto.randomUUID(),
        [],
        'Player ' + subject,
        owner ? 'Downloaded owner backup' : 'Exported permitted league data',
      ))
    )
      return stale();
    return response(leagueView(s.league, c));
  }
  return response({ ...(await snapshot(c, s.league)), permissionsKey });
}
async function handle(request: Request, env: Env) {
  const db = env.PICKUP;
  if (!db) return response({ error: 'The Pickup Five database is not connected.' }, 503);
  const c = await context(env, db, request);
  const { role, subject, lockdown, owner, now, can, revision } = c;
  const url = new URL(request.url);
  if (request.method === 'GET') return get(c, url);
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin)
    return response({ error: 'Same-origin POST required.' }, 403);
  const content = request.headers.get('content-type') ?? '';
  if (content === 'image/jpeg') {
    if ((lockdown && !owner) || !can('profile', 'ownProfile')) return blocked(c);
    const maxBytes = env.PHOTOS ? 500000 : 128000;
    const hint = 'Use a JPEG up to ' + maxBytes / 1000 + ' KB.';
    requireRule(Number(request.headers.get('content-length')) <= maxBytes, hint);
    await limit(c, 'photo:' + subject, 12);
    const image = new Uint8Array(await request.arrayBuffer());
    requireRule(
      image.length <= maxBytes &&
        image[0] === 255 &&
        image[1] === 216 &&
        image.at(-2) === 255 &&
        image.at(-1) === 217,
      hint,
    );
    const photo = crypto.randomUUID();
    const pending = db
      .prepare('INSERT INTO photo_uploads VALUES(?,?,?)')
      .bind(photo, subject, now + 3600000);
    if (env.PHOTOS) {
      await pending.run();
      await env.PHOTOS.put(photo, image);
    } else {
      await db.batch([
        db
          .prepare(
            'DELETE FROM profile_photos WHERE photo IN (SELECT photo FROM photo_uploads WHERE expires<=?)',
          )
          .bind(now),
        db.prepare('DELETE FROM photo_uploads WHERE expires<=?').bind(now),
        pending,
        db.prepare('INSERT INTO profile_photos(photo,body) VALUES(?,?)').bind(photo, image.buffer),
      ]);
    }
    return response({ photo });
  }
  if (!content.startsWith('application/json')) return response({}, 415);
  const data = await request.json<Command>().catch(() => null);
  if (!data || typeof data.type !== 'string') return response({ error: 'Missing request.' }, 400);
  const action = data.type;
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (action === 'logout') return changeSession(c, null);
  if (action === 'login') {
    await limit(c, 'recovery:' + ip, 10);
    if (!env.PICKUP_PASSWORD || data['password'] !== env.PICKUP_PASSWORD)
      return response({ error: 'Owner password not accepted.' }, 403);
    if (
      !(await persist(
        db,
        undefined,
        revision,
        crypto.randomUUID(),
        [],
        'Owner recovery',
        'Opened emergency owner session with full league access',
      ))
    )
      return stale();
    return changeSession({ ...c, revision: revision + 1 }, 0, 'admin');
  }
  if (lockdown && !owner) return blocked(c);
  const auth = ['sendCode', 'signIn', 'linkAccount'].includes(action);
  if (auth) await limit(c, 'identity:' + ip, 30);
  if (!auth && role === 'public') return blocked(c);
  if (action === 'mode') return switchMode(c, data['elevate'] === true);
  // Only a claim needs the roster. Session creation and writes still check the revision.
  const s = auth && data['purpose'] !== 'claim' ? { league: EMPTY, revision } : await load(db);
  if (revision !== s.revision || (!auth && data['revision'] !== revision)) return stale();
  const { league } = s;
  if (action === 'kiosk') {
    const night = league.nights.find((n) => !n.closed);
    if (!night || lockdown || role !== 'admin' || !can('register', 'checkIn', 'checkout'))
      return blocked(c);
    return changeSession(c, subject, 'kiosk', night.id);
  }
  const t: Transaction = {
    ...c,
    league,
    writer: crypto.randomUUID(),
    statements: [],
    saveLeague: false,
  };
  const actor =
    subject === 0
      ? 'Owner recovery'
      : role === 'public'
        ? 'Applicant'
        : (league.players.find((p) => p.id === subject)?.name ?? 'Player') +
          ' (ID ' +
          subject +
          ')' +
          (role === 'kiosk' ? ' · kiosk' : '');
  let summary: string, reply: unknown;
  const prior = new Map(league.players.map((p) => [p.id, p.photo]));
  if (auth) {
    const result = await authenticate(t, data);
    if (result instanceof Response) return result;
    summary = result.summary;
    reply = result.reply;
  } else if (action === 'viewGame') {
    const game = league.nights.flatMap((n) => n.games).find((g) => g.id === data['id']);
    requireRule(
      can('allStats') && can('lineups') && game?.published,
      'Private access not permitted.',
    );
    summary = 'Viewed private box score for game ' + game.id;
  } else if (action === 'viewStats') {
    const id = data['id'];
    requireRule(
      can('allStats') && league.players.some((p) => p.id === id),
      'Private access not permitted.',
    );
    summary = 'Viewed statistics for player ' + id;
    if (!can('lineups') || !can('history'))
      reply = { role, games: personalGames(league, Number(id)) };
  } else {
    summary = (await memberAction(t, data)) ?? (await leagueAction(t, data));
  }
  if (t.saveLeague) {
    await protectPhotos(t, prior);
    expireGrants(t);
  }
  if (
    !(await persist(
      db,
      t.saveLeague ? t.league : undefined,
      revision,
      t.writer,
      t.statements,
      actor,
      summary,
    ))
  )
    return stale();
  if (t.saveLeague) await cleanPhotos(t).catch(() => undefined);
  return response(reply ?? { role, key: t.key });
}
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  try {
    return await handle(request, env);
  } catch (e) {
    const reason =
      e instanceof Error && e.constructor === Error && !/D1_|SQLITE|fetch|R2_/i.test(e.message)
        ? e.message
        : 'Invalid request or unavailable service.';
    return response(
      { error: reason },
      reason.includes('not permitted') ? 403 : reason.startsWith('Too many') ? 429 : 400,
    );
  }
};
