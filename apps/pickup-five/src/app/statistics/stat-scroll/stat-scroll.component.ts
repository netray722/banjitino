import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { SportIcon } from '../../sport-icon/sport-icon.component';

@Component({
  selector: 'app-stat-scroll',
  imports: [SportIcon],
  styleUrl: './stat-scroll.component.scss',
  templateUrl: './stat-scroll.component.html',
})
export class StatScroll {
  readonly label = input.required<string>();
  private readonly viewport = viewChild.required<ElementRef<HTMLDivElement>>('viewport');
  protected readonly before = signal(false);
  protected readonly after = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const box = this.viewport().nativeElement;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(box);
      observer.observe(box.querySelector('table')!);
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected measure() {
    const box = this.viewport().nativeElement;
    this.before.set(box.scrollLeft > 1);
    this.after.set(box.scrollWidth - box.scrollLeft > box.clientWidth + 1);
  }

  private pinnedWidth(box: HTMLElement) {
    const first = box.querySelector<HTMLElement>('thead .player-name, thead th:not(.rank)');
    return first
      ? first.getBoundingClientRect().right - box.getBoundingClientRect().left - box.clientLeft
      : 0;
  }

  protected move(direction: number) {
    const box = this.viewport().nativeElement;
    box.scrollLeft += direction * Math.max(44, box.clientWidth - this.pinnedWidth(box) - 56);
  }

  protected reveal(event: FocusEvent) {
    const target = event.target;
    if (
      !(target instanceof HTMLElement) ||
      !target.matches('thead button:focus-visible') ||
      target.closest('.player-name')
    )
      return;
    const box = this.viewport().nativeElement;
    const start = box.getBoundingClientRect().left + box.clientLeft;
    const left = start + this.pinnedWidth(box);
    const right = start + box.clientWidth;
    const rect = target.getBoundingClientRect();
    if (rect.left < left) box.scrollLeft -= Math.ceil(left - rect.left);
    else if (rect.right > right) box.scrollLeft += Math.ceil(rect.right - right);
  }
}
