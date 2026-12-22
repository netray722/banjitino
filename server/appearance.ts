import { z } from 'zod';
import {
  CATALOG,
  CARD_STYLES,
  PARTS,
  DEFAULT_LOOK,
} from '../src/app/player-face/catalog.constants';
import type { Appearance, Character, Avatar } from '../src/app/player-face/appearance.types';
const keys = new Set(CATALOG.map((p) => p.key));
const preset = z.string().refine((key) => keys.has(key));
const indexes = Object.fromEntries(
  Object.entries(PARTS).map(([k, options]) => [
    k,
    z
      .int()
      .min(0)
      .max(options.length - 1),
  ]),
) as Record<keyof typeof PARTS, z.ZodInt>;
const character: z.ZodType<Character> = z.strictObject({
  ...indexes,
  number: z.int().min(0).max(999),
});
export const appearanceSchema = z
  .strictObject({
    key: z.union([z.enum(['default', 'custom']), preset]),
    card: z.enum(CARD_STYLES),
    character: character.optional(),
    favorites: z.array(preset).max(CATALOG.length),
    recent: z.array(preset).max(12),
  })
  .refine((p) => p.key !== 'custom' || !!p.character);

export function readAppearance(value: string | null): Appearance {
  if (!value) return DEFAULT_LOOK;
  const result = appearanceSchema.safeParse(JSON.parse(value));
  return result.success ? result.data : DEFAULT_LOOK;
}

export function visibleAvatar(look: Appearance, name: string): Avatar {
  if (look.key === 'custom') return { key: 'custom', character: look.character };
  if (look.key === 'default')
    return {
      key: 'default',
      initials: name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join('')
        .toUpperCase(),
    };
  return { key: look.key };
}
