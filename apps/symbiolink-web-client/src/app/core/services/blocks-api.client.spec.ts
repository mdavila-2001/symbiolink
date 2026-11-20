import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import { toPublicBlockNode } from '../models/blocks-api.model';
import { BlocksApiClient } from './blocks-api.client';

describe('BlocksApiClient', () => {
  let client: BlocksApiClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    client = TestBed.inject(BlocksApiClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('Given profileId, When listing, creating, updating, reordering and deleting blocks, Then REST endpoints match contracts', () => {
    client.listBlocks('p1').subscribe();
    controller.expectOne('/api/v1/profiles/p1/blocks').flush([]);

    client.createBlock('p1', { type: 'HEADER', sortOrder: 0, configuration: '{"heading":"H"}' }).subscribe();
    const createReq = controller.expectOne('/api/v1/profiles/p1/blocks');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({});

    client.updateBlock('p1', 'b1', { active: false }).subscribe();
    const patchReq = controller.expectOne('/api/v1/profiles/p1/blocks/b1');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({});

    client.reorderBlocks('p1', ['b1']).subscribe();
    const putReq = controller.expectOne('/api/v1/profiles/p1/blocks/reorder');
    expect(putReq.request.method).toBe('PUT');
    putReq.flush([]);

    client.deleteBlock('p1', 'b1').subscribe();
    const delReq = controller.expectOne('/api/v1/profiles/p1/blocks/b1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);
  });
});

describe('toPublicBlockNode', () => {
  it('Given ContentBlockDto items, When mapping to public BioLinkNode, Then HEADER, MEDIA_EMBED and CONTACT map cleanly', () => {
    const header = toPublicBlockNode({
      id: '1', profileId: 'p', parentBlockId: null, type: 'HEADER', sortOrder: 0, active: true,
      configuration: '{"heading":"Servicios","body":"Consultoría"}',
    });
    const media = toPublicBlockNode({
      id: '2', profileId: 'p', parentBlockId: null, type: 'MEDIA_EMBED', sortOrder: 1, active: true,
      configuration: '{"caption":"Banner","imageUrl":"/api/v1/media/files/a/b/c.webp"}',
    });
    const contact = toPublicBlockNode({
      id: '3', profileId: 'p', parentBlockId: null, type: 'CONTACT', sortOrder: 2, active: true,
      configuration: '{"label":"Contacto","email":"a@symbiolink.io"}',
    });

    expect(header?.kind).toBe('SECTION');
    expect(media?.kind).toBe('MEDIA_EMBED');
    expect(contact?.kind).toBe('CONTACT');
  });
});
