import type { Env } from './pickup-env.types';
export async function accessDigest(secret: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}
export async function organizerFor(db: D1Database, env: Env, password?: string) {
  if (!password) return null;
  if (password === env.PICKUP_PASSWORD) return 0;
  return db
    .prepare('SELECT player FROM organizers WHERE digest=?')
    .bind(await accessDigest(password))
    .first<number>('player');
}
export async function setAccess(db: D1Database, player: number, grant: boolean) {
  const key = grant ? crypto.randomUUID() : '';
  const statements = [
    db.prepare('DELETE FROM court_sessions WHERE organizer=?').bind(player),
    db.prepare('DELETE FROM organizers WHERE player=?').bind(player),
  ];
  if (grant)
    statements.push(
      db.prepare('INSERT INTO organizers VALUES(?,?)').bind(player, await accessDigest(key)),
    );
  await db.batch(statements);
  return key;
}
