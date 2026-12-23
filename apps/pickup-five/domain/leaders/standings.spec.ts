import { blend, percentile, board, mvpScore } from './standings';
import { BLANK, WEIGHTS } from '../pickup.constants';
import type { Game, Night } from '../pickup.types';
it('retires the initial rating over ten official appearances', () => {
  expect([0, 1, 5, 9, 10, 11].map((n) => blend(60, 80, n))).toEqual([60, 62, 70, 78, 80, 80]);
});
it('handles ties and the agreed MVP example', () => {
  expect(percentile(5, [5, 5, 5])).toBe(50);
  expect(mvpScore([95, 80, 85, 70, 90], WEIGHTS)).toBe(86.75);
});
it('combines makes over attempts and excludes missing games from averages', () => {
  const games: Game[] = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    teams: [
      [1, 2, 3, 4, 5],
      [6, 7, 8, 9, 10],
    ],
    winner: i < 7 ? 0 : 1,
    changes: [],
    published:
      i < 6
        ? {
            ...BLANK,
            totals: {
              1: i < 2 ? { pts: 5, fgm: 1, fga: i === 0 ? 1 : 9 } : { pts: i === 5 ? 6 : 5 },
            },
          }
        : undefined,
  }));
  const rows = board([{ id: 1, attendance: [1], games, closed: true, free: false } as Night]);
  const r = rows.find((x) => x.id === 1)!;
  expect(r.gp).toBe(10);
  expect(r.wins).toBe(7);
  expect(r.averages.pts).toBeCloseTo(31 / 6);
  expect(r.advanced['FG%']).toBe(0.2);
  expect(r.coverage.pts).toBe(6);
  expect(r.eligible).toBe(false);
});
