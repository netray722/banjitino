import { z } from 'zod';
import { FRAMES, LIGHTS, MOTIONS, OPTIONS } from '../domain/player-face/card';
import type { CardDesign } from '../domain/player-face/card.types';
import { CATALOG, CARD_STYLES, PARTS, DEFAULT_LOOK } from '../domain/player-face/catalog.constants';
import type { Appearance, Character, Avatar } from '../domain/player-face/appearance.types';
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
const choices = {
  style: z.enum(OPTIONS.style),
  body: z.enum(OPTIONS.body),
  pose: z.enum(OPTIONS.pose),
  shorts: z.enum(OPTIONS.shorts),
  shoes: z.enum(OPTIONS.shoes),
  ball: z.enum(OPTIONS.ball),
  border: z.enum(OPTIONS.border),
  finish: z.enum(OPTIONS.finish),
  lettering: z.enum(OPTIONS.lettering),
  playstyle: z.enum(OPTIONS.playstyle),
  move: z.enum(OPTIONS.move),
  celebration: z.enum(OPTIONS.celebration),
};
const design: z.ZodType<CardDesign> = z.strictObject({
  ...choices,
  season: z.int().positive().optional(),
  frame: z.enum(FRAMES).optional(),
  lighting: z.enum(LIGHTS).optional(),
  motion: z.enum(MOTIONS).optional(),
  favorite: z.string().trim().max(48),
  badges: z
    .array(z.string().min(1).max(180))
    .max(3)
    .refine((a) => new Set(a).size === a.length),
});
const fields = {
  name: z.string().trim().min(1).max(24).optional(),
  design: design.optional(),
  key: z.union([z.enum(['default', 'custom']), preset]),
  card: z.union([z.enum(CARD_STYLES), z.literal('Arcade')]),
  character: character.optional(),
};
const saved = z
  .strictObject({ ...fields, name: z.string().trim().min(1).max(24) })
  .refine((p) => p.key !== 'custom' || !!p.character);
export const appearanceSchema = z
  .strictObject({
    ...fields,
    saved: z.array(saved).max(4).optional(),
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

export function removeExpiredEffects(look: Appearance, season?: number) {
  for (const item of [look, ...(look.saved ?? [])]) {
    const d = item.design;
    if (d && (!season || d.season !== season)) {
      delete d.season;
      delete d.frame;
      delete d.lighting;
      delete d.motion;
    }
  }
  return look;
}
