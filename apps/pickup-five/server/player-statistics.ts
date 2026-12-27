import type { Command, League } from '../domain/pickup.types';
import { board, statisticsRows } from '../domain/leaders/standings';
import { clutchAwards } from '../domain/advanced/game-evidence';
import { requireRule } from '../domain/scorebook/box-score';
import type { LeagueViewer } from '../domain/membership/membership.types';

export function playerStatistics(league: League, viewer: LeagueViewer, data: Command) {
  const ranked = data['ranked'] === true;
  const season = data['season'];
  const night = data['night'];
  const open = league.nights.find((n) => n.id === night && n.season === 0);
  requireRule(
    open
      ? viewer.role !== 'public' &&
          !ranked &&
          !data['awards'] &&
          (season === undefined || season === 0)
      : viewer.can('allStats') && (!ranked || viewer.can('viewRankings')),
    'Private access not permitted.',
  );
  const nights = open
    ? [open]
    : league.nights.filter((n) => (!season || n.season === season) && (!night || n.id === night));
  const rows = ranked
    ? board(
        nights,
        typeof season === 'number' && !night ? league.previous[season] : [],
        league.mvpMinimums,
      )
    : statisticsRows(nights).sort((a, b) => a.id - b.id);
  const awards =
    ranked && data['awards'] === true && season && !night ? clutchAwards(nights) : undefined;
  return rows.map((r) => {
    // Never include teammates, opponents or individual game histories in the table.
    const { id, gp, wins, complete, totals, averages, coverage, advanced } = r;
    if (!ranked) return { id, gp, wins, complete, totals, averages, coverage, advanced };
    return {
      ...r,
      games: [],
      awardStats: awards?.get(id),
      defenseGames: r.games.filter((g) => g.stats.stl != null && g.stats.blk != null).length,
    };
  });
}
