import { getLangCode } from './textUtils';

export interface TtsDefaultConfig {
  modelId: string;
  voice: string;
  language: string;
  instructions: string;
}

export interface ParsedEditablePayload {
  ok: true;
  data: any;
  wrapper?: {
    openTag: string;
    closeTag: string;
    hasScriptTag: boolean;
  };
}

export interface AudioItemEntry {
  id: string;
  category: string;
  text: string;
  key: string;
  existingUrl: string;
}

export interface AudioCategorySummary {
  id: string;
  label: string;
  total: number;
  withAudio: number;
}

export interface LessonAudioExtraction {
  supported: boolean;
  kind: 'pronunciation' | 'worksheet' | null;
  categories: AudioCategorySummary[];
  items: AudioItemEntry[];
  existingAudioMap: Record<string, string>;
  detectedLanguage: string;
  totalCount: number;
  existingCount: number;
}

export function normalizeTtsKey(text: string): string {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function lookupAudioUrl(
  audioMap: Record<string, string> | undefined,
  text: string | undefined,
): string | null {
  if (!audioMap || !text) return null;
  const trimmed = String(text).trim();
  if (!trimmed) return null;
  const normalized = normalizeTtsKey(trimmed);
  const direct = audioMap[normalized] || audioMap[trimmed];
  return typeof direct === 'string' && direct.trim() ? direct.trim() : null;
}

export function getDefaultTtsConfigForLanguage(language: string): TtsDefaultConfig {
  const langCode = getLangCode(language || 'English');
  const norm = (language || '').trim().toLowerCase();

  if (norm === 'english' || norm === 'en' || langCode.toLowerCase().startsWith('en')) {
    return { modelId: 'hexgrad/kokoro-82m', voice: 'af_heart', language: langCode || 'en-US', instructions: '' };
  }
  if (norm === 'spanish' || norm === 'es' || langCode.toLowerCase().startsWith('es')) {
    return { modelId: 'hexgrad/kokoro-82m', voice: 'ef_dora', language: langCode || 'es-ES', instructions: '' };
  }
  if (norm === 'french' || norm === 'fr' || langCode.toLowerCase().startsWith('fr')) {
    return { modelId: 'hexgrad/kokoro-82m', voice: 'ff_siwis', language: langCode || 'fr-FR', instructions: '' };
  }
  if (norm === 'japanese' || norm === 'ja' || langCode.toLowerCase().startsWith('ja')) {
    return { modelId: 'hexgrad/kokoro-82m', voice: 'jf_alpha', language: langCode || 'ja-JP', instructions: '' };
  }
  if (norm === 'chinese' || norm === 'zh' || langCode.toLowerCase().startsWith('zh')) {
    return { modelId: 'hexgrad/kokoro-82m', voice: 'zf_xiaobei', language: langCode || 'zh-CN', instructions: '' };
  }

  return {
    modelId: 'google/gemini-3.8-flash-lite-tts',
    voice: 'Kore',
    language: langCode || 'en-US',
    instructions: 'Pronounce clearly at a natural pace for language learners.',
  };
}

export function parseEditableJsonPayload(
  rawContent: string,
): ParsedEditablePayload | { ok: false; error: string } {
  const trimmed = String(rawContent || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Content is empty.' };
  }

  // 1. Raw JSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return { ok: true, data: JSON.parse(trimmed) };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Invalid JSON.' };
    }
  }

  // 2. HTML custom element wrapping JSON (optionally inside <script type="application/json">)
  const outerMatch = trimmed.match(/^(<[a-zA-Z][a-zA-Z0-9-]*\b[^>]*>)([\s\S]*)(<\/[a-zA-Z][a-zA-Z0-9-]*>\s*)$/);
  if (outerMatch) {
    const [, openTag, innerRaw, closeTag] = outerMatch;
    const inner = innerRaw.trim();
    const scriptMatch = inner.match(/^<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*)<\/script>$/i);
    const jsonText = scriptMatch ? scriptMatch[1].trim() : inner;

    try {
      const data = JSON.parse(jsonText);
      return {
        ok: true,
        data,
        wrapper: {
          openTag,
          closeTag: closeTag.trimEnd(),
          hasScriptTag: Boolean(scriptMatch),
        },
      };
    } catch (err: any) {
      return { ok: false, error: `Could not parse embedded JSON: ${err?.message || 'syntax error'}` };
    }
  }

  return { ok: false, error: 'Content is not JSON or a JSON-wrapped custom element.' };
}

function emptyExtraction(detectedLanguage: string): LessonAudioExtraction {
  return {
    supported: false,
    kind: null,
    categories: [],
    items: [],
    existingAudioMap: {},
    detectedLanguage,
    totalCount: 0,
    existingCount: 0,
  };
}

export function extractLessonAudioItems(
  rawContent: string,
  lessonType: string,
  fallbackLanguage: string = 'English',
): LessonAudioExtraction {
  const parsed = parseEditableJsonPayload(rawContent);
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
    return emptyExtraction(fallbackLanguage);
  }

  const data = parsed.data;
  const detectedLanguage =
    (typeof data.language === 'string' && data.language.trim()) || fallbackLanguage || 'English';

  const existingAudioMap: Record<string, string> = {};
  if (data.audioMap && typeof data.audioMap === 'object' && !Array.isArray(data.audioMap)) {
    Object.entries(data.audioMap).forEach(([k, v]) => {
      if (typeof v === 'string' && v.trim()) {
        existingAudioMap[normalizeTtsKey(k)] = v.trim();
      }
    });
  }

  const isPronunciation =
    lessonType === 'pronunciation' ||
    (Array.isArray(data.activities) &&
      data.activities.some(
        (a: any) =>
          a &&
          typeof a === 'object' &&
          ['listen_record', 'minimal_pair', 'scramble'].includes(a.type),
      ));

  const isStandardWorksheet =
    Boolean(data.activities && typeof data.activities === 'object' && !Array.isArray(data.activities));
  const isFocusedReader = Array.isArray(data.parts);

  if (!isPronunciation && !isStandardWorksheet && !isFocusedReader) {
    return emptyExtraction(detectedLanguage);
  }

  const seenKeys = new Set<string>();
  const items: AudioItemEntry[] = [];
  const categoryLabels = new Map<string, string>();

  const addItem = (category: string, categoryLabel: string, rawText: unknown, explicitUrl?: unknown) => {
    const text = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const key = normalizeTtsKey(text);
    if (!key) return;

    if (typeof explicitUrl === 'string' && explicitUrl.trim() && !existingAudioMap[key]) {
      existingAudioMap[key] = explicitUrl.trim();
    }

    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    if (!categoryLabels.has(category)) {
      categoryLabels.set(category, categoryLabel);
    }

    items.push({
      id: `${category}_${items.length}`,
      category,
      text,
      key,
      existingUrl: existingAudioMap[key] || '',
    });
  };

  if (isPronunciation && Array.isArray(data.activities)) {
    data.activities.forEach((act: any) => {
      if (!act || typeof act !== 'object') return;
      if (act.type === 'listen_record' && act.targetText) {
        addItem('listen_record', 'Listen & Record', act.targetText, act.audioUrl);
      } else if (act.type === 'minimal_pair' && Array.isArray(act.options)) {
        act.options.forEach((opt: unknown) => {
          addItem('minimal_pair', 'Minimal Pairs', opt);
        });
      } else if (act.type === 'scramble' && act.audioText) {
        addItem('scramble', 'Dictation Scramble', act.audioText, act.audioUrl);
      }
    });
  } else {
    const activities = data.activities || {};
    if (Array.isArray(activities.vocabulary?.items)) {
      activities.vocabulary.items.forEach((item: any) => {
        if (item?.label) addItem('vocab_words', 'Vocabulary Words', item.label);
      });
    }
    if (Array.isArray(activities.vocabulary?.definitions)) {
      activities.vocabulary.definitions.forEach((def: any) => {
        if (def?.text) addItem('vocab_defs', 'Vocabulary Definitions', def.text);
      });
    }
    if (Array.isArray(activities.fillInTheBlanks)) {
      activities.fillInTheBlanks.forEach((item: any) => {
        const sentence = `${item?.before || ''} ${item?.answer || ''} ${item?.after || ''}`
          .replace(/\s+/g, ' ')
          .trim();
        if (sentence) addItem('fill_blanks', 'Fill in the Blanks', sentence);
      });
    }
    if (Array.isArray(activities.comprehension?.questions)) {
      activities.comprehension.questions.forEach((q: any) => {
        const qText = q?.text || q?.question;
        if (qText) addItem('comprehension', 'Comprehension Questions', qText);
      });
    }
    if (Array.isArray(data.parts)) {
      data.parts.forEach((part: any) => {
        if (Array.isArray(part?.questions)) {
          part.questions.forEach((q: any) => {
            const qText = q?.question || q?.text;
            if (qText) addItem('comprehension', 'Comprehension Questions', qText);
          });
        }
      });
    }
    if (Array.isArray(activities.scrambled)) {
      activities.scrambled.forEach((item: any) => {
        if (item?.answer) addItem('scrambled', 'Scrambled Sentences', item.answer);
      });
    }
  }

  const catTotals = new Map<string, { total: number; withAudio: number }>();
  items.forEach((item) => {
    const curr = catTotals.get(item.category) || { total: 0, withAudio: 0 };
    curr.total += 1;
    if (item.existingUrl) curr.withAudio += 1;
    catTotals.set(item.category, curr);
  });

  const categories: AudioCategorySummary[] = Array.from(catTotals.entries()).map(([id, counts]) => ({
    id,
    label: categoryLabels.get(id) || id,
    total: counts.total,
    withAudio: counts.withAudio,
  }));

  const existingCount = items.filter((i) => Boolean(i.existingUrl)).length;

  return {
    supported: true,
    kind: isPronunciation ? 'pronunciation' : 'worksheet',
    categories,
    items,
    existingAudioMap,
    detectedLanguage,
    totalCount: items.length,
    existingCount,
  };
}

export function applyAudioMapToContent(
  rawContent: string,
  nextAudioMap: Record<string, string>,
): string {
  const parsed = parseEditableJsonPayload(rawContent);
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
    return rawContent;
  }

  const data = { ...parsed.data };
  const cleaned: Record<string, string> = {};
  Object.entries(nextAudioMap || {}).forEach(([k, v]) => {
    if (typeof v === 'string' && v.trim()) {
      cleaned[normalizeTtsKey(k)] = v.trim();
    }
  });

  if (Object.keys(cleaned).length > 0) {
    data.audioMap = cleaned;
  } else {
    delete data.audioMap;
  }

  const serialized = JSON.stringify(data, null, 2);
  if (parsed.wrapper) {
    if (parsed.wrapper.hasScriptTag) {
      return `${parsed.wrapper.openTag}\n<script type="application/json">\n${serialized}\n</script>\n${parsed.wrapper.closeTag}`;
    }
    return `${parsed.wrapper.openTag}\n${serialized}\n${parsed.wrapper.closeTag}`;
  }

  return serialized;
}
