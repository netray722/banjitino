import { Component, computed, inject, input, output } from '@angular/core';
import {
  badgeReward,
  ALL_REWARDS,
  BASE,
  FREE_BADGES,
  GOALS,
  OPTIONS,
  requirement,
  seasonBadges,
  seasonGrant,
  unlocked,
  type Progress,
  type Reward,
} from '../../../../domain/player-face/card';
import type { CardDesign } from '../../../../domain/player-face/card.types';
import { Pickup } from '../../pickup.service';
const order = ['Legendary', 'Epic', 'Rare', 'Common'];
@Component({
  selector: 'pf-card-collection',
  templateUrl: './card-collection.component.html',
  styleUrl: './card-collection.component.scss',
})
export class CardCollection {
  readonly field = input.required<string>();
  readonly progress = input.required<Progress>();
  readonly design = input<CardDesign>(BASE);
  readonly selected = input<Reward>();
  readonly tryOn = output<Reward>();
  readonly wear = output<Reward>();
  private readonly p = inject(Pickup);
  protected readonly unlocked = unlocked;
  protected readonly grant = computed(() => seasonGrant(this.progress()));
  protected readonly collection = computed(() => {
    const f = this.field(),
      p = this.progress();
    const items: Reward[] = ALL_REWARDS.filter(
      (r) =>
        r[1] === f || (f === 'border' && r[1] === 'frame') || (f === 'lighting' && r[1] === 'glow'),
    );
    const free = f === 'badges' ? FREE_BADGES : (OPTIONS[f as keyof typeof OPTIONS] ?? []);
    for (const v of free)
      if (!items.some((r) => r[2] === v))
        items.push([v, f as keyof CardDesign, v, 'free', 0, 'Common']);
    if (f === 'badges') {
      for (const badge of seasonBadges(p)) {
        items.push(badgeReward(badge));
      }
      const perfect = 'Perfect Attendance · ' + p.season?.name;
      if (p.season && !p.season.ended && !items.some((r) => r[2] === perfect))
        items.push(badgeReward(perfect));
    }
    return items.sort(
      (a, b) =>
        Number(unlocked(b, p)) - Number(unlocked(a, p)) ||
        order.indexOf(a[5]) - order.indexOf(b[5]),
    );
  });
  protected readonly owned = computed(
    () => this.collection().filter((r) => unlocked(r, this.progress())).length,
  );
  protected equipped([, field, value]: Reward) {
    const d = this.design();
    if (field === 'badges') return d.badges.includes(value);
    if ((field === 'border' && d.frame) || (field === 'glow' && d.lighting)) return false;
    return d[field] === value;
  }
  protected canClaim(r: Reward) {
    const g = this.grant();
    return r[1] === 'motion' && g && g.nights >= 9 && !g.animation;
  }
  protected async claim(r: Reward) {
    if (
      !this.canClaim(r) ||
      this.p.busy() ||
      !confirm('Choose ' + r[2] + ' for this season? You can choose one animation.')
    )
      return;
    if (
      await this.p.send(
        { type: 'pickAnimation', season: this.progress().season?.id, value: r[2] },
        'Animation unlocked',
      )
    )
      this.wear.emit(r);
  }
  protected hint(r: Reward) {
    const p = this.progress();
    if (r[3] === 'goal') {
      const goal = GOALS.find((g) => g[0] === r[6])!;
      const earned = Object.values(p.grants ?? {}).find((g) => g.earned.includes(goal[0]));
      if (earned) return goal[1] + ' · ' + earned.name + ' · ' + requirement(r);
      return (
        (p.season?.[goal[2]] ?? 0) +
        ' / ' +
        goal[3] +
        ' ' +
        goal[4] +
        (goal[3] === 50 ? ' + attend 1 night' : '')
      );
    }
    if (r[3] === 'nights') return Math.min(p.nights, r[4]) + ' / ' + requirement(r);
    if (r[3] === 'season') {
      if (unlocked(r, p)) return r[4] + ' Season Nights · ' + (p.season?.name ?? 'This season');
      if (r[1] === 'motion' && this.grant()?.animation && !unlocked(r, p))
        return 'Choose again next season';
      return Math.min(this.grant()?.nights ?? 0, r[4]) + ' / ' + r[4] + ' Season Nights';
    }
    return r[3] === 'free' ? '' : requirement(r);
  }
  protected readonly symbol = computed(
    () =>
      (
        ({
          border: '▣',
          finish: '✦',
          lighting: '☼',
          motion: '✧',
          badges: '★',
          lettering: 'Aa',
          celebration: '✶',
          style: '5',
        }) as Record<string, string>
      )[this.field()],
  );
}
