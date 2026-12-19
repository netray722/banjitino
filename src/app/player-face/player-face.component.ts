import { Component, input } from '@angular/core';
import { SKINS, HAIR, BACKDROPS } from './player-face.constants';
@Component({
  selector: 'pf-face',
  templateUrl: './player-face.component.html',
  styleUrl: './player-face.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class PlayerFace {
  readonly photo = input<string>();
  readonly id = input.required<number>();
  protected readonly skin = SKINS;
  protected readonly backgrounds = BACKDROPS;
  protected readonly hair = HAIR;
}
