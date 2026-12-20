import { PlayerFace } from '../player-face/player-face.component';
import { DevicePreferences } from '../device-preferences';
import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { Statistics } from '../statistics/statistics.component';
import { board } from '../leaders/standings';
import { KEYS, LABELS } from '../pickup.constants';
import { records, chemistry } from './player-records';
@Component({
  selector: 'app-players',
  imports: [PlayerFace, ProfileBadge, Statistics],
  templateUrl: './players.component.html',
  styleUrl: './players.component.scss',
})
export class Players {
  protected readonly p = inject(Pickup);
  protected readonly device = inject(DevicePreferences);
  protected readonly display = display;

  protected readonly mode = signal('Season');
  protected readonly season = signal(0);
  protected readonly query = signal('');
  protected readonly profile = computed(() => this.p.player(this.p.focusPlayer()));
  protected readonly filtered = computed(() =>
    this.p
      .activePlayers()
      .filter((p) =>
        (this.p.label(p.id) + ' ' + p.name).toLowerCase().includes(this.query().toLowerCase()),
      )
      .sort(
        (a, b) =>
          Number(b.id === this.device.me()) - Number(a.id === this.device.me()) ||
          a.name.localeCompare(b.name),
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
  protected readonly row = computed(() => this.rows().find((r) => r.id === this.p.focusPlayer()));
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly records = records;
  protected readonly chemistry = chemistry;
  protected viewPlayer(id: number) {
    this.p.focusPlayer.set(id);
    window.scrollTo(0, 0);
  }
  protected gameTitle(id: number, g: number) {
    const n = this.p.league().nights.find((n) => n.id === id)!;
    const index = n.games.findIndex((v) => v.id === g);
    const title = n.games[index]?.name;
    return n.date + ' · G' + (index + 1) + (title ? ' · ' + title : '');
  }
}
