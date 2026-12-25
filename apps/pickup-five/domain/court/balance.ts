import { POSITIONS } from '../pickup.constants';
import type { League, Night, Rating, Split, Teams } from '../pickup.types';
import { ratings } from '../leaders/standings';
import { participants } from '../scorebook/box-score';
export function splits(ids: number[]) {
  const results: Teams[] = [];
  function choose(a: number[], start: number) {
    if (a.length === 5) {
      results.push([a, ids.filter((id) => !a.includes(id))]);
      return;
    }
    for (let i = start; i <= ids.length - (5 - a.length); i++) choose([...a, ids[i]], i + 1);
  }
  choose([ids[0]], 1);
  return results;
}
export function evaluator(l: League, n: Night) {
  const rate = { ...ratings(l), ...l.balancingRatings };
  const roles = new Map(l.players.map((p) => [p.id, p.positions]));
  const previous = n.games.map((g) => participants(g.teams, g.changes));
  return (teams: Teams): Split => {
    const similarity = (key: keyof Rating) =>
      100 -
      Math.abs(
        teams[0].reduce((t, id) => t + rate[id][key], 0) -
          teams[1].reduce((t, id) => t + rate[id][key], 0),
      ) /
        5;
    const diff = POSITIONS.map((role) =>
      teams.map((t) => t.filter((id) => roles.get(id)?.includes(role)).length),
    );
    const total = diff.reduce((sum, [a, b]) => sum + a + b, 0);
    const rolesScore = total
      ? 100 * (1 - diff.reduce((sum, [a, b]) => sum + Math.abs(a - b), 0) / total)
      : 100;
    let repeats = 0;
    for (const past of previous)
      for (const old of past)
        for (const team of teams) {
          const size = team.filter((id) => old.includes(id)).length;
          repeats += (size * (size - 1)) / 2;
        }
    const variety = 100 - (100 * repeats) / (20 * (previous.length || 1));
    const ability = similarity('ability');
    return {
      teams,
      similarity: ability,
      roles: rolesScore,
      variety,
      value: 0.5 * ability + 0.25 * rolesScore + 0.15 * variety + 0.1 * similarity('form'),
    };
  };
}
