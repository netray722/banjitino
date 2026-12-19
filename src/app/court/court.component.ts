import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display, readScore } from '../pickup.service';
import { SIDES, EMPTY_TEAMS } from '../pickup.constants';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { waiting, select } from './rotation';
import { lineup } from '../scorebook/box-score';
import { evaluator } from './balance';
import { ratings } from '../leaders/standings';
@Component({
  selector: 'app-court',
  imports: [ProfileBadge],
  templateUrl: './court.component.html',
  styleUrl: './court.component.scss',
})
export class Court {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  protected readonly sides = SIDES;
  protected readonly n = this.p.night;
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

  protected readonly action = signal(0);
  protected readonly review = computed(() => {
    const n = this.n();
    if (!n?.proposal || !this.p.can('teams')) return null;
    const l = this.p.league(),
      r = ratings(l);
    return {
      ...evaluator(l, n)(n.proposal),
      avg: n.proposal.map((t) => t.reduce((sum, id) => sum + r[id].ability, 0) / 5),
    };
  });
  private wake?: WakeLockSentinel;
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
    if (this.p.can('teams') && this.n()?.active && !this.p.screen()) this.action.set(id);
    else if (id > 0 && !this.p.screen()) this.p.visit(id);
  }
  protected async result(winner: number, a: string, b: string) {
    if (await this.p.send({ type: 'finish', winner, score: readScore(a, b) }, 'Result saved'))
      this.action.set(0);
  }
  protected async replace(id: number, type: string, a: string, b: string) {
    if (await this.p.send({ type, id, score: readScore(a, b) }, 'Court updated'))
      this.action.set(0);
  }
  protected confirm(type: string) {
    if (
      confirm(
        type === 'undo'
          ? 'Reopen the last game and restore its queue?'
          : 'Cancel this game and discard its changes?',
      )
    )
      void this.p.send({ type });
  }
}
