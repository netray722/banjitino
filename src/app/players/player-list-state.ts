import { inject, Injectable, linkedSignal, signal } from '@angular/core';
import { BackStack } from '../navigation/back-stack';
import type { StatisticsMode, StatSort } from '../statistics/statistics.types';

// Keep view preferences in memory only for the current account and permissions.
@Injectable({ providedIn: 'root' })
export class PlayerListState {
  private readonly stack = inject(BackStack);
  readonly filters = linkedSignal({
    source: this.stack.context,
    computation: () => ({
      search: signal(''),
      position: signal(''),
      query: signal(''),
      selectedSeason: signal(0),
      selectedNight: signal(0),
      period: signal('Season'),
      mode: signal<StatisticsMode>('Per game'),
      sort: signal<StatSort | undefined>(undefined),
    }),
  });
}
