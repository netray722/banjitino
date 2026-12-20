export const SHOOTING_COLUMNS = [
  { label: 'FG%', keys: ['fgm', 'fga'] },
  { label: '3P%', keys: ['tpm', 'tpa'] },
  { label: 'FT%', keys: ['ftm', 'fta'] },
  { label: 'eFG%', keys: ['fgm', 'tpm', 'fga'] },
] as const;

export const ACTIONS = [
  'Made shot',
  'Miss',
  'Assist',
  'Rebound',
  'Block',
  'Steal',
  'Turnover',
  'Foul',
  'Free throws',
  'Substitution',
];
export const SHORTCUTS: Record<string, string> = {
  a: 'Assist',
  r: 'Rebound',
  s: 'Steal',
  b: 'Block',
  t: 'Turnover',
  f: 'Foul',
};
export const EVENTS = {
  two: 'Made 2',
  three: 'Made 3',
  miss2: 'Missed 2',
  miss3: 'Missed 3',
  block: 'Block',
  assist: 'Assist',
  rebound: 'Rebound',
  steal: 'Steal',
  turnover: 'Turnover',
  offensive: 'Offensive foul',
  foul: 'Foul',
  shooting: 'Shooting foul',
  free: 'Free throws',
  sub: 'Substitution',
};
