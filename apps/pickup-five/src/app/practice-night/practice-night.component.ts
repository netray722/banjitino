import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, Injectable, afterNextRender, inject } from '@angular/core';
import { CheckIn } from '../check-in/check-in.component';
import { Court } from '../court/court.component';
import { History } from '../history/history.component';
import { DevicePreferences } from '../device-preferences';
import { BackStack } from '../navigation/back-stack';
import { Pickup } from '../pickup.service';
import { PracticePickup } from './practice-pickup.service';

@Injectable()
class PracticePreferences extends DevicePreferences {
  override setMode(mode: string) {
    this.mode.set(mode);
  }
}

@Component({
  imports: [CheckIn, Court, History],
  providers: [
    PracticePickup,
    { provide: Pickup, useExisting: PracticePickup },
    { provide: DevicePreferences, useClass: PracticePreferences },
    { provide: HttpClient, useValue: null },
  ],
  selector: 'app-practice-night',
  styleUrl: './practice-night.component.scss',
  templateUrl: './practice-night.component.html',
})
export class PracticeNight {
  protected readonly p = inject(PracticePickup);
  private readonly live = inject(Pickup, { skipSelf: true });
  private readonly stack = inject(BackStack);

  constructor() {
    inject(DevicePreferences).setMode(this.live.practiceSetup()!.mode);
    afterNextRender(() => document.getElementById('practice-title')?.focus());
    const release = this.stack.push(() => this.exit());
    inject(DestroyRef).onDestroy(() => {
      release();
      this.exitDisplay();
    });
  }

  protected exitDisplay() {
    this.p.screen.set(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }

  protected exit() {
    if (!confirm('Exit practice and discard this night?')) return false;
    this.stack.reset();
    this.live.practiceSetup.set(null);
    return true;
  }

  protected async closeNight() {
    if (
      confirm('End this practice night? You can still review its games in History.') &&
      (await this.p.send({ type: 'closeNight' }, 'Practice night closed'))
    ) {
      this.p.go('history');
    }
  }
}
