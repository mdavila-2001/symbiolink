import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../../app.routes';
import { PublicProfilePageContainerComponent } from './public-profile-page-container.component';

async function render(username: string) {
  await TestBed.configureTestingModule({
    imports: [PublicProfilePageContainerComponent],
    providers: [
      provideRouter(routes),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ username }) } },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
  fixture.detectChanges();
  return fixture;
}

describe('PublicProfilePageContainerComponent', () => {
  it('Given an active username, When rendered, Then the single h1 is the display name', async () => {
    const fixture = await render('valeria.arch');
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');

    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given an active username, When rendered, Then the JSON-LD script describes a ProfilePage', async () => {
    await render('valeria.arch');
    const jsonLd = document.getElementById('symbiolink-jsonld');

    expect(jsonLd?.textContent).toContain('ProfilePage');
  });

  it('Given an active username, When initialised, Then the page is indexable', async () => {
    await render('valeria.arch');

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('index, follow');
    expect(TestBed.inject(Title).getTitle()).toContain('Valeria Montes');
  });

  it('Given a suspended username, When rendered, Then the notice shows and robots is noindex', async () => {
    const fixture = await render('spam-account');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-suspended-profile-notice')).toBeTruthy();
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('Given any profile, When rendered, Then the claim link points to /auth', async () => {
    const fixture = await render('valeria.arch');
    const claim = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a')).find(
      (anchor) => anchor.textContent?.includes('Reclamar mi perfil'),
    );

    expect(claim?.getAttribute('href')).toBe('/auth');
  });
});
