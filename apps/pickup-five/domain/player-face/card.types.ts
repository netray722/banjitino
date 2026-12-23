import type { Character } from './appearance.types';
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
}
export interface SavedLook {
  name: string;
  key: string;
  card: string;
  character?: Character;
  design?: CardDesign;
}
export interface CardProgress {
  nights: number;
  accepting: boolean;
  feed: { sender: number; kind: string; sent: number; total: number }[];
}
