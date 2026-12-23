import type { BoardRow, Key } from '../../../domain/pickup.types';
import type { STATISTICS_MODES } from './statistics.constants';

export type StatisticsMode = (typeof STATISTICS_MODES)[number];
export interface StatColumn {
  label: string;
  value?: (row: BoardRow) => number | undefined;
  tieBreak?: (a: BoardRow, b: BoardRow) => number;
  stat?: Key;
}
export interface StatSort {
  label: string;
  direction: 'ascending' | 'descending';
}
