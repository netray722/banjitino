import type { Env } from './pickup-env.types';
import type { AccessRole, Assignment } from '../src/app/organizer/access.types';
import { DEFAULT_ROLES, PERMISSIONS, KIOSK_ACTIONS } from '../src/app/organizer/access.constants';
import { requireRule } from '../src/app/scorebook/box-score';
import type { League } from '../src/app/pickup.types';
import { z } from 'zod';

export async function accessDigest(secret: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}
export async function organizerFor(db: D1Database, env: Env, password?: string) {
  if (!password || typeof password !== 'string') return null;
  if (password === env.PICKUP_PASSWORD) return 0;
  return db
    .prepare('SELECT player FROM organizers WHERE digest=?')
    .bind(await accessDigest(password))
    .first<number>('player');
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
    type: z.enum(['grant', 'assign', 'revoke']),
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
  let key = '',
    summary = '';
  const guard = 'EXISTS (SELECT 1 FROM court_version WHERE writer=?)';
  if (a.type === 'saveRole' || a.type === 'deleteRole') {
    if (a.type === 'deleteRole') {
      requireRule(current && !builtin, 'Only custom roles can be deleted.');
      requireRule(
        !assignments.some((v) => v.role === a.role),
        'Reassign all players before deleting this role.',
      );
      summary = 'Deleted role ' + current.name;
      roles.splice(roles.indexOf(current), 1);
    } else {
      requireRule(a.role === undefined || current, 'Unknown role.');
      requireRule(
        !builtin || (builtin.name === a.name && !['owner', 'public'].includes(builtin.id)),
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
    requireRule(player || a.type === 'revoke', 'Choose an active player.');
    requireRule(a.type === 'grant' || existing, 'No password assigned.');
    const label = (player?.name ?? 'Player') + ' (ID ' + a.id + ')';
    if (a.type !== 'assign') {
      statements.push(
        db.prepare('DELETE FROM court_sessions WHERE organizer=? AND ' + guard).bind(a.id, writer),
        db.prepare('DELETE FROM organizers WHERE player=? AND ' + guard).bind(a.id, writer),
      );
    }
    if (a.type === 'revoke') summary = 'Revoked access for ' + label;
    else {
      requireRule(
        current && !['public', 'owner', 'kiosk'].includes(current.id),
        'Choose an assignable role.',
      );
      summary =
        (a.type === 'grant' ? 'Issued password for ' : 'Changed role for ') +
        label +
        ' → ' +
        current.name;
      if (a.type === 'grant') {
        key = crypto.randomUUID();
        statements.push(
          db
            .prepare('INSERT INTO organizers(player,digest,role) SELECT ?,?,? WHERE ' + guard)
            .bind(a.id, await accessDigest(key), current.id, writer),
        );
      } else
        statements.push(
          db
            .prepare('UPDATE organizers SET role=? WHERE player=? AND ' + guard)
            .bind(current.id, a.id, writer),
        );
    }
  }
  return { statements, key, summary };
}
