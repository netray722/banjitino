import {
  Component,
  afterEveryRender,
  inject,
  viewChild,
  ElementRef,
  signal,
  computed,
  DestroyRef,
} from '@angular/core';
import { BackStack } from './back-stack';

@Component({
  selector: 'pf-choice-menu',
  templateUrl: './choice-menu.component.html',
  styleUrl: './choice-menu.component.scss',
  host: {
    '(document:mousedown)': 'activate($event)',
    '(document:click)': 'activate($event)',
    '(document:keydown)': 'activate($event)',
  },
})
export class ChoiceMenu {
  private readonly back = inject(BackStack);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private release?: () => void;
  protected readonly field = signal<HTMLSelectElement | null>(null);
  protected readonly searchable = computed(
    () => Array.from(this.field()?.options ?? []).filter((o) => !o.hidden).length >= 16,
  );
  protected readonly term = signal('');
  protected readonly filtered = computed(() => {
    const text = this.term().toLowerCase().trim();
    return Array.from(this.field()?.options ?? []).filter(
      (o) => !o.hidden && o.label.toLowerCase().includes(text),
    );
  });
  protected readonly label = computed(() => {
    const s = this.field();
    return (
      s?.getAttribute('aria-label') ||
      s?.labels?.[0]?.firstChild?.textContent?.trim() ||
      'Choose an option'
    );
  });
  private readonly fitViewport = () => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = this.box().nativeElement.style;
    style.setProperty('--viewport', Math.max(120, viewport.height - 12) + 'px');
    style.setProperty(
      '--keyboard',
      Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px',
    );
  };
  constructor() {
    afterEveryRender(() => {
      const field = this.field();
      if (
        field &&
        (!field.isConnected || field.matches(':disabled') || field.classList.contains('segmented'))
      )
        this.close();
    });
    inject(DestroyRef).onDestroy(() => {
      this.release?.();
      window.visualViewport?.removeEventListener('resize', this.fitViewport);
    });
  }
  protected activate(e: MouseEvent | KeyboardEvent) {
    const s = e.target;
    if (
      !(s instanceof HTMLSelectElement) ||
      !s.closest('.shell') ||
      s.multiple ||
      s.matches(':disabled') ||
      s.options.length < 2 ||
      s.size > 1 ||
      e.defaultPrevented
    )
      return;
    if (
      e instanceof KeyboardEvent &&
      ![' ', 'Enter', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)
    )
      return;
    if (e instanceof MouseEvent && e.button !== 0) return;
    const box = this.box().nativeElement;
    if (typeof box.showModal !== 'function') return;
    e.preventDefault();
    if (this.field()) return;
    this.field.set(s);
    this.term.set('');
    const bounds = s.getBoundingClientRect();
    const width = Math.min(innerWidth - 24, Math.max(288, bounds.width));
    const below = innerHeight - bounds.bottom - 16;
    const above = bounds.top - 16;
    box.style.setProperty('--width', width + 'px');
    box.style.setProperty(
      '--left',
      Math.max(12, Math.min(bounds.left, innerWidth - width - 12)) + 'px',
    );
    box.style.setProperty('--room', Math.max(155, above, below) + 'px');
    box.style.setProperty('--top', below >= above ? bounds.bottom + 6 + 'px' : 'auto');
    box.style.setProperty(
      '--bottom',
      below >= above ? 'auto' : innerHeight - bounds.top + 6 + 'px',
    );
    this.fitViewport();
    window.visualViewport?.addEventListener('resize', this.fitViewport);
    // Dialogs restore focus on close. Refocusing a tapped select opens the iOS picker.
    if (e instanceof MouseEvent && document.activeElement === s) s.blur();
    box.showModal();
    this.release = this.back.push(() => {
      this.close();
      return true;
    });
    requestAnimationFrame(() => {
      if (!box.open) return;
      box
        .querySelector<HTMLElement>('button[aria-pressed=true]')
        ?.scrollIntoView({ block: 'nearest' });
      (
        (e instanceof KeyboardEvent || innerWidth > 850
          ? box.querySelector<HTMLElement>('input')
          : null) ??
        box.querySelector<HTMLElement>('button[aria-pressed=true]:not(:disabled)') ??
        box.querySelector<HTMLElement>('button.option:not(:disabled)')
      )?.focus();
    });
  }
  protected keyboard(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    if (e.target instanceof HTMLInputElement && ['Home', 'End'].includes(e.key)) return;
    const nodes = Array.from(
      this.box().nativeElement.querySelectorAll<HTMLElement>('button.option:not(:disabled)'),
    );
    const i = nodes.indexOf(e.target as HTMLElement);
    e.preventDefault();
    const next =
      e.key === 'End'
        ? nodes.length - 1
        : e.key === 'Home'
          ? 0
          : i + (e.key === 'ArrowUp' ? -1 : 1);
    nodes[Math.min(nodes.length - 1, Math.max(0, next))]?.focus();
  }
  protected pick(o: HTMLOptionElement) {
    const f = this.field();
    if (!f || !f.isConnected || f.matches(':disabled') || !f.contains(o) || o.disabled) {
      this.close();
      return;
    }
    this.close();
    if (f.selectedIndex !== o.index) {
      f.selectedIndex = o.index;
      f.dispatchEvent(new Event('input', { bubbles: true }));
      f.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  protected close() {
    window.visualViewport?.removeEventListener('resize', this.fitViewport);
    this.field.set(null);
    this.box().nativeElement.close();
    this.release?.();
    this.release = undefined;
  }
}
