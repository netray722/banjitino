import type { AccessRole, Assignment } from '../domain/organizer/access.types';
import { isAssignableRole } from '../domain/organizer/authorize';
import { DEFAULT_ROLES, PERMISSIONS, KIOSK_ACTIONS } from '../domain/organizer/access.constants';
import { requireRule } from '../domain/scorebook/box-score';
import type { League } from '../domain/pickup.types';
import { z } from 'zod';

export async function accessDigest(secret: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}
const roleCommand = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('saveRole'),
    role: z.string().optional(),
    name: z.string().trim().min(1).max(40),
    permissions: z.array(z.enum(PERMISSIONS)),
  }),
  z.object({ type: z.literal('deleteRole'), role: z.string() }),
  z.object({
    type: z.literal('assign'),
    duration: z
      .enum(['permanent', 'tonight', 'day', 'season', 'date', 'cancel'])
      .default('permanent'),
    until: z.int().optional(),
    id: z.int().positive(),
    role: z.string().optional(),
  }),
]);

export async function changeAccess(
  db: D1Database,
  raw: unknown,
  league: League,
  roles: AccessRole[],
  assignments: Assignment[],
  writer: string,
) {
  const a = roleCommand.parse(raw);
  const current = roles.find((r) => r.id === a.role);
  const builtin = DEFAULT_ROLES.find((r) => r.id === a.role);
  const statements: D1PreparedStatement[] = [];
  let summary = '';
  const guard = 'EXISTS (SELECT 1 FROM court_version WHERE writer=?)';
  if (a.type === 'saveRole' || a.type === 'deleteRole') {
    if (a.type === 'deleteRole') {
      requireRule(current && !builtin, 'Only custom roles can be deleted.');
      requireRule(
        !(await db
          .prepare(
            "SELECT 1 FROM invitations WHERE role=? AND expires>? UNION ALL SELECT 1 FROM members WHERE status='pending' AND role=? LIMIT 1",
          )
          .bind(current.id, Date.now(), current.id)
          .first()),
        'Change or revoke outstanding invitations and resolve pending claims for this role first.',
      );
      requireRule(
        !assignments.some((v) => v.role === a.role || v.temporary === a.role),
        'Reassign all players before deleting this role.',
      );
      summary = 'Deleted role ' + current.name;
      roles.splice(roles.indexOf(current), 1);
    } else {
      requireRule(a.role === undefined || current, 'Unknown role.');
      requireRule(
        !builtin ||
          ['admin', 'player'].includes(builtin.id) ||
          (builtin.id === 'kiosk' && builtin.name === a.name),
        'This default role is protected.',
      );
      requireRule(
        !roles.some((r) => r !== current && r.name.toLowerCase() === a.name.toLowerCase()),
        'Role name is already in use.',
      );
      requireRule(
        a.role !== 'kiosk' || a.permissions.every((p) => KIOSK_ACTIONS.includes(p)),
        'Kiosks can only manage attendance and registration.',
      );
      requireRule(
        !a.permissions.includes('viewRankings') || a.permissions.includes('allStats'),
        'View rankings and awards requires All individual statistics.',
      );
      const next = {
        id: current?.id ?? crypto.randomUUID(),
        name: a.name,
        permissions: [...new Set(a.permissions)],
      };
      summary =
        (current ? 'Updated role ' + current.name + ' → ' : 'Created role ') +
        a.name +
        ' (' +
        (next.permissions.join(', ') || 'read only') +
        ')';
      if (current) Object.assign(current, next);
      else roles.push(next);
    }
    statements.push(
      db
        .prepare('UPDATE court_version SET roles=? WHERE writer=?')
        .bind(JSON.stringify(roles), writer),
    );
  } else {
    const player = league.players.find((p) => p.id === a.id && !p.archived);
    const existing = assignments.find((v) => v.player === a.id);
    requireRule(existing && existing.role !== 'owner', 'Select a claimed member.');
    const duration = a.duration;
    const permanent = duration === 'permanent';
    const cancel = duration === 'cancel';
    requireRule(cancel || (current && isAssignableRole(current)), 'Choose an assignable role.');
    const now = Date.now();
    const until = duration === 'day' ? now + 86400000 : duration === 'date' ? a.until : null;
    const night = duration === 'tonight' ? league.nights.find((n) => !n.closed)?.id : null;
    const season = duration === 'season' ? league.seasons.find((s) => !s.end)?.id : null;
    requireRule(
      night !== undefined &&
        season !== undefined &&
        until !== undefined &&
        (until === null || until > now),
      'Choose an active night, current season or future date.',
    );
    statements.push(
      db
        .prepare(
          'UPDATE members SET role=?,temporary=?,until_ms=?,night=?,season=? WHERE player=? AND ' +
            guard,
        )
        .bind(
          permanent ? current!.id : existing.role,
          permanent || cancel ? null : current!.id,
          until,
          night,
          season,
          a.id,
          writer,
        ),
      db
        .prepare('DELETE FROM member_sessions WHERE player=? AND kiosk IS NOT NULL AND ' + guard)
        .bind(a.id, writer),
    );
    summary =
      'Changed role for ' +
      (player?.name ?? 'Player') +
      ' (ID ' +
      a.id +
      ') · ' +
      (current?.name ?? '') +
      ' · ' +
      duration;
  }
  return { statements, summary };
}
