import { ProgressChart } from '../membership/progress-chart/progress-chart.component';
import { PlayerFace } from '../player-face/player-face.component';
import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, display } from '../pickup.service';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { Statistics } from '../statistics/statistics.component';
import { board, appearances } from '../leaders/standings';
import { KEYS, LABELS } from '../pickup.constants';
import { records } from './player-records';
@Component({
  selector: 'app-players',
  imports: [ProgressChart, PlayerFace, ProfileBadge, Statistics],
  templateUrl: './players.component.html',
  styleUrl: './players.component.scss',
})
export class Players {
  protected readonly p = inject(Pickup);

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
          Number(b.id === this.p.subject()) - Number(a.id === this.p.subject()) ||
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
  protected readonly playerGames = computed(() => {
    if (!this.p.can('lineups') || !this.p.can('history')) return this.p.reviewedGames();
    return this.p.league().nights.flatMap(
      (n) =>
        appearances([n])
          .filter((g) => g.id === this.p.focusPlayer())
          .map((g) => {
            const game = n.games.find((v) => v.id === g.game)!;
            return {
              id: g.game,
              order: n.games.indexOf(game),
              night: n.id,
              season: n.season,
              date: n.date,
              won: g.won,
              stats: game.published ? g.stats : {},
              published: !!game.published,
              pending: !!game.draft,
            };
          }) ?? [],
    );
  });
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly records = records;

  protected viewPlayer(id: number) {
    this.p.visit(id);
    window.scrollTo(0, 0);
  }
  protected gameTitle(id: number, g: number) {
    const n = this.p.league().nights.find((n) => n.id === id)!;
    const index = n.games.findIndex((v) => v.id === g);
    const title = n.games[index]?.name;
    return n.date + ' · G' + (index + 1) + (title ? ' · ' + title : '');
  }
}
