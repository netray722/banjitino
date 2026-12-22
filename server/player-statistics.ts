import type { Command, League } from '../src/app/pickup.types';
import { board } from '../src/app/leaders/standings';
import { requireRule } from '../src/app/scorebook/box-score';
import type { LeagueViewer } from '../src/app/membership/membership.types';

export function playerStatistics(league: League, viewer: LeagueViewer, data: Command) {
  const ranked = data['ranked'] === true;
  requireRule(
    viewer.can('allStats') && (!ranked || viewer.can('viewRankings')),
    'Private access not permitted.',
  );
  const season = data['season'];
  const night = data['night'];
  const nights = league.nights.filter(
    (n) => (!season || n.season === season) && (!night || n.id === night),
  );
  const rows = board(
    nights,
    typeof season === 'number' && !night ? league.previous[season] : [],
    league.mvpMinimums,
  );
  if (!ranked) rows.sort((a, b) => a.id - b.id);
  return rows.map((r) => {
    // Never include teammates, opponents or individual game histories in the table.
    const { id, gp, wins, complete, totals, averages, coverage, advanced } = r;
    if (!ranked) return { id, gp, wins, complete, totals, averages, coverage, advanced };
    return {
      ...r,
      games: [],
      defenseGames: r.games.filter((g) => g.stats.stl != null && g.stats.blk != null).length,
    };
  });
}
