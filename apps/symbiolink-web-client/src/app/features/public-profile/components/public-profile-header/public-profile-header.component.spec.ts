import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { PublicProfileHeaderComponent } from './public-profile-header.component';

async function render() {
  await TestBed.configureTestingModule({ imports: [PublicProfileHeaderComponent] }).compileComponents();
  const profile = TestBed.inject(WorkspaceFacadeService).activeProfile();
  const fixture = TestBed.createComponent(PublicProfileHeaderComponent);
  fixture.componentRef.setInput('profile', profile);
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, profile };
}

describe('PublicProfileHeaderComponent', () => {
  it('Given a profile, When rendered, Then a single h1 shows the display name', async () => {
    const { root, profile } = await render();

    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent?.trim()).toBe(profile.displayName);
  });

  it('Given a profile, When rendered, Then a large avatar carries its photo and a descriptive alt', async () => {
    const { root, profile } = await render();

    const image = root.querySelector('app-avatar img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe(profile.avatarUrl);
    expect(image.getAttribute('alt')).toBe(`Fotografía de ${profile.displayName}`);
    expect(image.classList.contains('avatar--lg')).toBe(true);
  });

  it('Given a role and a bio, When rendered, Then the paragraph joins both', async () => {
    const { root, profile } = await render();

    const bio = root.querySelector('.hero__bio')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(bio).toBe(`${profile.roleTitle}. ${profile.bio}`);
  });

  it('Given the public facade, When rendered, Then it exposes no owner controls or links', async () => {
    const { root } = await render();

    expect(root.querySelector('a, button')).toBeNull();
    expect(root.textContent).not.toContain('Abrir en estudio');
  });
});
