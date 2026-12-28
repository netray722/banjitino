import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { Component, inject, computed, signal, input, linkedSignal, output } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { filter, distinctUntilChanged, skip } from 'rxjs';
import { Pickup, display } from '../pickup.service';
import { CATEGORIES, MVP_MINIMUMS } from '../../../domain/pickup.constants';
import { DEFAULT_LIMITS } from '../../../domain/advanced/advanced.constants';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { allPickupTeams, rankedValues, seasonResults } from '../../../domain/leaders/season-awards';
import type { BoardRow, Season } from '../../../domain/pickup.types';
@Component({
  selector: 'app-leaders',
  imports: [SectionMemory, ChoiceSegments, ProfileBadge],
  templateUrl: './leaders.component.html',
  styleUrl: './leaders.component.scss',
})
export class Leaders {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  readonly season = input.required<Season>();
  readonly rows = input<BoardRow[]>([]);
  readonly resultsChanged = output<void>();
  // Ranked reads are audited and advance the revision themselves. Watch only results
  // that can change this season's standings or the Most Improved baseline.
  private readonly awardInputs = computed(() => {
    if (this.p.busy()) return;
    const season = this.season();
    const league = this.p.league();
    const index = league.seasons.findIndex((s) => s.id === season.id);
    const previous = league.seasons[index - 1];
    const results = (s: Season) => s.awardVersion ?? seasonResults(league, s.id);
    return JSON.stringify([
      season.id,
      season.end,
      previous?.id,
      league.minimums[1],
      league.mvpMinimums,
      results(season),
      previous && results(previous),
    ]);
  });
  protected readonly teams = computed(() => allPickupTeams(this.rows()));
  protected readonly limits = computed(() => this.p.league().mvpMinimums ?? MVP_MINIMUMS);
  protected readonly minimum = computed(() => this.p.league().minimums[1]);
  protected readonly metric = signal('pts');
  private readonly expandedLists = linkedSignal({
    source: () => this.season().id,
    computation: () => new Set<string>(),
  });
  protected readonly metrics = [
    ['pts', 'Points per game'],
    ['tpm', '3-pointers made'],
    ['FG%', 'FG%'],
    ['3P%', '3P%'],
    ['FT%', 'FT%'],
    ['reb', 'Rebounds'],
    ['ast', 'Assists'],
    ['stl', 'Steals'],
    ['blk', 'Blocks'],
    ['wins', 'Win %'],
    ['EFF', 'Efficiency'],
    ['pm', 'Plus/minus'],
    ['winners', 'Game-winning shots'],
  ] as const;
  protected readonly threshold = computed(() => {
    const min = this.minimum();
    switch (this.metric()) {
      case 'winners':
        return 1;
      case 'wins':
        return min.win;
      case 'FG%':
        return min.field;
      case '3P%':
        return min.three;
      default:
        return this.metric() === 'FT%' ? 1 : min.games;
    }
  });
  protected readonly sorted = computed(() => {
    const key = this.metric();
    return rankedValues(this.rows(), (r) => {
      if (key === 'winners') return r.awardStats?.winners || undefined;
      const stat = key as keyof typeof r.averages;
      const value = key === 'wins' ? r.wins / r.gp : (r.advanced[key] ?? r.averages[stat]);
      const count =
        key === 'wins'
          ? r.gp
          : key === 'EFF'
            ? r.advanced['EFF games']
            : key.endsWith('%')
              ? r.advanced[key.slice(0, 2) + ' attempts']
              : r.coverage[stat];
      return (count ?? 0) >= this.threshold() ? value : undefined;
    });
  });
  constructor() {
    toObservable(this.awardInputs)
      .pipe(
        filter((key) => key !== undefined),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.resultsChanged.emit());
  }
  protected playerList<T>(key: string, players: T[]) {
    const expanded = this.expandedLists().has(key);
    const limit = 10;
    if (players.length <= limit) return { key, visible: players };
    return {
      key,
      expanded,
      visible: expanded ? players : players.slice(0, limit),
      label: expanded ? `Show first ${limit}` : `Show all ${players.length} players`,
    };
  }
  protected toggleList(key: string) {
    const next = new Set(this.expandedLists());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.expandedLists.set(next);
  }
  protected qualification(r: BoardRow) {
    const min = this.limits();
    return [
      r.complete < min.games
        ? r.complete +
          ' of ' +
          min.games +
          ' complete games · Needs ' +
          (min.games - r.complete) +
          ' more'
        : '',
      r.attendance < min.attendance / 100 ? 'Needs ' + min.attendance + '% attendance' : '',
      r.complete * 100 < min.coverage * r.gp ? 'Needs ' + min.coverage + '% complete games' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  protected readonly categories = CATEGORIES;
  protected readonly mvp = computed(() => {
    const leaders = this.rows().filter((r) => r.eligible && r.rank === 1);
    return { leaders: leaders.map((r) => this.p.name(r.id)).join(', '), score: leaders[0]?.mvp };
  });
  protected readonly awards = computed(() => {
    const clutch = (this.p.league().advancedMinimums ?? DEFAULT_LIMITS).clutch;
    const minimum = this.minimum().games;
    const games = minimum + (minimum === 1 ? ' game' : ' games');
    const award = (
      name: string,
      criterion: string,
      unit: string,
      score: (row: BoardRow) => number | undefined,
    ) => {
      const entries = rankedValues(this.rows(), score);
      const leaders = entries.filter((item) => item.rank === 1).map((item) => this.p.name(item.id));
      return { name, criterion, unit, entries, leaders: leaders.join(', ') };
    };
    return [
      award(
        'Defensive Player',
        '2 points per block, 1 per steal and 0.5 per defensive rebound · Minimum ' +
          games +
          ' with all three recorded',
        'score/game',
        (r) => (r.defense && r.defense.games >= minimum ? r.defense.average : undefined),
      ),
      award(
        'Clutch Player',
        'Clutch Impact per appearance · ' +
          clutch +
          (clutch === 1 ? ' appearance' : ' appearances'),
        'impact',
        (r) =>
          r.awardStats && r.awardStats.appearances >= clutch ? r.awardStats.clutch : undefined,
      ),
      award(
        'Most Improved',
        'Positive gain in EFF per game over the previous season · ' + games + ' in each season',
        'EFF gain',
        (r) => (r.improvement != null && r.improvement > 0 ? r.improvement : undefined),
      ),
      award(
        'Iron Man',
        'Most games played, including games without a box score',
        'GP',
        (r) => r.gp || undefined,
      ),
    ];
  });
}
