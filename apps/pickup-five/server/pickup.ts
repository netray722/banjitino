import { publishedCard, readAppearance, removeExpiredEffects } from './appearance';
import { cardHistory } from '../domain/player-face/card-history';
import type { CardLedger } from '../domain/player-face/card.types';
import { playerStatistics } from './player-statistics';
import type { Env } from './pickup-env.types';
import type { Context, Transaction } from './member.types';
import { context, response, changeSession } from './member-session';
import { authenticate, invitation, limit, startMemberSession } from './member-auth';
import { load, persist, snapshot, guarded } from './member-store';
import { memberAction } from './member-actions';
import { leagueAction, protectPhotos, cleanPhotos, expireGrants } from './league-actions';
import { leagueView, personalGames, participation } from './member-privacy';
import { requireRule } from '../domain/scorebook/box-score';
import type { Command } from '../domain/pickup.types';
import { EMPTY } from '../domain/pickup.constants';

function stale() {
  return response(
    { error: 'Another device made a change. Review the updated court and retry.' },
    409,
  );
}
function blocked(c: Context) {
  return response(
    { lockdown: c.lockdown, error: c.lockdown ? 'Owner access required.' : 'Sign in first.' },
    403,
  );
}
async function get(c: Context, url: URL) {
  const { db, request, env, role, owner, subject, revision, can } = c;
  const params = url.searchParams;
  if (params.has('auth')) {
    const value = params.get('invite');
    const invite = !c.lockdown && value ? await invitation(c, value) : null;
    const player = invite
      ? (await load(db)).league.players.find((p) => p.id === invite.player && !p.archived)
      : null;
    return response({
      lockdown: c.lockdown,
      googleClient: env.GOOGLE_CLIENT_ID,
      player: player ? player.name + ' #' + player.jersey : undefined,
      roleName: player ? invite?.role.name : undefined,
      invalid: !!value && !player,
    });
  }
  if (c.lockdown && !owner) return blocked(c);
  if (role === 'public') return blocked(c);
  if (params.has('activity')) {
    if (!owner) return blocked(c);
    const before = Number(params.get('before') || Number.MAX_SAFE_INTEGER);
    return response(
      (
        await db
          .prepare('SELECT * FROM court_activity WHERE id<? ORDER BY id DESC LIMIT 50')
          .bind(before)
          .all()
      ).results,
    );
  }
  const photo = params.get('photo');
  const backup = params.has('backup');
  const permissionsKey = c.assigned!.id;
  if (
    !photo &&
    !backup &&
    params.get('role') === role &&
    (params.get('subject') || '') === (role === 'kiosk' ? '' : String(subject)) &&
    params.get('permissions') === permissionsKey &&
    params.get('since') === String(revision)
  )
    return response(null);
  const s = await load(db);
  if (s.revision !== revision) return stale();
  if (photo) return response({}, 404);
  if (backup) {
    if (!can('export')) return blocked(c);
    if (
      !(await persist(
        db,
        undefined,
        revision,
        crypto.randomUUID(),
        [],
        'Player ' + subject,
        owner ? 'Downloaded owner backup' : 'Exported permitted league data',
      ))
    )
      return stale();
    return response(leagueView(s.league, c));
  }
  return response({ ...(await snapshot(c, s.league)), permissionsKey });
}
async function handle(request: Request, env: Env) {
  const db = env.PICKUP;
  if (!db) return response({ error: 'The Pickup Five database is not connected.' }, 503);
  const c = await context(env, db, request);
  const preview = request.headers.get('X-Pickup-Preview') === 'player';
  const { role, subject, lockdown, owner, now, can, revision } = c;
  const url = new URL(request.url);
  if (preview && (lockdown || url.searchParams.has('backup') || url.searchParams.has('activity')))
    return blocked(c);
  if (request.method === 'GET') return get(c, url);
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin)
    return response({ error: 'Same-origin POST required.' }, 403);
  const content = request.headers.get('content-type') ?? '';
  if (!content.startsWith('application/json')) return response({}, 415);
  const data = await request.json<Command>().catch(() => null);
  if (!data || typeof data.type !== 'string') return response({ error: 'Missing request.' }, 400);
  const action = data.type;
  if (preview && !['viewStats', 'viewGame', 'viewBoard'].includes(action)) return blocked(c);
  const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (action === 'logout') return changeSession(c, null);
  if (action === 'login') {
    await limit(c, 'recovery:' + ip, 10);
    if (!env.PICKUP_PASSWORD || data['password'] !== env.PICKUP_PASSWORD)
      return response({ error: 'Owner password not accepted.' }, 403);
    if (
      !(await persist(
        db,
        undefined,
        revision,
        crypto.randomUUID(),
        [],
        'Owner recovery',
        'Opened emergency owner session with full league access',
      ))
    )
      return stale();
    return changeSession({ ...c, revision: revision + 1 }, 0, 'admin');
  }
  if (lockdown && !owner && !['signIn', 'sendCode'].includes(action)) return blocked(c);
  const auth = ['sendCode', 'signIn', 'linkAccount'].includes(action);
  if (auth) await limit(c, 'identity:' + ip, 30);
  if (!auth && role === 'public') return blocked(c);
  if (action === 'mode') return blocked(c);
  // Only a claim needs the roster. Session creation and writes still check the revision.
  const s = auth && data['purpose'] !== 'claim' ? { league: EMPTY, revision } : await load(db);
  if (revision !== s.revision || (!auth && data['revision'] !== revision)) return stale();
  const { league } = s;
  if (action === 'kiosk') {
    const night = league.nights.find((n) => !n.closed);
    if (!night || lockdown || role !== 'admin' || !can('register', 'checkIn', 'checkout'))
      return blocked(c);
    return changeSession(c, subject, 'kiosk', night.id);
  }
  const t: Transaction = {
    ...c,
    league,
    writer: crypto.randomUUID(),
    statements: [],
    saveLeague: false,
  };
  const actor =
    subject === 0
      ? 'Owner recovery'
      : role === 'public'
        ? 'Applicant'
        : (league.players.find((p) => p.id === subject)?.name ?? 'Player') +
          ' (ID ' +
          subject +
          ')' +
          (role === 'kiosk' ? ' · kiosk' : '');
  let summary: string, reply: unknown;
  const prior = new Map(league.players.map((p) => [p.id, p.photo]));
  const outgoing = action === 'season' ? league.seasons.at(-1) : undefined;
  const priorHistory = cardHistory(league);
  const previousParticipation = participation(league, -1).directory;
  if (auth) {
    const result = await authenticate(t, data);
    if (result instanceof Response) return result;
    summary = result.summary;
    reply = result.reply;
  } else if (action === 'previewPlayer') {
    if (!owner || subject <= 0) return blocked(c);
    summary = 'Opened read-only Player preview';
  } else if (action === 'viewBoard') {
    const rows = playerStatistics(league, c, data);
    reply = { role, rows };
    summary =
      (data['ranked'] ? 'Viewed league rankings' : 'Viewed league statistics') +
      ' · ' +
      rows.length +
      ' players';
  } else if (action === 'viewGame') {
    const game = league.nights.flatMap((n) => n.games).find((g) => g.id === data['id']);
    requireRule(
      can('allStats') && can('lineups') && game?.published,
      'Private access not permitted.',
    );
    summary = 'Viewed private box score for game ' + game.id;
  } else if (action === 'viewStats') {
    const id = data['id'];
    requireRule(
      can('allStats') && league.players.some((p) => p.id === id),
      'Private access not permitted.',
    );
    summary = 'Viewed statistics for player ' + id;
    reply = { role, games: personalGames(league, Number(id)) };
  } else {
    summary = (await memberAction(t, data)) ?? (await leagueAction(t, data));
  }
  if (t.saveLeague) {
    // Include pre-migration history even when the first change removes a night.
    const totals = participation(t.league, -1).directory;
    const peaks = Object.fromEntries(
      t.league.players.map((p) => [
        p.id,
        Math.max(previousParticipation[p.id]?.nights ?? 0, totals[p.id]?.nights ?? 0),
      ]),
    );
    guarded(
      t,
      `UPDATE members SET card_nights=earned.value FROM json_each(?) AS earned
      WHERE members.player=CAST(earned.key AS INTEGER) AND members.card_nights<earned.value AND `,
      JSON.stringify(peaks),
    );
    // Keep grants from both sides of a correction, including the first write
    // after upgrade. The same revision guard protects snapshots and history.
    const nextHistory = cardHistory(t.league);
    const rows = await db
      .prepare(
        outgoing
          ? 'SELECT player,card_rewards,appearance FROM members'
          : 'SELECT player,card_rewards FROM members',
      )
      .all<{ player: number; card_rewards: string; appearance?: string | null }>();
    const changed: Record<number, CardLedger> = {};
    for (const row of rows.results) {
      const ledger: CardLedger = JSON.parse(row.card_rewards);
      priorHistory(row.player, ledger);
      if (outgoing && !ledger.archives?.[outgoing.id]) {
        const player = league.players.find((p) => p.id === row.player);
        if (player && (!player.archived || ledger.seasons?.[outgoing.id])) {
          const look = removeExpiredEffects(readAppearance(row.appearance ?? null), outgoing.id);
          (ledger.archives ??= {})[outgoing.id] = publishedCard(
            player,
            look,
            outgoing,
            ledger.seasons?.[outgoing.id],
          );
        }
      }
      nextHistory(row.player, ledger);
      if (JSON.stringify(ledger) !== row.card_rewards) changed[row.player] = ledger;
    }
    if (Object.keys(changed).length)
      guarded(
        t,
        'UPDATE members SET card_rewards=earned.value FROM json_each(?) AS earned WHERE members.player=CAST(earned.key AS INTEGER) AND ',
        JSON.stringify(changed),
      );
    await protectPhotos(t, prior);
    expireGrants(t);
  }
  if (
    !(await persist(
      db,
      t.saveLeague ? t.league : undefined,
      revision,
      t.writer,
      t.statements,
      actor,
      summary,
    ))
  )
    return stale();
  if (t.saveLeague) await cleanPhotos(t).catch(() => undefined);
  if (t.autoClaim)
    return startMemberSession(
      { ...c, revision: revision + 1 },
      t.autoClaim.player,
      t.autoClaim.role,
    );
  return response(reply ?? { role, key: t.key });
}
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  try {
    return await handle(request, env);
  } catch (e) {
    const reason =
      e instanceof Error && e.constructor === Error && !/D1_|SQLITE|fetch|R2_/i.test(e.message)
        ? e.message
        : 'Invalid request or unavailable service.';
    return response(
      { error: reason },
      reason.includes('not permitted') ? 403 : reason.startsWith('Too many') ? 429 : 400,
    );
  }
};
