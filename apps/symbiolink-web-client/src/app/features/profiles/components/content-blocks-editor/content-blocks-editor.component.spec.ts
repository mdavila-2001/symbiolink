import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { CreateBlockApiRequest } from '../../../../core/models/blocks-api.model';
import { ContentBlocksEditorComponent } from './content-blocks-editor.component';

describe('ContentBlocksEditorComponent', () => {
  it('Given HEADER form input, When submitted, Then blockCreated emits serialized configuration JSON', async () => {
    await TestBed.configureTestingModule({
      imports: [ContentBlocksEditorComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ContentBlocksEditorComponent);
    const created: CreateBlockApiRequest[] = [];
    fixture.componentInstance.blockCreated.subscribe((req) => created.push(req));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const headingInput = root.querySelector('input[type="text"]') as HTMLInputElement;
    headingInput.value = 'Portafolio';
    headingInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    root.querySelector('form')?.dispatchEvent(new Event('submit'));
    expect(created).toHaveLength(1);
    expect(created[0].type).toBe('HEADER');
    expect(JSON.parse(created[0].configuration)).toEqual({ heading: 'Portafolio' });
  });
});
