import { Component, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, filter } from 'rxjs';
import { openNightResults } from './open-night-results';
import { Pickup } from '../pickup.service';
import { SportIcon } from '../sport-icon/sport-icon.component';
import {
  BOX_LABELS,
  DEFAULT_LIMITS,
  LIMIT_LABELS,
} from '../../../domain/advanced/advanced.constants';
import type { AdvancedMinimums, PlayerStats } from '../../../domain/advanced/advanced.types';

@Component({
  selector: 'app-advanced-stats',
  imports: [SportIcon],
  templateUrl: './advanced-stats.component.html',
  styleUrl: './advanced-stats.component.scss',
})
export class AdvancedStats {
  readonly personal = input(false);
  readonly openOnly = input(false);
  protected readonly p = inject(Pickup);
  protected readonly report = this.p.advanced;
  protected readonly tab = signal('Player Impact');
  protected readonly metric = signal('Efficiency');
  readonly period = model<string>(this.p.season() ? 'Season' : 'Career');
  readonly selectedNight = model(0);
  protected readonly season = signal(this.p.season()?.id ?? 0);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => !this.openOnly() || n.season === 0)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  );
  protected readonly night = computed(() =>
    this.selectedNight()
      ? this.nights().find((n) => n.id === this.selectedNight())
      : this.nights()[0],
  );
  protected readonly shared = computed(
    () => this.period() === 'Night' && this.night()?.season === 0,
  );
  private readonly selection = computed(() => {
    if (this.p.busy()) return;
    if (this.period() === 'Night') {
      const night = this.night();
      return openNightResults(night) ?? 'night-' + night?.id;
    }
    return this.period() + this.season();
  });
  protected readonly group = signal('Fives');
  protected readonly query = signal('');
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly edit = signal<AdvancedMinimums>({ ...DEFAULT_LIMITS });
  protected readonly keys = Object.keys(DEFAULT_LIMITS) as (keyof AdvancedMinimums)[];
  protected readonly labels = LIMIT_LABELS;
  protected readonly components = BOX_LABELS;
  protected readonly modes = computed(() =>
    this.shared() && !this.report()?.lineupComparisons
      ? ['Player Impact', 'Clutch']
      : ['Player Impact', 'Clutch', 'Lineups'],
  );
  protected readonly metrics = [
    'Efficiency',
    'Box Impact',
    'Adjusted Impact',
    'Consistency',
    'Scoring share',
    'Assist share',
    'Rebound share',
  ];
  protected readonly experimental = computed(
    () =>
      this.tab() === 'Player Impact' &&
      ((this.metric() === 'Box Impact' && !this.report()?.boxReady) ||
        (this.metric() === 'Adjusted Impact' && !this.report()?.adjustedReady)),
  );
  protected readonly groupModes = [
    'Fives',
    'Fours',
    'Trios',
    'Duos',
    'Composition',
    'Team runs',
    'With or Without You',
  ];
  protected readonly rows = computed(() => {
    const r = this.report();
    if (!r) return [];
    const metric = this.tab() === 'Clutch' ? 'Clutch Impact' : this.metric();
    const low = metric === 'Consistency';
    const experimental = this.experimental();
    const list = r.players
      .map((player) => {
        const m = player.impact;
        const [value, n, min] = this.measure(player, metric, r.limits);
        const needsMix = metric === 'Adjusted Impact' && !m?.varied;
        const uncertain = (metric === 'Adjusted Impact' || metric === 'Box Impact') && !m?.stable;
        const qualified = value != null && n >= min && !needsMix && !experimental;
        const status =
          value == null
            ? 'Insufficient data'
            : experimental
              ? 'Experimental'
              : needsMix
                ? 'Needs varied lineups'
                : n < min
                  ? min - n + ' more needed'
                  : n >= 2 * min && n >= 10 && !uncertain && n >= player.games * 0.6
                    ? 'Established'
                    : 'Qualified';
        const provisional = value != null && !experimental && !qualified;
        return { player, value, n, qualified, provisional, status, rank: 0 };
      })
      .sort(
        (a, b) =>
          Number(b.qualified) - Number(a.qualified) ||
          Number(b.value != null) - Number(a.value != null) ||
          (low ? 1 : -1) * ((a.value ?? 0) - (b.value ?? 0)) ||
          b.n - a.n,
      );
    list.forEach((item, i) => {
      if (item.qualified && r.ranked)
        item.rank = i && list[i - 1].value === item.value ? list[i - 1].rank : i + 1;
    });
    return list.filter((item) => this.matches([item.player.id]));
  });
  protected readonly lineups = computed(() => {
    const r = this.report();
    if (!r) return [];
    const size = 5 - this.groupModes.indexOf(this.group());
    const list = r.groups
      .filter((g) => !r.lineupComparisons || g.ids.length === size)
      .map((g) => {
        const min = g.ids.length > 3 ? r.limits.large : r.limits.small;
        return {
          ...g,
          min,
          rate: g.games ? g.wins / g.games : undefined,
          qualified: g.games >= min,
          provisional: g.games > 0 && g.games < min,
          rank: 0,
        };
      })
      .sort(
        (a, b) =>
          Number(b.qualified) - Number(a.qualified) ||
          Number(b.rate != null) - Number(a.rate != null) ||
          (b.rate ?? 0) - (a.rate ?? 0) ||
          b.games - a.games ||
          b.pm - a.pm,
      );
    list.forEach((item, i) => {
      if (item.qualified && r.ranked)
        item.rank = i && list[i - 1].rate === item.rate ? list[i - 1].rank : i + 1;
    });
    return list.filter((g) => this.matches(g.ids));
  });
  protected readonly limit = signal(25);
  protected readonly hasProvisional = computed(() => {
    const list = this.tab() === 'Lineups' ? this.lineups() : this.rows();
    return list.slice(0, this.limit()).some((row) => row.provisional);
  });
  protected readonly more = (n: number) => n + 25;
  protected readonly runs = computed(() =>
    [...(this.report()?.teams ?? [])]
      .filter((t) => this.matches(t.ids))
      .sort((a, b) => b.run - a.run),
  );
  protected readonly mixes = computed(() =>
    [...(this.report()?.mixes ?? [])].sort((a, b) => b.wins / b.games - a.wins / a.games),
  );
  protected readonly pairs = computed(
    () =>
      this.report()
        ?.comparisons.filter((p) => this.matches([p.id, p.other]))
        .sort((a, b) => b.withEff - b.withoutEff - (a.withEff - a.withoutEff)) ?? [],
  );
  private measure(
    p: PlayerStats,
    key: string,
    l: AdvancedMinimums,
  ): [number | undefined, number, number] {
    switch (key) {
      case 'Box Impact':
        return [p.impact?.box, p.impact?.boxGames ?? 0, l.box];
      case 'Adjusted Impact':
        return [p.impact?.adjusted, p.impact?.games ?? 0, l.adjusted];
      case 'Clutch Impact':
        return [p.clutch, p.appearances, l.clutch];
      case 'Consistency':
        return [p.consistency, p.effGames, 2];
      case 'Scoring share':
        return [p.pts, p.shareGames.pts, 1];
      case 'Assist share':
        return [p.ast, p.shareGames.ast, 1];
      case 'Rebound share':
        return [p.reb, p.shareGames.reb, 1];
      default:
        return [p.efficiency, p.effGames, 1];
    }
  }
  protected matches(ids: number[]) {
    const query = this.query().trim().toLowerCase();
    return (
      !query ||
      this.names(ids).toLowerCase().includes(query) ||
      ids.some((id) => this.p.label(id).toLowerCase().includes(query))
    );
  }
  protected names(ids: number[]) {
    return ids.map((id) => this.p.player(id)?.name ?? this.p.label(id)).join(' · ');
  }
  protected number(n?: number, sign = false) {
    return n == null ? '—' : (sign && n > 0 ? '+' : '') + n.toFixed(1);
  }
  protected change(key: keyof AdvancedMinimums, value: number) {
    this.edit.update((old) => ({ ...old, [key]: value }));
  }
  protected async save(event: Event) {
    event.preventDefault();
    if (await this.p.send({ type: 'advancedMinimums', limits: this.edit() }, 'Minimums saved'))
      await this.load(true);
  }
  constructor() {
    toObservable(this.selection)
      .pipe(
        filter((key) => key !== undefined),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.load());
  }
  protected async load(refresh = false) {
    if (this.p.busy()) return;
    this.loading.set(true);
    this.failed.set(false);
    if (!refresh) {
      this.p.advanced.set(undefined);
      this.limit.set(25);
    }
    if (this.period() === 'Night' && !this.night()) {
      this.loading.set(false);
      return;
    }
    const ok = await this.p.send({
      type: 'viewAdvanced',
      personal: this.personal() && !this.shared(),
      season: this.period() === 'Season' ? this.season() : 0,
      night: this.period() === 'Night' ? this.night()!.id : 0,
    });
    const r = this.report();
    this.failed.set(!ok);
    if (ok && r) {
      if (!this.modes().includes(this.tab())) this.tab.set('Player Impact');
      this.edit.set({ ...r.limits });
    }
    this.loading.set(false);
  }
}
