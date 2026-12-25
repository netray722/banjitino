import { Pickup } from '../../pickup.service';
import { FreeThrows } from '../free-throws/free-throws.component';
import { DraftGuard } from '../../navigation/draft-guard.directive';
import { Component, computed, inject, input, output, signal } from '@angular/core';

@Component({
  imports: [DraftGuard, FreeThrows],
  selector: 'app-start-night',
  styleUrl: './start-night.component.scss',
  templateUrl: './start-night.component.html',
})
export class StartNight {
  protected readonly p = inject(Pickup);
  readonly modal = input(false);
  readonly cancelled = output<void>();
  readonly started = output<void>();
  protected readonly error = signal('');
  protected readonly active = computed(() => this.p.league().seasons.find((s) => !s.end));
  protected readonly today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  protected async start(form: HTMLFormElement, guard: DraftGuard) {
    if (this.p.busy() || this.p.preview()) return;
    this.error.set('');
    const ok = await this.p.createNight(form, false);
    if (ok) {
      form.reset();
      guard.saved();
      this.started.emit();
    } else this.error.set(this.p.takeError('Could not start the night. Try again.'));
  }
}
