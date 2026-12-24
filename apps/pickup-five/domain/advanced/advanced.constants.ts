import type { AdvancedMinimums } from './advanced.types';
export const DEFAULT_LIMITS: AdvancedMinimums = {
  box: 10,
  adjusted: 20,
  clutch: 5,
  small: 5,
  large: 3,
};
export const LIMIT_LABELS = {
  box: 'Box Impact',
  adjusted: 'Adjusted Impact',
  clutch: 'Clutch Impact',
  small: 'Duos and trios',
  large: 'Fours and fives',
};
export const BOX_LABELS = [
  'Scoring',
  'Offensive rebounds',
  'Defensive rebounds',
  'Assists',
  'Steals',
  'Blocks',
  'Turnovers',
  'Missed shots',
  'Missed free throws',
];
