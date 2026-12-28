import { BLANK, EMPTY } from '../pickup.constants';
import type { Game, Line, Night } from '../pickup.types';
import { comparisons, shouldSwitch } from './compare';
import { PROFILES, WEIGHTS } from './profiles.constants';

const shooter = { fga: 6, tpa: 4, ast: 2, reb: 1, stl: 1 };
const center = { fga: 3, tpa: 0, ast: 0, reb: 5, blk: 3 };
function night(id: number, count: number, line: Line = shooter): Night {
  return {
    id,
    season: id - 1,
    date: '2026-03-0' + id,
    closed: true,
    free: false,
    serial: 0,
    name: 'Game night',
    attendance: [],
    spots: [],
    stay: [],
    departed: [],
    color: 0,
    games: Array.from({ length: count }, (_, i): Game => ({
      id: 100 * id + i,
      teams: [
        [1, 2],
        [3, 4],
      ],
      changes: [],
      winner: 0,
      published: {
        ...BLANK,
        complete: true,
        totals: {
          1: line,
          2: { fga: 14, ast: 4, reb: 8, stl: 3, blk: 2 },
          3: line,
          4: { fga: 14, ast: 4, reb: 8, stl: 3, blk: 2 },
        },
      },
    })),
  };
}
const run = (...nights: Night[]) => comparisons({ ...EMPTY, nights });

it('only changes the current match at a 10% improvement or more', () => {
  expect(shouldSwitch(20, 19)).toBe(false);
  expect(shouldSwitch(20, 18)).toBe(true);
  expect(shouldSwitch(20, 20)).toBe(false);
  expect(shouldSwitch(0, 0)).toBe(false);
});

it('has 60 distinct profiles and six weighted dimensions', () => {
  expect(new Set(Object.values(PROFILES).map((p) => p.join())).size).toBe(60);
  expect(WEIGHTS.reduce<number>((a, b) => a + b, 0)).toBe(100);
});

it('unlocks across seasons and Open Nights, skipping partial, draft, live and score-only games', () => {
  const first = night(1, 4),
    next = night(2, 4);
  next.games[0].published!.complete = false;
  next.games[1].draft = next.games[1].published;
  delete next.games[1].published;
  delete next.games[2].published;
  next.closed = false;
  expect(run(first, next).size).toBe(0);
  next.closed = true;
  const result = run(next, first);
  const p = result.get(1)!;
  expect(p.primary).toBe('Stephen Curry');
  expect(p.explanation).toContain('beyond the arc');
  expect(result.get(3)).toEqual(p);
  expect(new Set([p.primary, ...p.alternatives]).size).toBe(3);
  next.games.pop();
  expect(run(next, first).size).toBe(0);
});

it('uses shot selection regardless of shooting success and scoring format', () => {
  const n = night(1, 5);
  const original = run(n).get(1);
  for (const g of n.games) {
    g.basket = 1;
    g.published!.totals[1] = { ...shooter, fgm: 6, tpm: 4 };
  }
  expect(run(n).get(1)).toEqual(original);
});

it('uses the last 20 games and reacts to changes in published history', () => {
  const early = night(1, 8);
  const last = night(2, 20, center);
  const latest = run(early, last).get(1)!;
  expect(latest).toEqual(run(last).get(1));
  expect(latest.explanation).toContain('blocking shots');
  expect(latest.primary).not.toBe(run(early).get(1)?.primary);
  for (const game of last.games) game.published!.totals[1] = shooter;
  expect(run(last, early).get(1)).toEqual(run(early).get(1));
});
