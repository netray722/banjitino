import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlayerEditor } from './player-editor.component';

describe('PlayerEditor', () => {
  let component: PlayerEditor;
  let fixture: ComponentFixture<PlayerEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayerEditor],
    }).compileComponents();

    fixture = TestBed.createComponent(PlayerEditor);
    fixture.componentRef.setInput('player', { id: 1, name: 'Test', positions: [], jersey: 0 });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
