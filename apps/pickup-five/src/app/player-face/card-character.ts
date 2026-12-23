import type { Character } from '../../../domain/player-face/appearance.types';
import { CATALOG, STARTER } from '../../../domain/player-face/catalog.constants';
import { BADGES } from './badges.constants';
import { PORTRAITS } from './portraits.constants';

// Role and special presets use their catalog color and a stable kit on the card.
export function cardCharacter(key: string, custom?: Character, number = 5, id = 0): Character {
  if (key === 'custom' && custom) return { ...custom, number };
  if (PORTRAITS[key]) return { ...PORTRAITS[key], number };
  const badge = BADGES[key];
  if (!badge)
    return {
      ...STARTER,
      number,
      jersey: key ? STARTER.jersey : id % 12,
      kit: key ? STARTER.kit : id % 3,
    };
  const i = CATALOG.findIndex((item) => item.key === key);
  return {
    ...STARTER,
    number,
    jersey: badge.bg,
    hair: i % 10,
    skin: i % 7,
    kit: i % 3,
    gear: i % 5,
    expression: i % 4,
  };
}
