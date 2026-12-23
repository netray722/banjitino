import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display, readScore } from '../pickup.service';
import { HistoryControls } from './history-controls/history-controls.component';
import { TeamTotal } from '../scorebook/team-total/team-total.component';
import { Scorebook } from '../scorebook/scorebook.component';
import { KEYS, LABELS, SIDES } from '../../../domain/pickup.constants';
import { box, shooting } from '../../../domain/scorebook/box-score';
import type { Game } from '../../../domain/pickup.types';
@Component({
  selector: 'app-history',
  imports: [SectionMemory, ChoiceSegments, TeamTotal, Scorebook, HistoryControls],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss',
})
export class History {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  protected readonly filter = computed(() => {
    const id = this.p.selectedSeason();
    return id > 0 && !this.p.league().seasons.some((s) => s.id === id) ? -1 : id;
  });
  protected readonly current = computed(() => {
    const id = this.filter() === -1 ? (this.night()?.season ?? this.p.season()?.id) : this.filter();
    return this.p.league().seasons.find((s) => s.id === id);
  });
  protected readonly season = computed(() => this.current()?.id);
  protected readonly dragged = signal<Game | undefined>(undefined);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => this.filter() === -1 || n.season === this.filter())
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  );
  protected readonly night = computed(
    () => this.nights().find((n) => n.id === this.p.selectedNight()) ?? this.nights()[0],
  );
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
  protected auditGame(event: Event, game: Game) {
    if ((event.target as HTMLDetailsElement).open && game.published && this.p.can('allStats'))
      void this.p.send({ type: 'viewGame', id: game.id });
  }
  protected readonly shooting = shooting;
  protected readonly labels = LABELS;
  protected readonly keys = KEYS;
  protected readonly sides = SIDES;
  protected changeSeason(id: number) {
    this.p.selectedSeason.set(id);
    this.p.selectedNight.set(0);
  }
  protected drop(index: number) {
    const g = this.dragged(),
      n = this.night();
    this.dragged.set(undefined);
    if (g && n?.closed && n.games.includes(g) && n.games[index] !== g)
      void this.p.send(
        { type: 'editGame', id: g.id, name: g.name, night: n.id, index },
        'Games reordered',
      );
  }
  protected correct(g: Game, winner: string, a: string, b: string) {
    if (confirm('Update the official result? Published stats return to draft for review.'))
      void this.p.send(
        { type: 'result', id: g.id, winner: +winner, score: readScore(a, b) },
        'Updated',
      );
  }
  private returnScroll = 0;
  protected edit(id: number) {
    if (id) this.returnScroll = window.scrollY;
    this.p.editing.set(id);
    requestAnimationFrame(() => window.scrollTo(0, id ? 0 : this.returnScroll));
  }
}
