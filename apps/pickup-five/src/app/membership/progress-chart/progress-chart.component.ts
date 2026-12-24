import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { SportIcon } from '../../sport-icon/sport-icon.component';
import { BackStack } from '../../navigation/back-stack';
import { metric, rolling } from './progress-metrics';
import { Pickup, display } from '../../pickup.service';
import { KEYS, LABELS } from '../../../../domain/pickup.constants';
import type { PersonalGame } from '../../../../domain/membership/membership.types';
import { Component, DestroyRef, computed, inject, signal, input } from '@angular/core';

@Component({
  imports: [ChoiceSegments, SportIcon],
  selector: 'app-progress-chart',
  styleUrl: './progress-chart.component.scss',
  templateUrl: './progress-chart.component.html',
})
export class ProgressChart {
  protected readonly p = inject(Pickup);
  readonly games = input<PersonalGame[]>([]);
  protected readonly inspected = signal<number | null>(null);
  protected readonly selected = signal(0);
  protected readonly night = signal(0);
  protected readonly key = signal('EFF');
  protected readonly winRate = computed(() => this.key() === 'Win%');
  protected readonly options = [
    { id: 'EFF', name: 'Efficiency' },
    { id: 'Win%', name: 'Win rate' },
    ...KEYS.map((id) => ({ id, name: LABELS[id] })),
    ...['FG%', '3P%', 'FT%'].map((id) => ({ id, name: id })),
  ];
  protected readonly seasons = computed(() =>
    [...this.p.league().seasons].sort((a, b) => a.start.localeCompare(b.start)),
  );
  protected readonly season = computed(
    () => this.selected() || this.p.season()?.id || this.seasons().at(-1)?.id || -1,
  );
  protected readonly chart = computed(() => {
    const season = this.season(),
      night = this.night(),
      key = this.key(),
      career = season === -1;
    const all = this.games();
    const nights = new Map(
      this.p
        .league()
        .nights.filter((n) => n.games.length)
        .map((n) => [n.id, { id: n.id, date: n.date, season: n.season }]),
    );
    const groups = new Map<number, PersonalGame[]>();
    for (const g of all) {
      nights.set(g.night, { id: g.night, date: g.date, season: g.season });
      const group = groups.get(g.night) ?? [];
      group.push(g);
      groups.set(g.night, group);
    }
    const ordered = [...nights.values()].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id - b.id,
    );
    const period = ordered.filter(
      (n) => (career || n.season === season) && (!night || n.id === night),
    );
    const buckets = period.flatMap((n) => {
      const games = (groups.get(n.id) ?? []).sort((a, b) => (a.order ?? a.id) - (b.order ?? b.id));
      return night
        ? games.map((g, i) => ({ n, games: [g], label: 'G' + (i + 1) }))
        : [{ n, games, label: n.date.slice(5) }];
    });
    const games = buckets.flatMap((b) => b.games);
    const average = metric(games, key);
    let wins = 0,
      results = 0;
    const data = buckets.map((b) => {
      const sample = metric(b.games, key);
      if (!night || !this.winRate() || !sample.count) return { ...b, ...sample };
      // A night bucket contains one game. Keep its own coverage and plot the running rate.
      if (b.games[0].won) wins++;
      results++;
      return { ...b, count: sample.count, value: (100 * wins) / results };
    });
    const size = career ? 5 : 3;
    const trend = rolling(
      data.map((d) => d.value),
      size,
    );
    const values = data.flatMap((d) => (d.value == null ? [] : [d.value]));
    const min = Math.floor(Math.min(0, ...values));
    const step = this.winRate() ? 25 : Math.max(1, Math.ceil((Math.max(0, ...values) - min) / 4));
    const max = min + 4 * step;
    const ticks = Array.from({ length: 5 }, (_, i) => max - step * i);
    const y = (v: number | undefined) =>
      v == null ? undefined : 138 - (116 * (v - min)) / (max - min);
    const means = new Map(
      this.seasons().map((s) => [
        s.id,
        metric(
          all.filter((g) => g.season === s.id),
          key,
        ).value,
      ]),
    );
    const points = data.map((d, i) => ({
      ...d,
      mean: night ? average.value : trend[i],
      seasonAverage: career && !night ? means.get(d.n.season) : undefined,
      pending: d.games.some((g) => g.pending),
      reference: career && !night ? y(means.get(d.n.season)) : undefined,
      x: i * 82 + 41,
      y: y(d.value),
      trend: y(night ? average.value : trend[i]),
      start: career && !night && data[i - 1]?.n.season !== d.n.season,
      seasonName: d.n.season ? this.seasons().find((s) => s.id === d.n.season)?.name : 'Open Night',
    }));
    const seasonMeans = [...means.values()];
    const recent = career ? seasonMeans.at(-1) : rolling(values, 3).at(-1),
      prior = career ? seasonMeans.at(-2) : rolling(values, 3).at(-4);
    const change = !night && recent != null && prior != null ? recent - prior : undefined;
    return {
      points,
      ticks,
      average,
      change,
      prior,
      trendSize: size,
      recorded: values.length,
      played: data.filter((d) => d.games.length).length,
      best: values.length
        ? key === 'tov' || key === 'pf'
          ? Math.min(...values)
          : Math.max(...values)
        : undefined,
    };
  });
  protected readonly current = computed(() => {
    const points = this.chart().points;
    return points[this.inspected() ?? points.length - 1] ?? points.at(-1);
  });
  private readonly stack = inject(BackStack);
  private release?: () => void;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.release?.());
  }
  protected drill(id: number) {
    if (id && !this.night())
      this.release = this.stack.push(() => {
        this.drill(0);
        return true;
      });
    if (!id) {
      this.release?.();
      this.release = undefined;
    }
    this.inspected.set(null);
    this.night.set(id);
  }
  protected format(v?: number) {
    if (this.winRate() && v != null) return Number(v.toFixed(1)) + '%';
    return display(v) + (v != null && this.key().endsWith('%') ? '%' : '');
  }
  protected period(value: string) {
    this.selected.set(Number(value));
    this.drill(0);
  }
}
