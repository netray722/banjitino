import { Component, computed, input } from '@angular/core';
import { AVATAR_COLORS, AVATAR_SYMBOLS, SKINS, HAIR, BACKDROPS } from './player-face.constants';
@Component({
  selector: 'pf-face',
  templateUrl: './player-face.component.html',
  styleUrl: './player-face.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class PlayerFace {
  readonly avatar = input<number>();
  protected readonly choice = computed(() => this.avatar() ?? 19 + (this.id() % 12));
  protected readonly colors = AVATAR_COLORS;
  protected readonly symbols = AVATAR_SYMBOLS;
  readonly id = input.required<number>();
  protected readonly skin = SKINS;
  protected readonly backgrounds = BACKDROPS;
  protected readonly hair = HAIR;
}
