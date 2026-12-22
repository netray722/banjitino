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
  protected async switchMode() {
    const elevate = !this.p.admin();
    if (await this.p.send({ type: 'mode', elevate }))
      location.hash = elevate ? 'settings' : 'court';
  }
  protected async edit(form: HTMLFormElement) {
    const f = new FormData(form),
      file = f.get('photo') as File;
    try {
      const photo = file?.size ? await this.p.upload(file) : undefined;
      await this.p.send(
        { type: 'editSelf', nickname: f.get('nickname'), positions: f.getAll('position'), photo },
        'Profile updated',
      );
    } catch {
      this.p.error.set('Could not upload your photo. Check the file and photo storage.');
    }
  }
  protected async remove() {
    if (
      confirm(
        'Delete your login, email, photo, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      if (await this.p.send({ type: 'deleteAccount' })) location.hash = 'court';
    }
  }
}
