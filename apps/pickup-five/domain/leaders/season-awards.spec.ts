import { BLANK, EMPTY } from '../pickup.constants';
import type { Game, Night } from '../pickup.types';
import { allPickupTeams, rankedValues, seasonComparisons } from './season-awards';
import { statisticsRows } from './standings';

function night(season: number, rebounds: number): Night {
  const games = [0, 1].map((id): Game => ({
    id,
    teams: [[1], [2]],
    winner: 0,
    changes: [],
    published: {
      ...BLANK,
      complete: true,
      totals: {
        1: { reb: rebounds, oreb: id ? undefined : 1, stl: id ? 9 : 1, blk: 2 },
      },
    },
  }));
  return {
    id: season,
    season,
    attendance: [],
    spots: [],
    closed: true,
    games,
    date: '2026-01-01',
    name: 'Night',
    free: false,
    serial: 1,
    departed: [],
    stay: [],
    color: 0,
  };
}

it('compares only adjacent seasons with enough EFF games, excluding Open Nights and unknown rebound splits', () => {
  const league = structuredClone(EMPTY);
  league.minimums[1].games = 2;
  league.seasons = [1, 3, 6].map((id) => ({ id, start: '2026-01-01', name: String(id) }));
  league.nights = [night(1, 9), night(3, 4), night(0, 20), night(6, 7)];
  const [row, other] = statisticsRows([league.nights[3]]);
  const compare = seasonComparisons(league, 6);
  expect(compare(row)).toEqual({ defense: { games: 1, average: 8 }, improvement: 3 });
  expect(compare(other).defense).toEqual({ games: 2, average: 0 });
  expect(seasonComparisons(league, 1)(row).improvement).toBeUndefined();
  expect(compare({ ...row, advanced: { EFF: 10, 'EFF games': 1 } }).improvement).toBeUndefined();
  league.nights[1].games.pop();
  expect(seasonComparisons(league, 6)(row).improvement).toBeUndefined();
});

it('values one block like two steals or four defensive rebounds across the same recorded games', () => {
  const [row] = statisticsRows([night(1, 3)]);
  const compare = seasonComparisons(EMPTY, 1);
  for (const [blk, stl, dreb] of [
    [1, 0, 0],
    [0, 2, 0],
    [0, 0, 4],
  ]) {
    row.games[0].stats = { blk, stl, dreb };
    row.games[1].stats = { blk: 0, stl: 0, dreb: 1 };
    expect(compare(row).defense).toEqual({ games: 2, average: 1.25 });
  }
  row.games[0].stats = { blk: 3, dreb: 1 };
  row.games[1].stats = { stl: 2, dreb: 1 };
  expect(compare(row).defense).toEqual({ games: 0, average: undefined });
});

it('breaks All-Pickup ties without changing shared MVP ranks or including provisional players', () => {
  const [sample] = statisticsRows([night(1, 3)]);
  const rows = Array.from({ length: 12 }, (_, i) => ({
    ...sample,
    id: i,
    eligible: i > 0,
    mvp: i < 5 ? 90 : 80,
    complete: i === 7 || i === 6 ? 10 : 9,
    advanced: { EFF: i === 7 ? 20 : 10 },
  }));
  const [first, second] = allPickupTeams(rows);
  expect(first.map((r) => r.id)).toEqual([1, 2, 3, 4, 7]);
  expect(second.map((r) => r.id)).toEqual([6, 5, 8, 9, 10]);
  expect(rankedValues(rows.slice(3, 6), (r) => r.mvp).map((r) => r.rank)).toEqual([1, 1, 3]);
});
