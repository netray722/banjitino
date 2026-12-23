import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { Component, inject, computed, signal, input } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { MVP_MINIMUMS } from '../../../domain/pickup.constants';
import { CATEGORIES } from '../../../domain/pickup.constants';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import type { BoardRow } from '../../../domain/pickup.types';
@Component({
  selector: 'app-leaders',
  imports: [SectionMemory, ChoiceSegments, ProfileBadge],
  templateUrl: './leaders.component.html',
  styleUrl: './leaders.component.scss',
})
export class Leaders {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  readonly view = input('MVP Race');
  readonly rows = input<BoardRow[]>([]);
  readonly nightly = input(false);
  protected readonly limits = computed(() => this.p.league().mvpMinimums ?? MVP_MINIMUMS);
  protected readonly minimum = computed(() => this.p.league().minimums[this.nightly() ? 0 : 1]);
  protected readonly metric = signal('pts');
  protected readonly metrics = [
    ['pts', 'Points'],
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
  ] as const;
  protected readonly threshold = computed(() => {
    const min = this.minimum();
    switch (this.metric()) {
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
    const rows = this.rows()
      .flatMap((r) => {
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
        return value != null && (count ?? 0) >= this.threshold() ? [{ id: r.id, value }] : [];
      })
      .sort((a, b) => b.value - a.value);
    return rows.map((item) => ({
      ...item,
      rank: rows.findIndex((other) => item.value === other.value) + 1,
    }));
  });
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
  protected readonly awards = computed(() => {
    const data = this.rows();
    const min = this.minimum();
    const top = (name: string, score: (r: BoardRow) => number | undefined, percent = false) => {
      const scores = data
        .map((r) => ({ id: r.id, n: score(r) }))
        .filter((v) => v.n != null)
        .sort((a, b) => b.n! - a.n!);
      return {
        name,
        leaders:
          scores
            .filter((r) => r.n === scores[0].n)
            .map((r) => this.p.name(r.id))
            .join(', ') || 'Pending',
        value: display(scores[0]?.n, percent),
      };
    };
    return [
      top('Scoring', (r) => ((r.coverage.pts ?? 0) >= min.games ? r.averages.pts : undefined)),
      top('Rebounds', (r) => ((r.coverage.reb ?? 0) >= min.games ? r.averages.reb : undefined)),
      top('Assists', (r) => ((r.coverage.ast ?? 0) >= min.games ? r.averages.ast : undefined)),
      top('Defense', (r) =>
        (r.defenseGames ?? 0) >= min.games ? r.advanced['STOCKS'] : undefined,
      ),
      top(
        'FG leader',
        (r) => (r.advanced['FG attempts']! >= min.field ? r.advanced['FG%'] : undefined),
        true,
      ),
      top(
        'Sharpshooter',
        (r) => (r.advanced['3P attempts']! >= min.three ? r.advanced['3P%'] : undefined),
        true,
      ),
      top('Win rate', (r) => (r.gp >= min.win ? r.wins / r.gp : undefined), true),
      top('Iron Man', (r) => r.gp),
    ];
  });
}
