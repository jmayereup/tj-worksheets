import { parseContent, parseStandaloneHtml, extractHtmlMetadata, DetectedContent } from './contentFormat';
import { LessonObjectData, ParsedContentResult } from '../types/lessonEditor';
import { formatFilename } from '../config/lessonEditor';
import { compileLessonHtml } from './htmlCompiler';

export const parseContentWithValidation = (
  jsonContent: string,
  title?: string,
  lessonType?: string
): ParsedContentResult => {
  if (lessonType === 'custom-html') {
    const detected = parseStandaloneHtml(jsonContent);
    if (detected.format === 'invalid') {
      return {
        detected,
        parsedContent: null,
        isValid: false,
        isJson: false,
        error: detected.error
      };
    }
    return {
      detected,
      parsedContent: detected.format === 'standalone-html' ? detected.value.html : jsonContent.trim(),
      isValid: true,
      isJson: false,
      error: null
    };
  }

  if (!jsonContent.trim()) {
    return {
      detected: { format: 'invalid', error: 'Empty content' },
      parsedContent: null,
      isValid: false,
      isJson: false,
      error: 'Empty content'
    };
  }

  const detected = parseContent(jsonContent);
  
  if (detected.format === 'invalid') {
    return {
      detected,
      parsedContent: null,
      isValid: false,
      isJson: false,
      error: detected.error
    };
  }

  let parsedContent: any;
  if (detected.format === 'json') {
    parsedContent = detected.value;
    if (title && parsedContent && typeof parsedContent === 'object' && !Array.isArray(parsedContent) && parsedContent.title !== title) {
      parsedContent.title = title;
    }
  } else {
    parsedContent = jsonContent.trim();
  }

  return {
    detected,
    parsedContent,
    isValid: true,
    isJson: detected.format === 'json',
    error: null
  };
};

export const buildLessonObject = (
  formState: any,
  content: any,
  idOverride?: string,
  existingData?: any,
  mediaOverrides?: {
    imagePreview?: string | null;
    audioFile?: File | null;
    audioPreviewUrl?: string | null;
    removeExistingAudio?: boolean;
  }
): LessonObjectData => {
  const metadata = formState.metadata || {};
  const isTest = ['tj-test', 'test', 'quiz-element'].includes(formState.lessonType);
  const effectiveStartCode = metadata.startCode || formState.startCode || (isTest ? '6767' : '');
  const effectiveTeacherCode = metadata.teacherCode || formState.teacherCode || (isTest ? '7676' : '6767');
  const effectivePassThreshold = metadata.passThreshold || formState.passThreshold || (isTest ? '75%' : '');
  const effectiveTestMode = Boolean(metadata.testMode ?? formState.testMode);
  const effectiveSubmissionUrl = (metadata.submissionUrl ?? formState.submissionUrl ?? existingData?.submissionUrl ?? '').trim();
  const hasNewAudioFile = Boolean(mediaOverrides?.audioFile);
  const effectiveAudioUrl = hasNewAudioFile ? '' : (formState.audioUrl || '').trim();

  let updatedContent = content;
  if (content && typeof content === 'object' && !Array.isArray(content)) {
    updatedContent = { ...content };
    if (isTest) {
      updatedContent.startCode = effectiveStartCode;
      updatedContent.teacherCode = effectiveTeacherCode;
      updatedContent.testMode = effectiveTestMode;
      if (effectivePassThreshold) {
        updatedContent.passThreshold = effectivePassThreshold;
      }
      if ('start-code' in updatedContent) updatedContent['start-code'] = effectiveStartCode;
      if ('start_code' in updatedContent) updatedContent['start_code'] = effectiveStartCode;
      if ('teacher-code' in updatedContent) updatedContent['teacher-code'] = effectiveTeacherCode;
      if ('teacher_code' in updatedContent) updatedContent['teacher_code'] = effectiveTeacherCode;
      if ('test-mode' in updatedContent) updatedContent['test-mode'] = effectiveTestMode;
      if ('test_mode' in updatedContent) updatedContent['test_mode'] = effectiveTestMode;
      if ('pass-threshold' in updatedContent) updatedContent['pass-threshold'] = effectivePassThreshold;
      if ('pass_threshold' in updatedContent) updatedContent['pass_threshold'] = effectivePassThreshold;
    }
  }

  const customConfig: Record<string, any> = {
    ...(metadata.customConfig || formState.customConfig || existingData?.customConfig || {}),
    testMode: effectiveTestMode,
    ...(effectiveStartCode ? { startCode: effectiveStartCode } : {}),
    ...(effectivePassThreshold ? { passThreshold: effectivePassThreshold } : {}),
    ...(effectiveSubmissionUrl ? { submissionUrl: effectiveSubmissionUrl } : {})
  };

  if (effectiveAudioUrl) {
    customConfig.audioUrl = effectiveAudioUrl;
  } else {
    delete customConfig.audioUrl;
  }

  let resolvedAudioFileUrl: string | undefined;
  if (mediaOverrides?.audioPreviewUrl) {
    resolvedAudioFileUrl = mediaOverrides.audioPreviewUrl;
  } else if (effectiveAudioUrl) {
    resolvedAudioFileUrl = effectiveAudioUrl;
  } else if (mediaOverrides?.removeExistingAudio) {
    resolvedAudioFileUrl = undefined;
  } else if (existingData?.audioFile) {
    resolvedAudioFileUrl = existingData?.audioFileUrl;
  } else {
    resolvedAudioFileUrl = undefined;
  }

  const fallbackImageUrl = formState.imagePreview && !String(formState.imagePreview).startsWith('data:')
    ? formState.imagePreview
    : existingData?.imageUrl;

  return {
    id: idOverride || undefined,
    title: formState.title || '',
    language: formState.language || '',
    level: formState.level || '',
    tags: formState.selectedTags || formState.tags || [],
    videoUrl: formState.videoUrl || '',
    audioUrl: effectiveAudioUrl,
    isVideoLesson: Boolean(formState.isVideoLesson),
    notForBlog: Boolean(formState.notForBlog),
    lessonType: formState.lessonType || 'worksheet',
    seo: metadata.seo ?? formState.seo ?? '',
    html: metadata.html ?? formState.html ?? '',
    teacherCode: effectiveTeacherCode,
    startCode: effectiveStartCode,
    passThreshold: effectivePassThreshold,
    submissionUrl: effectiveSubmissionUrl,
    customConfig,
    content: updatedContent,
    imageUrl: mediaOverrides?.imagePreview || fallbackImageUrl,
    audioFileUrl: resolvedAudioFileUrl,
    created: existingData?.created || new Date().toISOString(),
    updated: new Date().toISOString()
  };
};

export const generateFormData = (
  lesson: LessonObjectData,
  htmlCompiled: string,
  imageFile?: File | null,
  audioFile?: File | null,
  options?: { clearExistingAudioFile?: boolean; clearExistingVideoUrl?: boolean }
): FormData => {
  const formData = new FormData();
  
  formData.append('title', lesson.title || '');
  if (lesson.language) formData.append('language', lesson.language);
  if (lesson.level) formData.append('level', lesson.level);
  (lesson.tags || []).forEach(tag => formData.append('tags', tag));
  const trimmedVideoUrl = (lesson.videoUrl || '').trim();
  if (trimmedVideoUrl) {
    formData.append('videoUrl', trimmedVideoUrl);
  } else if (options?.clearExistingVideoUrl) {
    formData.append('videoUrl', '');
  }
  formData.append('isVideoLesson', String(Boolean(lesson.isVideoLesson)));
  formData.append('notForBlog', String(Boolean(lesson.notForBlog)));
  if (lesson.lessonType) formData.append('lessonType', lesson.lessonType);
  if (lesson.seo) formData.append('seo', lesson.seo);
  if (lesson.html) formData.append('html', lesson.html);
  if (lesson.teacherCode) formData.append('teacherCode', lesson.teacherCode);
  if (lesson.submissionUrl) formData.append('submissionUrl', lesson.submissionUrl);
  if (lesson.customConfig) formData.append('customConfig', JSON.stringify(lesson.customConfig));
  if (lesson.content) formData.append('content', JSON.stringify(lesson.content));
  if (htmlCompiled) formData.append('htmlCompiled', htmlCompiled);

  if (imageFile) {
    formData.append('image', imageFile);
  }
  if (audioFile) {
    formData.append('audioFile', audioFile);
  } else if (options?.clearExistingAudioFile) {
    formData.append('audioFile', '');
  }

  return formData;
};

export const downloadFile = (
  content: string,
  filename: string,
  mimeType: string
): void => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const downloadLessonAsJSON = (lesson: LessonObjectData): void => {
  const jsonContent = JSON.stringify(lesson, null, 2);
  const filename = formatFilename(lesson.title, 'json');
  downloadFile(jsonContent, filename, 'application/json');
};

export const downloadLessonAsHTML = (
  lesson: LessonObjectData,
  htmlContent: string
): void => {
  const filename = formatFilename(lesson.title, 'html');
  downloadFile(htmlContent, filename, 'text/html');
};

export const generateEmbedCode = (
  lesson: LessonObjectData,
  html: string
): string | null => {
  try {
    return compileLessonHtml(lesson, html);
  } catch (e) {
    console.error('Failed to generate embed code:', e);
    return null;
  }
};

export const syncSEOFromContent = (
  jsonContent: string,
  currentSEO: string,
  lessonType?: string
): string | null => {
  if (currentSEO.trim()) return null;

  if (lessonType === 'custom-html') {
    const { description } = extractHtmlMetadata(jsonContent);
    return description || null;
  }
  
  const detected = parseContent(jsonContent);
  if (detected.format !== 'json') return null;
  
  const parsed = detected.value as any;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.seo_intro) {
    return parsed.seo_intro;
  }
  
  return null;
};

export const syncTitleFromContent = (
  jsonContent: string,
  lessonType?: string
): string | null => {
  if (lessonType === 'custom-html') {
    const { title } = extractHtmlMetadata(jsonContent);
    return title || null;
  }

  const detected = parseContent(jsonContent);
  if (detected.format !== 'json') return null;
  
  const parsed = detected.value as any;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.title) {
    return parsed.title;
  }
  
  return null;
};

export const buildShareLessonUrl = (lessonId: string): string => {
  if (typeof window === 'undefined') {
    return `?lesson=${encodeURIComponent(lessonId)}&hidenav=1&openExternalBrowser=1`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('lesson', lessonId);
  url.searchParams.set('hidenav', '1');
  url.searchParams.set('openExternalBrowser', '1');
  return url.toString();
};

export const clearPreviewStorage = (): void => {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        // Never remove PocketBase auth tokens, core admin credentials, or cached teacher submission URL
        if (
          key.startsWith('pocketbase') ||
          key.startsWith('pb_') ||
          key.startsWith('tj_teacher_submission_url_')
        ) continue;

        if (
          key.startsWith('lesson-progress-') ||
          key.startsWith('tj-') ||
          key.startsWith('tj_') ||
          key.startsWith('quiz-') ||
          key.startsWith('test-')
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    }
  } catch (e) {
    console.warn('Could not clear preview localStorage:', e);
  }

  try {
    if (window.sessionStorage) {
      sessionStorage.clear();
    }
  } catch (e) {
    console.warn('Could not clear preview sessionStorage:', e);
  }
};