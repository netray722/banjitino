import { Component, inject, computed, signal } from '@angular/core';
import { Pickup } from '../pickup.service';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { POSITIONS } from '../pickup.constants';
@Component({
  selector: 'app-check-in',
  imports: [ProfileBadge],
  templateUrl: './check-in.component.html',
  styleUrl: './check-in.component.scss',
})
export class CheckIn {
  protected readonly p = inject(Pickup);

  protected readonly roles = POSITIONS;
  protected readonly search = signal('');
  protected readonly players = computed(() =>
    this.p
      .league()
      .players.filter((v) =>
        (v.name + ' ' + this.p.label(v.id)).toLowerCase().includes(this.search().toLowerCase()),
      ),
  );
  protected readonly checked = computed(() => new Set(this.p.night()?.spots.map((v) => v.id)));
  protected async register(node: HTMLFormElement) {
    const f = new FormData(node);
    if (
      await this.p.send(
        {
          type: 'register',
          player: {
            name: f.get('name'),
            nickname: f.get('nickname'),
            positions: f.getAll('position'),
          },
        },
        'Player registered',
      )
    ) {
      node.reset();
      this.search.set('');
      const id = this.p.league().players.at(-1)?.id;
      if (id && this.p.night()) await this.p.send({ type: 'checkIn', id }, 'Checked in');
    }
  }
  protected toggle(id: number) {
    const leaving = this.checked().has(id);
    if (
      !leaving ||
      confirm('Check out ' + this.p.name(id) + '? If playing, their spot will be refilled.')
    )
      void this.p.send(
        { type: leaving ? 'checkout' : 'checkIn', id },
        leaving ? 'Checked out' : 'Checked in',
      );
  }
}
