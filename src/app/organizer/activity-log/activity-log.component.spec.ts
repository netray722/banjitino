import { Pickup } from '../../pickup.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivityLog } from './activity-log.component';

describe('ActivityLog', () => {
  let component: ActivityLog;
  let fixture: ComponentFixture<ActivityLog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActivityLog],
      providers: [{ provide: Pickup, useValue: { activity: async () => [] } }],
    }).compileComponents();

    fixture = TestBed.createComponent(ActivityLog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
