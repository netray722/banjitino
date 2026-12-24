import { signal } from '@angular/core';

// Keep the feed in memory while a member opens Game Log or the scorebook.
export class HistoryState {
  // -1 = All Nights, 0 = Open Nights, positive IDs = Season Nights.
  readonly season = signal(-1);
  readonly mine = signal(false);
  readonly date = signal('');
  readonly current = signal(0);
  readonly nights = signal<number[] | undefined>(undefined);
  readonly games = signal<number[]>([]);
  focusGame = 0;

  reset(season = -1, night = 0, game = 0) {
    this.season.set(season);
    this.mine.set(false);
    this.date.set('');
    this.select(night);
    this.games.set(game ? [game] : []);
    this.focusGame = game;
  }

  select(night = 0) {
    this.current.set(night);
    this.nights.set(night ? [night] : undefined);
  }
}
