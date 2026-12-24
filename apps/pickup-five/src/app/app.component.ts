import { FieldFeedback } from './field-feedback.directive';
import { BackStack } from './navigation/back-stack';
import { ChoiceMenu } from './navigation/choice-menu.component';
import { DevicePreferences } from './device-preferences';
import { Preferences } from './preferences/preferences.component';
import { PlayerFace } from './player-face/player-face.component';
import { SportIcon } from './sport-icon/sport-icon.component';
import { Component, inject, signal, computed } from '@angular/core';
import { Pickup } from './pickup.service';
import { Court } from './court/court.component';
import { Organizer } from './organizer/organizer.component';
import { OwnerLogin } from './owner-login/owner-login.component';
import { History } from './history/history.component';
import { Players } from './players/players.component';
import { MyAccount } from './membership/my-account/my-account.component';
import { MemberProfile } from './membership/member-profile/member-profile.component';
import { MyProgress } from './membership/my-progress/my-progress.component';
import { CheckIn } from './check-in/check-in.component';
@Component({
  selector: 'app-root',
  hostDirectives: [FieldFeedback],
  imports: [
    ChoiceMenu,
    Preferences,
    PlayerFace,
    SportIcon,
    Court,
    Organizer,
    OwnerLogin,
    History,
    Players,
    MemberProfile,
    MyAccount,
    MyProgress,
    CheckIn,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly p = inject(Pickup);
  protected readonly stack = inject(BackStack);
  protected readonly unlocking = signal(false);
  protected readonly device = inject(DevicePreferences);
  protected readonly settingsAvailable = computed(
    () =>
      this.p.admin() &&
      (this.p.owner() ||
        this.p.canLock() ||
        this.p.can(
          'seasons',
          'openNight',
          'closeNight',
          'manageHistory',
          'invite',
          'profile',
          'review',
          'minimums',
          'export',
        )),
  );
  protected readonly nav = computed(() => [
    ...(this.p.can('court') || this.p.admin() ? ['Court'] : []),
    'Players',
    ...(this.p.can('history') ? ['History'] : []),
    ...(this.settingsAvailable() ? ['Settings'] : []),
  ]);
  protected readonly view = computed(() => {
    if (this.p.screen()) return 'court';
    const page = this.p.page();
    if (['players', 'roster', 'progress', 'statistics'].includes(page)) return 'players';
    if (page === 'settings' && !this.settingsAvailable()) return 'profile';
    if (page === 'history' && !this.p.can('history')) return 'profile';
    if (page === 'account') return this.p.subject() && !this.p.preview() ? 'account' : 'profile';
    if (!this.p.admin() && !['court', 'history', 'profile'].includes(page)) return 'profile';
    return page;
  });
  protected readonly me = computed(() =>
    this.p.activePlayers().find((v) => v.id === this.p.subject()),
  );
  protected navigate(tab: string) {
    if (tab === 'Settings' && this.view() !== 'settings' && this.p.lastSettingsSection) {
      void this.stack.navigate('settings/' + this.p.lastSettingsSection);
      return;
    }
    void this.stack.navigate(tab.toLowerCase());
  }
  protected exitDisplay() {
    if (document.fullscreenElement) void document.exitFullscreen();
  }
}
