import { Component, input } from '@angular/core';

@Component({
  selector: 'pf-free-throws',
  styleUrl: './free-throws.component.scss',
  templateUrl: './free-throws.component.html',
})
export class FreeThrows {
  readonly hintId = input.required<string>();
}
