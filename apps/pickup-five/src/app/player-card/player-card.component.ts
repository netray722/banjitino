import { Component, computed, input } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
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
    const ticket = this.design() === 'ticket';
    // Full-width glyphs use a square fallback font, not the card's condensed Latin face.
    const fullWidth = ticket ? 1.4 : this.design() === 'arena' ? 1.85 : 2.1;
    const length = Array.from(name).reduce((sum, char) => {
      if (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(char))
        return sum + fullWidth;
      return sum + ("I1 .'L".includes(char) ? 0.55 : 'MW'.includes(char) ? 1.35 : 1);
    }, 0);
    const digits = String(this.player().jersey ?? this.player().id).length;
    const width = ticket ? 49 : this.design() === 'arena' ? 71 - digits * 7 : 67;
    return Math.max(5.3, Math.min(ticket ? 13 : 13.8, width / Math.max(length, 1))) + 'cqw';
  });
  readonly roster = input(false);
  readonly self = input(false);
}
