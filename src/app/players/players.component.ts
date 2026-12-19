import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { Statistics } from '../statistics/statistics.component';
import { board, ratings } from '../leaders/standings';
import { POSITIONS, KEYS, LABELS } from '../pickup.constants';
import { records, chemistry } from './player-records';
import type { Player } from '../pickup.types';
@Component({
  selector: 'app-players',
  imports: [ProfileBadge, Statistics],
  templateUrl: './players.component.html',
  styleUrl: './players.component.scss',
})
export class Players {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  protected readonly mode = signal('Season');
  protected readonly season = signal(0);
  protected readonly query = signal('');
  protected readonly profile = computed(() => this.p.player(this.p.focusPlayer()));
  protected readonly filtered = computed(() =>
    this.p
      .league()
      .players.filter((p) =>
        (this.p.label(p.id) + ' ' + p.name).toLowerCase().includes(this.query().toLowerCase()),
      ),
  );
  protected readonly rows = computed(() => {
    const all = this.p.league().nights;
    if (this.mode() === 'Tonight') return this.p.tonight();
    return board(
      this.mode() === 'Season'
        ? all.filter((n) => n.season === (this.season() || this.p.season()?.id))
        : all,
    );
  });
  protected readonly rating = computed(() => (this.p.admin() ? ratings(this.p.league()) : {}));
  protected readonly row = computed(() => this.rows().find((r) => r.id === this.p.focusPlayer()));
  protected readonly positions = POSITIONS;
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly records = records;
  protected readonly chemistry = chemistry;
  protected gameTitle(id: number, g: number) {
    const n = this.p.league().nights.find((n) => n.id === id)!;
    return n.date + ' · G' + (n.games.findIndex((v) => v.id === g) + 1);
  }
  protected async save(v: Player, el: HTMLFormElement) {
    const f = new FormData(el);
    const file = f.get('photo') as File;
    try {
      const photo = file.size ? await this.p.upload(file) : v.photo;
      await this.p.send(
        {
          type: 'profile',
          id: v.id,
          player: {
            name: f.get('name'),
            nickname: f.get('nickname'),
            positions: f.getAll('pos'),
            rating: Number(f.get('rating')) || undefined,
            photo,
          },
        },
        'Profile saved',
      );
    } catch {
      this.p.error.set('Photo upload failed. Check image and storage configuration.');
    }
  }
}
