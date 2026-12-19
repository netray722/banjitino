import { assignLegacyNumbers, availableNumbers, jerseyNumber } from './jersey-numbers';
import type { Player } from './pickup.types';

function player(id: number, jersey?: number): Player {
  return { id, jersey, name: 'Player', positions: [] };
}
it('reserves legacy numbers first, without changing record IDs', () => {
  const players = [player(122), player(1), player(123), player(50)];
  assignLegacyNumbers(players);
  expect(players.map((v) => v.jersey)).toEqual([0, 1, 2, 50]);
  expect(players.map((v) => v.id)).toEqual([122, 1, 123, 50]);
});
it('opens 100–999 only after the first hundred are taken', () => {
  const players = Array.from({ length: 100 }, (_, i) => player(i + 1, i));
  expect(availableNumbers(players)).toHaveLength(900);
  expect(jerseyNumber(players)).toBe(100);
  expect(availableNumbers(players, 1)).toContain(999);
  players.push(player(101, 500));
  players.shift();
  expect(availableNumbers(players)).toEqual([0]);
  expect(jerseyNumber(players, 500, 101)).toBe(500);
  expect(() => jerseyNumber(players, 501)).toThrow();
});
