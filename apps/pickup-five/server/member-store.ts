import { cardHistory } from '../domain/player-face/card-history';
import { publishedCard, readAppearance, removeExpiredEffects } from './appearance';
import type { CardProgress } from '../domain/player-face/card.types';
import { assignLegacyNumbers } from '../domain/jersey-numbers';
import type { League } from '../domain/pickup.types';
import { EMPTY } from '../domain/pickup.constants';
import type { Transaction, Context, MemberRow, ReviewRow } from './member.types';
import type {
  Membership,
  MemberSummary,
  ChangeRequest,
} from '../domain/membership/membership.types';
import { personalGames, leagueView, participation } from './member-privacy';

export async function load(db: D1Database) {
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
export async function persist(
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

export function guarded(t: Transaction, sql: string, ...values: (string | number | null)[]) {
  t.statements.push(
    t.db
      .prepare(sql + ' EXISTS(SELECT 1 FROM court_version WHERE writer=?)')
      .bind(...values, t.writer),
  );
}
export async function assignments(c: Context) {
  return (
    await c.db
      .prepare(
        "SELECT player,role,CASE WHEN until_ms<=? THEN NULL ELSE temporary END AS temporary,until_ms,night,season FROM members WHERE status!='pending'",
      )
      .bind(c.now)
      .all<MemberRow>()
  ).results;
}
export async function snapshot(c: Context, league: League) {
  const { db, role, owner, access, subject, revision, assigned, lockdown, can } = c;
  const settings = owner
    ? {
        roles: c.roles,
        assignments: await assignments(c),
        prior: (await db.prepare('SELECT * FROM prior_assignments').all<MemberRow>()).results,
      }
    : undefined;
  let membership: Membership | undefined;
  if (role !== 'kiosk') {
    const self =
      subject > 0
        ? await db
            .prepare(
              'SELECT email,google IS NOT NULL AS google,password IS NOT NULL AS password FROM members WHERE player=?',
            )
            .bind(subject)
            .first<{ email: string; google: number; password: number }>()
        : null;
    const members: MemberSummary[] = [];
    if (owner || can('invite', 'deletePlayer')) {
      const list = (
        await db
          .prepare(
            "SELECT player,status,role,CASE WHEN status='pending' THEN email END AS email FROM members",
          )
          .all<MemberRow>()
      ).results;
      const invites = (
        await db
          .prepare(
            'SELECT player,role,recipient IS NOT NULL AS bound FROM invitations WHERE expires>?',
          )
          .bind(c.now)
          .all<{ player: number; role: string; bound: number }>()
      ).results;
      const deleted = (
        await db.prepare('SELECT player FROM unclaimed_history').all<{ player: number }>()
      ).results;
      const grants = owner ? settings!.assignments : can('invite') ? await assignments(c) : [];
      for (const p of league.players) {
        const m = list.find((m) => m.player === p.id);
        // Only the owner can manage roles on linked accounts outside the active roster.
        if (p.archived && (!owner || !m || m.status === 'pending')) continue;
        const assignment = grants.find((a) => a.player === p.id);
        const invite = invites.find((i) => i.player === p.id);
        const presetRole =
          owner || can('invite') ? (m?.status === 'pending' ? m.role : invite?.role) : undefined;
        members.push({
          roleName: c.roles.find(
            (r) => r.id === (presetRole ?? assignment?.temporary ?? assignment?.role),
          )?.name,
          presetRole,
          emailBound: owner && invite ? !!invite.bound : undefined,
          temporary: !!assignment?.temporary,
          expires: assignment?.temporary
            ? assignment.night
              ? 'End of night'
              : assignment.season
                ? 'End of season'
                : assignment.until_ms
                  ? new Date(assignment.until_ms).toISOString()
                  : undefined
            : undefined,
          player: p.id,
          status: m?.status ?? (invite ? 'invited' : 'unclaimed'),
          email: owner ? m?.email : undefined,
          reclaim: deleted.some((d) => d.player === p.id),
        });
      }
    }
    const requests: ChangeRequest[] = (
      await db
        .prepare(
          "SELECT * FROM member_requests WHERE player=? OR (decision IS NULL AND (CASE json_extract(details,'$.kind') WHEN 'profile' THEN ? ELSE ? END)) ORDER BY id DESC",
        )
        .bind(subject, Number(can('profile')), Number(can('review')))
        .all<ReviewRow>()
    ).results.map((r) => ({ ...r, details: JSON.parse(r.details) }));
    const personal = subject > 0 && can('ownStats');
    membership = {
      playerRoleName: can('invite') ? c.roles.find((r) => r.id === 'player')?.name : undefined,
      ...(can('history') && can('lineups') ? participation(league, personal ? subject : -1) : {}),
      email: self?.email,
      google: !!self?.google,
      password: !!self?.password,

      recovery: subject === 0,
      members,
      requests,
      games: personal ? personalGames(league, subject) : [],
      attendance: personal
        ? league.nights.filter((n) => n.attendance.includes(subject)).map((n) => n.date)
        : [],
    };
  }
  const view = leagueView(league, c);
  if (role !== 'kiosk') {
    const history = cardHistory(league);
    const avatars = new Map(
      (
        await db
          .prepare(
            "SELECT player,appearance,status,reactions_enabled,card_nights,card_rewards FROM members WHERE status!='pending'",
          )
          .all<MemberRow>()
      ).results.map((m) => [m.player, m]),
    );
    for (const player of view.players) {
      delete player.photo;
      delete player.avatar;
      delete player.card;
      delete player.design;
      delete player.acceptsReactions;
      const season = league.seasons.at(-1);
      player.edition = { layout: season?.layout ?? 'Arena', season: season?.id };
      const row = avatars.get(player.id);
      if (row) {
        const progress = history(player.id, JSON.parse(row.card_rewards));
        const look = removeExpiredEffects(readAppearance(row.appearance), progress.season?.id);
        Object.assign(
          player,
          publishedCard(player, look, season, season && progress.grants?.[season.id]),
        );
        player.acceptsReactions = row.status === 'claimed' && !!row.reactions_enabled;
        if (
          membership &&
          player.id === subject &&
          can('ownProfile') &&
          !c.request.headers.has('X-Pickup-Preview')
        ) {
          membership.appearance = look;
          const directory = membership.directory ?? participation(league, -1).directory;
          membership.cardProgress = {
            ...progress,
            nights: Math.max(row.card_nights, directory[subject]?.nights ?? 0),
            accepting: !!row.reactions_enabled,
            feed: (
              await db
                .prepare(
                  'SELECT sender,kind,sent,total FROM card_reactions WHERE recipient=? ORDER BY sent DESC',
                )
                .bind(subject)
                .all<CardProgress['feed'][number]>()
            ).results,
          };
        }
      }
    }
  }
  return {
    role,
    owner,
    access,
    subject: role === 'kiosk' ? undefined : subject,
    revision,
    lockdown,
    settings,
    membership,
    canLock:
      role === 'admin' &&
      !lockdown &&
      can('register', 'checkIn', 'checkout') &&
      league.nights.some((n) => !n.closed),
    league: view,
  };
}
