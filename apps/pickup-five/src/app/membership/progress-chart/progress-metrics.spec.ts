import { metric, rolling } from './progress-metrics';
import type { PersonalGame } from '../../../../domain/membership/membership.types';
import type { Line } from '../../../../domain/pickup.types';
function game(stats: Line, published = true): PersonalGame {
  return { stats, published, night: 1, season: 1, id: 1, date: '2026-01-01', won: true };
}
it('keeps missed recordings out of nightly EFF and rolling averages', () => {
  const line = { pts: 8, reb: 2, ast: 2, stl: 0, blk: 0, tov: 1, fgm: 4, fga: 7, ftm: 0, fta: 0 };
  expect(
    metric(
      [game(line), game({ ...line, pts: 12 }), game({ ...line, pts: 0 }, false), game({ pts: 0 })],
      'EFF',
    ),
  ).toEqual({ value: 10, count: 2 });
  expect(rolling([10, undefined, 13, 16, 1], 3)).toEqual([undefined, undefined, undefined, 13, 10]);
});
it('counts results independently of box scores and distinguishes losses from missing games', () => {
  const win = { ...game({}, false), pending: true };
  const loss = { ...game({}, false), won: false };
  expect(metric([], 'Win%')).toEqual({ value: undefined, count: 0 });
  expect(metric([loss], 'Win%')).toEqual({ value: 0, count: 1 });
  expect(metric([win, win, loss, loss], 'Win%')).toEqual({ value: 50, count: 4 });
});
it('weights makes by attempts and counts recorded zeros', () => {
  const games = [
    game({ fgm: 0, fga: 2, pf: 0 }),
    game({ fgm: 2, fga: 6 }),
    game({ fgm: 0, fga: 0 }),
  ];
  expect(metric(games, 'FG%')).toEqual({ value: 25, count: 2 });
  expect(metric(games, 'pf')).toEqual({ value: 0, count: 1 });
  expect(metric([games[2]], 'FG%').value).toBeUndefined();
});
