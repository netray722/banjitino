import { BASE, EMPTY_RECORD, REWARDS, hasAccess, finishRound, trajectory, unlocked } from './card';
const hit = { aim: 0, power: 0.72 },
  miss = { aim: 1, power: 0.72 };
it('scores by aim and force and carries consecutive makes across rounds', () => {
  expect(trajectory(miss).made).toBe(false);
  expect(trajectory({ ...hit, power: 0.3 }).made).toBe(false);
  const perfect = finishRound(EMPTY_RECORD, Array(5).fill(hit));
  expect(perfect).toEqual({ rounds: 1, makes: 5, best: 5, streak: 5, longest: 5 });
  expect(finishRound(perfect, [hit, miss, miss, hit, hit])).toEqual({
    rounds: 2,
    makes: 8,
    best: 5,
    streak: 2,
    longest: 6,
  });
});
it('checks every cosmetic on the active card and unlocks at the exact milestone', () => {
  const p = { ...EMPTY_RECORD, nights: 0 };
  for (const r of REWARDS) {
    const [, key, value, metric, threshold] = r;
    const look = {
      card: key === 'card' ? value : 'Blacktop',
      design: { ...BASE, [key]: key === 'badges' ? [value] : value },
    };
    expect(hasAccess(look, p)).toBe(false);
    expect(unlocked(r, { ...p, [metric]: threshold - 1 })).toBe(false);
    expect(hasAccess(look, { ...p, [metric]: threshold })).toBe(true);
  }
});
