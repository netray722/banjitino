import { box, publish } from './box-score';
import { BLANK } from '../pickup.constants';
import type { Game, Play } from '../pickup.types';
const game: Game = {
  id: 1,
  teams: [
    [1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10],
  ],
  changes: [],
  winner: 0,
};
const line = (events: Play[]) => box(game, { ...BLANK, events }, false, true);
it('records an assisted three and a blocked miss recovered by a defender', () => {
  const r = line([
    { kind: 'three', player: 1, other: 2 },
    { kind: 'miss2', player: 6, blocker: 5, rebound: 3 },
  ]);
  expect(r.score).toEqual([3, 0]);
  expect(r.lines[1]).toMatchObject({ fgm: 1, fga: 1, tpm: 1, tpa: 1, pts: 3 });
  expect(r.lines[2].ast).toBe(1);
  expect(r.lines[6].fga).toBe(1);
  expect(r.lines[5].blk).toBe(1);
  expect(r.lines[3]).toMatchObject({ reb: 1, dreb: 1 });
});
it('rejects assists across teams and shots by players on the bench', () => {
  expect(() => line([{ kind: 'two', player: 1, other: 6 }])).toThrow();
  expect(() =>
    line([
      { kind: 'sub', player: 1, other: 11 },
      { kind: 'two', player: 1 },
    ]),
  ).toThrow();
});
it('links turnovers without creating steals for offensive fouls', () => {
  const r = line([
    { kind: 'offensive', player: 1 },
    { kind: 'steal', player: 2, other: 7 },
  ]);
  expect(r.lines[1]).toMatchObject({ pf: 1, tov: 1 });
  expect(r.lines[7].tov).toBe(1);
});
it('calculates plus/minus per stint and leaves unknown margins unresolved', () => {
  for (const known of [true, false]) {
    const r = box(
      {
        ...game,
        score: [21, 15],
        changes: [{ kind: 'sub', player: 1, other: 11, score: known ? [12, 10] : undefined }],
      },
      undefined,
      false,
    );
    expect(r.lines[1].pm).toBe(known ? 2 : undefined);
    expect(r.lines[11].pm).toBe(known ? 4 : undefined);
    expect(r.lines[2].pm).toBe(6);
    expect(r.lines[9].pm).toBe(-6);
  }
});
it('treats direct totals as overrides and validates impossible lines', () => {
  const sheet = {
    ...BLANK,
    events: [{ kind: 'two' as const, player: 1 }],
    totals: { 1: { pts: 8 } },
  };
  expect(box(game, sheet, false).score).toEqual([8, 0]);
  expect(() => box(game, { ...BLANK, totals: { 1: { fgm: 5, fga: 3 } } }, false, true)).toThrow();
});
it('derives final score from a full log and blocks a conflicting winner', () => {
  const g = structuredClone(game);
  const sheet = {
    ...BLANK,
    fullLog: true,
    complete: true,
    events: [{ kind: 'three' as const, player: 1 }],
  };
  publish(g, sheet, false);
  expect(g.score).toEqual([3, 0]);
  expect(() => publish({ ...game, winner: 1 }, sheet, false)).toThrow();
});
it('normalizes only complete games and preserves uncertain splits and original totals', () => {
  const sheet = {
    ...BLANK,
    complete: true,
    totals: { 1: { reb: 2, dreb: 2 }, 2: { reb: 5, dreb: 3 }, 3: { reb: 5 }, 4: { pf: 2 } },
  };
  const original = structuredClone(sheet);
  const { lines } = box(game, sheet, true);
  expect(lines[1]).toMatchObject({ oreb: 0, pf: 0 });
  expect(lines[2].oreb).toBe(2);
  expect(lines[3].oreb).toBeUndefined();
  expect(lines[3].dreb).toBeUndefined();
  expect(lines[4]).toMatchObject({ pf: 2, reb: 0, oreb: 0, dreb: 0 });
  expect(sheet).toEqual(original);
  expect(box(game, { ...sheet, complete: false }, true).lines[1].pf).toBeUndefined();
});
