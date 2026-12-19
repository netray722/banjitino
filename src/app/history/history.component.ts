import { Component, inject, computed } from '@angular/core';
import { Pickup, display, readScore } from '../pickup.service';
import { Scorebook } from '../scorebook/scorebook.component';
import { Statistics } from '../statistics/statistics.component';
import { board } from '../leaders/standings';
import { KEYS, LABELS, SIDES } from '../pickup.constants';
import { box, shooting } from '../scorebook/box-score';
import type { Game, Night } from '../pickup.types';
@Component({
  selector: 'app-history',
  imports: [Scorebook, Statistics],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss',
})
export class History {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  protected readonly season = computed(() => this.p.selectedSeason() || this.p.season()?.id);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => n.season === this.season())
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  );
  protected readonly night = computed(
    () => this.nights().find((n) => n.id === this.p.selectedNight()) ?? this.nights()[0],
  );
  protected readonly rows = computed(() => (this.night() ? board([this.night()!]) : []));
  protected readonly games = computed(
    () =>
      this.night()
        ?.games.map((g, i) => ({ g, num: i + 1, ...box(g, g.published, this.night()!.free) }))
        .reverse() ?? [],
  );
  protected readonly selected = computed(() =>
    this.night()?.games.find(
      (g) =>
        g.id === this.p.editing() &&
        (this.p.canRecord(g) || (g.draft && this.p.can('publishStats'))),
    ),
  );
  protected readonly shooting = shooting;
  protected readonly labels = LABELS;
  protected readonly keys = KEYS;
  protected readonly sides = SIDES;
  protected changeSeason(id: number) {
    this.p.selectedSeason.set(id);
    this.p.selectedNight.set(0);
  }
  protected add(n: Night, node: HTMLFormElement) {
    const f = new FormData(node);
    const teams = this.sides.map((side) => f.getAll(side).map(Number));
    void this.p.send(
      {
        type: 'backfill',
        id: n.id,
        teams,
        winner: Number(f.get('winner')),
        score: readScore(String(f.get('WhiteScore')), String(f.get('BlackScore'))),
      },
      'Game added',
    );
  }
  protected correct(g: Game, winner: string, a: string, b: string) {
    if (confirm('Update the official result? Published stats return to draft for review.'))
      void this.p.send(
        { type: 'result', id: g.id, winner: +winner, score: readScore(a, b) },
        'Updated',
      );
  }
  protected edit(id: number) {
    this.p.editing.set(id);
    window.scrollTo(0, 0);
  }
}
