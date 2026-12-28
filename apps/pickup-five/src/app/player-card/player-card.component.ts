import { Component, computed, input } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
import { CardFigure } from './card-figure/card-figure.component';

@Component({
  selector: 'pf-player-card',
  imports: [CardFigure],
  templateUrl: './player-card.component.html',
  styleUrls: [
    './player-card.component.scss',
    './season-designs.scss',
    './shades-of.scss',
    './arena.scss',
  ],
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
    const ticket = this.design() === 'ticket';
    const width = ticket ? 38 : this.design() === 'arena' ? 45 : 34;
    // Estimate the line in em. Full-width glyphs don't use the condensed Latin font.
    const em = Array.from(this.player().name.normalize().toUpperCase()).reduce((sum, char) => {
      if (
        /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\uFF01-\uFF60]/u.test(
          char,
        )
      ) {
        return sum + 1.08;
      }
      const weight = "I1 .'L".includes(char) ? 0.55 : 'MW'.includes(char) ? 1.35 : 1;
      return sum + weight * (ticket ? 0.78 : 0.56);
    }, 0);
    return Math.max(5.3, Math.min(ticket ? 13 : 13.8, width / Math.max(em, 1))) + 'cqw';
  });
  readonly roster = input(false);
  readonly comparisonPending = input(false);
  readonly self = input(false);
}
