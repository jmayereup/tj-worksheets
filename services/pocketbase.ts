import PocketBase from 'pocketbase';
import { LessonRecord, ParsedLesson, LessonContent } from '../types';
import { compileLessonHtml } from '../utils/htmlCompiler';
import { normalizeContent } from '../utils/contentFormat';
import { getYouTubeId } from '../utils/youtube';
import { config } from '../config';

// Initialize PocketBase
// Note: We use the URL provided in the original application
const PB_URL = (typeof process !== 'undefined' && (process.env?.POCKETBASE_URL || process.env?.PUBLIC_POCKETBASE_URL || process.env?.VITE_POCKETBASE_URL)) || 'https://pb.teacherjake.com';
const FILES_BASE_URL = (typeof process !== 'undefined' && process.env?.FILES_BASE_URL) || 'https://files.teacherjake.com';

const createPB = () => {
  try {
    // Check if localStorage is available
    localStorage.getItem('test');
    return new PocketBase(PB_URL);
  } catch (e) {
    console.warn("localStorage not available, using memory store");
    // PocketBase automatically falls back to an internal memory store 
    // if it can't find a global localStorage or if it fails.
    // But we can be explicit or just handle the error.
    return new PocketBase(PB_URL);
  }
};

const pb = createPB();
pb.autoCancellation(false);

export const getFileUrl = (record: LessonRecord | { collectionId: string, id: string }, filename: string, _queryParams?: Record<string, any>) => {
  if (!filename) return '';
  const collection = (record as any).collectionId || (record as any).collectionName;
  const id = (record as any).id;
  
  if (collection && id) {
    return `${FILES_BASE_URL}/${collection}/${id}/${filename}`;
  }
  
  // Fallback to SDK if record is incomplete (though should be avoided for S3 direct access)
  return pb.files.getURL(record as any, filename);
};

// Auth methods
export const loginWithEmail = async (email: string, password: string) => {
  // Auth against the `users` collection. The worksheets rule
  // `@request.auth.isAdmin = true` checks the isAdmin boolean on the
  // authenticated user record, so we also verify that here and surface
  // a clear error if the account is not an admin.
  try {
    const auth = await pb.collection('users').authWithPassword(email, password);
    const record: any = pb.authStore.record;
    if (!record || record.isAdmin !== true) {
      pb.authStore.clear();
      throw new Error('This account does not have admin access.');
    }
    return auth;
  } catch (err: any) {
    if (err?.status === 400 || err?.status === 401) {
      throw new Error('Invalid email or password.');
    }
    throw err;
  }
};

export const logout = () => {
  pb.authStore.clear();
};

export const getCurrentUser = () => {
  return pb.authStore.record;
};

export { pb };

export const getAuthToken = (): string => {
  return pb.authStore.token || '';
};

export const isAuthenticated = () => {
  return pb.authStore.isValid;
};

export const isAdmin = () => {
  const record: any = pb.authStore.record;
  return pb.authStore.isValid && record?.collectionName === 'users' && record?.isAdmin === true;
};

// Re-validates the current session by calling authRefresh, which re-fetches
// the user record and updates the JWT snapshot. This catches:
//   - tokens issued before isAdmin was set to true
//   - tokens whose user account has since had isAdmin revoked
//   - deleted user accounts
// Returns true if the refreshed session is still an admin, false otherwise
// (and clears the auth store in the non-admin case).
export const requireAdmin = async (): Promise<boolean> => {
  if (!pb.authStore.isValid) return false;
  const record: any = pb.authStore.record;
  if (record?.collectionName !== 'users') return false;

  try {
    await pb.collection('users').authRefresh();
  } catch (err: any) {
    if (err?.status === 401 || err?.status === 404) {
      pb.authStore.clear();
    }
    return false;
  }

  if (!isAdmin()) {
    pb.authStore.clear();
    return false;
  }
  return true;
};

const parseLessonContent = (content: string | LessonContent): LessonContent | string => {
  return normalizeContent(content);
};

const getCustomAudioUrl = (customConfig: any): string | undefined => {
  let parsed = customConfig;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return undefined;
    }
  }
  const url = parsed?.audioUrl;
  return typeof url === 'string' && url.trim() ? url.trim() : undefined;
};

export const fetchLessons = async (language: string, level: string) => {
  try {
    let filter = `language = "${language}"`;
    if (level !== 'All') {
      filter += ` && level = "${level}"`;
    }

    const records = await pb.collection('worksheets').getFullList<LessonRecord>({
      filter: filter,
      sort: '-created',
    });

    return records.map(record => {
      const content = normalizeContent(record.content);
      const title = record.title || (content && typeof content === 'object' ? (content as any).title : null) || 'Untitled';

      // Extract a snippet for the description, removing the title if it's at the start
      let description =
        record.lessonType === 'custom-html'
          ? (record.seo || 'Custom standalone HTML page')
          : ((content && typeof content === 'object' ? (content as any).readingText : '') || '');
      if (description.startsWith(title)) {
        description = description.substring(title.length).trim();
      }
      description = description.substring(0, 120) + (description.length > 120 ? '...' : '');

      let imageUrl = record.image ? getFileUrl(record, record.image) : undefined;

      // Fallback to YouTube thumbnail if no image uploaded
      if (!imageUrl && record.videoUrl) {
        const ytId = getYouTubeId(record.videoUrl);
        if (ytId) {
          imageUrl = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
        }
      }

      return {
        ...record,
        title,
        content,
        imageUrl,
        description,
        collectionId: record.collectionId || '',
        collectionName: record.collectionName || ''
      };
    });
  } catch (error) {
    console.error("Error fetching lessons:", error);
    throw error;
  }
};

export const fetchLessonById = async (id: string): Promise<ParsedLesson> => {
  try {
    const record = await pb.collection('worksheets').getOne<LessonRecord>(id);
    const content = parseLessonContent(record.content);

    // If DB has a title, ensure it overrides the JSON content title
    if (record.title && content && typeof content === 'object' && 'title' in content) {
      (content as any).title = record.title;
    }

    return {
      ...record,
      content,
      imageUrl: record.image ? getFileUrl(record, record.image) : undefined,
      audioFileUrl: getCustomAudioUrl(record.customConfig) || (record.audioFile ? getFileUrl(record, record.audioFile) : undefined)
    };
  } catch (error) {
    console.error(`Error fetching lesson ${id}:`, error);
    throw error;
  }
};

export const fetchAllLessons = async (creatorId?: string) => {
  try {
    const options: any = {
      sort: '-created',
    };

    if (creatorId) {
      options.filter = `creatorId = "${creatorId}"`;
    }

    const records = await pb.collection('worksheets').getFullList<LessonRecord>(options);

    return records.map(record => {
      const content = normalizeContent(record.content);
      const title = record.title || (content && typeof content === 'object' ? (content as any).title : null) || 'Untitled';
      
      let imageUrl = record.image ? getFileUrl(record, record.image) : undefined;
      if (!imageUrl && record.videoUrl) {
        const ytId = getYouTubeId(record.videoUrl);
        if (ytId) imageUrl = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
      }

      return {
        ...record,
        title,
        content,
        imageUrl,
        collectionId: record.collectionId || '',
        collectionName: record.collectionName || ''
      };
    });
  } catch (error) {
    console.error("Error fetching all lessons:", error);
    throw error;
  }
};

export interface PaginatedLessonsResponse {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  items: any[];
}

export const fetchPaginatedLessons = async (
  page: number = 1,
  perPage: number = 20,
  searchQuery?: string,
  creatorId?: string,
  language?: string,
  lessonType?: string
): Promise<PaginatedLessonsResponse> => {
  try {
    const options: any = {
      sort: '-created',
      fields: 'id,collectionId,collectionName,title,level,language,lessonType,notForBlog,created,image,videoUrl,creatorId,seo:excerpt(150,true)'
    };

    const filters: string[] = [];
    if (creatorId) {
      filters.push(pb.filter('creatorId = {:creatorId}', { creatorId }));
    }
    if (searchQuery) {
      filters.push(pb.filter('title ~ {:search} || seo ~ {:search}', { search: searchQuery }));
    }
    if (language && language !== 'All') {
      filters.push(pb.filter('language = {:language}', { language }));
    }
    if (lessonType && lessonType !== 'All') {
      filters.push(pb.filter('lessonType = {:lessonType}', { lessonType }));
    }

    if (filters.length > 0) {
      options.filter = filters.join(' && ');
    }

    const unparsedResult = await pb.collection('worksheets').getList(page, perPage, options);

    const mappedItems = unparsedResult.items.map(record => {
      const title = record.title || 'Untitled';
      
      let imageUrl = record.image ? getFileUrl({ collectionId: record.collectionId, id: record.id }, record.image) : undefined;
      
      // Let's ensure getFileUrl works using the record even if partially populated.
      // Since 'image' is returned, we need collectionId/collectionName or just use id.
      if (!imageUrl && record.videoUrl) {
        const ytId = getYouTubeId(record.videoUrl);
        if (ytId) imageUrl = `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`;
      }

      return {
        ...record,
        title,
        imageUrl,
      };
    });

    return {
      page: unparsedResult.page,
      perPage: unparsedResult.perPage,
      totalItems: unparsedResult.totalItems,
      totalPages: unparsedResult.totalPages,
      items: mappedItems
    };
  } catch (error) {
    console.error("Error fetching paginated lessons:", error);
    throw error;
  }
};

// Helper to compile HTML for a saved record
const compileHtmlForRecord = async (record: any): Promise<string> => {
  const imageUrl = record.image ? getFileUrl(record, record.image) : undefined;
  const audioFileUrl = getCustomAudioUrl(record.customConfig) || (record.audioFile ? getFileUrl(record, record.audioFile) : undefined);

  const parseJSON = (val: any) => {
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch (e) {
        return val;
      }
    }
    return val;
  };

  const parsedConfig = parseJSON(record.customConfig);
  const submissionUrl = record.submissionUrl || parsedConfig?.submissionUrl || await fetchTeacherSubmissionUrl();

  const lessonForCompile = {
    id: record.id,
    title: record.title,
    level: record.level,
    language: record.language,
    tags: record.tags || [],
    isVideoLesson: record.isVideoLesson,
    videoUrl: record.videoUrl,
    lessonType: record.lessonType,
    seo: record.seo,
    teacherCode: record.teacherCode,
    submissionUrl: submissionUrl || undefined,
    customConfig: parsedConfig,
    content: normalizeContent(record.content),
    imageUrl,
    audioFileUrl,
    created: record.created,
    updated: record.updated
  };

  return compileLessonHtml(lessonForCompile, record.html || '', submissionUrl || undefined);
};

// Detect whether a payload already carries a pre-computed htmlCompiled value
// derived from the caller's current input state. When present we trust it
// and skip the post-update recomputation.
const hasPreComputedHtmlCompiled = (data: any): boolean => {
  if (data == null) return false;
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return data.has('htmlCompiled');
  }
  return Object.prototype.hasOwnProperty.call(data, 'htmlCompiled');
};

// Trigger Cloudflare Pages deploy hook for blog updates
export const triggerCloudflareRebuild = async (): Promise<boolean> => {
  try {
    const url = config.deployHookUrl;
    if (!url) return false;
    await fetch(url, { method: 'POST', mode: 'no-cors' });
    console.log('Triggered Cloudflare rebuild deploy hook');
    return true;
  } catch (err) {
    console.error('Failed to trigger Cloudflare rebuild deploy hook:', err);
    return false;
  }
};

// CRUD methods

export const createLesson = async (data: any) => {
  const user = getCurrentUser();
  let record: any;

  try {
    if (data instanceof FormData) {
      if (user?.id) {
        data.append('creatorId', user.id);
      }
      record = await pb.collection('worksheets').create(data);
    } else {
      const payload = {
        ...data,
        creatorId: user?.id
      };
      record = await pb.collection('worksheets').create(payload);
    }
  } catch (err: any) {
    const detail = err?.response || err?.data;
    const fieldErrors = detail?.data && typeof detail.data === 'object' && Object.keys(detail.data).length > 0 ? detail.data : null;
    let fieldErrorsMsg = '';
    if (fieldErrors) {
      fieldErrorsMsg = Object.entries(fieldErrors)
        .map(([k, v]: [string, any]) => `${k}: ${v?.message || JSON.stringify(v)}`)
        .join(', ');
    }
    const baseMsg = detail?.message || err?.message || 'Failed to create worksheet.';
    const fullMsg = fieldErrorsMsg ? `${baseMsg} (${fieldErrorsMsg})` : baseMsg;
    console.error('createLesson failed: status=' + err?.status + ' message=' + fullMsg + ' fieldErrors=' + JSON.stringify(fieldErrors));
    const e: any = new Error(fullMsg);
    e.status = err?.status;
    e.code = 'CREATE_FAILED';
    e.fieldErrors = fieldErrors;
    e.original = err;
    throw e;
  }

  try {
    // Only recompute htmlCompiled if the caller did not already supply a
    // value derived from the current input state (e.g. the LessonEditor
    // computes it from form state and appends it to the same request).
    if (!hasPreComputedHtmlCompiled(data)) {
      const compiled = await compileHtmlForRecord(record);
      record = await pb.collection('worksheets').update(record.id, { htmlCompiled: compiled });
    }
  } catch (err) {
    console.error('Failed to compile and save HTML block on create:', err);
  }

  return record;
};

export const updateLesson = async (id: string, data: any) => {
  let record;
  try {
    record = await pb.collection('worksheets').update(id, data);
  } catch (err: any) {
    if (err?.status === 404) {
      const e: any = new Error(`Worksheet ${id} no longer exists on the server.`);
      e.status = 404;
      e.code = 'RECORD_NOT_FOUND';
      throw e;
    }
    // Surface the actual server validation message so we can see which field failed.
    const detail = err?.response || err?.data;
    const fieldErrors = detail?.data && typeof detail.data === 'object' && Object.keys(detail.data).length > 0 ? detail.data : null;
    let fieldErrorsMsg = '';
    if (fieldErrors) {
      fieldErrorsMsg = Object.entries(fieldErrors)
        .map(([k, v]: [string, any]) => `${k}: ${v?.message || JSON.stringify(v)}`)
        .join(', ');
    }
    const baseMsg = detail?.message || err?.message || 'Failed to update worksheet.';
    const fullMsg = fieldErrorsMsg ? `${baseMsg} (${fieldErrorsMsg})` : baseMsg;
    console.error('updateLesson failed: status=' + err?.status + ' message=' + fullMsg + ' fieldErrors=' + JSON.stringify(fieldErrors));
    const e: any = new Error(fullMsg);
    e.status = err?.status;
    e.code = 'UPDATE_FAILED';
    e.fieldErrors = fieldErrors;
    e.original = err;
    throw e;
  }

  try {
    // Only recompute htmlCompiled if the caller did not already supply a
    // value derived from the current input state (e.g. the LessonEditor
    // computes it from form state and appends it to the same request).
    if (!hasPreComputedHtmlCompiled(data)) {
      const compiled = await compileHtmlForRecord(record);
      record = await pb.collection('worksheets').update(record.id, { htmlCompiled: compiled });
    }
  } catch (err) {
    console.error('Failed to compile and save HTML block on update:', err);
  }

  return record;
};

export const deleteLesson = async (id: string) => {
  return await pb.collection('worksheets').delete(id);
};

const DEFAULT_TEACHER_INFO_RECORD_ID = config.teacherInfoRecordId || 'sztxr8rn7a7uyun';
const SUBMISSION_URL_STORAGE_PREFIX = 'tj_teacher_submission_url_';
const SUBMISSION_URL_RETRY_DELAYS_MS = [0, 500, 1500, 3000];

const cachedSubmissionUrls = new Map<string, string>();
const submissionUrlPromises = new Map<string, Promise<string | null>>();

export const isValidSubmissionUrl = (url: unknown): url is string => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  return !trimmed.includes('YOUR_GAS_URL') && !trimmed.includes('YOUR_SCRIPT_ID');
};

const readStoredSubmissionUrl = (recordId: string): string | null => {
  if (typeof localStorage === 'undefined') return null;
  try {
    const stored = localStorage.getItem(`${SUBMISSION_URL_STORAGE_PREFIX}${recordId}`);
    return isValidSubmissionUrl(stored) ? stored.trim() : null;
  } catch {
    return null;
  }
};

const writeStoredSubmissionUrl = (recordId: string, url: string): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${SUBMISSION_URL_STORAGE_PREFIX}${recordId}`, url);
  } catch {
    // Ignore storage quota or private browsing errors
  }
};

export const getCachedSubmissionUrl = (recordId: string = DEFAULT_TEACHER_INFO_RECORD_ID): string | null => {
  return (
    cachedSubmissionUrls.get(recordId) ||
    readStoredSubmissionUrl(recordId) ||
    (isValidSubmissionUrl(config.gasSubmissionUrl) ? config.gasSubmissionUrl.trim() : null)
  );
};

export const fetchTeacherSubmissionUrl = async (recordId: string = DEFAULT_TEACHER_INFO_RECORD_ID): Promise<string | null> => {
  if (cachedSubmissionUrls.has(recordId)) {
    return cachedSubmissionUrls.get(recordId)!;
  }
  if (submissionUrlPromises.has(recordId)) {
    return submissionUrlPromises.get(recordId)!;
  }

  const fetchPromise = (async (): Promise<string | null> => {
    for (let attempt = 0; attempt < SUBMISSION_URL_RETRY_DELAYS_MS.length; attempt++) {
      const delay = SUBMISSION_URL_RETRY_DELAYS_MS[attempt];
      if (delay > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      try {
        const record: any = await pb.collection('tj_components_teacher_info').getOne(recordId);
        if (isValidSubmissionUrl(record?.url)) {
          const trimmed = record.url.trim();
          cachedSubmissionUrls.set(recordId, trimmed);
          writeStoredSubmissionUrl(recordId, trimmed);
          return trimmed;
        }
        console.warn(`Record ${recordId} in tj_components_teacher_info had no valid submission URL.`);
        break;
      } catch (err) {
        const isLastAttempt = attempt === SUBMISSION_URL_RETRY_DELAYS_MS.length - 1;
        if (isLastAttempt) {
          console.error(`Failed to fetch teacher submission URL from PocketBase (record ${recordId}):`, err);
        } else {
          console.warn(`Retrying teacher submission URL fetch for record ${recordId} (attempt ${attempt + 1}):`, err);
        }
      }
    }

    const fallback =
      readStoredSubmissionUrl(recordId) ||
      (isValidSubmissionUrl(config.gasSubmissionUrl) ? config.gasSubmissionUrl.trim() : null);

    return fallback;
  })();

  submissionUrlPromises.set(recordId, fetchPromise);

  try {
    return await fetchPromise;
  } finally {
    submissionUrlPromises.delete(recordId);
  }
};