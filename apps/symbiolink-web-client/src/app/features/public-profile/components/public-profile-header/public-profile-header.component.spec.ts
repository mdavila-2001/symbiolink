import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { PublicProfileHeaderComponent } from './public-profile-header.component';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta Principal',
  bio: 'Diseño sistemas distribuidos.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

async function render(): Promise<HTMLElement> {
  await TestBed.configureTestingModule({
    imports: [PublicProfileHeaderComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(PublicProfileHeaderComponent);
  fixture.componentRef.setInput('profile', PROFILE);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PublicProfileHeaderComponent', () => {
  it('Given a profile, When rendered, Then the single h1 is the display name', async () => {
    const root = await render();

    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Valeria Montes');
  });

  it('Given a profile, When rendered, Then the avatar is large with an alt text and the bio joins role and bio', async () => {
    const root = await render();

    expect(root.querySelector('app-avatar .avatar--lg')).not.toBeNull();
    expect(root.querySelector('app-avatar img')?.getAttribute('alt')).toBe(
      'Fotografía de Valeria Montes',
    );
    expect(root.querySelector('.hero__bio')?.textContent?.trim()).toBe(
      'Arquitecta Principal. Diseño sistemas distribuidos.',
    );
  });

  it('Given the header, When rendered, Then it has no owner controls (buttons or links)', async () => {
    const root = await render();

    expect(root.querySelector('button')).toBeNull();
    expect(root.querySelector('a')).toBeNull();
  });

  it('Given socialChannels, When rendered, Then hero renders 44x44 icon anchors under bio', async () => {
    await TestBed.configureTestingModule({
      imports: [PublicProfileHeaderComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicProfileHeaderComponent);
    fixture.componentRef.setInput('profile', PROFILE);
    fixture.componentRef.setInput('socialChannels', [
      { platformName: 'GitHub', handleLabel: 'https://github.com/val', redirectSlug: '/go/gh-1', iconKey: 'github' },
    ]);
    fixture.detectChanges();

    const anchor = (fixture.nativeElement as HTMLElement).querySelector('ul.channels--hero a.channel-icon');
    expect(anchor?.getAttribute('href')).toBe('/go/gh-1');
    expect(anchor?.getAttribute('rel')).toBe('noopener noreferrer');
  });
});
