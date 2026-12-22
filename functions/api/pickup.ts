import { describeChange, historyTarget } from '../../server/activity';
import { assignLegacyNumbers } from '../../src/app/jersey-numbers';
import { DEFAULT_ROLES } from '../../src/app/organizer/access.constants';
import type { AccessRole, Assignment } from '../../src/app/organizer/access.types';
import { organizerFor, changeAccess } from '../../server/organizer-access';
import type { Env } from '../../server/pickup-env.types';
import type { League, Role } from '../../src/app/pickup.types';
import { EMPTY } from '../../src/app/pickup.constants';
import { apply, publicLeague } from '../../src/app/league';

function response(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (cookie) headers.set('Set-Cookie', cookie);
  return Response.json(data, { status, headers });
}
async function load(db: D1Database) {
  const [meta, parts] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT revision FROM court_version'),
    db.prepare('SELECT body FROM court_parts ORDER BY part'),
  ]);
  const revision = Number(meta.results[0]['revision']);
  const decoder = new TextDecoder();
  const json =
    parts.results
      .map((row) => decoder.decode(new Uint8Array(row['body'] as number[]), { stream: true }))
      .join('') + decoder.decode();
  const league: League = json ? JSON.parse(json) : structuredClone(EMPTY);
  assignLegacyNumbers(league.players);
  return { league, revision };
}
// Compare the revision and replace the snapshot in a single D1 transaction.
// Split on bytes so an entire season doesn't have to fit in a single SQL value.
async function persist(
  db: D1Database,
  l: League | undefined,
  revision: number,
  key: string,
  changes: D1PreparedStatement[],
  actor: string,
  summary: string,
) {
  const sql = [
    db
      .prepare('UPDATE court_version SET revision=revision+1, writer=? WHERE revision=?')
      .bind(key, revision),
    ...changes,
    db
      .prepare(
        'INSERT INTO court_activity(id,actor,summary,time) SELECT revision,?,?,? FROM court_version WHERE writer=?',
      )
      .bind(actor, summary, Date.now(), key),
  ];
  if (l) {
    sql.push(
      db
        .prepare('DELETE FROM court_parts WHERE EXISTS(SELECT 1 FROM court_version WHERE writer=?)')
        .bind(key),
    );
    const bytes = new TextEncoder().encode(JSON.stringify(l));
    for (let pos = 0; pos < bytes.length; pos += 96000)
      sql.push(
        db
          .prepare(
            'INSERT INTO court_parts(part,body) SELECT ?,? WHERE EXISTS(SELECT 1 FROM court_version WHERE writer=?)',
          )
          .bind(pos, bytes.slice(pos, pos + 96000).buffer, key),
      );
  }
  const result = await db.batch(sql);
  return result[0].meta.changes === 1;
}
export const onRequest: PagesFunction<Env> = async ({ env, request }) => {
  const db = env.PICKUP,
    url = new URL(request.url);
  if (!db) return response({ error: 'The Pickup Five database is not connected.' }, 503);
  const token =
    request.headers.get('cookie')?.match(/(?:^|;\s*)pf_session=([a-f0-9-]+)/)?.[1] ?? '';
  const now = Date.now();
  const session = await db
    .prepare(
      `SELECT v.revision,v.roles,v.lockdown,s.role,s.organizer,o.role AS assigned
      FROM court_version v LEFT JOIN court_sessions s ON s.token=? AND s.expires>?
      LEFT JOIN organizers o ON o.player=s.organizer`,
    )
    .bind(token, now)
    .first<{
      revision: number;
      lockdown: number;
      roles: string | null;
      role: Role | null;
      organizer: number | null;
      assigned: string | null;
    }>();
  if (!session) return response({ error: 'Missing court version.' }, 503);
  const roles: AccessRole[] = session.roles
    ? JSON.parse(session.roles)
    : structuredClone(DEFAULT_ROLES);
  // Roles saved before history management lack this permission even on the immutable owner.
  if (!roles.find((r) => r.id === 'owner')?.permissions.includes('manageHistory')) {
    for (const r of roles)
      if (r.id === 'owner' || r.id === 'admin') r.permissions.push('manageHistory');
  }
  let organizer = session.organizer;
  const assigned = roles.find((r) => r.id === (organizer === 0 ? 'owner' : session.assigned));
  let role: Role = assigned && session.role ? session.role : 'public';
  const owner = role === 'admin' && organizer === 0;
  let lockdown = session.lockdown !== 0;
  const restricted = lockdown && !owner;
  const denyAccess = () => response({ lockdown: true, error: 'Owner access required.' }, 403);
  if (restricted && request.method !== 'POST') return denyAccess();
  const access = role === 'admin' ? assigned! : roles.find((r) => r.id === role)!;
  const kiosk = roles.find((r) => r.id === 'kiosk')!;
  if (role === 'kiosk')
    access.permissions = access.permissions.filter((p) => assigned!.permissions.includes(p));
  const canLock = role === 'admin' && kiosk.permissions.some((k) => access.permissions.includes(k));
  const subject = role === 'public' ? undefined : organizer;
  const assignments = async () =>
    (await db.prepare('SELECT player,role FROM organizers ORDER BY player').all<Assignment>())
      .results;
  const snapshot = async (league: League, revision: number) => ({
    role,
    owner,
    lockdown,
    access,
    subject,
    revision,
    canLock: !lockdown && canLock,
    settings: owner ? { roles, assignments: await assignments() } : undefined,
    league: owner ? league : publicLeague(league, access.permissions),
  });
  if (request.method === 'GET') {
    if (url.searchParams.has('activity')) {
      if (!owner) return response({ error: 'Owner access required.' }, 403);
      const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER);
      return response(
        (
          await db
            .prepare('SELECT * FROM court_activity WHERE id<? ORDER BY id DESC LIMIT 50')
            .bind(before)
            .all()
        ).results,
      );
    }
    const photo = url.searchParams.get('photo');
    if (photo) {
      if (!/^[a-f0-9-]{36}$/.test(photo)) return response({}, 404);
      const image = await env.PHOTOS?.get(photo);
      return image
        ? new Response(image.body, {
            headers: {
              'Content-Type': 'image/jpeg',
              'X-Content-Type-Options': 'nosniff',
              'Cache-Control': 'private, no-store',
            },
          })
        : response({}, 404);
    }
    if (url.searchParams.has('backup')) {
      if (!access.permissions.includes('export'))
        return response({ error: 'Export access required.' }, 403);
      const s = await load(db);
      if (s.revision !== session.revision) return response({ error: 'Refresh and retry.' }, 409);
      return response(s.league);
    }
    if (
      url.searchParams.get('role') === role &&
      (url.searchParams.get('subject') || '') === String(subject ?? '') &&
      url.searchParams.get('since') === String(session.revision)
    )
      return response(null);
    const s = await load(db);
    if (s.revision !== session.revision) return response({ error: 'Refresh and retry.' }, 409);
    return response(await snapshot(s.league, s.revision));
  }
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin)
    return response({ error: 'Same-origin POST required.' }, 403);
  if (restricted && !request.headers.get('content-type')?.startsWith('application/json'))
    return denyAccess();
  if (
    request.headers.get('content-type') === 'image/jpeg' &&
    access.permissions.includes('profile')
  ) {
    if (!env.PHOTOS) return response({ error: 'Photo storage is not configured.' }, 503);
    const image = await request.arrayBuffer();
    if (image.byteLength > 500000 || new Uint8Array(image)[0] !== 255)
      return response({ error: 'Use a JPEG under 500 KB.' }, 400);
    const photo = crypto.randomUUID();
    await env.PHOTOS.put(photo, image);
    return response({ photo });
  }
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return response({}, 415);
  const data = await request
    .json<{
      type: string;
      password?: string;
      revision: number;
      id?: number;
      duplicate?: number;
      enabled?: boolean;
    }>()
    .catch(() => null);
  if (!data) return response({ error: 'Missing request.' }, 400);
  if (restricted && data.type !== 'login' && data.type !== 'logout') return denyAccess();
  if (['login', 'kiosk', 'logout'].includes(data.type)) {
    if (data.type === 'login') {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
      await db.prepare('DELETE FROM court_attempts WHERE expires<=?').bind(now).run();
      const count = await db
        .prepare(
          'INSERT INTO court_attempts VALUES(?,1,?) ON CONFLICT(address) DO UPDATE SET attempts=attempts+1 RETURNING attempts',
        )
        .bind(ip, now + 300000)
        .first<number>('attempts');
      if ((count ?? 0) > 10) return response({ error: 'Try again in five minutes.' }, 429);
      organizer = await organizerFor(db, env, data.password);
      if (organizer === null || (lockdown && organizer !== 0))
        return response({ error: 'Password not accepted.' }, 403);
      await db.prepare('DELETE FROM court_attempts WHERE address=?').bind(ip).run();
      role = 'admin';
    } else if (data.type === 'kiosk') {
      if (lockdown) return denyAccess();
      if (!canLock) return response({ error: 'Organizer access required.' }, 403);
      role = 'kiosk';
    } else role = 'public';
    const next = role === 'public' ? '' : crypto.randomUUID();
    await db
      .prepare('DELETE FROM court_sessions WHERE token=? OR expires<=?')
      .bind(token, now)
      .run();
    if (next)
      await db
        .prepare('INSERT INTO court_sessions VALUES(?,?,?,?)')
        .bind(next, role, now + 43200000, organizer)
        .run();
    return response(
      { role },
      200,
      'pf_session=' +
        next +
        '; HttpOnly; Path=/api/pickup; SameSite=Strict; Max-Age=' +
        (next ? 43200 : 0) +
        (url.protocol === 'https:' ? '; Secure' : ''),
    );
  }
  if (role === 'public') return response({ error: 'Sign in first.' }, 403);
  if (data.type === 'setLockdown' && !owner)
    return response({ error: 'Owner access required.' }, 403);
  const { league, revision } = await load(db);
  const stale = () =>
    response({ error: 'Another device made a change. Review the updated court and retry.' }, 409);
  if (data.revision !== revision || session.revision !== revision) return stale();
  const managing = ['grant', 'assign', 'revoke', 'saveRole', 'deleteRole'].includes(data.type);
  if ((managing || data.type === 'restore' || data.type === 'purgeHistory') && !owner)
    return response({ error: 'Owner access required.' }, 403);
  const key = crypto.randomUUID();
  const actor =
    (organizer === 0
      ? 'Owner'
      : (league.players.find((p) => p.id === organizer)?.name ?? 'Player') +
        ' (ID ' +
        organizer +
        ')') + (role === 'kiosk' ? ' · kiosk' : '');
  try {
    if (data.type === 'setLockdown') {
      if (typeof data.enabled !== 'boolean')
        return response({ error: 'Choose whether to enable lockdown.' }, 400);
      const change = db
        .prepare('UPDATE court_version SET lockdown=? WHERE writer=?')
        .bind(Number(data.enabled), key);
      const summary = data.enabled ? 'Enabled lockdown' : 'Disabled lockdown';
      if (!(await persist(db, undefined, revision, key, [change], actor, summary))) return stale();
      lockdown = data.enabled;
      return response(await snapshot(league, revision + 1));
    }
    if (managing) {
      const change = await changeAccess(db, data, league, roles, await assignments(), key);
      if (!(await persist(db, undefined, revision, key, change.statements, actor, change.summary)))
        return stale();
      return response({ ...(await snapshot(league, revision + 1)), key: change.key });
    }
    if (
      (data.type === 'deletePlayer' || data.type === 'merge') &&
      !access.permissions.includes(data.type)
    )
      return response({ error: 'This action is not permitted for your role.' }, 403);
    const removed =
      data.type === 'deletePlayer' ? data.id : data.type === 'merge' ? data.duplicate : undefined;
    const target = league.players.find((p) => p.id === removed);
    if (removed && (await assignments()).some((a) => a.player === removed))
      return response({ error: 'Ask the owner to revoke this player’s access first.' }, 400);
    const nightId = league.nights.find((n) => !n.closed)?.id;
    const previous = [
      'editSeason',
      'editNight',
      'editGame',
      'removeHistory',
      'restoreHistory',
      'purgeHistory',
    ].includes(data.type)
      ? historyTarget(league, Number(data.id))
      : undefined;
    const updated = apply(league, data, role, access.permissions, owner);
    if (data.type === 'restore') {
      const grants = await assignments();
      if (
        grants.some(
          (g) =>
            !updated.players.some(
              (p) =>
                p.id === g.player &&
                !p.archived &&
                p.name === league.players.find((old) => old.id === g.player)?.name,
            ),
        )
      )
        return response(
          { error: 'Revoke access for missing or changed players before restoring.' },
          400,
        );
    }
    const summary =
      data.type === 'deletePlayer' && target
        ? (target.archived ? 'Archived ' : 'Deleted ') + target.name + ' (ID ' + target.id + ')'
        : describeChange(updated, { ...data, nightId, previous });
    if (!(await persist(db, updated, revision, key, [], actor, summary))) return stale();
    return response(await snapshot(updated, revision + 1));
  } catch (e) {
    const message =
      e instanceof Error && e.constructor === Error ? e.message : 'Invalid basketball record.';
    return response({ error: message }, message.includes('not permitted') ? 403 : 400);
  }
};
