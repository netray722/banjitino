import type { League, Game, Player, Night } from '../src/app/pickup.types';
import type { LeagueViewer, PersonalGame } from '../src/app/membership/membership.types';
import { box, lineup } from '../src/app/scorebook/box-score';
import { EMPTY } from '../src/app/pickup.constants';
import { ordered } from '../src/app/court/rotation';
import { liveScore } from '../src/app/court/live-score';

export function visibleProfile(p: Player, c: LeagueViewer) {
  const player = { ...p };
  if (!c.can('ratings')) delete player.rating;
  if (c.role === 'kiosk' || (!c.can('profile', 'teams') && p.id !== c.subject))
    player.positions = [];
  if (c.role === 'kiosk') delete player.photo;
  return player;
}

function gameView(game: Game, c: LeagueViewer): Game {
  const { id, winner, score, basket } = game;
  if (!c.can('lineups')) return { id, winner, score, basket, teams: [[], []], changes: [] };
  const result = structuredClone(game);
  if (!c.can('allStats')) {
    delete result.published;
    result.changes = result.changes
      .filter((p) => p.kind === 'sub')
      .map(({ kind, player, other }) => ({ kind, player, other }));
  }
  if (!c.can('recordStats', 'editStats', 'publishStats')) delete result.draft;
  return result;
}
function nightView(n: Night, c: LeagueViewer): Night {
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
    games: c.can('history') ? n.games.map((g) => gameView(g, c)) : [],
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
  const players = league.players
    .filter((p) => !p.archived || c.can('restorePlayer', 'lineups') || p.id === c.subject)
    .map((p) => visibleProfile(p, c));
  const nights = league.nights
    .filter((n) => !n.closed || c.can('history', 'attendance'))
    .map((n) => nightView(n, c));
  const seasons =
    c.role === 'kiosk'
      ? []
      : league.seasons.map(({ id, start, end, name }) => ({ id, start, end, name }));
  const result = { ...structuredClone(EMPTY), players, nights, seasons };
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
    for (const game of n.games) {
      const { lines, all } = box(game, game.published, n.free);
      if (!all.flat().includes(id)) continue;
      const stats = lines[id] ?? {};
      games.push({
        id: game.id,
        date: n.date,
        won: all[game.winner].includes(id),
        score: game.score,
        stats,
        published: !!game.published,
      });
    }
  return games.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}
