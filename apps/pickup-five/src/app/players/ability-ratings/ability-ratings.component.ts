import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { performanceShare } from '../../../../domain/leaders/standings';
import { Pickup, display } from '../../pickup.service';
import { BackStack } from '../../navigation/back-stack';
import { PlayerFace } from '../../player-face/player-face.component';
import { SportIcon } from '../../sport-icon/sport-icon.component';
import { RatingBreakdown } from './rating-breakdown/rating-breakdown.component';
import { COLUMNS, FILTERS } from './ability-ratings.constants';
import { METRICS } from './rating-breakdown/rating-breakdown.constants';

@Component({
  imports: [PlayerFace, SportIcon, RatingBreakdown],
  selector: 'app-ability-ratings',
  styleUrl: './ability-ratings.component.scss',
  templateUrl: './ability-ratings.component.html',
})
export class AbilityRatings implements OnInit {
  protected readonly p = inject(Pickup);
  private readonly stack = inject(BackStack);
  protected readonly display = display;
  protected readonly columns = COLUMNS;
  protected readonly metrics = METRICS;
  protected readonly filters = FILTERS;
  protected readonly query = signal('');
  protected readonly filter = signal<string>('All active players');
  protected readonly sort = signal<(typeof COLUMNS)[number]>('Ability');
  protected readonly descending = signal(true);
  protected readonly expanded = signal(0);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly rows = computed(() => {
    const report = this.p.abilities();
    if (!report || !this.p.can('ratings')) return [];
    const checked = new Set(report.checkedIn);
    const query = this.query().trim().toLowerCase();
    const sort = this.sort();
    const direction = this.descending() ? -1 : 1;
    return this.p
      .activePlayers()
      .flatMap((player) => {
        const rating = report.ratings[player.id];
        const name = player.nickname || player.name;
        const jersey = player.jersey ?? player.id;
        if (!rating || !(name + ' ' + player.name + ' #' + jersey).toLowerCase().includes(query))
          return [];
        if (this.filter() === 'Checked in tonight' && !checked.has(player.id)) return [];
        const provisional = performanceShare(rating.gp) < 1;
        if (this.filter() === 'Fewer than 10 games' && !provisional) return [];
        if (this.filter() === 'No games played' && rating.gp) return [];
        const form = rating.components[2]?.score ?? null;
        const initial = player.rating ?? 3;
        const value = {
          Player: name,
          Ability: rating.ability,
          Initial: initial,
          Form: form,
          Games: rating.gp,
        }[sort];
        return [{ player, rating, name, jersey, form, initial, value, provisional }];
      })
      .sort((a, b) => {
        // Sort within each stage, keeping established players first in both directions.
        const provisional = Number(a.provisional) - Number(b.provisional);
        const unplayed = Number(!a.rating.gp) - Number(!b.rating.gp);
        const missing = Number(a.value == null) - Number(b.value == null);
        const comparison =
          typeof a.value === 'string'
            ? a.name.localeCompare(b.name)
            : Number(a.value) - Number(b.value);
        return (
          provisional ||
          unplayed ||
          missing ||
          direction * comparison ||
          a.name.localeCompare(b.name) ||
          a.player.id - b.player.id
        );
      });
  });

  ngOnInit() {
    void this.load();
  }

  protected async load() {
    if (!this.p.can('ratings') || !this.stack.discardDrafts()) return;
    this.loading.set(true);
    this.failed.set(!(await this.p.send({ type: 'viewRatings' })));
    this.loading.set(false);
  }

  protected order(column: (typeof COLUMNS)[number]) {
    this.descending.set(this.sort() === column ? !this.descending() : column !== 'Player');
    this.sort.set(column);
  }

  protected toggle(id: number) {
    if (this.stack.discardDrafts()) this.expanded.update((current) => (current === id ? 0 : id));
  }

  protected changeFilter(field: HTMLInputElement | HTMLSelectElement) {
    const target = field instanceof HTMLInputElement ? this.query : this.filter;
    if (!this.stack.discardDrafts()) {
      field.value = target();
      return;
    }
    target.set(field.value);
  }
}
