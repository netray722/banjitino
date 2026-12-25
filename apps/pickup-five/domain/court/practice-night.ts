import { apply } from '../league';
import { ratings } from '../leaders/standings';
import { EMPTY, POSITIONS } from '../pickup.constants';
import type { League, Side } from '../pickup.types';
import { jerseyNumber } from '../jersey-numbers';
import type { PracticeSetup } from './practice-night.types';

export function practiceNight(source: League, setup: PracticeSetup, date: string) {
  const league = structuredClone(EMPTY);
  if (!setup.fictional) {
    league.players = structuredClone(source.players.filter((p) => !p.archived));
    league.serial = source.serial;
    league.balancingRatings = ratings(source);
  }
  if (setup.fictional || setup.scenario !== 'empty') {
    while (league.players.length < 12) {
      const i = league.players.length;
      league.players.push({
        id: ++league.serial,
        name: 'Practice ' + (i + 1),
        jersey: jerseyNumber(league.players),
        positions: [POSITIONS[i % POSITIONS.length]],
        rating: 2 + (i % 3),
      });
    }
  }
  apply(
    league,
    {
      type: 'night',
      name: 'Practice Night',
      season: 0,
      historical: false,
      date,
      free: setup.free,
    },
    'admin',
  );
  if (setup.scenario === 'empty') return league;
  for (const { id } of league.players.slice(0, 12)) {
    apply(league, { type: 'checkIn', id }, 'admin');
  }
  if (setup.scenario === 'check-in' || setup.scenario === 'teams') return league;
  apply(league, { type: 'start', mode: setup.mode, basket: 2 }, 'admin');
  // Seed real plays so undo, substitutions and the Advanced draft agree with the score.
  const teams = league.nights[0].active!.teams;
  const baskets = setup.scenario === 'tied' ? 16 : 5;
  for (let i = 0; i < baskets; i++) {
    const side: Side = i % 2 ? 1 : 0;
    const player = setup.mode === 'Advanced' ? teams[side][Math.floor(i / 2) % 5] : undefined;
    apply(
      league,
      { type: 'score', event: { kind: 'two', side, player, substitutions: 0 } },
      'admin',
    );
  }
  return league;
}
