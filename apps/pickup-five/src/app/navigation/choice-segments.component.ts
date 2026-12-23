import { Component, DestroyRef, inject, input, afterEveryRender, signal } from '@angular/core';

@Component({
  selector: 'pf-segments',
  templateUrl: './choice-segments.component.html',
  styleUrl: './choice-segments.component.scss',
  host: { '[hidden]': '!items().length' },
})
export class ChoiceSegments {
  readonly field = input.required<HTMLSelectElement>();
  protected readonly items = signal<HTMLOptionElement[]>([]);
  protected readonly index = signal(-1);
  protected readonly disabled = signal(false);
  constructor() {
    const resize = () => this.sync();
    window.addEventListener('resize', resize);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', resize));
    afterEveryRender(() => this.sync());
  }
  private sync() {
    const f = this.field(),
      count = f.options.length;
    if (count < 2 || count > 4) {
      if (this.items().length) {
        this.items.set([]);
        f.classList.remove('segmented');
      }
      return;
    }
    const space = f.parentElement?.clientWidth ?? 0;
    if (!space) return;
    const options = Array.from(f.options);
    const fits =
      space > 0 &&
      options.every((o) => o.label.length > 0) &&
      options.reduce((sum, o) => sum + o.label.length * 9 + 30, 0) < Math.min(420, space);
    if (fits !== f.classList.contains('segmented')) f.classList.toggle('segmented', fits);
    if (!fits) {
      if (this.items().length) this.items.set([]);
      return;
    }
    this.index.set(f.selectedIndex);
    this.disabled.set(f.disabled);
    if (this.items().length !== count || options.some((o, i) => o !== this.items()[i]))
      this.items.set(options);
  }
  protected choose(o: HTMLOptionElement, e: Event) {
    e.preventDefault();
    const field = this.field();
    if (o.selected || field.matches(':disabled')) return;
    field.selectedIndex = o.index;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    this.index.set(field.selectedIndex);
  }
}
