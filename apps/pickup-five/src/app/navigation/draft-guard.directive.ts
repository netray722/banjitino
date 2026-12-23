import { afterNextRender, DestroyRef, Directive, ElementRef, inject, output } from '@angular/core';
import { BackStack } from './back-stack';

@Directive({
  selector: 'form[pfDraft]',
  exportAs: 'pfDraft',
  host: { '(input)': 'changed()', '(change)': 'changed()' },
})
export class DraftGuard {
  private readonly stack = inject(BackStack);
  private readonly form = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
  readonly discarded = output<void>();
  private baseline = '';
  private restore: (() => void)[] = [];
  private release?: () => void;

  constructor() {
    afterNextRender(() => this.saved());
    inject(DestroyRef).onDestroy(() => this.release?.());
  }

  private values() {
    return JSON.stringify([...new FormData(this.form).entries()]);
  }

  changed() {
    if (this.values() === this.baseline) {
      this.release?.();
      this.release = undefined;
      return;
    }
    this.release ??= this.stack.watchDraft(() => {
      for (const reset of this.restore) reset();
      this.release?.();
      this.release = undefined;
      this.discarded.emit();
    });
  }

  saved() {
    this.release?.();
    this.release = undefined;
    this.baseline = this.values();
    this.restore = Array.from(this.form.querySelectorAll('input,select,textarea'), (field) => {
      if (field instanceof HTMLInputElement && field.type === 'checkbox') {
        const checked = field.checked;
        return () => {
          field.checked = checked;
        };
      }
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      ) {
        const value = field.value;
        return () => {
          field.value = value;
        };
      }
      return () => {};
    });
  }
}
