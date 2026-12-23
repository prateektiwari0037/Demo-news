import { describe, expect, it } from 'vitest';
import { getYouTubeEmbedUrl } from '../src/utils/youtube';

describe('YouTube embed URL', () => {
  it('builds a privacy-enhanced embed URL from a valid YouTube video link', () => {
    expect(getYouTubeEmbedUrl('https://www.youtube.com/live/dQw4w9WgXcQ'))
      .toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('does not embed arbitrary or unsupported links', () => {
    expect(getYouTubeEmbedUrl('https://example.com/video')).toBe('');
    expect(getYouTubeEmbedUrl('https://www.youtube.com/@channel/live')).toBe('');
  });
});
