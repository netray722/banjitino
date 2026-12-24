import { Component, model } from '@angular/core';
import type { Avatar } from '../../../../domain/player-face/appearance.types';
import { PARTS } from '../../../../domain/player-face/catalog.constants';
import { PALETTE, COMPLEXION, INK, SHOES } from '../../player-face/portraits.constants';
import { PlayerFace } from '../../player-face/player-face.component';

@Component({
  selector: 'pf-avatar-editor',
  imports: [PlayerFace],
  templateUrl: './avatar-editor.component.html',
  styleUrl: './avatar-editor.component.scss',
})
export class AvatarEditor {
  readonly avatar = model.required<Avatar>();
  protected readonly hair = PARTS.hair;
  protected readonly rows = [
    { key: 'skin', label: 'Skin tone', colors: COMPLEXION },
    { key: 'color', label: 'Hair color', colors: INK },
    { key: 'jersey', label: 'Jersey color', colors: PALETTE },
    { key: 'shoes', label: 'Sneakers', colors: SHOES },
  ] as const;
  protected readonly parts = PARTS;
  protected withHair(hair: number) {
    return { ...this.avatar(), hair };
  }
  protected choose(part: keyof Avatar, index: number) {
    this.avatar.update((current) => ({ ...current, [part]: index }));
  }
}
