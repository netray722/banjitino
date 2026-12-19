import { TestBed } from '@angular/core/testing';
import { PreviewGame } from '../preview-game';
import { Attendance } from './attendance.component';

describe('Preview registration', () => {
  it('rejects taken numbers and puts a new player in the queue with the chosen number', () => {
    const fixture = TestBed.createComponent(Attendance);
    const game = TestBed.inject(PreviewGame);
    vi.spyOn(game, 'toast').mockImplementation(() => {});
    vi.spyOn(game, 'feedback').mockImplementation(() => {});
    game.sheet.set('Register player');
    fixture.componentRef.setInput('registering', true);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.querySelector<HTMLInputElement>('[name=name]')!.value = 'Demo Adams';
    const number = form.querySelector<HTMLInputElement>('[inputmode=numeric]')!;
    number.value = '23';
    number.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const join = form.querySelector<HTMLButtonElement>('.submit .primary')!;
    expect(join.disabled).toBe(true);
    const jersey = Array.from(form.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === '10',
    )!;
    jersey.click();
    fixture.detectChanges();
    expect(join.disabled).toBe(false);
    join.click();
    expect(game.sheet()).toBeNull();
    expect(game.person(game.queue().at(-1)!)).toMatchObject({ name: 'Demo Adams', number: 10 });
  });
});
