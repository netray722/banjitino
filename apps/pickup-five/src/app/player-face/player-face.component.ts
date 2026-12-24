import { Component, computed, input } from '@angular/core';
import type { Avatar } from '../../../domain/player-face/appearance.types';
import { startingAvatar } from '../../../domain/player-face/card';
import { PALETTE, COMPLEXION, INK, CUTS } from './portraits.constants';

@Component({
  selector: 'pf-face',
  templateUrl: './player-face.component.html',
  styleUrl: './player-face.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class PlayerFace {
  readonly headOnly = input(false);
  readonly id = input.required<number>();
  readonly avatar = input<Avatar>();
  protected readonly portrait = computed(() => this.avatar() ?? startingAvatar(this.id()));
  protected readonly palette = PALETTE;
  protected readonly tones = COMPLEXION;
  protected readonly ink = INK;
  protected readonly cuts = CUTS;
}
