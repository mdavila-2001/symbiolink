import { describe, expect, it } from 'vitest';
import {
  EMPTY_REAL_PROFILE_BASE,
  resolveDisplayAvatarUrl,
  toPublicProfileReadModel,
} from './profile-api.model';

const FALLBACK_AVATAR = EMPTY_REAL_PROFILE_BASE.avatarUrl;

describe('resolveDisplayAvatarUrl', () => {
  it('rewrites internal MinIO presigned URLs to /media-local while keeping SigV4 signature query', () => {
    const minioUrl =
      'http://minio:9000/symbiolink-media/acc/prof/abc.webp?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900';

    expect(resolveDisplayAvatarUrl(minioUrl, FALLBACK_AVATAR)).toBe(
      '/media-local/symbiolink-media/acc/prof/abc.webp?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=900',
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

    expect(readModel.profile.avatarUrl).toBe('/media-local/symbiolink-media/a/b/img.webp?sig=1');
    expect(readModel.nodes.at(-1)?.kind).toBe('SOCIAL_GROUP');
  });
});
