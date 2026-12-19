import { computed, Injectable, signal } from '@angular/core';
import { PLAYERS, RESULTS, TEAMS } from './preview.constants';
import type { Mode, Page, Play, Sheet, Theme, Result } from './preview.types';

@Injectable({ providedIn: 'root' })
export class PreviewGame {
  readonly page = signal<Page>('Court');
  readonly sheet = signal<Sheet | null>(null);
  readonly backTo = signal<Page>('Court');
  readonly theme = signal<Theme>(this.read('theme', 'Dark') as Theme);
  readonly large = signal(this.read('large') === 'true');
  readonly compact = signal(this.read('compact') === 'true');
  readonly still = signal(this.read('still') === 'true');
  readonly haptic = signal(this.read('haptic', 'true') === 'true');
  readonly me = signal(Number(this.read('me', '12')));
  readonly people = signal(PLAYERS);
  readonly teams = signal([
    [1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10],
  ]);
  readonly queue = signal([11, 12, 13, 14, 15, 16]);
  readonly profile = signal(12);
  readonly selected = signal(0);
  readonly results = signal(RESULTS);
  readonly mode = signal<Mode>('Live');
  readonly format = signal(2);
  readonly active = signal(true);
  readonly plays = signal<Play[]>([
    { side: 0, value: 3, label: '3 points' },
    { side: 1, value: 2, label: '2 points' },
    { side: 0, value: 2, label: '2 points' },
    { side: 1, value: 3, label: '3 points' },
    { side: 0, value: 2, label: '2 points' },
    { side: 1, value: 2, label: '2 points' },
    { side: 0, value: 2, label: '2 points' },
    { side: 1, value: 2, label: '2 points' },
    { side: 0, value: 3, label: '3 points' },
  ]);
  readonly undone = signal<Play[]>([]);
  readonly winner = signal(-1);
  readonly notice = signal('');
  readonly attended = computed(() => [...this.teams().flat(), ...this.queue()]);
  readonly number = computed(() => this.results().length + 1);
  readonly scores = computed(() =>
    this.plays().reduce(
      (s, e) => {
        s[e.side] += e.value;
        return s;
      },
      [0, 0],
    ),
  );
  readonly rules = computed(() => this.format() + 's & ' + (this.format() + 1) + 's');
  readonly reached = computed(() => Math.max(...this.scores()) >= 17);
  readonly ranked = computed(() =>
    this.people()
      .filter((p) => p.points)
      .sort((a, b) => b.wins - a.wins || b.points - a.points),
  );
  readonly latest = signal<Result>(RESULTS[0]);
  private timeout?: ReturnType<typeof setTimeout>;

  private read(key: string, fallback = 'false') {
    try {
      return localStorage.getItem('p5-preview-' + key) ?? fallback;
    } catch {
      return fallback;
    }
  }
  private save(key: string, value: string) {
    try {
      localStorage.setItem('p5-preview-' + key, value);
    } catch {}
  }
  setTheme(theme: Theme) {
    this.theme.set(theme);
    this.save('theme', theme);
  }
  toggle(key: 'large' | 'compact' | 'still' | 'haptic') {
    this[key].update((v) => !v);
    this.save(key, String(this[key]()));
  }
  identify(id: number) {
    this.me.set(id);
    this.save('me', String(id > PLAYERS.length ? 0 : id));
    this.toast(id ? 'This is your profile' : 'Profile unlinked');
  }
  person(id: number) {
    return this.people().find((p) => p.id === id)!;
  }
  short(id: number) {
    const parts = this.person(id).name.split(' ');
    return parts[0] + (parts.length > 1 ? ' ' + parts.at(-1)![0] + '.' : '');
  }
  go(page: Page) {
    this.sheet.set(null);
    this.page.set(page);
    window.scrollTo(0, 0);
  }
  show(id: number) {
    if (this.page() !== 'Profile') this.backTo.set(this.page());
    this.profile.set(id);
    this.go('Profile');
  }
  toast(message: string) {
    clearTimeout(this.timeout);
    this.notice.set(message);
    this.timeout = setTimeout(() => this.notice.set(''), 2300);
  }
  feedback() {
    if (this.haptic()) navigator.vibrate?.(15);
  }
  check(id: number) {
    if (this.attended().includes(id)) {
      this.selected.set(id);
      this.sheet.set('Check out');
      return;
    }
    this.queue.update((list) => [...list, id]);
    this.toast(this.short(id) + ' checked in');
    this.feedback();
  }
  checkout() {
    const id = this.selected();
    if (this.teams().flat().includes(id)) this.substitute(id, false);
    else this.queue.update((list) => list.filter((p) => p !== id));
    this.sheet.set(null);
    this.toast(this.short(id) + ' checked out');
  }
  register(name: string, number: number, position: string, check: boolean) {
    const id = this.people().length + 1;
    this.people.update((list) => [
      ...list,
      {
        id,
        name,
        number,
        position,
        gp: 0,
        points: 0,
        assists: 0,
        rebounds: 0,
        wins: 0,
        percentage: 0,
      },
    ]);
    this.sheet.set(null);
    if (check) this.check(id);
    else this.toast(name + ' registered');
  }
  swap(a: number, b: number) {
    this.teams.update((teams) => teams.map((t) => t.map((v) => (v === a ? b : v === b ? a : v))));
  }
  substitute(id: number, requeue = true) {
    const [next, ...rest] = this.queue();
    if (!next) return;
    this.swap(id, next);
    this.queue.set(requeue ? [...rest, id] : rest);
    this.sheet.set(null);
    this.toast(this.short(next) + ' is on court');
  }
  openScore() {
    this.selected.set(0);
    if (this.mode() === 'Quick' || this.reached()) {
      this.end();
      return;
    }
    this.sheet.set('Score game');
  }
  add(side: number, value: number, label = value + ' points', player?: number) {
    if (this.reached() || !this.active()) return;
    this.undone.set([]);
    this.plays.update((list) => [...list, { side, value, label, player }]);
    this.feedback();
    if (this.reached()) this.end();
  }
  undo() {
    const play = this.plays().at(-1);
    if (!play) return;
    this.undone.update((a) => [...a, play]);
    this.plays.update((a) => a.slice(0, -1));
  }
  redo() {
    const play = this.undone().at(-1);
    if (!play) return;
    this.undone.update((a) => a.slice(0, -1));
    this.plays.update((a) => [...a, play]);
    if (this.reached()) this.end();
  }
  end() {
    this.winner.set(
      this.scores()[0] === this.scores()[1] ? -1 : Number(this.scores()[1] > this.scores()[0]),
    );
    this.sheet.set('End game');
  }
  finish() {
    const side = this.winner();
    if (side < 0 || !this.active()) return;
    const teams = this.teams(),
      players = teams.flat();
    const score =
      this.mode() === 'Quick' || this.scores()[0] === this.scores()[1] ? [] : this.scores();
    const result = { game: this.number(), score, teams, winner: side };
    this.results.update((r) => [result, ...r]);
    this.people.update((ps) =>
      ps.map((p) => (players.includes(p.id) ? { ...p, gp: p.gp + 1 } : p)),
    );
    const waiting = [...this.queue(), ...teams[1 - side]];
    const next = [...teams];
    next[1 - side] = waiting.slice(0, 5);
    this.teams.set(next);
    this.queue.set(waiting.slice(5));
    this.plays.set([]);
    this.undone.set([]);
    this.selected.set(0);
    this.mode.set('Quick');
    this.format.set(2);
    this.active.set(false);
    this.sheet.set(null);
    this.go('Court');
    this.toast(TEAMS[side] + ' wins · Next lineup ready');
  }
  start() {
    this.active.set(true);
    this.sheet.set(null);
    this.toast('Game ' + this.number() + ' started');
  }
}
