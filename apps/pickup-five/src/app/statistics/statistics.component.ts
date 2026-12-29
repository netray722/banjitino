import { StatScroll } from './stat-scroll/stat-scroll.component';
import { Component, computed, inject, input, model, signal } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import type { BoardRow } from '../../../domain/pickup.types';
import { ADVANCED_COLUMNS, STATISTICS_MODES, STAT_HELP } from './statistics.constants';
import { nextSort, sortStatistics, statColumns } from './statistics-sort';
import type { StatColumn, StatisticsMode, StatSort } from './statistics.types';

@Component({
  imports: [StatScroll],
  selector: 'app-statistics',
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.scss',
})
export class Statistics {
  protected readonly p = inject(Pickup);
  readonly rows = input<BoardRow[]>([]);
  readonly showRank = input(true);
  readonly filtered = input(false);
  readonly summary = input(false);
  readonly sortable = input(true);
  protected readonly explained = signal('');

  protected readonly modes = STATISTICS_MODES;
  protected readonly help = STAT_HELP;
  readonly mode = model<StatisticsMode>('Per game');
  readonly sort = model<StatSort | undefined>(undefined);
  protected readonly columns = computed(() => statColumns(this.mode(), ADVANCED_COLUMNS));
  protected changeMode(mode: StatisticsMode) {
    this.mode.set(mode);
    if (!this.columns().some((c) => c.label === this.sort()?.label)) this.sort.set(undefined);
  }
  protected readonly sortedRows = computed(() =>
    this.sortable()
      ? sortStatistics(this.rows(), this.columns(), this.sort(), (id) => this.p.name(id))
      : this.rows(),
  );

  protected sortBy(column: StatColumn) {
    this.sort.update((current) => nextSort(current, column));
  }

  protected cell(row: BoardRow, column: StatColumn) {
    if (column.label === 'W–L') return row.wins + '–' + (row.gp - row.wins);
    if (column.stat && this.mode() === 'Coverage')
      return (row.coverage[column.stat] ?? 0) + '/' + row.gp;
    return display(column.value?.(row), column.label.endsWith('%'));
  }
}
