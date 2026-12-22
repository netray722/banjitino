import { Directive, inject, ElementRef, afterNextRender } from '@angular/core';
import { BackStack } from './back-stack';

@Directive({ selector: 'details[pfRemember]', host: { '(toggle)': 'remember()' } })
export class SectionMemory {
  private readonly el = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
  private readonly stack = inject(BackStack);
  private key = '';
  constructor() {
    afterNextRender(() => {
      const section = this.el.dataset['section'] ?? this.el.getAttribute('pfRemember');
      this.key = location.hash + '/' + section;
      const state = this.stack.sections.get(this.key);
      if (state !== undefined) this.el.open = state;
    });
  }
  protected remember() {
    if (this.key && this.el.isConnected) this.stack.sections.set(this.key, this.el.open);
  }
}
