import { Component, computed, inject, input, output, viewChild, ElementRef } from '@angular/core';
import {
  REWARDS,
  GOALS,
  PICKS,
  SEASON_REWARDS,
  offers,
  seasonGrant,
  seasonBadges,
  tier,
  unlocked,
  type Reward,
  type Progress,
} from '../../../../domain/player-face/card';
import { Pickup } from '../../pickup.service';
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
  protected readonly p = inject(Pickup);
  private readonly selection = viewChild<ElementRef<HTMLElement>>('selection');
  protected tryOn(item: Reward) {
    this.preview.emit(item);
    requestAnimationFrame(() => {
      const panel = this.selection()?.nativeElement;
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView?.({ block: 'center' });
    });
  }
  protected readonly grant = computed(() => seasonGrant(this.progress()));
  protected readonly pending = computed(() =>
    Math.min(this.progress().choices ?? 0, PICKS.length - (this.progress().picked?.length ?? 0)),
  );
  protected readonly offers = computed(() => offers(this.progress()));
  protected readonly archive = computed(() =>
    Object.entries(this.progress().grants ?? {}).flatMap(([id, g]) => {
      const reward = SEASON_REWARDS.find((r) => r[1] === 'motion' && r[2] === g.animation);
      return reward && Number(id) !== this.progress().season?.id
        ? [{ name: g.name, reward, id }]
        : [];
    }),
  );
  protected readonly goals = GOALS;
  protected readonly rewards = computed<Reward[]>(() => {
    const state = this.progress(),
      season = state.season;
    const badges = seasonBadges(state);
    if (!season?.ended) badges.push('Perfect Attendance · ' + (season?.name ?? 'Next season'));
    badges.push(tier(this.grant()?.nights ?? 0) + ' · ' + (season?.name ?? 'Next season'));
    return [
      ...REWARDS,
      ...SEASON_REWARDS,
      ...PICKS,
      ...Array.from(new Set(badges), (b): Reward => [b, 'badges', b, 'badge', 1, 'Epic']),
    ];
  });
  protected readonly owned = computed(() =>
    this.rewards().filter(
      (r) => unlocked(r, this.progress()) || this.archive().some((item) => item.reward === r),
    ),
  );
  protected readonly percentage = computed(() =>
    Math.round((this.owned().length / this.rewards().length) * 100),
  );
  protected canPick(r: Reward) {
    if (r[3] === 'choice') return !!this.progress().choices && this.offers().includes(r);
    const grant = this.grant();
    return r[1] === 'motion' && grant && grant.nights >= 9 && !grant.animation;
  }
  protected async pick(r: Reward) {
    if (!this.canPick(r) || this.p.busy()) return;
    const animation = r[1] === 'motion';
    if (
      !confirm(
        'Choose ' +
          r[0] +
          (animation
            ? ' for this season? You can choose one animation.'
            : ' permanently? This uses one reward choice.'),
      )
    )
      return;
    await this.p.send(
      animation
        ? { type: 'pickAnimation', season: this.progress().season?.id, value: r[2] }
        : { type: 'pickCosmetic', value: r[2] },
      'Reward added to Collection',
    );
  }
  protected hint(r: Reward) {
    const state = this.progress();
    if (r[3] === 'nights') return state.nights + ' / ' + r[4] + ' career nights';
    if (r[3] === 'choice') {
      if (unlocked(r, state)) return 'Permanent reward';
      if (this.canPick(r)) return 'Available to choose';
      return this.offers().includes(r)
        ? 'Complete a season goal to choose this reward'
        : 'Choose from the current offers to reveal more options';
    }
    if (r[3] === 'badge') {
      if (unlocked(r, state)) return 'Permanent badge';
      if (r[2].startsWith('Perfect Attendance ·')) {
        return (
          (state.season?.attended ?? 0) +
          ' / ' +
          (state.season?.total ?? 0) +
          ' completed · Attend every Season Night by season end'
        );
      }
      return 'Attend at least once. Keep your highest border as a badge next season';
    }
    if (r[1] === 'motion' && this.grant()?.animation && !unlocked(r, state))
      return 'One animation per season · Choose again next season';
    return (this.grant()?.nights ?? 0) + ' / ' + r[4] + ' Season Nights';
  }
  protected readonly unlocked = unlocked;
}
