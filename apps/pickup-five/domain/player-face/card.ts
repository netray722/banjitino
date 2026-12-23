import type { CardDesign } from './card.types';
export const REACTIONS = [
  'Fist bump',
  'On fire',
  'Great teammate',
  'Let’s hoop',
  'Respect',
] as const;
export const OPTIONS = {
  style: ['Premium', 'Street', 'Arcade', 'Classic', 'Legendary'],
  body: ['Athletic', 'Lean', 'Strong'],
  pose: ['Standing', 'Dribbling', 'Shooting'],
  shorts: ['Matching', 'Ink', 'Ivory', 'Orange'],
  shoes: ['Ivory', 'Ink', 'Orange', 'Electric'],
  ball: ['Orange', 'Night', 'Gold'],
  border: ['Steel', 'Copper', 'Neon'],
  finish: ['Satin', 'Matte', 'Holographic'],
  lettering: ['Sport', 'Block', 'Serif'],
  playstyle: ['All-around', 'Playmaker', 'Sharpshooter', 'Defender', 'Slasher', 'Rebounder'],
  move: ['Crossover', 'Fadeaway', 'Euro step', 'Step back', 'Hook shot', 'Spin move'],
  celebration: ['Bounce', 'Flight', 'Flame'],
} as const;
export type Choice = keyof typeof OPTIONS;
export const BASE: CardDesign = {
  ...(Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, v[0]])) as Record<
    Choice,
    string
  >),
  favorite: '',
  badges: [],
};
export const REWARDS = [
  ['Rookie', 'badges', 'Rookie', 'nights', 1, 'Common'],
  ['Neon border', 'border', 'Neon', 'nights', 5, 'Rare'],
  ['Holographic finish', 'finish', 'Holographic', 'nights', 10, 'Epic'],
  ['Flight celebration', 'celebration', 'Flight', 'nights', 25, 'Epic'],
  ['Legendary frame', 'style', 'Legendary', 'nights', 50, 'Legendary'],
] as const;
export type Reward = (typeof REWARDS)[number];
export type Progress = { nights: number };
export function unlocked(r: Reward, p: Progress) {
  return p[r[3]] >= r[4];
}
export function available(field: string, value: string, p: Progress) {
  const r = REWARDS.find((item) => item[1] === field && item[2] === value);
  return !r || unlocked(r, p);
}
export function hasAccess(look: { card: string; design?: CardDesign }, p: Progress) {
  const d = look.design ?? BASE;
  return (
    available('card', look.card, p) &&
    Object.entries(d).every(([k, v]) =>
      Array.isArray(v) ? v.every((b) => available('badges', b, p)) : available(k, v, p),
    )
  );
}
