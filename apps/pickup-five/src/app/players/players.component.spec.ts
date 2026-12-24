import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pickup } from '../pickup.service';
import { PlayerListState } from './player-list-state';
import { Players } from './players.component';

describe('Players', () => {
  let component: Players;
  let fixture: ComponentFixture<Players>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Players],
    }).compileComponents();

    fixture = TestBed.createComponent(Players);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

it('keeps Awards season-only when a night was selected and no season exists', async () => {
  const pickup = TestBed.inject(Pickup);
  vi.spyOn(pickup, 'can').mockImplementation((...actions) =>
    actions.some((action) => action === 'allStats' || action === 'viewRankings'),
  );
  const send = vi.spyOn(pickup, 'send').mockResolvedValue(true);
  pickup.playersView.set('Awards');
  TestBed.inject(PlayerListState).filters().period.set('Night');
  const fixture = TestBed.createComponent(Players);
  await fixture.whenStable();

  const root: HTMLElement = fixture.nativeElement;
  expect(root.textContent).toContain('Awards will be available when the first season starts.');
  expect(root.querySelector('.filters, app-leaders, .refresh')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});
