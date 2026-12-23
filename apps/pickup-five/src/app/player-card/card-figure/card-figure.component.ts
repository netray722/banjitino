import { Component, input, computed } from '@angular/core';
import type { Player } from '../../../../domain/pickup.types';
import { BASE } from '../../../../domain/player-face/card';
import { STARTER } from '../../../../domain/player-face/catalog.constants';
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
  readonly game = input(false);
  protected readonly d = computed(() => this.player().design ?? BASE);
  protected readonly c = computed(
    () => this.player().avatar?.character ?? { ...STARTER, number: this.player().jersey ?? 5 },
  );
  protected readonly palette = PALETTE;
  protected readonly tones = COMPLEXION;
  protected readonly avatar = computed(() => ({ key: 'custom', character: this.c() }));
}
