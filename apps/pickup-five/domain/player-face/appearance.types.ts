import type { CardDesign, SavedLook } from './card.types';
export interface Character {
  skin: number;
  face: number;
  expression: number;
  hair: number;
  color: number;
  beard: number;
  gear: number;
  frames: number;
  accessory: number;
  kit: number;
  jersey: number;
  number: number;
  backdrop: number;
  pattern: number;
}
export interface Avatar {
  jersey?: number;
  key: string;
  initials?: string;
  character?: Character;
}
export interface Appearance {
  name?: string;
  design?: CardDesign;
  saved?: SavedLook[];
  key: string;
  card: string;
  character?: Character;
  favorites: string[];
  recent: string[];
}
export interface Preset {
  key: string;
  name: string;
  group: 'NBA' | 'Roles' | 'Special';
  team?: string;
  position?: string;
  era?: string;
}
