import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ViewStateInspectorComponent } from './view-state-inspector.component';

describe('ViewStateInspectorComponent', () => {
  let component: ViewStateInspectorComponent;
  let fixture: ComponentFixture<ViewStateInspectorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewStateInspectorComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ViewStateInspectorComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
