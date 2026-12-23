import { PlayerFace } from '../player-face/player-face.component';
import { Component, inject, computed, input } from '@angular/core';
import { Pickup } from '../pickup.service';

@Component({
  selector: 'app-profile-badge',
  imports: [PlayerFace],
  templateUrl: './profile-badge.component.html',
  styleUrl: './profile-badge.component.scss',
})
export class ProfileBadge {
  protected readonly p = inject(Pickup);

  readonly id = input.required<number>();
  protected readonly player = computed(() => this.p.player(this.id()));
}
