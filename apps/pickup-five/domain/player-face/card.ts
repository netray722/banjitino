import type { CardDesign, Progress } from './card.types';
export type { Progress } from './card.types';
export const REACTIONS = [
  'Fist bump',
  'On fire',
  'Great teammate',
  'Let’s hoop',
  'Respect',
] as const;
export const OPTIONS = {
  style: [
    'Premium',
    'Street',
    'Arcade',
    'Classic',
    'Elite',
    'Legendary',
    'Titanium',
    'Heritage',
    'Hall of Fame',
  ],
  body: ['Athletic', 'Lean', 'Strong'],
  pose: ['Standing', 'Dribbling', 'Shooting'],
  shorts: ['Matching', 'Ink', 'Ivory', 'Orange'],
  shoes: ['Ivory', 'Ink', 'Orange', 'Electric'],
  ball: ['Orange', 'Night', 'Gold'],
  border: ['Steel', 'Copper', 'Neon'],
  finish: ['Satin', 'Matte', 'Holographic', 'Ripple', 'Facets', 'Supernova'],
  lettering: ['Sport', 'Block', 'Serif', 'Varsity'],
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
  ['Varsity lettering', 'lettering', 'Varsity', 'nights', 75, 'Legendary'],
  ['Black titanium', 'style', 'Titanium', 'nights', 100, 'Legendary'],
  ['Heritage edition', 'style', 'Heritage', 'nights', 150, 'Legendary'],
  ['Hall of Fame', 'style', 'Hall of Fame', 'nights', 200, 'Legendary'],
] as const;

export const FRAMES = ['Bronze', 'Silver', 'Gold', 'Diamond', 'Prismatic'] as const;
export const LIGHTS = ['Spotlight', 'Afterglow'] as const;
export const MOTIONS = ['Aurora', 'Lightning', 'Galaxy', 'Inferno', 'Royal'] as const;
export const FREE_BADGES = ['Hooper', 'Team first', 'Hustle'] as const;
export type Reward = readonly [
  string,
  keyof CardDesign,
  string,
  'nights' | 'season' | 'goal' | 'badge' | 'free',
  number,
  string,
  string?,
];
export const SEASON_REWARDS: Reward[] = [
  ['Bronze border', 'frame', 'Bronze', 'season', 2, 'Common'],
  ['Silver border', 'frame', 'Silver', 'season', 3, 'Rare'],
  ['Spotlight', 'lighting', 'Spotlight', 'season', 3, 'Rare'],
  ['Gold border', 'frame', 'Gold', 'season', 5, 'Epic'],
  ['Afterglow', 'lighting', 'Afterglow', 'season', 5, 'Epic'],
  ['Diamond border', 'frame', 'Diamond', 'season', 8, 'Epic'],
  ...MOTIONS.map((v): Reward => [v + ' motion', 'motion', v, 'season', 9, 'Legendary']),
  ['Prismatic border', 'frame', 'Prismatic', 'season', 10, 'Legendary'],
];
export const GLOWS = ['Skyline', 'Ember', 'Nebula'] as const;
export const GOALS = [
  ['streak-3', 'Regular', 'best', 3, 'consecutive nights'],
  ['streak-5', 'On a roll', 'best', 5, 'consecutive nights'],
  ['streak-8', 'Mainstay', 'best', 8, 'consecutive nights'],
  ['team-5', 'New faces', 'teammates', 5, 'different teammates'],
  ['team-10', 'Social butterfly', 'teammates', 10, 'different teammates'],
  ['team-15', 'The connector', 'teammates', 15, 'different teammates'],
  ['attendance', 'Full house', 'checkIns', 50, 'league check-ins'],
  ['games', 'Game on', 'games', 50, 'league games'],
  ['pairs', 'Mix it up', 'pairs', 50, 'distinct teammate pairs'],
] as const;
// Key designs by permanent goal IDs so reordering goals cannot change ownership.
const goalDesigns: Record<(typeof GOALS)[number][0], readonly [keyof CardDesign, string, string]> =
  {
    'streak-3': ['finish', 'Ripple', 'Rare'],
    'streak-5': ['finish', 'Facets', 'Epic'],
    'streak-8': ['finish', 'Supernova', 'Legendary'],
    'team-5': ['glow', 'Skyline', 'Rare'],
    'team-10': ['glow', 'Ember', 'Epic'],
    'team-15': ['glow', 'Nebula', 'Legendary'],
    attendance: ['badges', 'Full house', 'Rare'],
    games: ['badges', 'Game on', 'Epic'],
    pairs: ['badges', 'Mix it up', 'Legendary'],
  };
export const GOAL_REWARDS: Reward[] = GOALS.map(([id, , , target]) => {
  const [field, value, rarity] = goalDesigns[id];
  const label =
    field === 'finish' ? value + ' foil' : field === 'glow' ? value + ' lighting' : value;
  return [label, field, value, 'goal', target, rarity, id];
});
export function badgeReward(badge: string): Reward {
  const frame = SEASON_REWARDS.find((r) => r[1] === 'frame' && badge.startsWith(r[2] + ' · '));
  return [
    badge,
    'badges',
    badge,
    'badge',
    frame?.[4] ?? 1,
    badge.startsWith('Perfect Attendance · ') ? 'Legendary' : (frame?.[5] ?? 'Common'),
  ];
}
export const ALL_REWARDS: readonly Reward[] = [...REWARDS, ...GOAL_REWARDS, ...SEASON_REWARDS];
export function requirement(r: Reward): string {
  const [, , value, kind, target, , goal] = r;
  if (kind === 'free') return 'Free';
  if (kind === 'nights') return target + ' career ' + (target === 1 ? 'night' : 'nights');
  if (kind === 'season')
    return target + ' Season Night' + (target === 1 ? '' : 's') + ' in one season';
  if (kind === 'badge') {
    if (value.startsWith('Perfect Attendance · ')) return 'Every completed Season Night';
    return target + ' Season Night' + (target === 1 ? '' : 's') + ' in that season';
  }
  const g = GOALS.find((a) => a[0] === goal)!;
  return (
    target +
    ' ' +
    g[4] +
    ' in one season' +
    (g[2] === 'best' || g[2] === 'teammates' ? '' : ' · Attend at least 1 night')
  );
}
export function seasonGrant(p: Progress) {
  return p.season && p.grants?.[p.season.id];
}
export function tier(nights: number) {
  return SEASON_REWARDS.filter((r) => r[1] === 'frame' && r[4] <= nights).at(-1)?.[2] ?? 'Standard';
}
export function seasonBadges(p: Progress) {
  const badges: string[] = [];
  for (const [id, g] of Object.entries(p.grants ?? {})) {
    if (g.perfect) badges.push('Perfect Attendance · ' + g.name);
    if (Number(id) !== p.season?.id && g.nights) badges.push(tier(g.nights) + ' · ' + g.name);
  }
  return [...new Set(badges)];
}
export function unlocked(r: Reward, p: Progress): boolean {
  if (r[3] === 'nights') return p.nights >= r[4];
  if (r[3] === 'free') return true;
  if (r[3] === 'goal') return Object.values(p.grants ?? {}).some((g) => g.earned.includes(r[6]!));
  if (r[3] === 'badge') return seasonBadges(p).includes(r[2]);
  const grant = seasonGrant(p);
  return !!grant && grant.nights >= r[4] && (r[1] !== 'motion' || grant.animation === r[2]);
}
export function available(field: string, value: string, p: Progress) {
  const r = ALL_REWARDS.find((item) => item[1] === field && item[2] === value);
  if (r) return unlocked(r, p);
  if (field === 'badges')
    return FREE_BADGES.some((b) => b === value) || seasonBadges(p).includes(value);
  if (field === 'border' || field === 'finish') return OPTIONS[field].some((x) => x === value);
  return true;
}
export function hasAccess(look: { card: string; design?: CardDesign }, p: Progress) {
  const d = look.design ?? BASE;
  if ((d.frame || d.lighting || d.motion || d.season) && (!p.season || d.season !== p.season.id))
    return false;
  return Object.entries(d).every(([key, v]) =>
    Array.isArray(v) ? v.every((b) => available(key, b, p)) : available(key, v, p),
  );
}
export function withEffect(
  design: CardDesign,
  field: 'frame' | 'lighting' | 'motion',
  value: string,
  season?: number,
) {
  const next = { ...design, season };
  if (value) next[field] = value;
  else delete next[field];
  if (!next.frame && !next.lighting && !next.motion) delete next.season;
  return next;
}
