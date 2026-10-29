import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QcBlockedJobs } from './qc-blocked-jobs';

describe('QcBlockedJobs', () => {
  let component: QcBlockedJobs;
  let fixture: ComponentFixture<QcBlockedJobs>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QcBlockedJobs],
    }).compileComponents();

    fixture = TestBed.createComponent(QcBlockedJobs);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
