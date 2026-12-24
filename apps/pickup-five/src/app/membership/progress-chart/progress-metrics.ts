import type { PersonalGame } from '../../../../domain/membership/membership.types';
import type { Key } from '../../../../domain/pickup.types';
import { KEYS } from '../../../../domain/pickup.constants';

export function metric(games: PersonalGame[], key: string) {
  let sum = 0,
    count = 0,
    weight = 0;
  for (const { published, stats: s, won } of games) {
    if (key === 'Win%') {
      if (typeof won === 'boolean') {
        if (won) sum += 100;
        count++;
        weight++;
      }
      continue;
    }
    if (!published) continue;
    const { pts, reb, ast, stl, blk, tov, fgm, fga, ftm, fta, tpm, tpa } = s;
    const pair =
      key === 'FG%'
        ? [fgm, fga]
        : key === '3P%'
          ? [tpm, tpa]
          : key === 'FT%'
            ? [ftm, fta]
            : undefined;
    if (pair) {
      const [makes, attempts] = pair;
      if (makes == null || !attempts) continue;
      sum += 100 * makes;
      weight += attempts;
    } else {
      const v =
        key === 'EFF'
          ? pts! + reb! + ast! + stl! + blk! - tov! - (fga! - fgm!) - (fta! - ftm!)
          : KEYS.includes(key as Key)
            ? s[key as Key]
            : undefined;
      if (v == null || !Number.isFinite(v)) continue;
      sum += v;
      weight++;
    }
    count++;
  }
  return { value: weight ? sum / weight : undefined, count };
}
export function rolling(values: (number | undefined)[], size: number) {
  const window: number[] = [];
  return values.map((v) => {
    if (v == null) return undefined;
    window.push(v);
    if (window.length > size) window.shift();
    return window.length === size ? window.reduce((a, b) => a + b, 0) / size : undefined;
  });
}
