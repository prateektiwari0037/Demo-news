export const getYouTubeEmbedUrl = (value) => {
  if (typeof value !== 'string' || !value.trim()) return '';

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return '';
  }

  if (url.protocol !== 'https:') return '';
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);
  let videoId = '';

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = parts[0] || '';
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
    if (url.pathname === '/watch') videoId = url.searchParams.get('v') || '';
    else if (['live', 'embed', 'shorts'].includes(parts[0])) videoId = parts[1] || '';
  } else {
    return '';
  }

  return /^[A-Za-z0-9_-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : '';
};
