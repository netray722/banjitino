import type { League } from '../pickup.types';
import { box } from '../scorebook/box-score';
import { PROFILES, WEIGHTS } from './profiles.constants';
import type { Comparison, Contributions } from './shades-of.types';

const profiles = Object.entries(PROFILES);
const keys = ['tpa', 'ast', 'fga', 'reb', 'stl', 'blk'] as const;
const traits = [
  'shooting from beyond the arc',
  'setting up teammates',
  'taking a large share of your team’s shots',
  'collecting rebounds',
  'coming up with steals',
  'blocking shots',
];

function tendencies(games: Contributions[]) {
  return keys.map((_, i) => {
    let count = 0,
      total = 0;
    for (const game of games) {
      count += game.player[i];
      total += i === 0 ? game.player[2] : game.team[i];
    }
    // A team with no blocks gives no evidence about who protects the rim.
    if (!total) return undefined;
    // Soften rare events so that one steal or block cannot define a player.
    const prior = i >= 4 ? 5 : 0;
    return (100 * (count + prior / 5)) / (total + prior);
  });
}

export function shouldSwitch(current: number, challenger: number) {
  return challenger < current && challenger <= current * 0.9;
}

function compare(games: Contributions[], current?: string): Comparison {
  const style = tendencies(games);
  const distances = profiles
    .map(([name, target]) => {
      let sum = 0;
      for (let i = 0; i < style.length; i++) {
        const value = style[i];
        if (value !== undefined) sum += WEIGHTS[i] * (value - target[i]) ** 2;
      }
      return { name, distance: Math.sqrt(sum) };
    })
    .sort((a, b) => a.distance - b.distance);
  const previous = distances.find((p) => p.name === current);
  const best = distances[0];
  const primary =
    previous && !shouldSwitch(previous.distance, best.distance) ? previous.name : best.name;
  const target = PROFILES[primary];
  const shared = style
    .map((value, i) => ({
      label: traits[i],
      strength: value === undefined ? 0 : Math.min(value, target[i]) - (i === 0 ? 30 : 20),
    }))
    .filter((t) => t.strength > 0)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 2);
  return {
    primary,
    alternatives: distances
      .filter((p) => p.name !== primary)
      .slice(0, 2)
      .map((p) => p.name),
    explanation: shared.length
      ? 'Your game resembles ' +
        primary +
        '’s when it comes to ' +
        shared.map((t) => t.label).join(' and ') +
        '.'
      : 'Your recent games show a similar mix of shooting, playmaking and defense, with no single standout tendency.',
  };
}

// Replay closed nights in order. Backdated corrections, withdrawals and restores
// then follow the same switch rule as the original results, without stored rankings.
export function comparisons(league: League) {
  const windows = new Map<number, Contributions[]>();
  const results = new Map<number, Comparison>();
  const nights = league.nights
    .filter((n) => n.closed)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  for (const night of nights) {
    const changed = new Set<number>();
    for (const game of night.games) {
      if (!game.published?.complete) continue;
      const { all, lines } = box(game, game.published, night.free);
      for (const side of all) {
        const team = keys.map((k) => side.reduce((sum, id) => sum + (lines[id][k] ?? 0), 0));
        for (const id of side) {
          const games = windows.get(id) ?? [];
          games.push({ player: keys.map((k) => lines[id][k] ?? 0), team });
          if (games.length > 20) games.shift();
          windows.set(id, games);
          if (games.length >= 5) changed.add(id);
        }
      }
    }
    for (const id of changed) {
      const games = windows.get(id)!;
      results.set(id, compare(games, results.get(id)?.primary));
    }
  }
  return results;
}
