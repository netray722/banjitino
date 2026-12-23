import { TestBed } from '@angular/core/testing';
import { BackStack } from './back-stack';

afterEach(() => vi.restoreAllMocks());

it('dismisses one layer at a time and restores the entry when discard is declined', () => {
  let state: unknown = null;
  vi.spyOn(history, 'state', 'get').mockImplementation(() => state);
  vi.spyOn(history, 'pushState').mockImplementation((value) => {
    state = value;
  });
  const back = TestBed.inject(BackStack);
  const leave = vi.fn(() => true);
  const close = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  back.push(leave);
  const detail = state;
  back.push(close);
  const editor = state;
  const pop = (target: unknown) => {
    state = target;
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
  };
  pop(detail);
  expect(state).toEqual(editor);
  expect(leave).not.toHaveBeenCalled();
  pop(detail);
  expect(close).toHaveBeenCalledTimes(2);
  expect(leave).not.toHaveBeenCalled();
  pop(null);
  expect(leave).toHaveBeenCalledOnce();
});

it('keeps only one Back entry for unsaved forms and releases it after the last save', () => {
  const stack = TestBed.inject(BackStack);
  const push = vi.spyOn(history, 'pushState').mockImplementation(() => {});
  const saveFirst = stack.watchDraft(vi.fn());
  const saveSecond = stack.watchDraft(vi.fn());
  const prevented = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(push).toHaveBeenCalledTimes(1);
  expect(prevented()).toBe(true);
  saveFirst();
  expect(prevented()).toBe(true);
  saveSecond();
  expect(prevented()).toBe(false);
});

it('clears remembered sections and inactive callbacks on access changes', () => {
  vi.spyOn(history, 'pushState').mockImplementation(() => {});
  const stack = TestBed.inject(BackStack);
  const restricted = vi.fn(() => true);
  stack.sections.set('game-1', true);
  stack.push(restricted);
  stack.reset();
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(stack.sections.size).toBe(0);
  expect(restricted).not.toHaveBeenCalled();
});

it('retains a private result until its specific dismissal warning is accepted', () => {
  const stack = TestBed.inject(BackStack);
  vi.spyOn(history, 'pushState').mockImplementation(() => {});
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const clear = vi.fn();
  const release = stack.watchDraft(clear, 'Hide invitation?');
  expect(stack.discardDrafts()).toBe(false);
  expect(confirm).toHaveBeenCalledWith('Hide invitation?');
  expect(clear).not.toHaveBeenCalled();
  expect(stack.discardDrafts()).toBe(true);
  expect(clear).toHaveBeenCalledOnce();
  release();
});
