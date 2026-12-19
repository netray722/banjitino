import {
  Component,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
  computed,
  HostListener,
} from '@angular/core';
import { PreviewGame } from './preview-game';
import { SportIcon } from './sport-icon/sport-icon.component';
import { PlayerFace } from './player-face/player-face.component';
import { TeamJersey } from './team-jersey/team-jersey.component';
import { Attendance } from './attendance/attendance.component';
import { PlayerCard } from './player-card/player-card.component';
import { ScorePanel } from './score-panel/score-panel.component';
import { TABS, TEAMS } from './preview.constants';
import type { Result } from './preview.types';
@Component({
  selector: 'app-preview',
  imports: [SportIcon, PlayerFace, TeamJersey, Attendance, PlayerCard, ScorePanel],
  templateUrl: './preview.component.html',
  styleUrl: './preview.component.scss',
})
export class Preview {
  protected readonly g = inject(PreviewGame);
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  protected readonly tabs = TABS;
  protected readonly teams = TEAMS;
  protected readonly themes = ['Dark', 'Light', 'System'] as const;
  protected readonly options = [
    ['large', 'Large text'],
    ['compact', 'Compact spacing'],
    ['still', 'Reduce motion'],
    ['haptic', 'Haptic feedback'],
  ] as const;
  protected readonly metric = signal<'wins' | 'points' | 'rebounds' | 'assists'>('wins');
  protected readonly metrics = [
    ['wins', 'Win %'],
    ['points', 'Points'],
    ['rebounds', 'Rebounds'],
    ['assists', 'Assists'],
  ] as const;
  protected readonly leaders = computed(() =>
    this.g
      .ranked()
      .slice()
      .sort((a, b) => b[this.metric()] - a[this.metric()]),
  );
  protected readonly systemLight = signal(
    window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false,
  );
  protected readonly light = computed(
    () => this.g.theme() === 'Light' || (this.g.theme() === 'System' && this.systemLight()),
  );
  protected readonly display = computed(() => this.g.page() === 'Display');
  protected readonly court = computed(() => this.g.page() === 'Court' || this.display());
  protected readonly you = computed(() => this.g.person(this.g.me()));
  protected readonly jersey = computed(() => this.g.number().toString().padStart(2, '0'));
  protected readonly next = computed(() => this.g.queue().indexOf(this.g.me()) + 1);
  private wake?: WakeLockSentinel;
  constructor() {
    const query = window.matchMedia?.('(prefers-color-scheme: light)');
    query?.addEventListener('change', () => this.systemLight.set(query.matches));
    effect(() => {
      const sheet = this.g.sheet(),
        d = this.modal().nativeElement;
      if (sheet) {
        if (!d.open) d.showModal();
        d.scrollTop = 0;
        d.querySelector('button')?.focus({ preventScroll: true });
      } else if (d.open) d.close();
    });
  }
  @HostListener('document:fullscreenchange')
  protected exitDisplay() {
    if (!document.fullscreenElement && this.display()) this.g.go('Court');
  }
  protected async toggleDisplay() {
    if (this.display()) {
      this.g.go('Court');
      await this.wake?.release();
      if (document.fullscreenElement) await document.exitFullscreen();
    } else {
      this.g.go('Display');
      await document.documentElement.requestFullscreen?.().catch(() => {});
      this.wake = await navigator.wakeLock?.request('screen').catch(() => undefined);
    }
  }
  protected result(r: Result) {
    this.g.latest.set(r);
    this.g.sheet.set('Game result');
  }
  protected reset() {
    location.reload();
  }
}
