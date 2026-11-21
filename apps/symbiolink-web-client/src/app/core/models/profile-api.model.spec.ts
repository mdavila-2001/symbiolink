import { describe, expect, it } from 'vitest';
import {
  EMPTY_REAL_PROFILE_BASE,
  resolveDisplayAvatarUrl,
  toPublicProfileReadModel,
} from './profile-api.model';

const FALLBACK_AVATAR = EMPTY_REAL_PROFILE_BASE.avatarUrl;

describe('resolveDisplayAvatarUrl', () => {
  it('rewrites legacy MinIO presigned URLs to the stable ms-media route and drops the expired signature', () => {
    const minioUrl =
      'http://minio:9000/symbiolink-media/acc/prof/abc.webp?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900';

    expect(resolveDisplayAvatarUrl(minioUrl, FALLBACK_AVATAR)).toBe(
      '/api/v1/media/files/acc/prof/abc.webp',
    );
  });

  it('keeps cloud HTTPS or relative URLs intact and returns fallback when null or blank', () => {
    const cloudUrl = 'https://cdn.neon-storage.test/bucket/avatar.webp';
    expect(resolveDisplayAvatarUrl(cloudUrl, FALLBACK_AVATAR)).toBe(cloudUrl);
    expect(resolveDisplayAvatarUrl('/assets/custom.svg', FALLBACK_AVATAR)).toBe('/assets/custom.svg');
    expect(resolveDisplayAvatarUrl(null, FALLBACK_AVATAR)).toBe(FALLBACK_AVATAR);
    expect(resolveDisplayAvatarUrl('   ', FALLBACK_AVATAR)).toBe(FALLBACK_AVATAR);
  });
});

describe('toPublicProfileReadModel', () => {
  it('maps MinIO avatar URL and appends active SOCIAL_GROUP when social links exist', () => {
    const readModel = toPublicProfileReadModel({
      id: 'prf-1',
      username: 'creator',
      displayName: 'Creator',
      bio: 'Bio',
      avatarUrl: 'http://minio:9000/symbiolink-media/a/b/img.webp?sig=1',
      themeId: 'creator',
      hideBranding: true,
      links: [],
      socialLinks: [{ platform: 'github', url: 'https://github.com/creator' }],
    });

    expect(readModel.profile.avatarUrl).toBe('/api/v1/media/files/a/b/img.webp');
    expect(readModel.nodes.at(-1)?.kind).toBe('SOCIAL_GROUP');
  });

  it('routes social channels through stable /go/:id redirectSlug when backend supplies id or redirectSlug', () => {
    const readModel = toPublicProfileReadModel({
      id: 'prf-1',
      username: 'creator',
      displayName: 'Creator',
      bio: 'Bio',
      avatarUrl: null,
      themeId: 'minimal',
      hideBranding: false,
      links: [],
      socialLinks: [
        {
          id: 'soc-123',
          platform: 'github',
          sourceCode: 'github',
          url: 'https://github.com/creator',
          redirectSlug: '/go/soc-123',
        },
      ],
    });

    const socialNode = readModel.nodes[0];
    expect(socialNode.kind).toBe('SOCIAL_GROUP');
    if (socialNode.kind === 'SOCIAL_GROUP') {
      expect(socialNode.channels[0].id).toBe('soc-123');
      expect(socialNode.channels[0].redirectSlug).toBe('/go/soc-123');
      expect(socialNode.channels[0].handleLabel).toBe('https://github.com/creator');
    }
  });
});
