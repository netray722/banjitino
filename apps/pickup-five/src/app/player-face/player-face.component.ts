import type { Avatar } from '../../../domain/player-face/appearance.types';
import { PORTRAITS, SIGNATURES, PALETTE, COMPLEXION, INK, CUTS } from './portraits.constants';
import { BADGES } from './badges.constants';
import { Component, computed, input } from '@angular/core';
import { SKINS, HAIR, BACKDROPS } from './player-face.constants';
@Component({
  selector: 'pf-face',
  templateUrl: './player-face.component.html',
  styleUrl: './player-face.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class PlayerFace {
  readonly headOnly = input(false);
  readonly avatar = input<Avatar>();
  protected readonly palette = PALETTE;
  protected readonly tones = COMPLEXION;
  protected readonly ink = INK;
  protected readonly cuts = CUTS;
  protected readonly key = computed(() => this.avatar()?.key ?? '');
  protected readonly signature = computed(() => SIGNATURES[this.key()]);
  protected readonly portrait = computed(() =>
    this.key() === 'custom' ? this.avatar()?.character : PORTRAITS[this.key()],
  );
  protected readonly badge = computed(() => BADGES[this.key()]);
  readonly id = input.required<number>();
  protected readonly skin = SKINS;
  protected readonly backgrounds = BACKDROPS;
  protected readonly hair = HAIR;
}
