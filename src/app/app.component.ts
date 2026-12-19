import { Component, inject, signal } from '@angular/core';
import { Pickup } from './pickup.service';
import { Court } from './court/court.component';
import { Organizer } from './organizer/organizer.component';
import { History } from './history/history.component';
import { Players } from './players/players.component';
import { Leaders } from './leaders/leaders.component';
import { CheckIn } from './check-in/check-in.component';
@Component({
  selector: 'app-root',
  imports: [Court, Organizer, History, Players, Leaders, CheckIn],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly p = inject(Pickup);
  protected readonly unlocking = signal(false);
  protected readonly nav = [
    [
      'court',
      'M3 5h18v14H3z M12 5v14 M3 10h4v4H3 M21 10h-4v4h4 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    ],
    ['history', 'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v6l4 2'],
    [
      'players',
      'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 21v-2a8 5 0 0 1 16 0v2 M18 5q6 3 0 6 M20 15l2 3',
    ],
    ['leaders', 'M7 3h10v6a5 6 0 1 1-10 0z M7 5H3q0 7 5 7 M17 5h4q0 7-5 7 M12 15v5 M7 21h10'],
    [
      'organizer',
      'M4 7h4m4 0h8 M4 17h9m4 0h3 M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    ],
  ];
}
