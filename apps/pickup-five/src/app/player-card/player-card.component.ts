import { Component, input, computed } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
import { PlayerFace } from '../player-face/player-face.component';
import { CARD_STYLES } from '../../../domain/player-face/catalog.constants';

@Component({
  selector: 'pf-player-card',
  imports: [PlayerFace],
  templateUrl: './player-card.component.html',
  styleUrl: './player-card.component.scss',
})
export class PlayerCard {
  readonly player = input.required<Player>();

  readonly self = input(false);
  protected readonly styleIndex = computed(() =>
    Math.max(
      0,
      CARD_STYLES.findIndex((k) => k === this.player().card),
    ),
  );
}
