import { organizerFor, setAccess } from '../../server/organizer-access';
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
  return { league, revision };
}
// Compare the revision and replace the snapshot in a single D1 transaction.
// Split on bytes so an entire season doesn't have to fit in a single SQL value.
async function persist(db: D1Database, l: League, revision: number) {
  const key = crypto.randomUUID();
  const sql = [
    db
      .prepare('UPDATE court_version SET revision=revision+1, writer=? WHERE revision=?')
      .bind(key, revision),
    db
      .prepare('DELETE FROM court_parts WHERE EXISTS(SELECT 1 FROM court_version WHERE writer=?)')
      .bind(key),
  ];
  const bytes = new TextEncoder().encode(JSON.stringify(l));
  for (let pos = 0; pos < bytes.length; pos += 96000)
    sql.push(
      db
        .prepare(
          'INSERT INTO court_parts(part,body) SELECT ?,? WHERE EXISTS(SELECT 1 FROM court_version WHERE writer=?)',
        )
        .bind(pos, bytes.slice(pos, pos + 96000).buffer, key),
    );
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
    .prepare('SELECT role,organizer FROM court_sessions WHERE token=? AND expires>?')
    .bind(token, now)
    .first<{ role: Role; organizer: number | null }>();
  let role: Role = session?.role ?? 'public';
  let organizer = session?.organizer ?? null;
  const owner = role === 'admin' && organizer === 0;
  if (request.method === 'GET') {
    if (url.searchParams.has('access')) {
      if (!owner) return response({ error: 'Owner access required.' }, 403);
      const result = await db.prepare('SELECT player FROM organizers').all<{ player: number }>();
      return response(result.results.map((r) => r.player));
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
              'Cache-Control': 'public,max-age=86400',
            },
          })
        : response({}, 404);
    }
    if (
      url.searchParams.get('role') === role &&
      url.searchParams.get('since') ===
        String(await db.prepare('SELECT revision FROM court_version').first('revision'))
    )
      return response(null);
    const s = await load(db);
    return response({
      ...s,
      role,
      owner,
      league: role === 'admin' ? s.league : publicLeague(s.league),
    });
  }
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin)
    return response({ error: 'Same-origin POST required.' }, 403);
  if (request.headers.get('content-type') === 'image/jpeg' && role === 'admin') {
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
    .json<{ type: string; password?: string; revision: number; id?: number }>()
    .catch(() => null);
  if (!data) return response({ error: 'Missing request.' }, 400);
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
      if (organizer === null) return response({ error: 'Organizer password not accepted.' }, 403);
      await db.prepare('DELETE FROM court_attempts WHERE address=?').bind(ip).run();
      role = 'admin';
    } else if (data.type === 'kiosk') {
      if (role !== 'admin') return response({ error: 'Organizer access required.' }, 403);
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
  if (
    role === 'public' ||
    (role === 'kiosk' && !['register', 'checkIn', 'checkout'].includes(data.type))
  )
    return response({ error: 'Organizer access required.' }, 403);
  const { league, revision } = await load(db);
  const stale = () =>
    response({ error: 'Another device made a change. Review the updated court and retry.' }, 409);
  if (data.revision !== revision) return stale();
  if (data.type === 'grant' || data.type === 'revoke') {
    if (!owner) return response({ error: 'Owner access required.' }, 403);
    if (
      !data.id ||
      !Number.isSafeInteger(data.id) ||
      (data.type === 'grant' && !league.players.some((p) => p.id === data.id))
    )
      return response({ error: 'Choose a valid player.' }, 400);
    return response({ key: await setAccess(db, data.id, data.type === 'grant') });
  }
  if (data.type === 'restore' && !owner)
    return response({ error: 'Only the owner can restore backups.' }, 403);
  let updated: League;
  try {
    updated = apply(league, data, role);
  } catch (e) {
    return response(
      {
        error:
          e instanceof Error && e.constructor === Error ? e.message : 'Invalid basketball record.',
      },
      400,
    );
  }
  if (!(await persist(db, updated, revision))) return stale();
  return response({
    owner,
    league: role === 'admin' ? updated : publicLeague(updated),
    role,
    revision: revision + 1,
  });
};
