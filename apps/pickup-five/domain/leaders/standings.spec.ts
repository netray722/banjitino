import {
  abilityReport,
  blend,
  percentile,
  board,
  mvpScore,
  ratings,
  initialAbility,
  performanceShare,
} from './standings';
import { BLANK, WEIGHTS, EMPTY } from '../pickup.constants';
import type { Game, Night } from '../pickup.types';
it('retires the initial rating over ten official appearances', () => {
  expect([0, 1, 5, 9, 10, 11].map((n) => blend(60, 80, n))).toEqual([60, 62, 70, 78, 80, 80]);
});
it('explains the same team balancing score for complete, partial and unplayed records', () => {
  const league = structuredClone(EMPTY);
  league.players = [1, 2, 3, 4].map((id) => ({
    id,
    name: 'P' + id,
    positions: [],
    rating: id === 3 ? 5 : 2,
    archived: id === 4,
  }));
  const game: Game = { id: 1, teams: [[1], [2]], winner: 0, changes: [] };
  league.nights = [
    {
      id: 1,
      season: 0,
      attendance: [],
      spots: [{ id: 3, ticket: 1, played: 0, returns: 0, streak: 0 }],
      closed: false,
      games: [game],
      date: '2026-01-01',
      name: 'Open',
      free: false,
      serial: 1,
      departed: [],
      stay: [],
      color: 0,
    },
  ];
  const first = abilityReport(league);
  expect(first.checkedIn).toEqual([3]);
  expect(first.ratings[4]).toBeUndefined();
  expect(first.ratings[3]).toMatchObject({ gp: 0, ability: 100, components: [] });
  expect(first.ratings[1].ability).toBeCloseTo(25 * 0.9 + (0.1 * 600) / 11);
  expect(first.ratings[1].components.map((c) => c.score === null)).toEqual([
    true,
    false,
    true,
    true,
  ]);
  const complete: Game = {
    ...game,
    id: 2,
    score: [2, 0],
    published: {
      ...BLANK,
      complete: true,
      totals: {
        1: { fgm: 1, fga: 1, tpm: 0, ftm: 0, fta: 0 },
        2: { fgm: 0, fga: 1, tpm: 0, ftm: 0, fta: 0 },
      },
    },
  };
  league.nights.push({ ...league.nights[0], id: 2, season: 1, closed: true, games: [complete] });
  const detail = abilityReport(league).ratings[1];
  const adjusted = 50 + 50 / 11;
  expect(detail.gp).toBe(2);
  expect(detail.complete).toBe(1);
  expect(detail.ability).toBeCloseTo(25 * 0.8 + 0.2 * (adjusted * 0.7 + (700 / 12) * 0.3));
  expect(
    detail.components.reduce((sum, c) => sum + c.points, 0) +
      initialAbility(2) * (1 - performanceShare(detail.gp)),
  ).toBeCloseTo(detail.ability);
  expect(detail.ability).toBe(ratings(league)[1].ability);
  league.nights[1].games.push(...Array.from({ length: 10 }, (_, i) => ({ ...game, id: 3 + i })));
  const late = abilityReport(league).ratings[1];
  expect(late.components[2].score).toBeNull();
  league.players[0].rating = 5;
  expect(abilityReport(league).ratings[1].ability).toBeCloseTo(late.ability);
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
