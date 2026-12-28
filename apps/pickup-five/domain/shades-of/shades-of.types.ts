export interface StarProfile {
  positions: readonly ('Guard' | 'Wing' | 'Big')[];
  target: readonly [number, number, number, number, number, number];
}

export interface Comparison {
  primary: string;
  alternatives: string[];
  explanation: string;
}

export interface Contributions {
  player: number[];
  team: number[];
}

export interface Tendency {
  count: number;
  total: number;
  share: number;
  weight: number;
}
