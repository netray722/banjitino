import { AdvancedScoring } from './advanced-scoring/advanced-scoring.component';
import { StartNight } from './start-night/start-night.component';
import { SectionMemory } from '../navigation/section-memory.directive';
import { DevicePreferences } from '../device-preferences';
import { PlayerFace } from '../player-face/player-face.component';
import { TeamJersey } from '../team-jersey/team-jersey.component';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { liveScore, points } from '../../../domain/court/live-score';
import type { CourtEvent, Score, ScoreMode } from '../../../domain/pickup.types';
import type { CourtSheet } from './court.types';
import {
  Component,
  inject,
  computed,
  linkedSignal,
  signal,
  ElementRef,
  viewChild,
  DestroyRef,
  HostListener,
} from '@angular/core';
import { Pickup, readScore } from '../pickup.service';
import { SIDES, EMPTY_TEAMS } from '../../../domain/pickup.constants';

import { waiting, select } from '../../../domain/court/rotation';
import { lineup } from '../../../domain/scorebook/box-score';
@Component({
  selector: 'app-court',
  imports: [AdvancedScoring, StartNight, SectionMemory, SportIcon, PlayerFace, TeamJersey],
  templateUrl: './court.component.html',
  styleUrl: './court.component.scss',
})
export class Court {
  protected readonly p = inject(Pickup);

  protected readonly sides = SIDES;
  protected readonly n = this.p.night;
  protected readonly checkedIn = computed(() =>
    this.n()?.spots.some((s) => s.id === this.p.subject()),
  );
  protected readonly teams = computed(() => {
    const n = this.n();
    return n?.active ? lineup(n.active.teams, n.active.changes) : (n?.proposal ?? EMPTY_TEAMS);
  });
  protected readonly queue = computed(() => (this.n() ? waiting(this.n()!) : []));
  protected readonly locked = computed(() => (this.n() ? select(this.n()!).lock : []));
  protected readonly paused = computed(() =>
    this.teams()
      .flat()
      .some((id) => id < 0),
  );

  protected readonly device = inject(DevicePreferences);
  protected readonly starting = signal(false);
  protected readonly slots = Array.from({ length: 10 }, (_, i) => i);
  protected readonly action = signal(0);
  protected readonly visible = signal(false);
  protected readonly sheet = signal<CourtSheet>('Game actions');
  protected readonly savingPlay = signal('');
  protected readonly quickScore = signal<Score | undefined>(undefined);
  protected readonly quickWinner = computed(() => {
    const score = this.quickScore();
    if (!score || score.some((n) => !Number.isSafeInteger(n) || n < 0) || score[0] === score[1])
      return null;
    return score[0] > score[1] ? 0 : 1;
  });
  protected readonly mode = computed(() => this.n()?.active?.tracker?.mode ?? 'Quick');
  protected readonly tracker = computed(() => this.n()?.active?.tracker);
  protected readonly basket = computed(() => this.tracker()?.basket ?? this.setupBasket());
  protected readonly tracked = computed(() => this.mode() !== 'Quick');
  protected readonly score = computed(() => this.n()?.active?.score ?? liveScore(this.tracker()));
  protected readonly reached = computed(() => Math.max(...this.score()) >= 17);
  protected readonly gameNumber = computed(() =>
    String((this.n()?.games.length ?? 0) + 1).padStart(2, '0'),
  );
  protected readonly next = computed(
    () => this.queue().findIndex((s) => s.id === this.p.subject()) + 1,
  );
  protected readonly recent = computed(() =>
    this.p
      .league()
      .nights.filter((n) => n.games.length)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
      .at(-1),
  );
  protected readonly controls = computed(() => {
    const night = this.n();
    if (!night) return false;
    if (this.p.seasonsAvailable()) return true;
    return night.active
      ? this.canScore() || this.p.can('finish', 'teams')
      : !!this.review() || (!!night.undo && this.p.can('result'));
  });
  protected readonly canScore = computed(
    () =>
      this.tracked() &&
      (this.mode() === 'Advanced'
        ? this.p.can('recordStats')
        : this.p.can('recordStats', 'finish')),
  );
  protected readonly liveStats = computed(() => {
    const events = this.tracker()?.events ?? [];
    return [...new Set([...this.teams().flat(), ...events.map((e) => e.player ?? 0)])]
      .filter((id) => id > 0)
      .map((id) => {
        const plays = events.filter((e) => e.player === id);
        return {
          id,
          pts: plays.reduce((n, e) => n + points(e, this.basket()), 0),
          reb: plays.filter((e) => e.kind === 'rebound').length,
          ast: plays.filter((e) => e.kind === 'assist').length,
        };
      });
  });
  // Swaps refresh the entire night. Reset unsaved choices only for a new game or changed defaults.
  private readonly defaults = computed(
    () => {
      const night = this.n();
      const preferred = night?.setup?.mode ?? this.device.mode();
      const mode: ScoreMode =
        preferred === 'Advanced' && this.p.can('recordStats')
          ? 'Advanced'
          : preferred === 'Live'
            ? 'Live'
            : 'Quick';
      return {
        night: night?.id,
        previous: night?.games.at(-1)?.id,
        live: !!night?.active,
        mode,
        basket: night?.setup?.basket ?? (2 as const),
      };
    },
    {
      equal: (a, b) =>
        a.night === b.night &&
        a.previous === b.previous &&
        a.live === b.live &&
        a.mode === b.mode &&
        a.basket === b.basket,
    },
  );
  protected readonly setupMode = linkedSignal(() => this.defaults().mode);
  protected readonly setupBasket = linkedSignal(() => this.defaults().basket);
  protected readonly selectedStarter = computed(() =>
    this.review()?.flat().includes(this.action()) ? this.action() : 0,
  );
  protected readonly modes: ScoreMode[] = ['Quick', 'Live', 'Advanced'];
  protected readonly advancedEntry = computed(
    () =>
      this.sheet() === 'Score game' &&
      this.mode() === 'Advanced' &&
      !this.paused() &&
      !this.reached() &&
      this.canScore(),
  );
  protected readonly selfCheckIn = computed(() => {
    const id = this.p.subject();
    return (
      !!this.n() &&
      !!id &&
      id > 0 &&
      this.p.activePlayers().some((v) => v.id === id) &&
      this.p.can('ownCheckIn') &&
      !this.checkedIn()
    );
  });
  protected readonly points = points;
  private readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');

  protected readonly review = computed(() => {
    const n = this.n();
    if (!n?.proposal || !this.p.can('teams')) return null;
    return n.proposal;
  });
  private wake?: WakeLockSentinel;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      void this.wake?.release();
    });
  }
  @HostListener('document:fullscreenchange')
  protected fullscreenChanged() {
    if (!document.fullscreenElement) {
      this.p.screen.set(false);
      void this.wake?.release();
    }
  }
  protected open(name: CourtSheet, id = 0) {
    this.visible.set(true);
    if (name === 'End game') this.quickScore.set(undefined);
    this.sheet.set(name);
    this.action.set(id);
    const d = this.modal().nativeElement;
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }
  protected visitPlayer() {
    const id = this.action();
    this.close();
    void this.p.visit(id);
  }
  protected close() {
    this.modal().nativeElement.close();
    this.action.set(0);
  }
  protected short(id: number) {
    const parts = this.p.name(id).trim().split(/\s+/);
    return parts[0] + (parts.length > 1 ? ' ' + parts.at(-1)![0] + '.' : '');
  }
  protected async swap(id: number) {
    const a = this.selectedStarter();
    if (!a || this.teams().some((team) => team.includes(a) && team.includes(id))) {
      this.action.set(id === a ? 0 : id);
      return;
    }
    if (await this.p.send({ type: 'swap', a, b: id })) this.action.set(0);
  }
  protected async changeTeams(type: 'undoSwap' | 'rebalance') {
    if (await this.p.send({ type })) this.action.set(0);
  }
  protected async start() {
    const mode = this.setupMode();
    if (await this.p.send({ type: 'start', mode, basket: this.setupBasket() }, 'Game started')) {
      this.device.setMode(mode);
      this.close();
    }
  }
  protected async record(kind: CourtEvent['kind'], team?: number) {
    const live = this.n()?.active;
    if (!live || this.p.busy() || (team !== undefined && team !== 0 && team !== 1)) return;
    const id = this.action();
    const side = team ?? (this.teams()[0].includes(id) ? 0 : 1);
    const event: CourtEvent = {
      kind,
      side,
      substitutions: live.changes.length,
      player: this.mode() === 'Advanced' ? id : undefined,
    };
    const value = points(event, this.basket());
    const play = value ? '+' + value : kind.startsWith('miss') ? 'miss' : kind;
    this.savingPlay.set((event.player ? this.p.name(id) : this.sides[side]) + ' · ' + play);
    try {
      if (await this.p.send({ type: 'score', event })) {
        this.device.feedback();
        if (this.reached() && this.p.can('finish')) this.open('End game');
      }
    } finally {
      this.savingPlay.set('');
    }
  }
  protected async correct(direction: 'undo' | 'redo') {
    if (await this.p.send({ type: 'correctPlay', direction })) {
      if (this.reached() && this.p.can('finish')) this.open('End game');
      else if (this.sheet() !== 'Score game') this.open('Score game');
    }
  }

  protected async screen() {
    if (this.p.screen()) {
      this.p.screen.set(false);
      await this.wake?.release();
      if (document.fullscreenElement) await document.exitFullscreen();
      return;
    }
    this.action.set(0);
    this.p.screen.set(true);
    await document.documentElement.requestFullscreen?.().catch(() => {});
    this.wake = await navigator.wakeLock?.request('screen').catch(() => undefined);
  }
  protected gp(id: number) {
    return this.p.tonight().find((x) => x.id === id)?.gp ?? 0;
  }
  protected mark(id: number) {
    if (id < 0 && this.p.can('teams') && this.n()?.active && !this.p.screen())
      this.open('Substitution', id);
    else if (id > 0 && !this.p.screen()) this.p.visit(id);
  }
  protected updateQuickScore(white: HTMLInputElement, black: HTMLInputElement) {
    // Invalid number inputs can expose an empty value. Only two genuinely blank fields allow manual selection.
    const blank =
      !white.value && !black.value && !white.validity.badInput && !black.validity.badInput;
    this.quickScore.set(blank ? undefined : [white.valueAsNumber, black.valueAsNumber]);
  }

  protected async result(winner: number) {
    if (!this.tracked() && this.quickScore() && this.quickWinner() !== winner) return;
    if (
      await this.p.send(
        { type: 'finish', winner, score: this.tracked() ? this.score() : this.quickScore() },
        'Result saved',
      )
    )
      this.close();
  }
  protected async replace(type: string, a: string, b: string) {
    if (await this.p.send({ type, id: this.action(), score: readScore(a, b) }, 'Court updated'))
      this.close();
  }
  protected async confirm(type: string) {
    if (
      confirm(
        type === 'undo'
          ? 'Reopen the last game and restore its queue?'
          : 'Cancel this game and discard the plays?',
      ) &&
      (await this.p.send({ type }))
    )
      this.close();
  }
}
