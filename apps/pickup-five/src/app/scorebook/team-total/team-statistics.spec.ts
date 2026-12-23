import { teamStatistics } from './team-statistics';

describe('teamStatistics', () => {
  it('adds counting stats and computes shooting from combined attempts', () => {
    const result = teamStatistics([
      { pts: 8, reb: 3, ast: 2, fgm: 4, fga: 6, tpm: 0, tpa: 2, ftm: 0, fta: 0, pm: 5 },
      { pts: 6, reb: 5, ast: 1, fgm: 3, fga: 8, tpm: 2, tpa: 3, ftm: 1, fta: 2, pm: 5 },
    ]);
    expect(result.totals).toMatchObject({ pts: 14, reb: 8, ast: 3, fgm: 7, fga: 14 });
    expect(result.totals.pm).toBeUndefined();
    expect(result.rates.map((r) => r.value)).toEqual([7 / 14, 2 / 5, 1 / 2, 8 / 14]);
    expect(result.partial.size).toBe(0);
  });

  it('distinguishes zero, unknown and partial values without mixing unmatched shooting data', () => {
    const result = teamStatistics([
      { ast: 0, fgm: 2, fga: 4, ftm: 0, fta: 0 },
      { fgm: 5 },
      { fga: 1 },
    ]);
    expect(result.totals.ast).toBe(0);
    expect(result.partial.has('ast')).toBe(true);
    expect(result.totals.pts).toBeUndefined();
    expect(result.partial.has('pts')).toBe(false);
    expect(result.rates.map((r) => r.value)).toEqual([0.5, undefined, undefined, undefined]);
    expect(result.partial.has('FG%')).toBe(true);
  });
});
