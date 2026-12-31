import type { StudioReport } from './studio-report';
import type { Lines } from '../pickup.types';
import type { trends } from './studio-trends';
export interface StudioResponse {
  versions?: { revision: number; created: number; published: number | null }[];
  trends?: ReturnType<typeof trends>;
  id: number;
  revision: number;
  report?: StudioReport | null;
  published?: boolean;
  receipt?: number;
  identical?: boolean;
  hasPublished?: boolean;
  hasDraft?: boolean;
  plays?: number;
  previousPlays?: number;
  lines?: Lines;
  previousLines?: Lines;
}
