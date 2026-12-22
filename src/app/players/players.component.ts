import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Pickup } from '../pickup.service';
import { PlayerFace } from '../player-face/player-face.component';
import { CheckIn } from '../check-in/check-in.component';
import { MyProgress } from '../membership/my-progress/my-progress.component';
import { Statistics } from '../statistics/statistics.component';
import { Leaders } from '../leaders/leaders.component';

@Component({
  selector: 'app-players',
  imports: [PlayerFace, CheckIn, MyProgress, Statistics, Leaders],
  templateUrl: './players.component.html',
  styleUrl: './players.component.scss',
})
export class Players implements OnInit {
  protected readonly p = inject(Pickup);
  protected readonly managing = signal(false);
  protected readonly search = signal('');
  protected readonly position = signal('');
  protected readonly query = signal('');
  protected readonly selectedSeason = signal(0);
  protected readonly selectedNight = signal(0);
  protected readonly period = signal('Season');
  protected readonly canManage = computed(() =>
    this.p.can(
      'register',
      'profile',
      'restorePlayer',
      'deletePlayer',
      'merge',
      'checkIn',
      'checkout',
    ),
  );
  protected readonly tabs = computed(() => [
    ...(this.p.subject() && this.p.can('ownStats') ? ['My Progress'] : []),
    'Roster',
    ...(this.p.can('allStats') ? ['Statistics'] : []),
    ...(this.p.rankings() ? ['Leaderboards', 'MVP Race', 'Awards'] : []),
  ]);
  protected readonly tab = computed(() => {
    const remembered = this.p.playersView();
    if (this.tabs().includes(remembered)) return remembered;
    if (this.p.can('allStats')) return 'Statistics';
    return this.p.attendance() ? 'Roster' : this.tabs()[0];
  });
  protected readonly profile = computed(() =>
    this.p.player(
      this.p.focusPlayer() || (this.tab() === 'My Progress' ? (this.p.subject() ?? 0) : 0),
    ),
  );
  protected readonly personal = computed(
    () => this.profile()?.id === this.p.subject() && this.p.can('ownStats'),
  );
  protected readonly positions = computed(
    () => new Set(this.p.activePlayers().flatMap((p) => p.positions)),
  );
  protected readonly roster = computed(() =>
    this.p
      .activePlayers()
      .filter(
        (v) =>
          this.matches(v.id, this.search()) &&
          (!this.position() || v.positions.some((pos) => pos === this.position())),
      )
      .sort(
        (a, b) =>
          Number(b.id === this.p.subject()) - Number(a.id === this.p.subject()) ||
          this.p.name(a.id).localeCompare(this.p.name(b.id)),
      ),
  );
  protected readonly season = computed(() => this.selectedSeason() || this.p.season()?.id || 0);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => n.season === this.season())
      .slice()
      .reverse(),
  );
  protected readonly night = computed(() => this.selectedNight() || this.nights()[0]?.id || 0);
  protected readonly rows = computed(() =>
    this.p.boardRows().filter((r) => this.matches(r.id, this.query())),
  );
  protected readonly games = computed(() =>
    this.p.boardRows().reduce((n, r) => Math.max(n, r.gp), 0),
  );
  protected readonly completions = computed(() =>
    this.p.boardRows().reduce((n, r) => n + r.complete, 0),
  );
  ngOnInit() {
    if (this.p.page() === 'progress' && this.tabs().includes('My Progress'))
      this.p.playersView.set('My Progress');
    if (this.p.page() === 'roster') this.p.playersView.set('Roster');
    this.reload();
  }
  protected select(tab: string) {
    this.p.focusPlayer.set(0);
    this.p.playersView.set(tab);
    this.managing.set(false);
    this.period.set('Season');
    this.selectedNight.set(0);
    this.query.set('');
    this.reload();
  }
  protected reload() {
    this.p.boardRows.set([]);
    if (!this.p.can('allStats') || ['My Progress', 'Roster'].includes(this.tab())) return;
    if (this.period() === 'Night' && !this.night()) return;
    void this.p.send({
      type: 'viewBoard',
      ranked: this.tab() !== 'Statistics',
      season: this.period() === 'Career' ? 0 : this.season(),
      night: this.period() === 'Night' ? this.night() : 0,
    });
  }
  protected back() {
    this.p.focusPlayer.set(0);
    requestAnimationFrame(() => window.scrollTo(0, this.p.returnScroll));
  }
  protected merge(id: number, duplicate: number) {
    if (confirm('Merge these players permanently?'))
      void this.p.send({ type: 'merge', id, duplicate }, 'Merged');
  }
  private matches(id: number, query: string) {
    return (this.p.label(id) + ' ' + this.p.player(id)?.name)
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  }
}
