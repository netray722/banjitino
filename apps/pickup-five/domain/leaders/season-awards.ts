import type { BoardRow, League } from '../pickup.types';
import { mean, statisticsRows } from './standings';

export function seasonResults(league: League, id: number) {
  return league.nights
    .filter((n) => n.season === id)
    .map((n) => [
      n.id,
      n.free,
      n.closed,
      n.closed ? n.attendance : [],
      n.games.map(
        ({ id, winner, score, teams, changes, roster, published, basket, free, scoringRun }) => [
          id,
          winner,
          score,
          teams,
          changes,
          roster,
          published,
          basket,
          free,
          scoringRun,
        ],
      ),
    ]);
}

export function seasonComparisons(league: League, season: number) {
  const index = league.seasons.findIndex((s) => s.id === season);
  const previous = league.seasons[index - 1];
  const minimum = league.minimums[1].games;
  const baseline = new Map(
    previous
      ? statisticsRows(league.nights.filter((n) => n.season === previous.id))
          .filter((row) => (row.advanced['EFF games'] ?? 0) >= minimum)
          .map((row) => [row.id, row.advanced['EFF']])
      : [],
  );

  return (row: BoardRow) => {
    // All three counts must come from the same games. A missing split isn't zero.
    const scores = row.games.flatMap(({ stats: { stl, blk, dreb } }) =>
      stl != null && blk != null && dreb != null ? [2 * blk + stl + 0.5 * dreb] : [],
    );
    const before = baseline.get(row.id);
    const current = row.advanced['EFF'];
    return {
      defense: { games: scores.length, average: mean(scores) },
      improvement:
        before != null && current != null && (row.advanced['EFF games'] ?? 0) >= minimum
          ? current - before
          : undefined,
    };
  };
}

export function allPickupTeams(rows: BoardRow[]) {
  const qualified = rows
    .filter((r) => r.eligible)
    .sort(
      (a, b) =>
        b.mvp - a.mvp ||
        b.complete - a.complete ||
        (b.advanced['EFF'] ?? -Infinity) - (a.advanced['EFF'] ?? -Infinity) ||
        a.id - b.id,
    );
  return [qualified.slice(0, 5), qualified.slice(5, 10)];
}

export function rankedValues(rows: BoardRow[], score: (row: BoardRow) => number | undefined) {
  const values = rows
    .flatMap((row) => {
      const value = score(row);
      return value != null && Number.isFinite(value) ? [{ id: row.id, value }] : [];
    })
    .sort((a, b) => b.value - a.value);
  let rank = 0;
  return values.map((item, i) => {
    if (!i || item.value !== values[i - 1].value) rank = i + 1;
    return { ...item, rank };
  });
}
