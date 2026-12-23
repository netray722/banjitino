import { changePlayer, initialRoster, preview } from './roster';
import { BLANK } from '../../../domain/pickup.constants';
import type { Game, Sheet } from '../../../domain/pickup.types';
import { box } from '../../../domain/scorebook/box-score';

describe('Roster editing', () => {
  const game: Game = { id: 1, winner: 0, teams: [[1, 2], [3]], changes: [] };
  const sheet: Sheet = {
    ...BLANK,
    totals: { 1: { reb: 2 } },
    events: [
      { kind: 'two', player: 1, other: 2 },
      { kind: 'sub', player: 1, other: 4 },
      { kind: 'miss3', player: 3, blocker: 4, rebound: 2 },
    ],
  };
  const original = { ...sheet, roster: initialRoster(game, sheet) };
  it('transfers totals and linked plays including substitutions to a replacement', () => {
    const next = changePlayer(original, 1, 5, 0, 'starters');
    expect(next.totals).toEqual({ 5: { reb: 2 } });
    expect(next.events[1].player).toBe(5);
    expect(box(game, next, false, true).lines[5].pts).toBe(2);
    expect(original.events[0].player).toBe(1);
  });
  it('keeps unresolved links and reports every affected play for review', () => {
    const next = changePlayer(original, 2, 0, 0, 'starters');
    expect(next.events).toEqual(original.events);
    expect([...preview(game, next, false).issues.keys()]).toEqual([0, 2]);
    expect(() => box(game, next, false, true)).toThrow();
    const restored = changePlayer(next, 0, 2, 0, 'starters');
    expect(preview(game, restored, false).issues.size).toBe(0);
  });
  it('flags substitution conflicts when a substitute is removed or moved', () => {
    expect(original.roster.subs[0]).toEqual([4]);
    for (const id of [0, 4]) {
      const next = changePlayer(original, 4, id, 1, 'subs');
      expect(preview(game, next, false).issues.has(1)).toBe(true);
    }
  });
});
