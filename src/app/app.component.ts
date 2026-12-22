import { DevicePreferences } from './device-preferences';
import { PlayerFace } from './player-face/player-face.component';
import { SportIcon } from './sport-icon/sport-icon.component';
import { Component, inject, signal, computed } from '@angular/core';
import { Pickup } from './pickup.service';
import { Court } from './court/court.component';
import { Organizer } from './organizer/organizer.component';
import { OwnerLogin } from './owner-login/owner-login.component';
import { History } from './history/history.component';
import { Players } from './players/players.component';
import { Leaders } from './leaders/leaders.component';
import { CheckIn } from './check-in/check-in.component';
@Component({
  selector: 'app-root',
  imports: [PlayerFace, SportIcon, Court, Organizer, OwnerLogin, History, Players, Leaders, CheckIn],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly p = inject(Pickup);
  protected readonly unlocking = signal(false);
  protected readonly device = inject(DevicePreferences);
  protected readonly nav = ['Court', 'Players', 'History', 'Leaders', 'Settings'];
  protected readonly me = computed(() =>
    this.p.activePlayers().find((v) => v.id === this.device.me()),
  );
  protected navigate(tab: string) {
    if (tab === 'Players') this.p.focusPlayer.set(0);
    location.hash = tab.toLowerCase();
  }
  protected exitDisplay() {
    if (document.fullscreenElement) void document.exitFullscreen();
  }
}
