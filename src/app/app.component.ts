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
import { MemberProfile } from './membership/member-profile/member-profile.component';
import { MyProgress } from './membership/my-progress/my-progress.component';
import { CheckIn } from './check-in/check-in.component';
@Component({
  selector: 'app-root',
  imports: [
    PlayerFace,
    SportIcon,
    Court,
    Organizer,
    OwnerLogin,
    History,
    Players,
    MemberProfile,
    MyProgress,
    CheckIn,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly p = inject(Pickup);
  protected readonly unlocking = signal(false);
  protected readonly device = inject(DevicePreferences);
  protected readonly nav = computed(() =>
    this.p.admin()
      ? [
          'Court',
          ...(this.p.subject() && this.p.can('ownStats') ? ['My Progress'] : []),
          'Players',
          'Statistics',
          'History',
          'Roster',
          'Settings',
        ]
      : ['Court', 'My Progress', 'History', 'Roster', 'Profile'],
  );
  protected readonly icons: Record<string, string> = {
    'My Progress': 'chart',
    Profile: 'Players',
    Roster: 'Players',
    Statistics: 'chart',
  };
  protected readonly view = computed(() => {
    if (this.p.screen()) return 'court';
    const page = this.p.page();
    if (!this.p.admin() && !['court', 'history', 'profile', 'progress', 'roster'].includes(page))
      return 'profile';
    if (page === 'history' && !this.p.can('history')) return 'profile';
    if (page === 'progress' && !this.p.can('ownStats')) return 'profile';
    if (
      page === 'statistics' &&
      !this.p.can('allStats', 'recordStats', 'editStats', 'publishStats')
    )
      return 'settings';
    return page;
  });
  protected readonly me = computed(() =>
    this.p.activePlayers().find((v) => v.id === this.p.subject()),
  );
  protected navigate(tab: string) {
    if (tab === 'Players') this.p.focusPlayer.set(0);
    location.hash = tab === 'My Progress' ? 'progress' : tab.toLowerCase();
  }
  protected exitDisplay() {
    if (document.fullscreenElement) void document.exitFullscreen();
  }
}
