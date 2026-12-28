import { ChoiceSegments } from '../navigation/choice-segments.component';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { BackStack } from '../navigation/back-stack';
import { PlayerListState } from './player-list-state';
import { statisticsRows } from '../../../domain/leaders/standings';
import { PlayerCard } from '../player-card/player-card.component';
import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { Pickup } from '../pickup.service';
import { CheckIn } from '../check-in/check-in.component';
import { MyProgress } from '../membership/my-progress/my-progress.component';
import { PlayerAttendance } from '../membership/player-attendance/player-attendance.component';
import { PlayerMatchups } from '../membership/player-matchups/player-matchups.component';
import { Statistics } from '../statistics/statistics.component';
import { Leaders } from '../leaders/leaders.component';
import { AdvancedStats } from '../advanced-stats/advanced-stats.component';
import { AbilityRatings } from './ability-ratings/ability-ratings.component';

@Component({
  selector: 'app-players',
  imports: [
    ChoiceSegments,
    SportIcon,
    PlayerCard,
    CheckIn,
    MyProgress,
    PlayerAttendance,
    PlayerMatchups,
    Statistics,
    Leaders,
    AdvancedStats,
    AbilityRatings,
  ],
  templateUrl: './players.component.html',
  styleUrl: './players.component.scss',
})
export class Players implements OnInit {
  protected readonly p = inject(Pickup);
  private readonly stack = inject(BackStack);
  private endManagement?: () => void;
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly managing = signal(false);
  protected readonly filters = inject(PlayerListState).filters();
  protected readonly search = this.filters.search;
  protected readonly position = this.filters.position;
  protected readonly query = this.filters.query;
  protected readonly selectedSeason = this.filters.selectedSeason;
  protected readonly selectedNight = this.filters.selectedNight;
  protected readonly period = this.filters.period;
  protected readonly seasonOnly = computed(
    () => this.tab() === 'MVP Race' || this.tab() === 'Awards',
  );
  private defaultPeriod() {
    if (this.openOnly()) return 'Night';
    return this.season() || this.seasonOnly()
      ? 'Season'
      : this.tab() === 'Statistics' || this.tab() === 'Advanced Stats'
        ? 'Career'
        : 'Night';
  }
  private managementScroll = 0;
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
  private readonly ownStats = computed(() => !!this.p.subject() && this.p.can('ownStats'));
  private readonly hasOpenNight = computed(() =>
    this.p.league().nights.some((n) => n.season === 0),
  );
  private readonly hasStatistics = computed(
    () => this.ownStats() || this.p.can('allStats') || this.hasOpenNight(),
  );
  protected readonly tabs = computed(() => [
    ...(this.ownStats() ? ['My Progress'] : []),
    'Roster',
    ...(this.hasStatistics() ? ['Statistics'] : []),
    ...(this.p.rankings() || this.ownStats() || this.hasOpenNight() ? ['Advanced Stats'] : []),
    ...(this.p.can('ratings') ? ['Ability Ratings'] : []),
    ...(this.p.rankings() ? ['Leaderboards', 'MVP Race', 'Awards'] : []),
  ]);
  protected readonly tab = computed(() => {
    const remembered = this.p.playersView();
    if (this.tabs().includes(remembered)) return remembered;
    if (this.p.can('allStats')) return 'Statistics';
    return this.ownStats() && !this.p.attendance() ? 'Statistics' : 'Roster';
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
          a.name.localeCompare(b.name),
      ),
  );
  protected readonly season = computed(() => this.selectedSeason() || this.p.season()?.id || 0);
  protected readonly openOnly = computed(
    () =>
      !this.ownStats() &&
      (this.tab() === 'Advanced Stats'
        ? !this.p.rankings()
        : this.tab() === 'Statistics' && !this.p.can('allStats')),
  );
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) =>
        this.openOnly() ? n.season === 0 : this.tab() !== 'Leaderboards' || n.season > 0,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  );
  protected readonly currentNight = computed(() =>
    this.selectedNight()
      ? this.nights().find((n) => n.id === this.selectedNight())
      : this.nights()[0],
  );
  protected readonly night = computed(() => this.currentNight()?.id ?? 0);
  protected readonly logPeriod = computed(() => {
    if (this.tab() !== 'Statistics' || this.p.origin()) return;
    if (this.period() === 'Night') {
      const night = this.currentNight();
      if (night) return { night: night.id, label: night.date + ' · ' + night.name };
    }
    if (this.period() === 'Season') {
      const season = this.p.league().seasons.find((s) => s.id === this.season());
      if (season) return { season: season.id, label: season.name };
    }
    return;
  });
  private readonly openNight = computed(() =>
    this.tab() === 'Statistics' && this.period() === 'Night' && this.currentNight()?.season === 0
      ? this.currentNight()
      : undefined,
  );
  protected readonly personalTable = computed(
    () =>
      this.tab() === 'Statistics' &&
      !this.p.can('allStats') &&
      this.ownStats() &&
      !this.openNight(),
  );
  // Recompute from the current filtered snapshot as box scores are published or corrected.
  protected readonly table = computed(() => {
    const open = this.openNight();
    if (open) return statisticsRows([open]).sort((a, b) => a.id - b.id);
    if (this.openOnly() || (this.period() === 'Night' && !this.night())) return [];
    return this.personalTable()
      ? this.p.boardRows().filter((r) => r.id === this.p.subject())
      : this.p.boardRows();
  });
  protected readonly rows = computed(() =>
    this.personalTable()
      ? this.table()
      : this.table().filter((r) => this.matches(r.id, this.query())),
  );
  protected readonly games = computed(() => this.table().reduce((n, r) => Math.max(n, r.gp), 0));
  protected readonly completions = computed(() => this.table().reduce((n, r) => n + r.complete, 0));
  constructor() {
    inject(DestroyRef).onDestroy(() => this.endManagement?.());
  }
  ngOnInit() {
    if (this.p.page() === 'progress' && this.tabs().includes('My Progress'))
      this.p.playersView.set('My Progress');
    if (this.p.page() === 'statistics' && this.tabs().includes('Statistics'))
      this.p.playersView.set('Statistics');
    if (this.p.page() === 'roster') this.p.playersView.set('Roster');
    if (this.p.page() === 'statistics' && this.p.section() && this.tab() === 'Statistics') {
      this.period.set('Night');
      this.selectedNight.set(Number(this.p.section()));
      this.query.set('');
    }
    if (this.openOnly() || this.seasonOnly() || (this.period() === 'Season' && !this.season()))
      this.period.set(this.defaultPeriod());
    this.reload();
  }
  protected select(tab: string, picker?: HTMLSelectElement) {
    if (!this.stack.discardDrafts()) {
      if (picker) picker.value = this.tab();
      return;
    }
    if (this.p.focusPlayer()) this.p.leavePlayer(false);
    this.endManagement?.();
    this.endManagement = undefined;
    const carryNight =
      this.period() === 'Night' &&
      this.currentNight()?.season === 0 &&
      (this.tab() === 'Statistics' || this.tab() === 'Advanced Stats') &&
      (tab === 'Statistics' || tab === 'Advanced Stats')
        ? this.night()
        : 0;
    this.p.playersView.set(tab);
    this.managing.set(false);
    this.period.set(carryNight ? 'Night' : this.defaultPeriod());
    this.selectedNight.set(carryNight);
    this.query.set('');
    this.reload();
  }
  protected async reload(refresh = false) {
    if (this.loading()) return;
    this.failed.set(false);
    if (!refresh) this.p.boardRows.set([]);
    if (this.openNight()) {
      if (refresh) await this.p.refresh(true);
      return;
    }
    if (
      (!this.p.can('allStats') && !this.personalTable()) ||
      ['My Progress', 'Roster', 'Advanced Stats', 'Ability Ratings'].includes(this.tab())
    )
      return;
    if (
      (this.period() === 'Night' && !this.night()) ||
      (this.period() === 'Season' && !this.season())
    )
      return;
    if (this.period() === 'Night') this.selectedNight.set(this.night());
    this.loading.set(true);
    const ok = await this.p.send({
      type: 'viewBoard',
      personal: this.personalTable(),
      ranked: this.tab() !== 'Statistics',
      awards: this.tab() === 'Awards',
      season: this.period() === 'Season' ? this.season() : 0,
      night: this.period() === 'Night' ? this.night() : 0,
    });
    this.failed.set(!ok);
    this.loading.set(false);
  }

  protected manage(open: boolean) {
    if (!this.stack.discardDrafts()) return;
    if (open) {
      if (this.managing()) return;
      this.managementScroll = window.scrollY;
      requestAnimationFrame(() => window.scrollTo(0, 0));
      this.endManagement = this.stack.push(() => {
        this.manage(false);
        return true;
      });
    } else {
      this.endManagement?.();
      this.endManagement = undefined;
      requestAnimationFrame(() => window.scrollTo(0, this.managementScroll));
    }
    this.managing.set(open);
  }
  protected back() {
    history.back();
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
