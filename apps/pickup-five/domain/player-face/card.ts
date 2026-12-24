import { BORDERS, PARTS } from './catalog.constants';
import type { Avatar, SeasonBorder } from './appearance.types';
import type { League } from '../pickup.types';

// The permanent roster ID seeds a repeatable shuffle. Guests need no account
// or database write to keep their starting appearance across visits and claims.
export function startingAvatar(id: number): Avatar {
  let seed = id;
  function pick(choices: readonly string[]) {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), seed | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) % choices.length;
  }
  return {
    skin: pick(PARTS.skin),
    hair: pick(PARTS.hair),
    color: pick(PARTS.color),
    jersey: pick(PARTS.jersey),
    shoes: pick(PARTS.shoes),
  };
}

export function seasonBorder(count: number): SeasonBorder {
  let border: SeasonBorder = 'Standard';
  for (const [threshold, tier] of BORDERS) {
    if (count < threshold) break;
    border = tier;
  }
  return border;
}

export function seasonAttendance(league: League) {
  const season = league.seasons.at(-1);
  const counts = new Map<number, number>();
  if (season) {
    for (const night of league.nights) {
      if (night.closed && night.season === season.id) {
        for (const id of new Set(night.attendance)) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
  }
  return counts;
}
