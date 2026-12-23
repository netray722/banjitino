import { Component, input } from '@angular/core';
@Component({
  selector: 'pf-jersey',
  templateUrl: './team-jersey.component.html',
  styleUrl: './team-jersey.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class TeamJersey {
  readonly dark = input(false);
}
