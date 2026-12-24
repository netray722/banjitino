import { seasonBorder, startingAvatar } from './card';
import { PARTS } from './catalog.constants';

it('assigns one repeatable avatar per roster ID from the free choices', () => {
  const players = Array.from({ length: 100 }, (_, i) => startingAvatar(i + 1));
  expect(startingAvatar(1)).toEqual(players[0]);
  for (const key of Object.keys(PARTS) as (keyof typeof PARTS)[]) {
    const picks = players.map((player) => player[key]);
    expect(Math.min(...picks)).toBe(0);
    expect(Math.max(...picks)).toBe(PARTS[key].length - 1);
  }
});

it('applies the highest qualifying tier without a separate ninth night effect', () => {
  expect(Array.from({ length: 12 }, (_, i) => seasonBorder(i))).toEqual([
    'Standard',
    'Standard',
    'Bronze',
    'Silver',
    'Silver',
    'Gold',
    'Gold',
    'Gold',
    'Diamond',
    'Diamond',
    'Prismatic',
    'Prismatic',
  ]);
});
