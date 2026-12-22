import { persist } from './member-store';
import { DEFAULT_ROLES, KIOSK_ACTIONS } from '../src/app/organizer/access.constants';
import type { AccessRole } from '../src/app/organizer/access.types';
import type { Env } from './pickup-env.types';
import type { Context, SessionRow } from './member.types';
import { accessDigest } from './organizer-access';
import { requireRule } from '../src/app/scorebook/box-score';

export function response(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (cookie) headers.set('Set-Cookie', cookie);
  return Response.json(data, { status, headers });
}
export async function context(env: Env, db: D1Database, request: Request): Promise<Context> {
  const token = await accessDigest(
    request.headers.get('cookie')?.match(/(?:^|;\s*)pf_session=([a-f0-9-]+)/)?.[1] ?? '',
  );
  const now = Date.now();
  const s = await db
    .prepare(
      `SELECT v.revision,v.roles,v.lockdown,s.player,s.elevated,s.kiosk,
 m.status,m.role,m.temporary,m.until_ms,m.night,m.season FROM court_version v
 LEFT JOIN member_sessions s ON s.token=? AND s.expires>?
 LEFT JOIN members m ON s.player=m.player`,
    )
    .bind(token, now)
    .first<SessionRow>();
  requireRule(s, 'Missing court version.');
  const roles: AccessRole[] = s.roles ? JSON.parse(s.roles) : structuredClone(DEFAULT_ROLES);
  const override = s.temporary && (!s.until_ms || s.until_ms > now);
  const subject = s.player ?? -1;
  const grant =
    subject === 0 ? 'owner' : s.status === 'claimed' ? (override ? s.temporary : s.role) : null;
  const assigned = roles.find((r) => r.id === grant);
  const personal = ['ownStats', 'ownProfile', 'ownCheckIn', 'request', 'court', 'history'];
  const eligible =
    assigned &&
    (assigned.id !== 'player' || assigned.permissions.some((k) => !personal.includes(k)));
  const elevated = eligible && (s.elevated ?? 0) > now;
  const role = !assigned ? 'public' : s.kiosk != null ? 'kiosk' : elevated ? 'admin' : 'player';
  const owner = role === 'admin' && assigned?.id === 'owner';
  const access = role === 'admin' ? assigned! : roles.find((r) => r.id === role)!;
  if (role === 'player')
    access.permissions = access.permissions.filter((k) => personal.includes(k));
  if (role === 'kiosk')
    access.permissions = access.permissions.filter(
      (p) => KIOSK_ACTIONS.includes(p) && assigned!.permissions.includes(p),
    );
  return {
    db,
    env,
    request,
    token,
    now,
    revision: s.revision,
    lockdown: s.lockdown !== 0,
    roles,
    role,
    subject,
    owner,
    access,
    assigned,
    eligible: !!eligible,
    can: (...keys) => keys.some((k) => access.permissions.includes(k)),
  };
}
export async function changeSession(
  ctx: Context,
  player: number | null,
  mode: 'player' | 'admin' | 'kiosk' = 'player',
  night?: number,
) {
  const { db, now, request, token, revision } = ctx;
  const raw = player === null ? '' : crypto.randomUUID();
  const seconds = !raw ? 0 : mode === 'kiosk' || player === 0 ? 43200 : 90 * 86400;
  const statements = [
    db.prepare('DELETE FROM member_sessions WHERE token=? OR expires<=?').bind(token, now),
  ];
  if (player !== null)
    statements.push(
      db
        .prepare(
          `INSERT INTO member_sessions(token,player,expires,elevated,kiosk)
 SELECT ?,?,?,?,? FROM court_version WHERE revision=?`,
        )
        .bind(
          await accessDigest(raw),
          player,
          now + seconds * 1000,
          mode === 'admin' ? now + 43200000 : 0,
          night ?? null,
          revision,
        ),
    );
  const result = await db.batch(statements);
  if (raw && !result[1].meta.changes)
    return response({ error: 'The league changed. Please retry.' }, 409);
  return response(
    { role: raw ? mode : 'public' },
    200,
    'pf_session=' +
      raw +
      '; HttpOnly; Path=/api/pickup; SameSite=Strict; Max-Age=' +
      seconds +
      (new URL(request.url).protocol === 'https:' ? '; Secure' : ''),
  );
}
export async function switchMode(ctx: Context, elevate: boolean) {
  requireRule(
    ctx.subject > 0 && ctx.role !== 'kiosk' && ctx.eligible && !ctx.lockdown,
    'Mode not permitted.',
  );
  const key = crypto.randomUUID();
  const statements = [
    ctx.db
      .prepare(
        'UPDATE member_sessions SET elevated=? WHERE token=? AND EXISTS(SELECT 1 FROM court_version WHERE writer=?)',
      )
      .bind(elevate ? ctx.now + 43200000 : 0, ctx.token, key),
  ];
  const summary = elevate
    ? 'Entered ' +
      ctx.assigned!.name +
      ' mode' +
      (ctx.assigned!.permissions.includes('allStats')
        ? ' · access to private player statistics'
        : '')
    : 'Returned to Player mode';
  if (
    !(await persist(
      ctx.db,
      undefined,
      ctx.revision,
      key,
      statements,
      'Player ' + ctx.subject,
      summary,
    ))
  )
    return response({ error: 'Refresh and retry.' }, 409);
  return response({ role: elevate ? 'admin' : 'player' });
}
