import type { Game, Teams } from '../pickup.types';
import type { Combination, Mix, Comparison } from './advanced.types';
import type { evidence } from './game-evidence';
import { sum } from './performance';

function subsets(team: number[], visit: (ids: number[]) => void) {
  if (team.length > 5) return;
  const sorted = team.filter((id) => id > 0).sort((a, b) => a - b);
  for (let mask = 3; mask < 1 << sorted.length; mask++) {
    if ((mask & (mask - 1)) === 0) continue;
    visit(sorted.filter((_, i) => mask & (1 << i)));
  }
}
export function combinations() {
  const groups = new Map<string, Combination>(),
    mixes = new Map<string, Mix>();
  const group = (ids: number[]) => {
    const key = ids.join(',');
    let row = groups.get(key);
    if (!row)
      groups.set(
        key,
        (row = {
          ids,
          games: 0,
          wins: 0,
          scored: 0,
          margin: 0,
          pm: 0,
          intervalGames: 0,
          expectedGames: 0,
        }),
      );
    return row;
  };
  const add = (g: Game, data: ReturnType<typeof evidence>) => {
    const counted = new Set<Combination>();
    for (const [i, team] of data.full.entries()) {
      const won = Number(i === g.winner);
      subsets(team, (ids) => {
        const row = group(ids);
        row.games++;
        row.wins += won;
        if (g.score) {
          row.scored++;
          row.margin += g.score[i] - g.score[1 - i];
        }
      });
      if (team.length === 5)
        for (const kind of ['Positions', 'Playstyles'] as const) {
          const parts = team.map((id) => {
            const p = g.composition?.[id];
            return kind === 'Positions' ? p?.positions.slice().sort().join('/') : p?.playstyle;
          });
          if (!parts.every(Boolean)) continue;
          const label = parts.sort().join(' · ');
          const key = kind + label;
          const mix = mixes.get(key) ?? { label, kind, games: 0, wins: 0 };
          mix.games++;
          mix.wins += won;
          mixes.set(key, mix);
        }
    }
    for (const { teams, delta } of data.stints)
      teams.forEach((team, i) => {
        if (!data.confirmed[i]) return;
        subsets(team, (ids) => {
          const row = group(ids);
          row.pm += i ? -delta : delta;
          if (!counted.has(row)) row.intervalGames++;
          counted.add(row);
        });
      });
  };
  const residual = (teams: Teams, margin: number) =>
    teams.forEach((team, i) =>
      subsets(team, (ids) => {
        const row = group(ids);
        row.synergy = (row.synergy ?? 0) + (i ? -margin : margin);
        row.expectedGames++;
      }),
    );
  const finish = () =>
    [...groups.values()].map((g) => ({
      ...g,
      margin: g.scored ? g.margin / g.scored : 0,
      synergy: g.expectedGames ? g.synergy! / g.expectedGames : undefined,
    }));
  return { add, residual, finish, mixes };
}

export function comparisons(appearances: Map<number, { team: number[]; eff: number }[]>) {
  const rows: Comparison[] = [];
  for (const [id, games] of appearances) {
    const pairs = new Map<number, number[]>();
    const total = sum(games.map((g) => g.eff));
    for (const { team, eff } of games)
      for (const other of team) {
        if (id === other) continue;
        const withPlayer = pairs.get(other) ?? [];
        withPlayer.push(eff);
        pairs.set(other, withPlayer);
      }
    for (const [other, values] of pairs) {
      const withGames = values.length,
        withoutGames = games.length - withGames;
      if (withGames < 5 || withoutGames < 5) continue;
      const points = sum(values);
      rows.push({
        id,
        other,
        withGames,
        withoutGames,
        withEff: points / withGames,
        withoutEff: (total - points) / withoutGames,
      });
    }
  }
  return rows;
}
