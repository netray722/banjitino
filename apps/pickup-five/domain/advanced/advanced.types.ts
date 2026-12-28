import type { Line, Score, Teams } from '../pickup.types';
export interface AdvancedMinimums {
  box: number;
  adjusted: number;
  clutch: number;
  small: number;
  large: number;
}
export interface BoxSample {
  date: string;
  basket: number;
  scores: Map<number, number>;
}
export interface ModelGame extends BoxSample {
  teams: Teams;
  margin: number;
  meanScore: number;
  id: number;
}
export interface Estimate {
  box?: number;
  adjusted?: number;
  offense?: number;
  defense?: number;
  games: number;
  boxGames: number;
  varied: boolean;
  stable: boolean;
  components: number[];
}
export interface Validation {
  games: number;
  baseline: number;
  box: number;
  adjusted: number;
  boxReady: boolean;
  adjustedReady: boolean;
  splitReady: boolean;
  formats: string[];
  checkpoints: number;
  stablePlayers: number;
  variedPlayers: number;
}
export interface ClutchLog {
  id: number;
  date: string;
  score?: Score;
  value?: number;
  winner: boolean;
  assist: boolean;
  line: Line;
  played: boolean;
}
export interface PlayerStats {
  shareGames: Record<'pts' | 'ast' | 'reb', number>;
  id: number;
  games: number;
  complete: number;
  efficiency?: number;
  consistency?: number;
  pts?: number;
  ast?: number;
  reb?: number;
  effGames: number;
  clutch?: number;
  total: number;
  appearances: number;
  verifiedGames: number;
  winners: number;
  assists: number;
  shooting?: number;
  steals: number;
  blocks: number;
  shots: number;
  logs: ClutchLog[];
  trend: { date: string; eff: number; games: number }[];
  impact?: Estimate;
  boxGames: number;
}
export interface Combination {
  ids: number[];
  games: number;
  wins: number;
  scored: number;
  margin: number;
  pm: number;
  intervalGames: number;
  synergy?: number;
  expectedGames: number;
}
export interface Mix {
  kind: 'Positions' | 'Playstyles';
  label: string;
  games: number;
  wins: number;
}
export interface Comparison {
  id: number;
  other: number;
  withGames: number;
  withoutGames: number;
  withEff: number;
  withoutEff: number;
}
export interface Coverage {
  label: string;
  count: number;
  reason: string;
}
export interface TeamResult {
  id: number;
  date: string;
  ids: number[];
  deficit: number;
  run: number;
  comeback: boolean;
  win: boolean;
}
export interface AdvancedReport {
  ranked: boolean;
  openNight?: number;
  lineupComparisons: boolean;
  players: PlayerStats[];
  groups: Combination[];
  teams: TeamResult[];
  mixes: Mix[];
  comparisons: Comparison[];
  limits: AdvancedMinimums;
  validation?: Validation;
  experimental?: boolean;
  coverage?: Coverage[];
  games?: number;
  boxReady: boolean;
  adjustedReady: boolean;
}
