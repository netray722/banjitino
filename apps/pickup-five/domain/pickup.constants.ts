import type { Key, League, Sheet, Teams } from './pickup.types';
export const MVP_MINIMUMS = { games: 5, attendance: 30, coverage: 60 };
export const EMPTY: League = {
  serial: 0,
  players: [],
  seasons: [],
  nights: [],
  minimums: [
    { games: 2, field: 5, three: 3, win: 3 },
    { games: 5, field: 30, three: 20, win: 10 },
  ],
  previous: {},
};
export const BLANK: Sheet = {
  events: [],
  totals: {},
  acknowledged: false,
  fullLog: false,
  complete: false,
};
export const SIDES = ['White', 'Black'] as const;
export const POSITIONS = ['Guard', 'Wing', 'Big'];
export const EMPTY_TEAMS: Teams = [[], []];
export const LABELS: Record<Key, string> = {
  pts: 'PTS',
  reb: 'REB',
  ast: 'AST',
  stl: 'STL',
  blk: 'BLK',
  tov: 'TOV',
  fgm: 'FGM',
  fga: 'FGA',
  tpm: '3PM',
  tpa: '3PA',
  ftm: 'FTM',
  fta: 'FTA',
  oreb: 'OREB',
  dreb: 'DREB',
  pf: 'PF',
  pm: '+/-',
};
export const KEYS = Object.keys(LABELS) as Key[];
export const CORE = KEYS.filter((k) => !['oreb', 'dreb', 'pm', 'pf'].includes(k));
export const WEIGHTS = [40, 25, 15, 10, 10];
export const CATEGORIES = [
  'Production',
  'Adjusted wins',
  'Effective shooting',
  'Plus/minus',
  'Participation',
];
