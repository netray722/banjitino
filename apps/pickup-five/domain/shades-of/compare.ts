import type { League } from '../pickup.types';
import { box } from '../scorebook/box-score';
import { PROFILES, WEIGHTS, STYLE_SCALES } from './profiles.constants';
import type { Comparison, Contributions, Tendency } from './shades-of.types';

const profiles = Object.entries(PROFILES);
const keys = ['tpa', 'ast', 'fga', 'reb', 'stl', 'blk'] as const;

function tendencies(games: Contributions[]): Tendency[] {
  return keys.map((key, i) => {
    let count = 0,
      total = 0;
    for (const game of games) {
      count += game.player[i];
      total += key === 'tpa' ? game.player[2] : game.team[i];
    }
    // Ten opportunities carry half weight. Zero opportunities add no distance.
    const confidence = total ** 2 / (total ** 2 + 10 ** 2);
    return {
      count,
      total,
      share: total ? (100 * count) / total : 0,
      weight: WEIGHTS[i] * confidence,
    };
  });
}

// Compare the balance of contributions separately from overall involvement.
// Shot mix is already personal, so only the five team shares are rescaled.
// Limit the multiplier to 2x to avoid turning very small totals into big roles.
function roleScale(shares: readonly number[], style: Tendency[]) {
  let sum = 0,
    weights = 0;
  for (let i = 1; i < style.length; i++) {
    sum += style[i].weight * shares[i];
    weights += style[i].weight;
  }
  return sum ? Math.min(2, (20 * weights) / sum) : 1;
}

function rank(style: Tendency[], positions: string[]) {
  const observed = style.map((t) => t.share);
  const scale = roleScale(observed, style);
  const candidates = positions.length
    ? profiles.filter(([, profile]) =>
        profile.positions.some((position) => positions.includes(position)),
      )
    : profiles;
  return candidates
    .map(([name, { target }]) => {
      const targetScale = roleScale(target, style);
      let sum = 0;
      for (let i = 0; i < style.length; i++) {
        const gap = observed[i] - target[i];
        const roleGap = i === 0 ? gap : observed[i] * scale - target[i] * targetScale;
        sum += (style[i].weight * (0.65 * roleGap ** 2 + 0.35 * gap ** 2)) / STYLE_SCALES[i] ** 2;
      }
      return { name, distance: Math.sqrt(sum) };
    })
    .sort((a, b) => a.distance - b.distance);
}

function explain(style: Tendency[], name: string, games: number) {
  const { target } = PROFILES[name];
  const [arc, assists, shots, boards, steals, blocks] = style;
  const fact = (t: Tendency, label: string) =>
    t.total === 1
      ? 'your team’s only ' + label
      : t.count + ' of your team’s ' + t.total + ' ' + label + 's';
  const facts = [
    arc.share >= 33
      ? 'took ' + arc.count + ' of your ' + arc.total + ' shots from beyond the arc'
      : 'took ' + (arc.total - arc.count) + ' of your ' + arc.total + ' shots inside the arc',
    'recorded ' + fact(assists, 'assist'),
    'took ' + fact(shots, 'shot'),
    'grabbed ' + fact(boards, 'rebound'),
    'had ' + fact(steals, 'steal'),
    'had ' + fact(blocks, 'block'),
  ];
  // Prefer distinctive traits both profiles share, backed by enough observations.
  const evidence = style
    .map(({ share, weight, total, count }, i) => {
      const base = i === 0 ? 33 : 20;
      const direction = i === 0 && share < base ? -1 : 1;
      const shared = Math.min(direction * (share - base), direction * (target[i] - base));
      return {
        text: facts[i],
        shooting: i === 0 || i === 2,
        count,
        total,
        score: weight * (Math.max(0, shared) / STYLE_SCALES[i]) ** 2,
        gap: Math.abs(share - target[i]) / STYLE_SCALES[i],
      };
    })
    .filter((t, i) => t.total > 0 && (i === 0 ? t.total >= 5 : t.count > 0));
  evidence.sort((a, b) => b.score - a.score || a.gap - b.gap);
  const [first, ...others] = evidence;
  if (!first) return 'There are too few recorded plays to explain this match.';
  // Prefer two different parts of the player’s game over two shot counts.
  const second = others.find((t) => t.score > 0 && !(first.shooting && t.shooting));
  return (
    'Across ' + games + ' games, you ' + first.text + (second ? ' and ' + second.text : '') + '.'
  );
}

export function shouldSwitch(current: number, challenger: number) {
  return challenger < current && challenger <= current * 0.9;
}

function compare(
  games: Contributions[],
  positions: string[],
  current?: string,
): Comparison | undefined {
  const style = tendencies(games);
  if (!style.some((t) => t.count > 0)) return undefined;
  const distances = rank(style, positions);
  if (!distances.length) return undefined;
  const previous = distances.find((p) => p.name === current);
  const best = distances[0];
  const primary =
    previous && !shouldSwitch(previous.distance, best.distance) ? previous.name : best.name;
  return {
    primary,
    alternatives: distances
      .filter((p) => p.name !== primary)
      .slice(0, 2)
      .map((p) => p.name),
    explanation: explain(style, primary, games.length),
  };
}

// Replay closed nights in order. Backdated corrections, withdrawals and restores
// then follow the same switch rule as the original results, without stored rankings.
export function comparisons(league: League) {
  const positions = new Map(league.players.map((p) => [p.id, p.positions]));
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
      const match = compare(games, positions.get(id) ?? [], results.get(id)?.primary);
      if (match) results.set(id, match);
      else results.delete(id);
    }
  }
  return results;
}
