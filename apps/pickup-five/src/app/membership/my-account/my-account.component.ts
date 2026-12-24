import { Pickup } from '../../pickup.service';
import { SectionMemory } from '../../navigation/section-memory.directive';
import { SignIn } from '../sign-in/sign-in.component';
import { Reviews } from '../reviews/reviews.component';
import { Component, inject, computed } from '@angular/core';

@Component({
  imports: [SectionMemory, SignIn, Reviews],
  selector: 'app-my-account',
  styleUrl: './my-account.component.scss',
  templateUrl: './my-account.component.html',
})
export class MyAccount {
  protected readonly p = inject(Pickup);
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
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
