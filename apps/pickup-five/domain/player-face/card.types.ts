import type { Character } from './appearance.types';
export type CardLayout = 'Arena' | 'Ticket' | 'Blacktop';
export interface Edition {
  layout: CardLayout;
  season?: number;
  emblem?: string;
}
export type ArchivedCard = Pick<
  import('../pickup.types').Player,
  'id' | 'name' | 'nickname' | 'positions' | 'jersey' | 'card' | 'avatar' | 'design' | 'edition'
>;
export interface CardDesign {
  style: string;
  body: string;
  pose: string;
  shorts: string;
  shoes: string;
  ball: string;
  border: string;
  finish: string;
  lettering: string;
  playstyle: string;
  move: string;
  favorite: string;
  celebration: string;
  badges: string[];
  season?: number;
  frame?: string;
  glow?: string;
  hideEmblem?: boolean;
  lighting?: string;
  motion?: string;
}
export interface SavedLook {
  name: string;
  key: string;
  card: string;
  character?: Character;
  design?: CardDesign;
}
export interface SeasonGrants {
  name: string;
  nights: number;
  earned: string[];
  perfect?: boolean;
  animation?: string;
}
export interface CardLedger {
  seasons?: Record<number, SeasonGrants>;
  archives?: Record<number, ArchivedCard>;
}
export interface SeasonProgress {
  id: number;
  name: string;
  attended: number;
  total: number;
  ended: boolean;
  streak: number;
  best: number;
  teammates: number;
  checkIns: number;
  games: number;
  pairs: number;
}
export interface Progress {
  nights: number;
  season?: SeasonProgress;
  grants?: Record<number, SeasonGrants>;
  archives?: Record<number, ArchivedCard>;
}
export interface CardProgress extends Progress {
  accepting: boolean;
  feed: { sender: number; kind: string; sent: number; total: number }[];
}
