import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SuspendedProfileNoticeComponent } from './suspended-profile-notice.component';

async function render() {
  await TestBed.configureTestingModule({ imports: [SuspendedProfileNoticeComponent] }).compileComponents();
  const fixture = TestBed.createComponent(SuspendedProfileNoticeComponent);
  fixture.componentRef.setInput('username', 'spam-account');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SuspendedProfileNoticeComponent', () => {
  it('Given a suspended username, When rendered, Then the h1 and the copy name it', async () => {
    const root = await render();

    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent).toContain('ya no se encuentra disponible');
    expect(root.textContent).toContain('spam-account');
  });

  it('Given the notice, When rendered, Then it offers a sample profile and the sign-up page as real links', async () => {
    const root = await render();

    const hrefs = Array.from(root.querySelectorAll('a')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/valeria.arch', '/auth']);
  });

  it('Given the notice, When rendered, Then it does not announce itself as a live region or claim an HTTP status it never sends', async () => {
    const root = await render();

    expect(root.hasAttribute('role')).toBe(false);
    expect(root.textContent).not.toContain('410');
  });

  it('Given the notice, When rendered, Then the host takes part in the entrance animation', async () => {
    const root = await render();

    expect(root.classList.contains('sl-motion-item')).toBe(true);
  });
});
