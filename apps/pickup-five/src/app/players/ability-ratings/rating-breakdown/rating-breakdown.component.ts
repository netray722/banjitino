import {
  afterNextRender,
  Component,
  computed,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Pickup, display } from '../../../pickup.service';
import { DraftGuard } from '../../../navigation/draft-guard.directive';
import { blend, initialAbility, performanceShare } from '../../../../../domain/leaders/standings';
import type { AbilityRating, Player } from '../../../../../domain/pickup.types';
import { METRICS } from './rating-breakdown.constants';

@Component({
  imports: [DraftGuard],
  selector: 'app-rating-breakdown',
  styleUrl: './rating-breakdown.component.scss',
  templateUrl: './rating-breakdown.component.html',
})
export class RatingBreakdown {
  protected readonly p = inject(Pickup);
  private readonly injector = inject(Injector);
  readonly player = input.required<Player>();
  readonly rating = input.required<AbilityRating>();
  protected readonly metrics = METRICS;
  protected readonly display = display;
  protected readonly initial = computed(() => this.player().rating ?? 3);
  protected readonly draft = linkedSignal(this.initial);
  protected readonly initialScore = computed(() => initialAbility(this.initial()));
  protected readonly initialPercent = computed(() =>
    Math.round(100 * (1 - performanceShare(this.rating().gp))),
  );
  protected readonly preview = computed(() =>
    blend(initialAbility(this.draft()), this.rating().calculated, this.rating().gp),
  );
  protected readonly failed = signal(false);

  protected async save(guard: DraftGuard) {
    if (!this.p.owner() || this.p.abilitiesStale() || this.draft() === this.initial()) return;
    const saved = await this.p.send(
      { type: 'setInitialRating', id: this.player().id, rating: this.draft() },
      'Initial rating saved',
    );
    this.failed.set(!saved);
    // Capture the saved value once the form has been re-enabled.
    if (saved) afterNextRender(() => guard.saved(), { injector: this.injector });
  }
}
