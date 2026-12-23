import { Component, input } from '@angular/core';
import { ICONS } from './sport-icon.constants';
@Component({
  selector: 'pf-icon',
  templateUrl: './sport-icon.component.html',
  styleUrl: './sport-icon.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class SportIcon {
  readonly name = input.required<string>();
  protected readonly icons = ICONS;
}
