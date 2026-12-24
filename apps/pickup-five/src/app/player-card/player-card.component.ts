import { Component, computed, input } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
import type { Participation } from '../../../domain/membership/membership.types';
import { CardFigure } from './card-figure/card-figure.component';

@Component({
  selector: 'pf-player-card',
  imports: [CardFigure],
  templateUrl: './player-card.component.html',
  styleUrls: ['./player-card.component.scss', './season-designs.scss'],
  host: { '[class.in-grid]': 'roster()' },
})
export class PlayerCard {
  readonly player = input.required<Player>();
  readonly edition = input<number>();
  // New art is added in release order. Never cycle back to the first design.
  protected readonly design = computed(() => {
    const edition = this.edition() ?? 1;
    return edition === 1 ? 'arena' : edition === 2 ? 'ticket' : 'blacktop';
  });
  protected readonly nameSize = computed(() => {
    const name = this.player().name.toUpperCase();
    const length = Array.from(name).reduce(
      (sum, char) => sum + ("I1 .'L".includes(char) ? 0.55 : 'MW'.includes(char) ? 1.35 : 1),
      0,
    );
    const ticket = this.design() === 'ticket';
    const digits = String(this.player().jersey ?? this.player().id).length;
    const width = ticket ? 49 : this.design() === 'arena' ? 71 - digits * 7 : 67;
    return Math.max(5.3, Math.min(ticket ? 13 : 13.8, width / Math.max(length, 1))) + 'cqw';
  });
  readonly roster = input(false);
  readonly self = input(false);
  readonly totals = input<Participation>();
}
