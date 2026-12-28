import type { PLAYSTYLES, BORDERS } from './catalog.constants';

export interface Avatar {
  skin: number;
  hair: number;
  color: number;
  jersey: number;
  shoes: number;
}

export interface Appearance {
  showComparison?: boolean;
  avatar: Avatar;
  playstyle: (typeof PLAYSTYLES)[number];
}

export type SeasonBorder = (typeof BORDERS)[number][1];
