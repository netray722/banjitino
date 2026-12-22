import { Component, inject, computed } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { POSITIONS } from '../../pickup.constants';
import { SignIn } from '../sign-in/sign-in.component';
import { Reviews } from '../reviews/reviews.component';
import { PlayerFace } from '../../player-face/player-face.component';

@Component({
  selector: 'app-member-profile',
  imports: [SignIn, Reviews, PlayerFace],
  templateUrl: './member-profile.component.html',
  styleUrl: './member-profile.component.scss',
})
export class MemberProfile {
  protected readonly p = inject(Pickup);
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly positions = POSITIONS;
  protected readonly avatars = Array.from({ length: 40 }, (_, i) => i + 1);
  protected async edit(form: HTMLFormElement) {
    const f = new FormData(form);
    await this.p.send(
      {
        type: 'editSelf',
        nickname: f.get('nickname'),
        positions: f.getAll('position'),
        avatar: Number(f.get('avatar')) || undefined,
      },
      'Profile updated',
    );
  }
  protected async remove() {
    if (
      confirm(
        'Delete your login, email, avatar, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      if (await this.p.send({ type: 'deleteAccount' })) location.hash = 'court';
    }
  }
}
