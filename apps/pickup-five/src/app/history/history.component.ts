import { DatePipe } from '@angular/common';
import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { Pickup } from '../pickup.service';
import { HistoryControls } from './history-controls/history-controls.component';
import { HistoryGame } from './history-game/history-game.component';
import { ReviewImport } from './review-import/review-import.component';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { Scorebook } from '../scorebook/scorebook.component';

@Component({
  selector: 'app-history',
  imports: [DatePipe, SportIcon, Scorebook, HistoryControls, HistoryGame, ReviewImport],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss',
})
export class History {
  protected readonly p = inject(Pickup);
  protected readonly feed = this.p.feed;
  private readonly desktop = window.matchMedia?.('(min-width: 960px)');
  protected readonly wide = signal(this.desktop?.matches ?? false);
  protected readonly calendar = signal(!!this.feed.date());
  protected readonly manager = computed(
    () => this.p.can('lineups') && this.p.can('manageHistory', 'deleteHistory'),
  );
  protected readonly seasons = computed(
    () => new Map(this.p.league().seasons.map((s) => [s.id, s])),
  );
  protected readonly filter = computed(() => {
    const id = this.feed.season();
    return id > 0 && !this.seasons().has(id) ? -1 : id;
  });
  protected readonly personal = computed(
    () => new Map(this.p.can('ownStats') ? this.p.member()?.games.map((g) => [g.id, g]) : []),
  );
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter(
        (n) =>
          (this.filter() === -1 || n.season === this.filter()) &&
          (!this.feed.date() || this.feed.date() === n.date),
      )
      .map((n) => {
        const games = n.games
          .map((g, i) => ({ g, number: i + 1, me: this.personal().get(g.id) }))
          .filter((item) => !this.feed.mine() || item.me)
          .reverse();
        const played = games.filter((item) => item.me);
        const wins = played.filter((item) => item.me?.won).length;
        return {
          n,
          games,
          published: n.games.filter((g) => g.sharedBox || g.published).length,
          wins,
          losses: played.length - wins,
          season: this.seasons().get(n.season),
        };
      })
      .filter(
        (item) => item.games.length || (!this.feed.mine() && (this.manager() || this.p.admin())),
      )
      .sort((a, b) => b.n.date.localeCompare(a.n.date) || b.n.id - a.n.id),
  );
  protected readonly current = computed(
    () => this.nights().find((item) => item.n.id === this.feed.current()) ?? this.nights()[0],
  );
  protected readonly visible = computed(() => {
    const current = this.current();
    return this.wide() && current ? [current] : this.nights();
  });
  protected readonly selected = computed(() => {
    const id = this.p.editing();
    if (!id || !this.p.can('lineups')) return;
    const night = this.p.league().nights.find((n) => n.games.some((g) => g.id === id));
    const game = night?.games.find((g) => g.id === id);
    if (night && game && (this.p.canRecord(game) || (game.draft && this.p.can('publishStats'))))
      return { night, game };
    return;
  });
  private returnScroll = 0;

  constructor() {
    if (this.desktop)
      fromEvent(this.desktop, 'change')
        .pipe(takeUntilDestroyed())
        .subscribe(() => this.wide.set(!!this.desktop?.matches));
    afterNextRender(() => {
      const id = this.feed.focusGame;
      if (!id) return;
      this.feed.focusGame = 0;
      const target = document.getElementById('history-game-' + id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'center' });
    });
  }

  protected changeFilter(season: number, mine: boolean, date: string) {
    this.feed.season.set(season);
    this.feed.mine.set(mine);
    this.feed.date.set(date);
    this.feed.select();
  }

  protected expanded(id: number) {
    return this.wide() || (this.feed.nights()?.includes(id) ?? this.current()?.n.id === id);
  }

  protected toggleNight(id: number) {
    const open = this.feed.nights() ?? [this.current()!.n.id];
    this.feed.nights.set(open.includes(id) ? open.filter((i) => i !== id) : [...open, id]);
    this.feed.current.set(id);
  }

  protected edit(id: number) {
    if (id) this.returnScroll = window.scrollY;
    this.p.editing.set(id);
    requestAnimationFrame(() => window.scrollTo(0, id ? 0 : this.returnScroll));
  }
}
