export const getYouTubeId = (url?: string): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
};

const parseStartSeconds = (raw: string | null): number => {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  let total = 0;
  const hours = trimmed.match(/(\d+)h/i);
  const minutes = trimmed.match(/(\d+)m/i);
  const seconds = trimmed.match(/(\d+)s/i);
  if (hours) total += parseInt(hours[1], 10) * 3600;
  if (minutes) total += parseInt(minutes[1], 10) * 60;
  if (seconds) total += parseInt(seconds[1], 10);

  return total;
};

export const getYouTubeEmbedUrl = (url?: string): string => {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const id = getYouTubeId(trimmed);
  if (!id) return trimmed;

  let startSeconds = 0;
  try {
    const parsed = new URL(trimmed);
    const startParam = parsed.searchParams.get('start') || parsed.searchParams.get('t');
    startSeconds = parseStartSeconds(startParam);
  } catch {
    // Ignore URL parsing errors and return standard embed URL
  }

  const base = `https://www.youtube.com/embed/${id}`;
  return startSeconds > 0 ? `${base}?start=${startSeconds}` : base;
};
