import { Component, computed, inject, input, signal } from '@angular/core';
import { PreviewGame } from '../preview-game';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { PlayerFace } from '../player-face/player-face.component';
@Component({
  selector: 'app-attendance',
  imports: [SportIcon, PlayerFace],
  templateUrl: './attendance.component.html',
  styleUrl: './attendance.component.scss',
})
export class Attendance {
  protected readonly g = inject(PreviewGame);
  readonly registering = input(false);
  protected readonly check = computed(() => this.g.page() === 'Check in');
  protected readonly query = signal('');
  protected readonly filter = signal('All');
  protected readonly chosen = signal('');
  protected readonly numbers = Array.from({ length: 100 }, (_, i) => i);
  protected readonly taken = computed(() => new Set(this.g.people().map((v) => v.number)));
  protected readonly invalid = computed(
    () => !!this.chosen() && (!/^\d{1,2}$/.test(this.chosen()) || this.taken().has(+this.chosen())),
  );
  protected readonly list = computed(() => {
    const term = this.query().toLowerCase().trim();
    return this.g
      .people()
      .filter((p) => {
        const here = this.g.attended().includes(p.id);
        if ((this.filter() === 'Here' && !here) || (this.filter() === 'Not here' && here))
          return false;
        return (p.name + ' #' + p.number).toLowerCase().includes(term);
      })
      .sort((a, b) =>
        this.check()
          ? Number(this.g.attended().includes(a.id)) - Number(this.g.attended().includes(b.id)) ||
            a.name.localeCompare(b.name)
          : Number(b.id === this.g.me()) - Number(a.id === this.g.me()) ||
            a.name.localeCompare(b.name),
      );
  });
  protected readonly full = computed(() => this.numbers.every((n) => this.taken().has(n)));
  protected pick() {
    this.chosen.set(String(this.numbers.find((n) => !this.taken().has(n)) ?? ''));
  }
  protected register(form: HTMLFormElement, join: boolean) {
    if (!form.reportValidity() || this.invalid() || this.full()) return;
    const fields = new FormData(form);
    if (!this.chosen()) this.pick();
    this.g.register(
      String(fields.get('name')).trim(),
      +this.chosen(),
      String(fields.get('position')),
      join,
    );
  }
}
