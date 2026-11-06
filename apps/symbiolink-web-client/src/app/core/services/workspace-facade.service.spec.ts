import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CreateLinkCommand } from '../models/bio-link.model';
import { WorkspaceFacadeService } from './workspace-facade.service';

const FIRST_INITIAL_LINK_ID = 'lnk-hexagonal-book';

function linkCommand(title: string): CreateLinkCommand {
  return { title, subtitle: '', targetUrl: 'https://symbiolink.io/articles/test' };
}

describe('WorkspaceFacadeService link creation', () => {
  it('should keep node ids and redirect slugs unique after removing and adding links', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    facade.upgradeToProPlan();

    facade.addLinkNode(linkCommand('A'));
    facade.addLinkNode(linkCommand('B'));
    facade.removeNode(FIRST_INITIAL_LINK_ID);
    facade.addLinkNode(linkCommand('C'));

    const ids = facade.nodes().map((node) => node.id);
    const slugs = facade
      .nodes()
      .flatMap((node) => (node.kind === 'LINK' ? [node.redirectSlug] : []));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
