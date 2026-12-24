import type { League } from '../pickup.types';
import type { Matchup, Participation } from './membership.types';
import { participants } from '../scorebook/box-score';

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
