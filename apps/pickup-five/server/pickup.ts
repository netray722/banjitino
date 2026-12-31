import { playerStatistics } from './player-statistics';
import { studioAction, markStudioPublished } from './studio-reports';
import { abilityReport } from '../domain/leaders/standings';
import { advancedReport } from '../domain/advanced/report';
import type { Env } from './pickup-env.types';
import type { Context, Transaction } from './member.types';
import { context, response, changeSession } from './member-session';
import { authenticate, invitation, limit, startMemberSession } from './member-auth';
import { load, persist, snapshot } from './member-store';
import { memberAction } from './member-actions';
import { leagueAction, protectPhotos, cleanPhotos, expireGrants } from './league-actions';
import { leagueView, personalGames } from './member-privacy';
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
    params.get('subject') === String(subject) &&
    params.get('permissions') === permissionsKey &&
    params.get('since') === String(revision)
  )
    return response(null);
  const s = await load(db);
  if (s.revision !== revision) return stale();
  if (params.has('studioRoster')) {
    if (!can('recordStats', 'editStats', 'publishStats') || !can('lineups') || !can('history'))
      return blocked(c);
    const date = params.get('studioRoster');
    return response({
      studio: 1,
      revision,
      owner,
      access: { permissions: c.access.permissions },
      league: {
        players: s.league.players
          .filter((p) => !p.archived)
          .map(({ id, name, jersey }) => ({ id, name, jersey })),
        nights: s.league.nights
          .filter((n) => n.date === date)
          .map(({ id, date, attendance, games }) => ({
            id,
            date,
            attendance: can('attendance') ? attendance : [],
            games: games.map(({ id, teams, score, winner, roster }) => ({
              id,
              teams: roster?.starters ?? teams,
              score,
              winner,
            })),
          })),
      },
    });
  }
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
  if (
    preview &&
    !['viewStats', 'viewGame', 'viewBoard', 'viewAdvanced', 'viewRatings'].includes(action)
  )
    return blocked(c);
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
          ')';
  let summary: string, reply: unknown;
  const prior = new Map(league.players.map((p) => [p.id, p.photo]));
  if (auth) {
    const result = await authenticate(t, data);
    if (result instanceof Response) return result;
    summary = result.summary;
    reply = result.reply;
  } else if (
    ['studioPreview', 'studioSave', 'studioRead', 'studioTrends', 'studioVersions'].includes(action)
  ) {
    reply = await studioAction(t, data);
    summary =
      action === 'studioTrends'
        ? 'Viewed own Studio trends'
        : action + ' · game ' + Number(data['id']);
  } else if (action === 'previewPlayer') {
    if (!owner || subject <= 0) return blocked(c);
    summary = 'Opened read-only Player preview';
  } else if (action === 'viewRatings' || action === 'setInitialRating') {
    requireRule(can('ratings'), 'Private access not permitted.');
    if (action === 'setInitialRating') {
      requireRule(owner, 'Changing initial ratings is not permitted.');
      const player = league.players.find((p) => p.id === data['id']);
      requireRule(player && !player.archived, 'Choose an active player.');
      const rating = data['rating'];
      requireRule(
        typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5,
        'Choose a rating from 1 to 5.',
      );
      const previous = player.rating ?? 3;
      // Reuse roster validation and lineup preparation, preserving all other player fields.
      await leagueAction(t, { type: 'profile', id: player.id, player: { ...player, rating } });
      summary = `Updated initial rating for player ${player.id} · ${previous} → ${rating}`;
    } else {
      summary = 'Viewed ability ratings';
    }
    reply = { role, abilities: abilityReport(t.league) };
  } else if (action === 'viewAdvanced') {
    const night = data['night'] ?? 0;
    const season = data['season'] ?? 0;
    requireRule(
      typeof night === 'number' && typeof season === 'number' && !(night && season),
      'Private access not permitted.',
    );
    const nights = league.nights.filter(
      (n) => (!season || n.season === season) && (!night || n.id === night),
    );
    const advanced = advancedReport(league, nights, c, data['personal'] === true, night);
    reply = { role, advanced };
    summary = advanced.openNight
      ? 'Viewed Open Night advanced statistics · ' + advanced.openNight
      : advanced.ranked
        ? 'Viewed advanced league comparisons'
        : 'Viewed own advanced statistics';
  } else if (action === 'viewBoard') {
    const rows = playerStatistics(league, c, data);
    reply = { role, rows };
    summary =
      data['personal'] === true
        ? 'Viewed own statistics'
        : (data['ranked'] ? 'Viewed league rankings' : 'Viewed league statistics') +
          ' · ' +
          rows.length +
          ' players';
  } else if (action === 'viewGame') {
    const night = league.nights.find((n) => n.games.some((g) => g.id === data['id']));
    const game = night?.games.find((g) => g.id === data['id']);
    requireRule(
      game?.published && (night?.season === 0 || (can('allStats') && can('lineups'))),
      'Private access not permitted.',
    );
    summary = 'Viewed box score for game ' + game.id;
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
    markStudioPublished(t, data);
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
