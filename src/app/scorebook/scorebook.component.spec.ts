import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Scorebook } from './scorebook.component';

describe('Scorebook', () => {
  let component: Scorebook;
  let fixture: ComponentFixture<Scorebook>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Scorebook],
    }).compileComponents();

    fixture = TestBed.createComponent(Scorebook);
    fixture.componentRef.setInput('night', { free: false, name: 'Tuesday' });
    fixture.componentRef.setInput('game', {
      id: 1,
      teams: [
        [1, 2, 3, 4, 5],
        [6, 7, 8, 9, 10],
      ],
      winner: 0,
      changes: [],
    });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
