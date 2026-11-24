import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CreateProfileModalComponent, type CreateProfileSubmitEvent } from './create-profile-modal.component';

describe('CreateProfileModalComponent', () => {
  it('Given open modal with valid inputs, When submitted, Then createSubmitted emits normalized displayName and username', async () => {
    await TestBed.configureTestingModule({
      imports: [CreateProfileModalComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(CreateProfileModalComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('maxProfiles', 10);
    fixture.componentRef.setInput('usedProfiles', 1);
    const events: CreateProfileSubmitEvent[] = [];
    fixture.componentInstance.createSubmitted.subscribe((e) => events.push(e));
    fixture.detectChanges();

    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll('input');
    inputs[0].value = '  Segundo Estudio  ';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '  Estudio_2  ';
    inputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector('form')?.dispatchEvent(new Event('submit'));
    expect(events).toEqual([{ displayName: 'Segundo Estudio', username: 'estudio_2' }]);
  });
});
