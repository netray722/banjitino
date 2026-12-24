import type { League, Game, Player, Night } from '../domain/pickup.types';
import type {
  LeagueViewer,
  PersonalGame,
  Matchup,
  Participation,
} from '../domain/membership/membership.types';
import { box, lineup, participants } from '../domain/scorebook/box-score';
import { EMPTY } from '../domain/pickup.constants';
import { ordered } from '../domain/court/rotation';
import { liveScore } from '../domain/court/live-score';

export function visibleProfile(p: Player, c: LeagueViewer) {
  const player = { ...p };
  if (!c.can('ratings')) delete player.rating;
  if (c.role === 'kiosk') player.positions = [];
  delete player.photo;
  return player;
}

function gameView(game: Game, c: LeagueViewer): Game {
  const { id, winner, score, basket } = game;
  if (!c.can('lineups')) return { id, winner, score, basket, teams: [[], []], changes: [] };
  const result = structuredClone(game);
  delete result.composition;
  delete result.scoringRun;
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
    .filter(
      (p) => !p.archived || c.can('restorePlayer', 'lineups', 'allStats') || p.id === c.subject,
    )
    .map((p) => visibleProfile(p, c));
  const nights = league.nights
    .filter((n) => !n.closed || c.can('history', 'attendance'))
    .map((n) => nightView(n, c));
  const seasons =
    c.role === 'kiosk'
      ? []
      : league.seasons.map(({ id, start, end, name, cardEdition }) => ({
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

export function participation(league: League, subject: number) {
  const together = new Map<number, Matchup>(),
    against = new Map<number, Matchup>();
  const directory: Record<number, Participation> = {};
  const seasons = new Map<number, Set<number>>();
  for (const n of league.nights) {
    const attended = new Set(n.attendance);
    for (const game of n.games) {
      const all = game.roster
        ? game.roster.starters.map((team, i) => team.concat(game.roster!.subs[i]))
        : participants(game.teams, game.changes);
      const side = all.findIndex((team) => team.includes(subject));
      all.forEach((team, index) => {
        for (const id of new Set(team)) {
          attended.add(id);
          (directory[id] ??= { games: 0, nights: 0, seasons: 0 }).games++;
          if (side < 0 || id === subject) continue;
          const list = index === side ? together : against;
          const pair = list.get(id) ?? { id, wins: 0, games: 0 };
          pair.games++;
          if (side === game.winner) pair.wins++;
          list.set(id, pair);
        }
      });
    }
    for (const id of attended) {
      const row = (directory[id] ??= { games: 0, nights: 0, seasons: 0 });
      row.nights++;
      const played = seasons.get(id) ?? new Set<number>();
      if (n.season) played.add(n.season);
      seasons.set(id, played);
      row.seasons = played.size;
    }
  }
  const top = (list: Map<number, Matchup>, direction: number) =>
    [...list.values()]
      .filter((m) => m.games >= 5 && direction * (2 * m.wins - m.games) > 0)
      .sort(
        (a, b) =>
          direction * (b.wins / b.games - a.wins / a.games) || b.games - a.games || a.id - b.id,
      )
      .slice(0, 3);
  return { directory, chemistry: top(together, 1), rivals: top(against, -1) };
}
