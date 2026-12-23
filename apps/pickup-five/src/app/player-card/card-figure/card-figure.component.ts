import { Component, input, computed } from '@angular/core';
import type { Player } from '../../../../domain/pickup.types';
import { BASE } from '../../../../domain/player-face/card';
import { cardCharacter } from '../../player-face/card-character';
import { PlayerFace } from '../../player-face/player-face.component';
import { PALETTE, COMPLEXION } from '../../player-face/portraits.constants';
@Component({
  selector: 'pf-card-figure',
  imports: [PlayerFace],
  templateUrl: './card-figure.component.html',
  styleUrl: './card-figure.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class CardFigure {
  readonly player = input.required<Player>();
  readonly action = input('');
  protected readonly d = computed(() => this.player().design ?? BASE);
  protected readonly c = computed(() =>
    cardCharacter(
      this.player().avatar?.key ?? '',
      this.player().avatar?.character,
      this.player().jersey ?? this.player().id,
      this.player().id,
    ),
  );
  protected readonly palette = PALETTE;
  protected readonly tones = COMPLEXION;
  protected readonly avatar = computed(() => ({ key: 'custom', character: this.c() }));
}
