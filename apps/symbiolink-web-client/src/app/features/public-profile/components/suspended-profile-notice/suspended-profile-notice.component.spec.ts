import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SuspendedProfileNoticeComponent } from './suspended-profile-notice.component';

async function render(): Promise<HTMLElement> {
  await TestBed.configureTestingModule({
    imports: [SuspendedProfileNoticeComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(SuspendedProfileNoticeComponent);
  fixture.componentRef.setInput('username', 'spam-account');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SuspendedProfileNoticeComponent', () => {
  it('Given a username, When rendered, Then the paragraph names it', async () => {
    const root = await render();

    expect(root.querySelector('.hero__bio')?.textContent).toContain('spam-account');
  });

  it('Given the notice, When rendered, Then two real anchors point to the example profile and to /auth', async () => {
    const root = await render();
    const hrefs = Array.from(root.querySelectorAll('a.row')).map((anchor) =>
      anchor.getAttribute('href'),
    );

    expect(hrefs).toEqual(['/valeria.arch', '/auth']);
  });

  it('Given the notice, When rendered, Then it has one h1 and is not an alert region', async () => {
    const root = await render();

    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });
});
