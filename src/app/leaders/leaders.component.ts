import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { board, seasonBoard } from './standings';
import { CATEGORIES } from '../pickup.constants';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import type { BoardRow } from '../pickup.types';
@Component({
  selector: 'app-leaders',
  imports: [ProfileBadge],
  templateUrl: './leaders.component.html',
  styleUrl: './leaders.component.scss',
})
export class Leaders {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  protected readonly selected = signal(0);
  protected readonly night = signal(0);
  protected readonly season = computed(
    () => this.p.league().seasons.find((s) => s.id === this.selected()) ?? this.p.season(),
  );
  protected readonly nights = computed(() =>
    this.p.league().nights.filter((n) => n.season === this.season()?.id),
  );
  protected readonly rows = computed(
    () => this.season()?.archive ?? seasonBoard(this.p.league(), this.season()?.id ?? 0),
  );

  protected readonly metric = signal<'mvp' | 'wins' | 'pts' | 'reb' | 'ast'>('mvp');
  protected readonly metrics = [
    ['mvp', 'MVP'],
    ['wins', 'Win %'],
    ['pts', 'Points'],
    ['reb', 'REB'],
    ['ast', 'AST'],
  ] as const;
  protected readonly sorted = computed(() => {
    const key = this.metric();
    return this.rows()
      .map((r) => ({
        id: r.id,
        value:
          key === 'wins'
            ? r.gp
              ? r.wins / r.gp
              : undefined
            : key === 'mvp'
              ? r.mvp
              : r.averages[key],
      }))
      .filter((item) => item.value != null)
      .sort((a, b) => b.value! - a.value!);
  });
  protected readonly categories = CATEGORIES;
  protected readonly awards = computed(() => {
    const data = this.night()
      ? board(this.nights().filter((n) => n.id === this.night()))
      : this.rows();
    const min = this.p.league().minimums[this.night() ? 0 : 1];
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
        r.games.filter((g) => g.stats.stl != null && g.stats.blk != null).length >= min.games
          ? r.advanced['STOCKS']
          : undefined,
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
