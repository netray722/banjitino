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
  expect(Object.keys(PROFILES)).toHaveLength(60);
  expect(new Set(Object.values(PROFILES).map((p) => p.target.join())).size).toBe(60);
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
  expect(latest.explanation).toContain('60 of your team’s 100 blocks');
  expect(latest.primary).not.toBe(run(early).get(1)?.primary);
  for (const game of last.games) game.published!.totals[1] = shooter;
  expect(run(last, early).get(1)).toEqual(run(last).get(1));
  expect(run(last, early).get(1)?.primary).toBe('Stephen Curry');
});

function sample(player: Line, team: Line, positions: string[] = []) {
  // Spread whole counts over five games. The team totals include the player.
  const n = night(1, 5);
  const portion = (count: number, i: number) => Math.floor(count / 5) + Number(i < count % 5);
  n.games.forEach((g, i) => {
    const mine: Line = { tpa: portion(player.tpa ?? 0, i) },
      others: Line = {};
    for (const key of Object.keys(team) as (keyof Line)[]) {
      const value = player[key] ?? 0;
      mine[key] = portion(value, i);
      others[key] = portion(team[key]! - value, i);
    }
    g.published!.totals = { 1: mine, 2: others };
  });
  return comparisons({ ...EMPTY, nights: [n], players: [{ id: 1, name: 'Alex', positions }] }).get(
    1,
  );
}

it('filters all three matches by any chosen position, including after a position change', () => {
  const line = { fga: 31, tpa: 0, ast: 4, reb: 17, stl: 1, blk: 5 };
  const team = { fga: 100, ast: 29, reb: 49, stl: 11, blk: 12 };
  expect(sample(line, team)?.primary).toBe('Shaquille O’Neal');
  expect(sample(line, team, ['Big'])?.primary).toBe('Shaquille O’Neal');
  for (const selected of [
    ['Guard', 'Wing'],
    ['Guard'],
    ['Wing'],
    ['Big'],
    ['Guard', 'Big'],
    ['Wing', 'Big'],
  ]) {
    const match = sample(line, team, selected)!;
    const names = [match.primary, ...match.alternatives];
    expect(names).toHaveLength(3);
    for (const name of names)
      expect(PROFILES[name].positions.some((p) => selected.includes(p))).toBe(true);
    if (!selected.includes('Big')) expect(names).not.toContain('Shaquille O’Neal');
  }
  expect(sample(line, team, ['Guard', 'Wing', 'Big'])).toEqual(sample(line, team));
});

it('recognizes a passer with one outside shot and ignores a lone steal or block', () => {
  const team = { fga: 94, ast: 25, reb: 44, stl: 11, blk: 2 };
  const line = { fga: 1, tpa: 1, ast: 13, reb: 9, stl: 4 };
  const match = sample(line, team)!;
  expect(match.primary).toBe('Rajon Rondo');
  expect(match.explanation).toContain('13 of your team’s 25 assists');
  expect(match.explanation).not.toContain('beyond the arc');
  expect(sample({ ...line, blk: 1, stl: 1 }, { ...team, blk: 1, stl: 1 })?.primary).toBe(
    match.primary,
  );
});

it('separates shooters who set up teammates from those who mainly finish plays', () => {
  const team = { fga: 100, ast: 30, reb: 45, stl: 20, blk: 10 };
  const line = { fga: 30, tpa: 20, ast: 10, reb: 5, stl: 5 };
  const creator = sample(line, team)!;
  expect(creator.primary).toBe('Stephen Curry');
  expect(creator.explanation).toContain('20 of your 30 shots from beyond the arc');
  expect(creator.explanation).toContain('10 of your team’s 30 assists');
  expect(sample({ ...line, ast: 3 }, team)?.primary).toBe('Klay Thompson');
});

it('distinguishes a passing big from a rim protector and explains the difference', () => {
  const creator = sample(
    { fga: 26, tpa: 5, ast: 15, reb: 19, stl: 3, blk: 2 },
    { fga: 96, ast: 30, reb: 55, stl: 13, blk: 11 },
  )!;
  expect(creator.primary).toBe('Nikola Jokić');
  expect(creator.explanation).toContain('15 of your team’s 30 assists');
  expect(creator.explanation).toContain('19 of your team’s 55 rebounds');
  const defender = sample(
    { fga: 10, ast: 2, reb: 18, stl: 1, blk: 6 },
    { fga: 89, ast: 26, reb: 50, stl: 12, blk: 9 },
  )!;
  expect(defender.primary).toBe('Dikembe Mutombo');
  expect(defender.explanation).toContain('6 of your team’s 9 blocks');
});

it('does not assign the first star by default when there is no evidence of style', () => {
  expect(sample({}, { fga: 90, ast: 30, reb: 45 })).toBeUndefined();
  expect(sample({}, {})).toBeUndefined();
});
