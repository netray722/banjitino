import { Pickup } from '../../pickup.service';
import { parseJersey } from '../../../../domain/jersey-numbers';
import { SectionMemory } from '../../navigation/section-memory.directive';
import { SignIn } from '../sign-in/sign-in.component';
import { Reviews } from '../reviews/reviews.component';
import { OwnerJersey } from '../owner-jersey/owner-jersey.component';
import { Component, inject, computed } from '@angular/core';

@Component({
  imports: [SectionMemory, SignIn, Reviews, OwnerJersey],
  selector: 'app-my-account',
  styleUrl: './my-account.component.scss',
  templateUrl: './my-account.component.html',
})
export class MyAccount {
  protected readonly p = inject(Pickup);
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected saveName(name: string) {
    void this.p.send({ type: 'requestProfile', name }, 'Registered name saved');
  }

  protected requestChange(form: HTMLFormElement) {
    const fields = new FormData(form);
    const name = fields.get('name');
    const jersey = parseJersey(String(fields.get('jersey')));
    void this.p.send({ type: 'requestProfile', name, jersey }, 'Request submitted');
  }

  protected async remove() {
    if (
      confirm(
        'Delete your login, email, avatar, playstyle, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      const key = 'pf-card-seen-' + this.player()?.id;
      if (await this.p.send({ type: 'deleteAccount' })) {
        try {
          localStorage.removeItem(key);
          localStorage.removeItem(key + '-milestone');
          localStorage.removeItem(key + '-rewards');
        } catch {}
        location.hash = 'court';
      }
    }
  }
}
