import type { League, Game, Player, Night } from '../domain/pickup.types';
import type { LeagueViewer, PersonalGame } from '../domain/membership/membership.types';
import { box, lineup, participants } from '../domain/scorebook/box-score';
import { EMPTY } from '../domain/pickup.constants';
import { ordered } from '../domain/court/rotation';
import { liveScore } from '../domain/court/live-score';

export function visibleProfile(p: Player, c: LeagueViewer) {
  const player = { ...p };
  if (!c.can('ratings')) delete player.rating;
  delete player.photo;
  return player;
}

function gameView(game: Game, c: LeagueViewer): Game {
  const { id, winner, score, basket } = game;
  if (!c.can('lineups')) return { id, winner, score, basket, teams: [[], []], changes: [] };
  const result = structuredClone(game);
  delete result.composition;
  delete result.scoringRun;
  if (c.can('manageHistory', 'recordStats', 'editStats', 'publishStats')) {
    if (game.draft) result.recordingStatus = 'Draft';
    else if (game.published)
      result.recordingStatus = game.published.complete ? 'Complete' : 'Partial';
  }
  if (!c.can('allStats')) {
    delete result.published;
    if (!c.can('recordStats', 'editStats', 'publishStats')) {
      if (!result.roster) result.teams = participants(game.teams, game.changes);
      result.changes = [];
    }
    result.changes = result.changes
      .filter((p) => p.kind === 'sub')
      .map(({ kind, player, other }) => ({ kind, player, other }));
  }
  if (!c.can('recordStats', 'editStats', 'publishStats')) delete result.draft;
  return result;
}
function nightView(n: Night, c: LeagueViewer): Night {
  const open = n.season === 0;
  const history = c.can('history');
  const live =
    !n.closed &&
    c.can('court', 'checkIn', 'checkout', 'ownCheckIn', 'teams', 'finish', 'recordStats');
  const result: Night = {
    id: n.id,
    season: n.season,
    date: n.date,
    name: n.name,
    closed: n.closed,
    free: n.free,
    games: n.games
      .filter((g) => history || (open && g.published))
      .map((g) => {
        const game: Game = history
          ? gameView(g, c)
          : { id: g.id, winner: g.winner, score: g.score, teams: [[], []], changes: [] };
        if (open && g.published && !game.published) {
          // Event-derived totals and substitution +/- must be resolved before redaction.
          const { all, lines } = box(g, g.published, n.free);
          game.sharedBox = { all, lines, complete: g.published.complete };
        }
        return game;
      }),
    serial: 0,
    spots: [],
    departed: [],
    stay: [],
    color: n.color,
    attendance: c.can('attendance') ? n.attendance : [],
  };
  if (!live) return result;
  result.spots = c.can('teams')
    ? n.spots
    : ordered(n.spots).map((s, i) => ({
        id: s.id,
        ticket: i + 1,
        played: 0,
        returns: 0,
        streak: 0,
      }));
  if (!c.can('court')) return result;
  result.proposal = n.proposal;
  result.stay = n.stay;
  if (c.can('teams')) {
    result.review = n.review;
    result.setup = n.setup;
  }
  if (c.can('result') && n.undo)
    result.undo = { spots: [], stay: [], departed: [], color: n.color };
  if (n.active) {
    if (c.can('recordStats') || (n.active.tracker?.mode === 'Live' && c.can('finish')))
      result.active = n.active;
    else {
      const teams = lineup(n.active.teams, n.active.changes);
      const tracker = n.active.tracker;
      result.active = {
        teams,
        changes: [],
        out: [],
        protected: [],
        staying: [],
        original: [],
        tracker: tracker && {
          mode: tracker.mode,
          basket: tracker.basket,
          undone: [],
          events: [],
        },
        score: liveScore(tracker),
      };
    }
  }
  return result;
}
export function leagueView(league: League, c: LeagueViewer): League {
  if (c.role === 'public') return structuredClone(EMPTY);
  if (c.owner) return league;
  const nights = league.nights
    .filter((n) => n.season === 0 || !n.closed || c.can('history', 'attendance'))
    .map((n) => nightView(n, c));
  const sharedPlayers = new Set(
    nights.flatMap((n) => n.games.flatMap((g) => g.sharedBox?.all.flat() ?? [])),
  );
  const players = league.players
    .filter(
      (p) =>
        !p.archived ||
        c.can('restorePlayer', 'lineups', 'allStats') ||
        p.id === c.subject ||
        sharedPlayers.has(p.id),
    )
    .map((p) => visibleProfile(p, c));
  const seasons = league.seasons.map(({ id, start, end, name, cardEdition }) => ({
    cardEdition,
    id,
    start,
    end,
    name,
  }));
  const result: League = { ...structuredClone(EMPTY), players, nights, seasons };
  if (c.can('minimums') || (c.can('allStats') && c.can('viewRankings'))) {
    result.minimums = league.minimums;
    result.mvpMinimums = league.mvpMinimums;
    result.advancedMinimums = league.advancedMinimums;
  }
  if (
    c.can('manageHistory', 'deleteHistory') &&
    c.can('lineups') &&
    c.can('allStats') &&
    c.can('attendance')
  ) {
    result.trash = structuredClone(league.trash);
    for (const item of result.trash ?? []) {
      if (item.kind === 'season') delete item.season.archive;
      if (item.kind === 'game') item.game = gameView(item.game, c);
      else
        for (const n of item.kind === 'night' ? [item.night] : item.nights)
          n.games = n.games.map((g) => gameView(g, c));
    }
  }
  return result;
}
export function personalGames(league: League, id: number) {
  const games: PersonalGame[] = [];
  for (const n of league.nights)
    for (const [index, game] of n.games.entries()) {
      const { lines, all } = box(game, game.published, n.free);
      if (!all.flat().includes(id)) continue;
      const stats = game.published ? (lines[id] ?? {}) : {};
      games.push({
        id: game.id,
        order: index,
        night: n.id,
        season: n.season,
        pending: !!game.draft && !game.published,
        date: n.date,
        won: all[game.winner].includes(id),
        score: game.score,
        stats,
        published: !!game.published,
      });
    }
  return games.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}
