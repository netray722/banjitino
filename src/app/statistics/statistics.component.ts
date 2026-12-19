import { Component, inject, computed, signal, input } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { KEYS, LABELS } from '../pickup.constants';
import type { BoardRow } from '../pickup.types';
@Component({
  selector: 'app-statistics',
  imports: [],
  templateUrl: './statistics.component.html',
  styleUrl: './statistics.component.scss',
})
export class Statistics {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  readonly rows = input<BoardRow[]>([]);
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly mode = signal('Per game');
  protected readonly advanced = computed(() =>
    Object.keys(this.rows()[0]?.advanced ?? {}).filter((k) => !k.endsWith('attempts')),
  );
}
