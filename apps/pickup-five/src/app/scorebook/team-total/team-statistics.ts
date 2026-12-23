import { KEYS } from '../../../../domain/pickup.constants';
import type { Line } from '../../../../domain/pickup.types';
import { shooting } from '../../../../domain/scorebook/box-score';
import { SHOOTING_COLUMNS } from '../scorebook.constants';

export function teamStatistics(players: Line[]) {
  const totals: Line = {};
  const coverage = new Map<string, number>();
  const partial = new Set<string>();
  for (const key of KEYS) {
    if (key === 'pm') continue;
    const values = players.map((line) => line[key]).filter((value) => value != null);
    coverage.set(key, values.length);
    if (!values.length) continue;
    totals[key] = values.reduce((sum, value) => sum + value, 0);
    if (values.length < players.length) partial.add(key);
  }
  // Pair makes with attempts from the same players, even on incomplete sheets.
  const rates = SHOOTING_COLUMNS.map(({ keys, label }, index) => {
    const known = players.filter((line) => keys.every((key) => line[key] != null));
    coverage.set(label, known.length);
    const combined: Line = {};
    for (const key of keys) combined[key] = known.reduce((sum, line) => sum + line[key]!, 0);
    const value = shooting(combined)[index];
    if (value != null && known.length < players.length) partial.add(label);
    return { label, value };
  });
  return { totals, partial, rates, coverage };
}
