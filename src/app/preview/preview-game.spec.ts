import { PreviewGame } from './preview-game';

describe('Pickup Five preview', () => {
  let game: PreviewGame;

  beforeEach(() => {
    game = new PreviewGame();
    vi.spyOn(game, 'feedback').mockImplementation(() => {});
    vi.spyOn(game, 'toast').mockImplementation(() => {});
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ends at 17 even with a one-point lead', () => {
    expect(game.rules()).toBe('2s & 3s');
    game.add(1, 3);
    game.add(1, 2);
    game.add(1, 2);
    game.add(0, 2);
    expect(game.reached()).toBe(false);
    game.add(0, 3);
    expect(game.scores()).toEqual([17, 16]);
    expect(game.sheet()).toBe('End game');
    expect(game.winner()).toBe(0);
  });

  it('keeps every point on the winning shot and rotates only after confirmation', () => {
    const white = game.teams()[0];
    const waiting = game.queue();
    game.add(0, 2);
    game.add(0, 2);
    game.add(0, 3);
    game.add(1, 2);
    expect(game.scores()).toEqual([19, 9]);
    expect(game.queue()).toEqual(waiting);
    game.finish();
    expect(game.results()[0].score).toEqual([19, 9]);
    expect(game.teams()).toEqual([white, waiting.slice(0, 5)]);
    expect(game.active()).toBe(false);
    expect(game.mode()).toBe('Quick');
    game.start();
    game.openScore();
    expect(game.winner()).toBe(-1);
  });

  it('can correct the winning play without losing history', () => {
    game.add(1, 3);
    game.add(1, 3);
    game.add(1, 3);
    game.undo();
    game.openScore();
    expect(game.scores()).toEqual([12, 15]);
    game.redo();
    expect(game.sheet()).toBe('End game');
    expect(game.winner()).toBe(1);
    game.undo();
    game.add(1, 2);
    expect(game.undone()).toEqual([]);
    expect(game.scores()).toEqual([12, 17]);
  });

  it('keeps registration separate from attendance unless requested', () => {
    game.register('Sample Player', 10, 'Guard', false);
    const player = game.people().at(-1)!;
    expect(game.attended()).not.toContain(player.id);
    game.check(player.id);
    expect(game.queue().at(-1)).toBe(player.id);
    game.check(player.id);
    expect(game.sheet()).toBe('Check out');
    game.checkout();
    expect(game.attended()).not.toContain(player.id);
    game.register('Second Player', 14, 'Wing', true);
    expect(game.person(game.queue().at(-1)!).number).toBe(14);
  });
});
