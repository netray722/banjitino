import { apply } from '../domain/league';
import { advancedMinimums } from '../domain/league-schema';
import { captureComposition } from './game-composition';
import { forgetPlaystyle } from '../domain/advanced/composition';
import { requireRule } from '../domain/scorebook/box-score';
import type { Command, League } from '../domain/pickup.types';
import { describeChange, historyTarget } from './activity';
import { assignments, guarded } from './member-store';
import { changeAccess } from './organizer-access';
import { checkOwnLines, ownLines } from './member-actions';
import type { Transaction } from './member.types';

export async function leagueAction(t: Transaction, data: Command) {
  const { db, league, writer, owner, can, subject } = t;
  if (data.type === 'advancedMinimums') {
    requireRule(owner, 'Private access not permitted.');
    league.advancedMinimums = advancedMinimums.parse(data['limits']);
    t.saveLeague = true;
    return 'Updated Advanced Stats ranking minimums';
  }
  if (data.type === 'setLockdown') {
    requireRule(owner && typeof data['enabled'] === 'boolean', 'Owner access required.');
    t.statements.push(
      db
        .prepare('UPDATE court_version SET lockdown=? WHERE writer=?')
        .bind(Number(data['enabled']), writer),
    );
    if (data['enabled']) guarded(t, 'DELETE FROM member_sessions WHERE token<>? AND ', t.token);
    return data['enabled'] ? 'Enabled lockdown' : 'Disabled lockdown';
  }
  if (['assign', 'saveRole', 'deleteRole'].includes(data.type)) {
    requireRule(owner, 'Owner access required.');
    const change = await changeAccess(db, data, league, t.roles, await assignments(t), writer);
    t.statements.push(...change.statements);
    return change.summary;
  }
  if (data.type === 'minimums' && data['mvpMinimums'] !== undefined)
    requireRule(owner, 'Only the owner can change MVP eligibility.');
  if (data.type === 'restore' || data.type === 'purgeHistory')
    requireRule(owner, 'Owner access required.');
  const target = league.players.find(
    (p) => p.id === (data.type === 'merge' ? data['duplicate'] : data['id']),
  );
  if ((data.type === 'deletePlayer' || data.type === 'merge') && target) {
    const id = target.id;
    requireRule(
      !(await db
        .prepare("SELECT player FROM members WHERE player=? AND status='pending'")
        .bind(id)
        .first()),
      'Resolve this claim first.',
    );
    const linked = await db.prepare('SELECT player FROM members WHERE player=?').bind(id).first();
    if (linked) {
      requireRule(data.type !== 'merge', 'Resolve existing membership before merging.');
      requireRule(can('deletePlayer') && !target.archived, 'This action is not permitted.');
      const active = league.nights.find((n) => !n.closed);
      requireRule(
        !active?.active && !active?.spots.some((s) => s.id === id),
        'Finish play and check out first.',
      );
      target.archived = true;
      t.saveLeague = true;
      return 'Archived player ' + id;
    }
    if (!owner)
      requireRule(
        !(await db
          .prepare(
            "SELECT 1 FROM invitations WHERE player=? AND expires>? AND (role!='player' OR player IN (SELECT player FROM unclaimed_history))",
          )
          .bind(id, t.now)
          .first()),
        'Removing a player with an owner-managed invitation is not permitted.',
      );
    guarded(t, 'DELETE FROM invitations WHERE player=? AND ', id);
  }
  if (
    (data.type === 'result' || (data.type === 'sheet' && data['useRecorded'])) &&
    !can('manageHistory') &&
    league.nights.some((n) => n.closed && n.games.some((g) => g.id === data['id']))
  )
    throw Error('Historical result changes are not permitted.');
  if (
    (data.type === 'profile' || data.type === 'register') &&
    !can('ratings') &&
    data['player'] &&
    typeof data['player'] === 'object'
  )
    data['player'] = {
      ...data['player'],
      rating: data.type === 'profile' ? target?.rating : undefined,
    };
  if (data.type === 'profile' && subject === data['id'])
    throw Error('Request a change from your profile.');
  if (data.type === 'start' && data['mode'] === 'Advanced')
    requireRule(can('recordStats'), 'Advanced scoring is not permitted.');
  const nightId = league.nights.find((n) => !n.closed)?.id;
  const previous = [
    'editSeason',
    'editNight',
    'editGame',
    'removeHistory',
    'restoreHistory',
    'purgeHistory',
  ].includes(data.type)
    ? historyTarget(league, Number(data['id']))
    : undefined;
  const checkStats = [
    'sheet',
    'result',
    'editGame',
    'editNight',
    'editSeason',
    'restoreHistory',
  ].includes(data.type);
  const before = checkStats ? ownLines(t) : undefined;
  if (data.type === 'sheet' && data['publish']) {
    const sheet = data['sheet'] as { complete?: boolean };
    requireRule(sheet?.complete === true, 'Publish a complete box score or save a draft.');
  }
  const updated = apply(league, data, t.role, t.access.permissions, owner);
  if (data.type === 'finish') {
    const game = updated.nights.find((n) => n.id === nightId)?.games.at(-1);
    if (game) await captureComposition(db, updated, game);
  }
  if (data.type === 'restore') {
    const accounts = await db
      .prepare("SELECT player FROM members WHERE status!='pending'")
      .all<{ player: number }>();
    for (const a of accounts.results) {
      const original = league.players.find((p) => p.id === a.player);
      const next = updated.players.find((p) => p.id === a.player);
      requireRule(
        original && next && original.name === next.name,
        'This backup conflicts with an existing membership.',
      );
    }
    const deleted = await db
      .prepare('SELECT player FROM unclaimed_history')
      .all<{ player: number }>();
    for (const { player } of deleted.results) {
      forgetPlaystyle(updated, player);
      const p = updated.players.find((p) => p.id === player);
      if (p) {
        const current = league.players.find((old) => old.id === player);
        p.nickname = current?.nickname;
        p.photo = current?.photo;
      }
    }
    for (const p of updated.players)
      if (p.photo !== league.players.find((old) => old.id === p.id)?.photo) delete p.photo;
    updated.serial = Math.max(updated.serial, league.serial);
    guarded(t, 'DELETE FROM invitations WHERE ');
    guarded(t, "DELETE FROM members WHERE status='pending' AND ");
    guarded(t, 'DELETE FROM member_requests WHERE decision IS NULL AND ');
  }
  t.league = updated;
  if (before) checkOwnLines(t, before);
  t.saveLeague = true;
  return data.type === 'deletePlayer' && target
    ? (target.archived ? 'Archived ' : 'Deleted ') + target.name + ' (ID ' + target.id + ')'
    : describeChange(updated, { ...data, nightId, previous });
}
export async function protectPhotos(t: Transaction, prior: Map<number, string | undefined>) {
  for (const p of t.league.players) {
    if (!p.photo || prior.get(p.id) === p.photo) continue;
    if (
      !(await t.db
        .prepare('SELECT photo FROM photo_uploads WHERE photo=? AND actor=? AND expires>?')
        .bind(p.photo, t.subject, t.now)
        .first())
    )
      throw Error('Upload the photo again.');
    guarded(t, 'DELETE FROM photo_uploads WHERE photo=? AND ', p.photo);
  }
  for (const old of prior.values()) {
    if (old && !t.league.players.some((p) => p.photo === old))
      guarded(t, 'INSERT OR IGNORE INTO photo_removals SELECT ? WHERE ', old);
  }
  // Remove D1 bytes in the same guarded transaction as replacement or account deletion.
  guarded(t, 'DELETE FROM profile_photos WHERE photo IN (SELECT photo FROM photo_removals) AND ');
  if (!t.env.PHOTOS) guarded(t, 'DELETE FROM photo_removals WHERE ');
}
export async function cleanPhotos(t: Transaction) {
  if (!t.env.PHOTOS) return;
  const pending = await t.db
    .prepare(
      'SELECT photo FROM photo_removals UNION SELECT photo FROM photo_uploads WHERE expires<=? LIMIT 20',
    )
    .bind(t.now)
    .all<{ photo: string }>();
  for (const { photo } of pending.results) {
    await t.env.PHOTOS.delete(photo);
    await t.db.batch(
      ['photo_removals', 'photo_uploads'].map((table) =>
        t.db.prepare('DELETE FROM ' + table + ' WHERE photo=?').bind(photo),
      ),
    );
  }
}
export function expireGrants(t: Transaction) {
  const night = t.league.nights.find((n) => !n.closed)?.id ?? -1;
  const season = t.league.seasons.find((s) => !s.end)?.id ?? -1;
  guarded(t, 'DELETE FROM member_sessions WHERE kiosk IS NOT NULL AND kiosk<>? AND ', night);
  guarded(
    t,
    `UPDATE members SET temporary=NULL,until_ms=NULL,night=NULL,season=NULL
 WHERE (night<>? OR season<>? OR until_ms<=?) AND `,
    night,
    season,
    t.now,
  );
}
