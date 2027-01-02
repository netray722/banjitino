import { assignLegacyNumbers, availableNumbers, jerseyNumber } from './jersey-numbers';
import type { Player } from './pickup.types';

function player(id: number, jersey?: Player['jersey']): Player {
  return { id, jersey, name: 'Player', positions: [] };
}
it('reserves legacy numbers first, without changing record IDs', () => {
  const players = [player(122), player(1), player(123), player(50)];
  assignLegacyNumbers(players);
  expect(players.map((v) => v.jersey)).toEqual([0, 1, 2, 50]);
  expect(players.map((v) => v.id)).toEqual([122, 1, 123, 50]);
});
it('keeps #00 separate from #0 without changing automatic assignments', () => {
  const players = [player(1, 0), player(2, '00')];
  expect(jerseyNumber([])).toBe(0);
  expect(jerseyNumber([players[0]])).toBe(1);
  expect(jerseyNumber(players, '00', 2)).toBe('00');
  expect(() => jerseyNumber(players, '00')).toThrow(/unavailable/);
  expect(() => jerseyNumber(players, 0)).toThrow(/unavailable/);
  players[1].archived = true;
  expect(jerseyNumber(players, '00')).toBe('00');
  expect(availableNumbers(players)).not.toContain(0);
});
it('uses #00 if it is the last free number', () => {
  const players = Array.from({ length: 1000 }, (_, i) => player(i + 1, i));
  expect(jerseyNumber(players)).toBe('00');
  players.push(player(1001));
  assignLegacyNumbers(players);
  expect(players.at(-1)?.jersey).toBe('00');
  expect(() => jerseyNumber(players)).toThrow(/taken/);
});
it('opens 100–999 only after 0–99 are taken', () => {
  const players = Array.from({ length: 100 }, (_, i) => player(i + 1, i));
  expect(availableNumbers(players)).toHaveLength(901);
  expect(jerseyNumber(players)).toBe(100);
  expect(availableNumbers(players, 1)).toContain(999);
  players.push(player(101, 500));
  players.shift();
  expect(availableNumbers(players)).toEqual(['00', 0]);
  expect(jerseyNumber(players, 500, 101)).toBe(500);
  expect(() => jerseyNumber(players, 501)).toThrow();
});
