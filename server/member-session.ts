import { DEFAULT_ROLES, KIOSK_ACTIONS, PERMISSIONS } from '../src/app/organizer/access.constants';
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
  for (const r of roles) {
    if (r.id === 'owner') r.permissions = [...PERMISSIONS];
    r.permissions = r.permissions.filter((k) => String(k) !== 'approve');
  }
  const preview = request.headers.get('X-Pickup-Preview') === 'player';
  const personal = DEFAULT_ROLES.find((r) => r.id === 'player')!.permissions;
  const playerOnly =
    assigned?.id === 'player' && assigned.permissions.every((p) => personal.includes(p));
  const role = !assigned
    ? 'public'
    : s.kiosk != null
      ? 'kiosk'
      : playerOnly
        ? 'player'
        : (s.elevated ?? 0) > now
          ? 'admin'
          : 'public';
  const owner = role === 'admin' && assigned?.id === 'owner';
  const access = role === 'admin' ? assigned! : roles.find((r) => r.id === role)!;
  if (role === 'kiosk')
    access.permissions = access.permissions.filter(
      (p) => KIOSK_ACTIONS.includes(p) && assigned!.permissions.includes(p),
    );
  if (preview) {
    requireRule(owner && subject > 0, 'Only a linked owner can preview Player.');
    const player = roles.find((r) => r.id === 'player')!;
    return {
      db,
      env,
      request,
      token,
      now,
      revision: s.revision,
      lockdown: s.lockdown !== 0,
      roles,
      subject,
      owner: false,
      access: player,
      assigned: player,
      role: player.permissions.every((p) => personal.includes(p)) ? 'player' : 'admin',
      can: (...keys) => keys.some((k) => player.permissions.includes(k)),
    };
  }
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
  const seconds = !raw ? 0 : mode !== 'player' || player === 0 ? 43200 : 90 * 86400;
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
          now + 43200000,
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
