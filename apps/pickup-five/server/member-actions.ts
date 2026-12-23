import { appearanceSchema, readAppearance } from './appearance';
import { z } from 'zod';
import { accessDigest } from './organizer-access';
import { guarded } from './member-store';
import type { Transaction, MemberRow, ReviewRow } from './member.types';
import { box, requireRule } from '../domain/scorebook/box-score';
import { apply } from '../domain/league';
import { KEYS, POSITIONS } from '../domain/pickup.constants';
import type { ChangeDetails } from '../domain/membership/membership.types';
import { personalGames, participation } from './member-privacy';
import { cardHistory } from '../domain/player-face/card-history';
import type { CardLedger } from '../domain/player-face/card.types';
import { hasAccess, MOTIONS, offers, seasonGrant, REACTIONS } from '../domain/player-face/card';
import { isAssignableRole } from '../domain/organizer/authorize';

const id = z.int().positive();
const reason = z.string().trim().min(1).max(400);
const operations = z.discriminatedUnion('type', [
  z.object({ type: z.literal('pickCosmetic'), value: z.string().max(48) }),
  z.object({ type: z.literal('pickAnimation'), season: id, value: z.enum(MOTIONS) }),
  z.object({ type: z.literal('cardReaction'), recipient: id, kind: z.enum(REACTIONS) }),
  z.object({ type: z.literal('allowReactions'), enabled: z.boolean() }),
  z.object({
    type: z.literal('invite'),
    id,
    role: z.string().optional(),
    email: z.email().max(254).optional(),
  }),
  z.object({ type: z.literal('editInviteRole'), id, role: z.string() }),
  z.object({ type: z.literal('cancelInvite'), id }),
  z.object({
    type: z.enum(['approve', 'reject', 'suspend', 'reinstate', 'transfer']),
    id,
  }),
  z.object({ type: z.enum(['deleteAccount', 'selfCheckIn']) }),
  z.object({
    type: z.literal('editSelf'),
    nickname: z.string().trim().max(40),
    positions: z.array(z.enum(POSITIONS)).max(3),
    avatar: z.never().optional(),
    appearance: appearanceSchema.optional(),
  }),
  z.object({
    type: z.literal('requestProfile'),
    name: z.string().trim().min(1).max(60),
    jersey: z.int().min(0).max(999),
  }),
  z.object({
    type: z.literal('requestStat'),
    game: id,
    stat: z.enum(KEYS),
    value: z.int().min(0).max(999),
    explanation: reason,
  }),
  z.object({ type: z.literal('reviewRequest'), id, approve: z.boolean(), reason }),
]);

function permit(ok: unknown): asserts ok {
  requireRule(ok, 'This action is not permitted for your role.');
}

export async function memberAction(t: Transaction, raw: unknown) {
  const parsed = operations.safeParse(raw);
  if (!parsed.success) return null;
  const a = parsed.data;
  const { db, league, subject, can, owner } = t;
  permit(t.role !== 'kiosk');
  const player = 'id' in a ? a.id : subject;
  const profile = league.players.find((p) => p.id === player);
  const self = league.players.find((p) => p.id === subject);
  if (a.type === 'reviewRequest') {
    const row = await db
      .prepare('SELECT * FROM member_requests WHERE id=? AND decision IS NULL')
      .bind(a.id)
      .first<ReviewRow>();
    requireRule(row, 'Request already resolved.');
    const d: ChangeDetails = JSON.parse(row.details);
    permit(row.player !== subject && can(d.kind === 'profile' ? 'profile' : 'review'));
    if (a.approve) {
      if (d.kind === 'profile') {
        const p = league.players.find((p) => p.id === row.player);
        requireRule(p, 'Unknown player.');
        apply(
          league,
          { type: 'profile', id: p.id, player: { ...p, name: d.name, jersey: d.jersey } },
          'admin',
          ['profile'],
        );
      } else {
        const game = league.nights.flatMap((n) => n.games).find((g) => g.id === d.game);
        const current = personalGames(league, row.player).find((g) => g.id === d.game);
        requireRule(
          game?.published &&
            !game.draft &&
            current &&
            (await accessDigest(JSON.stringify(current))) === d.version,
          'The record changed or has a draft. Reject and request a new correction.',
        );
        const sheet = structuredClone(game.published);
        (sheet.totals[row.player] ??= {})[d.stat] = d.value;
        apply(league, { type: 'sheet', id: d.game, sheet, publish: true }, 'admin', [
          'editStats',
          'publishStats',
        ]);
        requireRule(
          personalGames(league, row.player).find((g) => g.id === d.game)?.stats[d.stat] === d.value,
          'Check the related shooting or rebound totals.',
        );
      }
      t.saveLeague = true;
    }
    const decision = a.approve ? 'approved' : 'rejected';
    guarded(
      t,
      'UPDATE member_requests SET decision=?,reason=?,reviewer=? WHERE id=? AND ',
      decision,
      a.reason,
      subject,
      a.id,
    );
    return (
      'Request ' +
      a.id +
      ' for player ' +
      row.player +
      ' ' +
      decision +
      (d.kind === 'stat'
        ? ' · game ' + d.game + ' ' + d.stat + ' ' + (d.original ?? 'unknown') + ' → ' + d.value
        : ' · roster change')
    );
  }
  requireRule(profile, 'Choose an existing player.');
  const m = await db
    .prepare('SELECT * FROM members WHERE player=?')
    .bind(player)
    .first<MemberRow>();
  if (a.type === 'invite' || a.type === 'cancelInvite' || a.type === 'editInviteRole') {
    permit(can('invite') && !m && !profile.archived);
    const previous = await db
      .prepare('SELECT role FROM invitations WHERE player=? AND expires>?')
      .bind(player, t.now)
      .first<string>('role');
    permit(owner || !previous || previous === 'player');
    if (
      await db.prepare('SELECT player FROM unclaimed_history WHERE player=?').bind(player).first()
    )
      permit(owner);
    const previousName = t.roles.find((r) => r.id === previous)?.name;
    if (a.type === 'cancelInvite') {
      requireRule(previous, 'Invitation is no longer active.');
      guarded(t, 'DELETE FROM invitations WHERE player=? AND ', player);
      return `Revoked invitation for player ${player} · ${previousName}`;
    }
    const role = a.role ?? previous ?? 'player';
    permit(owner || role === 'player');
    const selected = t.roles.find((r) => r.id === role);
    requireRule(selected && isAssignableRole(selected), 'Choose an assignable role.');
    if (role !== 'player' && subject === 0)
      requireRule(
        await db.prepare("SELECT 1 FROM members WHERE role='owner' AND status='claimed'").first(),
        'Complete initial ownership transfer before inviting another role.',
      );
    if (a.type === 'editInviteRole') {
      permit(owner);
      requireRule(previous, 'Invitation is no longer active.');
      guarded(t, 'UPDATE invitations SET role=? WHERE player=? AND ', role, player);
      return `Changed invitation for player ${player} · ${previousName} → ${selected.name}`;
    }
    guarded(t, 'DELETE FROM invitations WHERE player=? AND ', player);
    t.key = crypto.randomUUID();
    guarded(
      t,
      'INSERT INTO invitations(player,digest,expires,recipient,role) SELECT ?,?,?,?,? WHERE ',
      player,
      await accessDigest(t.key),
      t.now + 48 * 3600000,
      a.email ? await accessDigest(a.email.toLowerCase()) : null,
      role,
    );
    return previous
      ? `Replaced invitation for player ${player} · ${previousName} → ${selected.name}`
      : `Invited player ${player} · ${selected.name}`;
  } else if (a.type === 'approve' || a.type === 'reject') {
    permit(owner && subject !== player && m?.status === 'pending' && !profile.archived);
    const preset = t.roles.find((r) => r.id === m.role);
    if (a.type === 'approve')
      requireRule(preset && isAssignableRole(preset), 'Invalid claim role.');
    guarded(
      t,
      a.type === 'approve'
        ? "UPDATE members SET status='claimed' WHERE player=? AND "
        : 'DELETE FROM members WHERE player=? AND ',
      player,
    );
    return `${a.type === 'approve' ? 'Approved' : 'Rejected'} claim for player ${player} · ${preset?.name ?? m.role}`;
  } else if (a.type === 'suspend' || a.type === 'reinstate') {
    permit(
      owner &&
        m &&
        m.role !== 'owner' &&
        m.status === (a.type === 'suspend' ? 'claimed' : 'suspended'),
    );
    guarded(
      t,
      'UPDATE members SET status=? WHERE player=? AND ',
      a.type === 'suspend' ? 'suspended' : 'claimed',
      player,
    );
    guarded(t, 'DELETE FROM member_sessions WHERE player=? AND ', player);
  } else if (a.type === 'transfer') {
    permit(owner && m?.status === 'claimed' && m.role !== 'owner');
    guarded(t, "UPDATE members SET role='player' WHERE role='owner' AND ");
    guarded(
      t,
      "UPDATE members SET role='owner',temporary=NULL,until_ms=NULL,season=NULL,night=NULL WHERE player=? AND ",
      player,
    );
    guarded(t, 'DELETE FROM member_sessions WHERE player IN (?,?,0) AND ', player, subject);
  } else {
    permit(subject > 0 && self && m?.status === 'claimed' && player === subject);
    if (a.type === 'pickCosmetic' || a.type === 'pickAnimation') {
      permit(can('ownProfile'));
      const ledger: CardLedger = JSON.parse(m.card_rewards);
      const progress = cardHistory(league)(subject, ledger);
      if (a.type === 'pickAnimation') {
        const grant = seasonGrant(progress);
        requireRule(
          grant && progress.season?.id === a.season && grant.nights >= 9 && !grant.animation,
          'Seasonal animation is unavailable.',
        );
        grant.animation = a.value;
      } else {
        requireRule(
          (progress.choices ?? 0) > 0 && offers(progress).some((r) => r[2] === a.value),
          'Choose an available reward.',
        );
        (ledger.picked ??= []).push(a.value);
      }
      guarded(
        t,
        'UPDATE members SET card_rewards=? WHERE player=? AND ',
        JSON.stringify(ledger),
        subject,
      );
      return 'Chose a card reward';
    }
    if (a.type === 'cardReaction' || a.type === 'allowReactions') {
      permit(can('ownProfile'));
      if (a.type === 'allowReactions') {
        guarded(
          t,
          'UPDATE members SET reactions_enabled=? WHERE player=? AND ',
          Number(a.enabled),
          subject,
        );
      } else {
        permit(
          a.recipient !== subject &&
            league.players.some((p) => p.id === a.recipient && !p.archived),
        );
        permit(
          await db
            .prepare(
              "SELECT 1 FROM members WHERE player=? AND status='claimed' AND reactions_enabled=1",
            )
            .bind(a.recipient)
            .first(),
        );
        const prior = await db
          .prepare('SELECT sent,total FROM card_reactions WHERE recipient=? AND sender=?')
          .bind(a.recipient, subject)
          .first<{ sent: number; total: number }>();
        requireRule(
          !prior || t.now - prior.sent >= 86400000,
          'You can react to this teammate once every 24 hours.',
        );
        guarded(
          t,
          'INSERT OR REPLACE INTO card_reactions(recipient,sender,kind,sent,total) SELECT ?,?,?,?,? WHERE ',
          a.recipient,
          subject,
          a.kind,
          t.now,
          (prior?.total ?? 0) + 1,
        );
      }
      return 'Player card updated';
    } else if (a.type === 'deleteAccount') {
      requireRule(m.role !== 'owner', 'Transfer ownership before deleting this account.');
      for (const table of [
        'members',
        'member_sessions',
        'invitations',
        'member_requests',
        'prior_assignments',
      ])
        guarded(t, 'DELETE FROM ' + table + ' WHERE player=? AND ', subject);
      guarded(t, 'DELETE FROM verification WHERE recipient=? AND ', await accessDigest(m.email));
      guarded(
        t,
        'INSERT OR IGNORE INTO photo_removals SELECT photo FROM photo_uploads WHERE actor=? AND ',
        subject,
      );
      guarded(t, 'DELETE FROM photo_uploads WHERE actor=? AND ', subject);
      guarded(t, 'INSERT OR IGNORE INTO unclaimed_history SELECT ? WHERE ', subject);
      delete self.nickname;
      delete self.photo;
      t.saveLeague = true;
    } else if (a.type === 'selfCheckIn') {
      permit(can('ownCheckIn'));
      apply(league, { type: 'checkIn', id: subject }, 'admin', ['checkIn']);
      t.saveLeague = true;
    } else if (a.type === 'editSelf') {
      permit(can('ownProfile'));
      if (a.appearance) {
        const progress = {
          ...cardHistory(league)(subject, JSON.parse(m.card_rewards)),
          nights: Math.max(
            m.card_nights,
            participation(league, -1).directory[subject]?.nights ?? 0,
          ),
        };
        requireRule(
          [a.appearance, ...(a.appearance.saved ?? [])].every((look) => hasAccess(look, progress)),
          'Unlock this cosmetic before saving.',
        );
        const character = a.appearance.character ?? readAppearance(m.appearance).character;
        guarded(
          t,
          'UPDATE members SET appearance=? WHERE player=? AND ',
          JSON.stringify({ ...a.appearance, character }),
          subject,
        );
      }
      apply(
        league,
        {
          type: 'profile',
          id: subject,
          player: {
            ...self,
            nickname: a.nickname,
            positions: a.positions,
            photo: self.photo,
          },
        },
        'admin',
        ['profile'],
      );
      t.saveLeague = true;
    } else {
      let details: ChangeDetails;
      if (a.type === 'requestStat') {
        permit(can('request') && can('ownStats') && a.stat !== 'pm');
        const game = personalGames(league, subject).find((g) => g.id === a.game);
        requireRule(game?.published, 'Select a published game you played.');
        requireRule(game.stats[a.stat] !== a.value, 'Enter a different value.');
        details = {
          kind: 'stat',
          game: a.game,
          stat: a.stat,
          value: a.value,
          original: game.stats[a.stat],
          version: await accessDigest(JSON.stringify(game)),
          explanation: a.explanation,
        };
      } else if (a.type === 'requestProfile') {
        permit(can('ownProfile'));
        details = { kind: 'profile', name: a.name, jersey: a.jersey };
      } else throw Error('Unknown operation.');
      guarded(
        t,
        'INSERT INTO member_requests(player,details) SELECT ?,? WHERE ',
        subject,
        JSON.stringify(details),
      );
    }
  }
  return a.type + ' · player ' + player;
}

// Compare published records as well as drafts. A scorekeeper may record a new game,
// but cannot rewrite their own existing line through a historical editor.
export function ownLines(t: Transaction) {
  const lines = new Map<number, string>();
  if (t.subject > 0)
    for (const night of t.league.nights)
      for (const game of night.games) {
        if (!game.published) continue;
        const line = box(game, game.published, night.free).lines[t.subject];
        lines.set(game.id, JSON.stringify(line ?? null));
      }
  return lines;
}
export function checkOwnLines(t: Transaction, before: Map<number, string>) {
  const after = ownLines(t);
  for (const [id, line] of before) {
    if (line === 'null' && !after.has(id)) continue;
    requireRule(after.get(id) === line, 'Another reviewer must correct your published statistics.');
    const n = t.league.nights.find((n) => n.games.some((g) => g.id === id));
    const game = n?.games.find((g) => g.id === id);
    if (game?.draft)
      requireRule(
        JSON.stringify(box(game, game.draft, n!.free).lines[t.subject] ?? null) === line,
        'Another reviewer must correct your published statistics.',
      );
  }
}
