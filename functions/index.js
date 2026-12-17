function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getYouTubeId(url) {
  if (!url) return null;
  const match = String(url).match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
  return match && match[2].length === 11 ? match[2] : null;
}

function buildLessonMeta(record, filesBase) {
  let content = record?.content;
  if (typeof content === 'string') {
    try {
      content = JSON.parse(content);
    } catch {
      content = {};
    }
  }

  const title = String(record?.title || content?.title || 'Untitled Worksheet').trim();

  let rawDesc = String(record?.seo || content?.seo_intro || content?.readingText || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (rawDesc.startsWith(title)) {
    rawDesc = rawDesc.substring(title.length).trim();
  }

  let description = rawDesc.length > 160
    ? `${rawDesc.substring(0, 160)}...`
    : rawDesc;

  if (!description) {
    description = record?.lessonType === 'custom-html'
      ? 'Interactive standalone web page'
      : 'Interactive language learning worksheet';
  }

  let imageUrl = '';
  if (record?.image && record?.collectionId && record?.id) {
    imageUrl = `${filesBase}/${encodeURIComponent(record.collectionId)}/${encodeURIComponent(record.id)}/${encodeURIComponent(record.image)}`;
  } else if (record?.videoUrl) {
    const ytId = getYouTubeId(record.videoUrl);
    if (ytId) {
      imageUrl = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
    }
  }

  return { title, description, imageUrl };
}

async function fetchRecordWithTimeout(endpoint, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const rawLessonId = (url.searchParams.get('lesson') || '').trim();
  const idPattern = /^[a-zA-Z0-9_-]{1,64}$/;

  if (!idPattern.test(rawLessonId)) {
    return context.next();
  }

  const pbBase = (
    context.env?.POCKETBASE_URL ||
    context.env?.PUBLIC_POCKETBASE_URL ||
    context.env?.VITE_POCKETBASE_URL ||
    'https://pb.teacherjake.com'
  ).replace(/\/+$/, '');

  const filesBase = (context.env?.FILES_BASE_URL || 'https://files.teacherjake.com').replace(/\/+$/, '');
  const endpoint = `${pbBase}/api/collections/worksheets/records/${encodeURIComponent(rawLessonId)}`;

  const [response, record] = await Promise.all([
    context.next(),
    fetchRecordWithTimeout(endpoint)
  ]);

  if (!record || typeof globalThis.HTMLRewriter !== 'function') {
    return response;
  }

  const meta = buildLessonMeta(record, filesBase);
  const pageUrl = `${url.origin}${url.pathname}${url.search}`;
  const fullTitle = `${meta.title} — Teacher Jake Worksheets`;

  const extraTags = [
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(pageUrl)}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    ...(meta.imageUrl
      ? [
          `<meta property="og:image" content="${escapeHtmlAttr(meta.imageUrl)}" />`,
          `<meta name="twitter:image" content="${escapeHtmlAttr(meta.imageUrl)}" />`
        ]
      : [])
  ].join('\n    ');

  const setContentAttr = (value) => ({
    element(el) {
      el.setAttribute('content', value);
    }
  });

  return new globalThis.HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(fullTitle);
      }
    })
    .on('meta[property="og:title"]', setContentAttr(meta.title))
    .on('meta[property="og:description"]', setContentAttr(meta.description))
    .on('meta[property="og:type"]', setContentAttr('article'))
    .on('head', {
      element(el) {
        el.append(extraTags, { html: true });
      }
    })
    .transform(response);
}
