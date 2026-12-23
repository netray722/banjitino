import { Component, computed, input, output } from '@angular/core';
import { REWARDS, unlocked, type Reward, type Progress } from '../../../../domain/player-face/card';
@Component({
  selector: 'pf-card-collection',
  templateUrl: './card-collection.component.html',
  styleUrl: './card-collection.component.scss',
})
export class CardCollection {
  readonly progress = input.required<Progress>();
  readonly selected = input<Reward>();
  readonly preview = output<Reward>();
  readonly equip = output<Reward>();
  protected readonly rewards = REWARDS;
  protected readonly owned = computed(() => REWARDS.filter((r) => unlocked(r, this.progress())));
  protected readonly percentage = computed(() =>
    Math.round((this.owned().length / REWARDS.length) * 100),
  );
  protected readonly units = {
    nights: 'nights',
    makes: 'makes',
    rounds: 'rounds',
    best: 'in one round',
  };
}
