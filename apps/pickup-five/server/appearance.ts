import { z } from 'zod';
import { PARTS, PLAYSTYLES } from '../domain/player-face/catalog.constants';
import { startingAvatar } from '../domain/player-face/card';
import type { Appearance } from '../domain/player-face/appearance.types';

const choice = (options: readonly string[]) =>
  z
    .int()
    .min(0)
    .max(options.length - 1);
export const appearanceSchema = z.strictObject({
  avatar: z.strictObject({
    skin: choice(PARTS.skin),
    hair: choice(PARTS.hair),
    color: choice(PARTS.color),
    jersey: choice(PARTS.jersey),
    shoes: choice(PARTS.shoes),
  }),
  playstyle: z.enum(PLAYSTYLES),
});

// Ignore retired top-level settings in storage. New submissions still use the strict schema.
const storedAppearance = z.object(appearanceSchema.shape);

export function readAppearance(id: number, value?: string | null): Appearance {
  // Old presets and saved looks have a different shape. Leave legacy storage
  // alone until the member publishes a new appearance.
  if (value) {
    const saved = storedAppearance.safeParse(JSON.parse(value));
    if (saved.success) return saved.data;
  }
  return { avatar: startingAvatar(id), playstyle: 'All-around' };
}
