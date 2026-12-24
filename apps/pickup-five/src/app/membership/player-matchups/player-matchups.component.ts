import { Component, computed, inject, input } from '@angular/core';
import { Pickup, display } from '../../pickup.service';
import { PlayerFace } from '../../player-face/player-face.component';
import { participation } from '../../../../domain/membership/participation';

@Component({
  selector: 'app-player-matchups',
  imports: [PlayerFace],
  templateUrl: './player-matchups.component.html',
  styleUrl: './player-matchups.component.scss',
})
export class PlayerMatchups {
  protected readonly p = inject(Pickup);
  readonly playerId = input.required<number>();
  protected readonly display = display;
  protected readonly lists = computed(() => {
    if (!this.p.can('history') || !this.p.can('lineups') || !this.p.member()) return [];
    const id = this.playerId();
    const data =
      id === this.p.subject() && this.p.can('ownStats')
        ? this.p.member()!
        : participation(this.p.league(), id);
    return [
      {
        name: 'Chemistry',
        caption: 'Winning together',
        entries: data.chemistry,
        empty: 'No pair yet with five or more games together and a win rate above 50%.',
      },
      {
        name: 'Rivals',
        caption: 'Toughest opponents',
        entries: data.rivals,
        empty:
          'No opponent yet with five or more meetings and a win rate below 50% for this player.',
      },
    ];
  });
}
