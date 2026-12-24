import { Component, input, computed } from '@angular/core';
import type { Player } from '../../../../domain/pickup.types';
import { startingAvatar } from '../../../../domain/player-face/card';
import { PlayerFace } from '../../player-face/player-face.component';
import { PALETTE, COMPLEXION, SHOES } from '../../player-face/portraits.constants';
@Component({
  selector: 'pf-card-figure',
  imports: [PlayerFace],
  templateUrl: './card-figure.component.html',
  styleUrl: './card-figure.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class CardFigure {
  readonly player = input.required<Player>();
  protected readonly c = computed(() => this.player().avatar ?? startingAvatar(this.player().id));
  protected readonly palette = PALETTE;
  protected readonly tones = COMPLEXION;
  protected readonly shoes = SHOES;
}
