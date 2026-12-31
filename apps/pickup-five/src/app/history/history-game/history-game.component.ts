import { StatScroll } from '../../statistics/stat-scroll/stat-scroll.component';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { KEYS, LABELS, SIDES } from '../../../../domain/pickup.constants';
import type { Game, Night } from '../../../../domain/pickup.types';
import type { PersonalGame } from '../../../../domain/membership/membership.types';
import { box, shooting } from '../../../../domain/scorebook/box-score';
import { Pickup, display } from '../../pickup.service';
import { PlayerFace } from '../../player-face/player-face.component';
import { SportIcon } from '../../sport-icon/sport-icon.component';
import { TeamTotal } from '../../scorebook/team-total/team-total.component';
import { HistoryControls } from '../history-controls/history-controls.component';
import { StudioGame } from '../studio-game/studio-game.component';

@Component({
  selector: 'app-history-game',
  imports: [StatScroll, PlayerFace, SportIcon, TeamTotal, HistoryControls, StudioGame],
  templateUrl: './history-game.component.html',
  styleUrl: './history-game.component.scss',
})
export class HistoryGame {
  protected readonly p = inject(Pickup);
  readonly game = input.required<Game>();
  readonly number = input.required<number>();
  readonly night = input.required<Night>();
  readonly me = input<PersonalGame>();
  readonly edit = output<number>();
  protected readonly sides = SIDES;
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly shooting = shooting;
  protected readonly display = display;
  protected readonly open = computed(() => this.p.feed.games().includes(this.game().id));
  protected readonly scores = signal(false);
  protected readonly lineups = computed(() => this.p.can('lineups'));
  protected readonly manage = computed(
    () =>
      this.lineups() &&
      (this.p.can('manageHistory') ||
        (this.night().closed ? this.p.can('deleteHistory') : this.p.can('result'))),
  );
  protected readonly staff = computed(
    () => this.lineups() && this.p.can('manageHistory', 'recordStats', 'editStats', 'publishStats'),
  );
  protected readonly status = computed(() => {
    const g = this.game();
    if (g.draft) return 'Draft';
    if (g.published) return g.published.complete ? 'Complete' : 'Partial';
    return g.recordingStatus ?? 'Awaiting stats';
  });
  protected readonly showBox = computed(() =>
    this.night().season === 0
      ? !!(this.game().sharedBox || this.game().published)
      : this.lineups() && this.p.can('allStats') && !!this.game().published,
  );
  protected readonly details = computed(
    () => this.game().sharedBox ?? box(this.game(), this.game().published, this.night().free),
  );
  protected readonly teams = computed(() => {
    const g = this.game();
    const starters = (g.published?.roster ?? g.roster)?.starters ?? g.teams;
    return this.details().all.map((ids, i) => ({
      starters: starters[i],
      subs: ids.filter((id) => !starters[i].includes(id)),
    }));
  });

  protected toggle() {
    const id = this.game().id;
    this.scores.set(false);
    this.p.feed.games.update((ids) =>
      ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id],
    );
  }

  protected async switchView(scores: boolean) {
    if (this.scores() === scores) return;
    if (
      scores &&
      (!this.showBox() || !(await this.p.send({ type: 'viewGame', id: this.game().id })))
    )
      return;
    if (!this.open()) return;
    this.scores.set(scores);
  }
}
