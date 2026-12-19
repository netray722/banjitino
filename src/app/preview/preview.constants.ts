import type { Page, Person, Result } from './preview.types';
export const TABS: Page[] = ['Court', 'Players', 'History', 'Leaders', 'Settings'];
export const TEAMS = ['White', 'Black'];
export const RESULTS: Result[] = [
  { game: 3, score: [17, 14] },
  { game: 2, score: [13, 18] },
  { game: 1, score: [17, 10] },
];
const roster: [string, number, string, number, number, number, number, number, number][] = [
  ['Marcus Reed', 23, 'Guard', 2, 8.6, 3.2, 4.1, 68, 54],
  ['Jay Park', 3, 'Guard', 2, 6.4, 2.8, 4.6, 52, 47],
  ['Andre Davis', 11, 'Wing', 1, 6.8, 3.2, 1.5, 63, 52],
  ['Eli Carter', 7, 'Wing', 2, 7.2, 3.8, 1.6, 55, 53],
  ['Noah Brooks', 32, 'Big', 2, 4.6, 7.1, 2.3, 58, 58],
  ['Isaiah Cole', 1, 'Guard', 2, 8.2, 3.1, 3.6, 60, 50],
  ['Dante King', 13, 'Guard', 1, 6.1, 1.9, 3.7, 51, 55],
  ['Ty Walker', 5, 'Wing', 2, 7.4, 4.4, 2.4, 64, 57],
  ['Lucas Kim', 8, 'Wing', 1, 5.5, 3.6, 2.9, 52, 49],
  ['Omar Hayes', 34, 'Big', 2, 4.8, 6.2, 1.2, 49, 61],
  ['Sam Rivera', 4, 'Guard', 2, 5.7, 2.1, 3.6, 55, 46],
  ['Alex Morgan', 12, 'Wing', 2, 7.8, 4.2, 2.7, 65, 53],
  ['Jamal Price', 22, 'Big', 2, 4.1, 6.4, 1.2, 46, 57],
  ['Leo Chen', 9, 'Guard', 2, 6.2, 2.4, 3.3, 47, 45],
  ['Troy Ellis', 0, 'Wing', 2, 5.6, 3.6, 2, 53, 51],
  ['Danny Cruz', 21, 'Big', 3, 4.8, 5.8, 1.4, 48, 55],
  ['Max Taylor', 15, 'Guard', 0, 5.2, 2.6, 3.5, 52, 48],
  ['Jordan Hill', 2, 'Big', 0, 6.7, 5.2, 1.5, 62, 59],
  ['Nick Scott', 6, 'Wing', 0, 5.4, 3.1, 2.6, 51, 57],
  ['Chris Ali', 24, 'Wing', 0, 5.3, 3.8, 2.1, 41, 47],
];
export const PLAYERS: Person[] = roster.map(
  ([name, number, position, gp, points, rebounds, assists, wins, percentage], i) => ({
    id: i + 1,
    name,
    number,
    position,
    gp,
    points,
    rebounds,
    assists,
    wins,
    percentage,
  }),
);
