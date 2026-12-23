const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const getYouTubeVideoId = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  let videoId = '';

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] || '';
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.pathname === '/watch') videoId = url.searchParams.get('v') || '';
    else if (['live', 'embed', 'shorts'].includes(parts[0])) videoId = parts[1] || '';
  } else {
    return null;
  }

  return YOUTUBE_VIDEO_ID.test(videoId) ? videoId : null;
};

export const isYouTubeVideoUrl = (value) => !value || Boolean(getYouTubeVideoId(value));
