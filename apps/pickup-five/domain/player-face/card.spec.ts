import { BASE, REWARDS, hasAccess, unlocked } from './card';
it('keeps saved studio choices available without mini-game progress', () => {
  expect(
    hasAccess(
      {
        card: 'Arcade',
        design: { ...BASE, ball: 'Gold', shoes: 'Electric', celebration: 'Flame' },
      },
      { nights: 0 },
    ),
  ).toBe(true);
});
it('checks every cosmetic on the active card and unlocks at the exact milestone', () => {
  const p = { nights: 0 };
  for (const r of REWARDS) {
    const [, key, value, metric, threshold] = r;
    const look = {
      card: 'Blacktop',
      design: { ...BASE, [key]: key === 'badges' ? [value] : value },
    };
    expect(hasAccess(look, p)).toBe(false);
    expect(unlocked(r, { ...p, [metric]: threshold - 1 })).toBe(false);
    expect(hasAccess(look, { ...p, [metric]: threshold })).toBe(true);
  }
});
