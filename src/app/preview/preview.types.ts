export type Page =
  'Court' | 'Players' | 'History' | 'Leaders' | 'Settings' | 'Check in' | 'Profile' | 'Display';
export type Sheet =
  | 'Game actions'
  | 'Score game'
  | 'End game'
  | 'Game setup'
  | 'Substitution'
  | 'Lineups'
  | 'Register player'
  | 'Check out'
  | 'Reset preview'
  | 'Game result';
export type Theme = 'Dark' | 'Light' | 'System';
export type Mode = 'Quick' | 'Live' | 'Advanced';
export interface Person {
  id: number;
  name: string;
  number: number;
  position: string;
  gp: number;
  points: number;
  rebounds: number;
  assists: number;
  wins: number;
  percentage: number;
}
export interface Play {
  side: number;
  value: number;
  label: string;
  player?: number;
}
export interface Result {
  game: number;
  score: number[];
  teams?: number[][];
  winner?: number;
}
