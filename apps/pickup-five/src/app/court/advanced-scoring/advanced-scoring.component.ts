import {
  afterNextRender,
  ElementRef,
  Injector,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { SIDES } from '../../../../domain/pickup.constants';
import type { CourtEvent, Score, Teams } from '../../../../domain/pickup.types';
import { Pickup } from '../../pickup.service';
import { SportIcon } from '../../sport-icon/sport-icon.component';

@Component({
  selector: 'app-advanced-scoring',
  imports: [SportIcon],
  templateUrl: './advanced-scoring.component.html',
  styleUrl: './advanced-scoring.component.scss',
})
export class AdvancedScoring {
  protected readonly p = inject(Pickup);
  readonly teams = input.required<Teams>();
  readonly score = input.required<Score>();
  readonly basket = input.required<number>();
  readonly free = input(false);
  readonly canUndo = input(false);
  readonly canRedo = input(false);
  readonly player = model.required<number>();
  readonly play = output<CourtEvent['kind']>();
  readonly correction = output<'undo' | 'redo'>();
  protected readonly sides = SIDES;
  protected readonly extra = signal(false);
  protected readonly side = computed(() =>
    this.teams().findIndex((team) => team.includes(this.player())),
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected togglePlays(event: MouseEvent) {
    this.extra.update((value) => !value);
    if (event.detail === 0) {
      // The replacement controls precede this button in the tab order.
      afterNextRender(
        () => {
          this.host.nativeElement
            .querySelector<HTMLButtonElement>('.secondary button, .lineup [aria-pressed=true]')
            ?.focus();
        },
        { injector: this.injector },
      );
    }
  }

  protected readonly actions = [
    ['rebound', 'Rebound'],
    ['assist', 'Assist'],
    ['steal', 'Steal'],
    ['block', 'Block'],
    ['turnover', 'Turnover'],
    ['foul', 'Foul'],
  ] as const;
}
