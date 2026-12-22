import { Component, computed, inject, input } from '@angular/core';
import { Pickup, display } from '../../pickup.service';
import { KEYS, LABELS, SIDES } from '../../pickup.constants';
import { Reviews } from '../reviews/reviews.component';
import type { Key } from '../../pickup.types';
@Component({
  selector: 'app-my-progress',
  imports: [Reviews],
  templateUrl: './my-progress.component.html',
  styleUrl: './my-progress.component.scss',
})
export class MyProgress {
  protected readonly p = inject(Pickup);
  readonly history = input(false);
  protected readonly sides = SIDES;
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly display = display;
  protected readonly games = computed(() => this.p.member()?.games ?? []);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => n.games.length)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  protected readonly wins = computed(() => this.games().filter((g) => g.won).length);
  protected readonly metrics = computed(() =>
    (['pts', 'reb', 'ast'] as const).map((key) => {
      const values = this.games()
        .map((g) => g.stats[key])
        .filter((v) => v != null);
      const mean = (a: number[]) =>
        a.length ? a.reduce((sum, n) => sum + n, 0) / a.length : undefined;
      const recent = mean(values.slice(0, 5)),
        earlier = mean(values.slice(5, 10));
      return {
        key,
        average: mean(values),
        best: values.length ? Math.max(...values) : undefined,
        count: values.length,
        change: values.length >= 10 ? recent! - earlier! : undefined,
      };
    }),
  );
  protected readonly recent = computed(() => this.games().slice(0, 10).reverse());
  protected readonly max = computed(() =>
    Math.max(1, ...this.recent().map((g) => g.stats.pts ?? 0)),
  );
  protected request(game: number, stat: string, value: string, explanation: string) {
    void this.p.send(
      { type: 'requestStat', game, stat: stat as Key, value: Number(value), explanation },
      'Request submitted',
    );
  }
}
