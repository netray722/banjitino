import { apply } from '../league';
import { ratings } from '../leaders/standings';
import { EMPTY } from '../pickup.constants';
import { practiceNight } from './practice-night';
import type { PracticeSetup } from './practice-night.types';
import { liveScore } from './live-score';
import { waiting } from './rotation';

const date = '2026-12-24';
const setup: PracticeSetup = { scenario: 'live', fictional: true, mode: 'Live', free: false };

describe('Practice Night', () => {
  it('keeps the copied roster and ratings separate from an ongoing league game', () => {
    const league = practiceNight(EMPTY, setup, date);
    league.players[0].name = 'Jamie';
    league.players.push({ id: ++league.serial, name: 'Archived', archived: true, positions: [] });
    const original = structuredClone(league);
    const copy = practiceNight(league, { ...setup, scenario: 'empty', fictional: false }, date);
    expect(copy.players).toHaveLength(12);
    expect(copy.players[0].name).toBe('Jamie');
    expect(copy.balancingRatings).toEqual(ratings(league));
    expect(copy.nights).toHaveLength(1);
    expect(copy.nights[0].attendance).toEqual([]);
    copy.players[0].positions.push('Wing');
    apply(
      copy,
      { type: 'register', player: { name: 'Guest', positions: [] }, checkIn: true },
      'admin',
      ['register', 'checkIn'],
    );
    expect(copy.nights[0].attendance).toEqual([copy.serial]);
    expect(league).toEqual(original);
  });

  it('prepares both attendance and lineup shortcuts even with a small roster', () => {
    for (const scenario of ['check-in', 'teams'] as const) {
      const league = practiceNight(EMPTY, { ...setup, scenario, fictional: false }, date);
      const night = league.nights[0];
      expect(night.spots).toHaveLength(12);
      expect(night.proposal?.flat()).toHaveLength(10);
      expect(waiting(night)).toHaveLength(2);
      expect(night.active).toBeUndefined();
    }
  });

  it('runs live scoring, rotation, another game and closing without modifying the source', () => {
    const league = practiceNight(EMPTY, setup, date);
    const n = league.nights[0];
    expect(liveScore(n.active?.tracker)).toEqual([6, 4]);
    apply(league, { type: 'correctPlay', direction: 'undo' }, 'admin');
    expect(liveScore(n.active?.tracker)).toEqual([4, 4]);
    apply(league, { type: 'correctPlay', direction: 'redo' }, 'admin');
    apply(league, { type: 'finish', winner: 0 }, 'admin');
    apply(league, { type: 'start', mode: 'Quick' }, 'admin');
    apply(league, { type: 'finish', winner: 1 }, 'admin');
    apply(league, { type: 'closeNight' }, 'admin');
    expect(n.closed).toBe(true);
    expect(n.games).toHaveLength(2);
    expect(EMPTY.nights).toEqual([]);
  });

  it('keeps seeded Advanced plays valid through substitution, publication and a one-point win', () => {
    const source = practiceNight(EMPTY, setup, date);
    const before = structuredClone(source);
    const league = practiceNight(
      source,
      { ...setup, scenario: 'tied', mode: 'Advanced', free: true },
      date,
    );
    const n = league.nights[0];
    expect(liveScore(n.active?.tracker)).toEqual([16, 16]);
    apply(league, { type: 'sub', id: n.active!.teams[0][0] }, 'admin');
    const player = n.active!.changes[0].other!;
    apply(
      league,
      { type: 'score', event: { kind: 'free', side: 0, player, substitutions: 1 } },
      'admin',
    );
    apply(league, { type: 'finish', winner: 0 }, 'admin');
    const g = n.games[0];
    expect(g.score).toEqual([17, 16]);
    apply(
      league,
      { type: 'sheet', id: g.id, sheet: { ...g.draft, complete: true }, publish: true },
      'admin',
    );
    expect(g.published?.complete).toBe(true);
    expect(source).toEqual(before);
  });
});
