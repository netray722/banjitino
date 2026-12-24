import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Leaders } from './leaders.component';
import { Pickup } from '../pickup.service';
import { EMPTY } from '../../../domain/pickup.constants';

describe('Leaders', () => {
  let component: Leaders;
  let fixture: ComponentFixture<Leaders>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Leaders],
    }).compileComponents();

    fixture = TestBed.createComponent(Leaders);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

it('shares tied awards, applies the clutch minimum, and counts winning shots separately', async () => {
  TestBed.configureTestingModule({
    imports: [Leaders],
    providers: [
      {
        provide: Pickup,
        useValue: {
          league: () => ({ ...EMPTY, advancedMinimums: { clutch: 3 } }),
          name: (id: number) => ['', 'Sam', 'Alex', 'Jay'][id],
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Leaders);
  fixture.componentRef.setInput('view', 'Awards');
  const rows = [1, 2, 3].map((id) => ({
    id,
    gp: 5 + id,
    wins: 3,
    averages: {},
    coverage: {},
    advanced: {},
    awardStats: {
      appearances: id === 1 ? 2 : 3,
      clutch: id === 1 ? 9 : 4,
      winners: id === 1 ? 2 : 0,
    },
  }));
  fixture.componentRef.setInput('rows', rows);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const result = (name: string) =>
    Array.from(root.querySelectorAll('article'))
      .find((a) => a.querySelector('h3')?.textContent.trim() === name)
      ?.querySelector('b')
      ?.textContent.trim();
  expect(result('Clutch Player')).toBe('Alex, Jay');
  expect(result('The Closer')).toBe('Sam');
  expect(result('Iron Man')).toBe('Jay');
  fixture.componentRef.setInput(
    'rows',
    rows.map((r) => ({ ...r, awardStats: undefined })),
  );
  fixture.detectChanges();
  expect(result('Clutch Player')).toBe('Pending');
  expect(result('The Closer')).toBe('Pending');
});
