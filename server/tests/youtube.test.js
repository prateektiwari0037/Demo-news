import { describe, expect, it } from 'vitest';
import { getYouTubeVideoId, isYouTubeVideoUrl } from '../src/utils/youtube.js';
import { articleDraftSchema, liveNewsSettingsSchema } from '../src/validators/schemas.js';

describe('YouTube video URL validation', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
  ])('accepts supported YouTube video URLs: %s', (url) => {
    expect(isYouTubeVideoUrl(url)).toBe(true);
    expect(getYouTubeVideoId(url)).toBe('dQw4w9WgXcQ');
  });

  it.each([
    'javascript:alert(1)',
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/@channel/live',
  ])('rejects non-video or non-YouTube URLs: %s', (url) => {
    expect(isYouTubeVideoUrl(url)).toBe(false);
    expect(getYouTubeVideoId(url)).toBeNull();
  });

  it('allows an empty optional URL', () => {
    expect(isYouTubeVideoUrl('')).toBe(true);
  });

  it('validates YouTube URLs on both site settings and article uploads', () => {
    expect(liveNewsSettingsSchema.safeParse({ youtubeLiveUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(liveNewsSettingsSchema.safeParse({ youtubeLiveUrl: 'https://youtu.be/dQw4w9WgXcQ' }).success).toBe(true);
    expect(articleDraftSchema.safeParse({
      headline: 'Valid headline',
      content: '<p>Story</p>',
      categoryId: '0123456789abcdef01234567',
      youtubeVideoUrl: 'https://example.com/video',
    }).success).toBe(false);
  });
});
