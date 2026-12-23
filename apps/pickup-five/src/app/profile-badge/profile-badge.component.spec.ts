import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileBadge } from './profile-badge.component';

describe('ProfileBadge', () => {
  let component: ProfileBadge;
  let fixture: ComponentFixture<ProfileBadge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileBadge],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileBadge);
    fixture.componentRef.setInput('id', 1);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
