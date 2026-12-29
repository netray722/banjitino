import { KEYS, LABELS } from '../../../domain/pickup.constants';
import type { BoardRow } from '../../../domain/pickup.types';
import { SHOOTING_RATES } from './statistics.constants';
import type { StatisticsMode, StatColumn, StatSort } from './statistics.types';

export function statColumns(mode: StatisticsMode, advanced: string[]): StatColumn[] {
  const columns: StatColumn[] = [
    { label: 'Player' },
    { label: 'GP', value: (r) => r.gp },
    { label: 'W–L', value: (r) => r.wins, tieBreak: (a, b) => a.gp - a.wins - (b.gp - b.wins) },
    { label: 'Win%', value: (r) => (r.gp ? r.wins / r.gp : undefined) },
    { label: 'Loss%', value: (r) => (r.gp ? (r.gp - r.wins) / r.gp : undefined) },
  ];
  if (mode === 'Advanced metrics') {
    for (const label of advanced) columns.push({ label, value: (r) => r.advanced[label] });
  } else {
    for (const stat of KEYS) {
      const count = (r: BoardRow) => r.coverage[stat] ?? 0;
      columns.push({
        label: LABELS[stat],
        stat,
        value:
          mode === 'Coverage'
            ? (r) => (r.gp ? count(r) / r.gp : undefined)
            : (r) => (mode === 'Totals' ? r.totals[stat] : r.averages[stat]),
        tieBreak: mode === 'Coverage' ? (a, b) => count(b) - count(a) : undefined,
      });
      const rate = SHOOTING_RATES.get(stat);
      if (rate) columns.push({ label: rate, value: (r) => r.advanced[rate] });
    }
  }
  // Keep the primary scoring figure beside GP on narrow screens.
  const points = columns.findIndex((column) => column.stat === 'pts');
  if (points > 2) columns.splice(2, 0, ...columns.splice(points, 1));
  return columns;
}

export function nextSort(current: StatSort | undefined, column: StatColumn): StatSort | undefined {
  const first = column.value ? 'descending' : 'ascending';
  if (current?.label !== column.label) return { label: column.label, direction: first };
  if (current.direction !== first) return undefined;
  return { label: column.label, direction: first === 'ascending' ? 'descending' : 'ascending' };
}

export function sortStatistics(
  rows: BoardRow[],
  columns: StatColumn[],
  sort: StatSort | undefined,
  name: (id: number) => string,
) {
  if (!sort) return rows;
  const column = columns.find((c) => c.label === sort.label);
  if (!column) return rows;
  const direction = sort.direction === 'ascending' ? 1 : -1;
  const alphabetical = (a: BoardRow, b: BoardRow) =>
    name(a.id).localeCompare(name(b.id), undefined, { sensitivity: 'base', numeric: true }) ||
    a.id - b.id;
  return [...rows].sort((a, b) => {
    if (!column.value) return direction * alphabetical(a, b);
    const left = column.value(a),
      right = column.value(b);
    if (left == null || right == null) {
      if (left == null && right == null) return alphabetical(a, b);
      return left == null ? 1 : -1;
    }
    return direction * (left - right) || column.tieBreak?.(a, b) || alphabetical(a, b);
  });
}
