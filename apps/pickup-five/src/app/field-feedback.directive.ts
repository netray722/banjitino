import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';

// Native invalid events don't bubble. Listen once for all forms, including dialogs.
@Directive({ selector: '[pfFieldFeedback]' })
export class FieldFeedback {
  private sequence = 0;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    host.addEventListener(
      'invalid',
      (event) => {
        const field = event.target;
        if (
          !(
            field instanceof HTMLInputElement ||
            field instanceof HTMLSelectElement ||
            field instanceof HTMLTextAreaElement
          ) ||
          !field.form
        )
          return;
        event.preventDefault();
        if (!field.hasAttribute('aria-errormessage')) {
          const message = document.createElement('span');
          message.id = 'validation-' + ++this.sequence;
          message.className = 'field-error';
          message.setAttribute('role', 'alert');
          message.textContent = field.validationMessage;
          field.after(message);
          field.setAttribute('aria-invalid', 'true');
          field.setAttribute('aria-errormessage', message.id);
        }
        if (field.form.querySelector(':invalid:not(fieldset)') === field) field.focus();
      },
      options,
    );
    const clear = (field: Element) => {
      const id = field.getAttribute('aria-errormessage');
      if (!id?.startsWith('validation-')) return;
      document.getElementById(id)?.remove();
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-errormessage');
    };
    host.addEventListener(
      'input',
      (event) => {
        if (event.target instanceof Element) clear(event.target);
      },
      options,
    );
    host.addEventListener(
      'reset',
      (event) => {
        if (event.target instanceof HTMLFormElement)
          event.target.querySelectorAll('[aria-errormessage]').forEach(clear);
      },
      options,
    );
    inject(DestroyRef).onDestroy(() => controller.abort());
  }
}
