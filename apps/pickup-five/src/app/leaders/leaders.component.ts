import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { Component, inject, computed, signal, input } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { MVP_MINIMUMS } from '../../../domain/pickup.constants';
import { DEFAULT_LIMITS } from '../../../domain/advanced/advanced.constants';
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
    const clutchMin = (this.p.league().advancedMinimums ?? DEFAULT_LIMITS).clutch;
    const games = min.games + (min.games === 1 ? ' game' : ' games');
    const top = (
      name: string,
      criterion: string,
      score: (r: BoardRow) => number | undefined,
      percent = false,
    ) => {
      const scores = data
        .map((r) => ({ id: r.id, n: score(r) }))
        .filter((v) => v.n != null)
        .sort((a, b) => b.n! - a.n!);
      return {
        name,
        criterion,
        leaders:
          scores
            .filter((r) => r.n === scores[0].n)
            .map((r) => this.p.name(r.id))
            .join(', ') || 'Pending',
        value: display(scores[0]?.n, percent),
      };
    };
    return [
      top(
        'Clutch Player',
        'Highest Clutch Impact per appearance · ' +
          clutchMin +
          (clutchMin === 1 ? ' appearance' : ' appearances'),
        (r) =>
          r.awardStats && r.awardStats.appearances >= clutchMin ? r.awardStats.clutch : undefined,
      ),
      top(
        'The Closer',
        'Most game-winning shots · At least one verified finish',
        (r) => r.awardStats?.winners || undefined,
      ),
      top('Scoring Champ', 'Most points per game · ' + games, (r) =>
        (r.coverage.pts ?? 0) >= min.games ? r.averages.pts : undefined,
      ),
      top('Glass Cleaner', 'Most rebounds per game · ' + games, (r) =>
        (r.coverage.reb ?? 0) >= min.games ? r.averages.reb : undefined,
      ),
      top('Playmaker', 'Most assists per game · ' + games, (r) =>
        (r.coverage.ast ?? 0) >= min.games ? r.averages.ast : undefined,
      ),
      top('Defensive Anchor', 'Most steals and blocks combined per game · ' + games, (r) =>
        (r.defenseGames ?? 0) >= min.games ? r.advanced['STOCKS'] : undefined,
      ),
      top(
        'Deadeye',
        'Best field goal percentage · ' + min.field + ' attempts',
        (r) => ((r.advanced['FG attempts'] ?? 0) >= min.field ? r.advanced['FG%'] : undefined),
        true,
      ),
      top(
        'Sharpshooter',
        'Best three-point percentage · ' + min.three + ' attempts',
        (r) => ((r.advanced['3P attempts'] ?? 0) >= min.three ? r.advanced['3P%'] : undefined),
        true,
      ),
      top('All-Around Ace', 'Highest efficiency (EFF) per game · ' + games, (r) =>
        (r.advanced['EFF games'] ?? 0) >= min.games ? r.advanced['EFF'] : undefined,
      ),
      top(
        'Winning Ways',
        'Highest win rate · ' + min.win + (min.win === 1 ? ' game' : ' games'),
        (r) => (r.gp >= min.win ? r.wins / r.gp : undefined),
        true,
      ),
      top('Iron Man', 'Most games played', (r) => r.gp || undefined),
    ];
  });
}
