import { useCallback } from 'react';
import { useCreateLesson, useUpdateLesson } from './useLessons';
import { 
  parseContentWithValidation, 
  buildLessonObject, 
  generateFormData, 
  downloadLessonAsJSON, 
  downloadLessonAsHTML, 
  generateEmbedCode,
  clearPreviewStorage
} from '../utils/lessonEditorHelpers';
import { VALIDATION_MESSAGES, getGeminiUrl } from '../config/lessonEditor';
import { LessonObjectData, MediaState } from '../types/lessonEditor';
import { fetchTeacherSubmissionUrl, getCachedSubmissionUrl, isValidSubmissionUrl } from '../services/pocketbase';

interface UseLessonActionsProps {
  lessonId: string | null;
  isPublicCreator: boolean;
  submissionUrlTouched?: boolean;
  removeExistingAudio?: boolean;
  formState: any;
  jsonContent: string;
  media: MediaState;
  existingData?: any;
  onSave: (savedRecord?: any) => void;
  onPreview: (lesson: any) => void;
  onError: (error: string) => void;
}

const validateAudioUrl = (url: string): string | null => {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) {
    return 'Audio URL must start with http:// or https://';
  }
  try {
    new URL(trimmed);
    return null;
  } catch {
    return 'Please enter a valid audio URL.';
  }
};

export const useLessonActions = ({
  lessonId,
  isPublicCreator,
  submissionUrlTouched = false,
  removeExistingAudio = false,
  formState,
  jsonContent,
  media,
  existingData,
  onSave,
  onPreview,
  onError
}: UseLessonActionsProps) => {
  const createMutation = useCreateLesson();
  const updateMutation = useUpdateLesson();

  const handlePreview = useCallback(() => {
    try {
      clearPreviewStorage();

      const parsedResult = parseContentWithValidation(jsonContent, formState.title, formState.lessonType);
      if (!parsedResult.isValid) {
        onError(parsedResult.error || VALIDATION_MESSAGES.CANNOT_PREVIEW_INVALID);
        return;
      }

      if (!media.audioFile) {
        const audioUrlError = validateAudioUrl(formState.audioUrl || '');
        if (audioUrlError) {
          onError(audioUrlError);
          return;
        }
      }

      const lessonForPreview = buildLessonObject(
        formState,
        parsedResult.parsedContent,
        `preview-${lessonId || 'new'}-${Date.now()}`,
        existingData,
        {
          imagePreview: media.imagePreview,
          audioFile: media.audioFile,
          audioPreviewUrl: media.audioPreviewUrl,
          removeExistingAudio
        }
      );
      
      onPreview(lessonForPreview);
    } catch (e: any) {
      onError(e.message || VALIDATION_MESSAGES.CANNOT_PREVIEW_INVALID);
    }
  }, [jsonContent, formState, lessonId, existingData, media, removeExistingAudio, onPreview, onError]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isPublicCreator && formState.selectedTags.length === 0) {
      onError(VALIDATION_MESSAGES.MISSING_TAGS);
      return;
    }

    try {
      const parsedResult = parseContentWithValidation(jsonContent, formState.title, formState.lessonType);
      if (!parsedResult.isValid) {
        onError(parsedResult.error || VALIDATION_MESSAGES.INVALID_CONTENT_FORMAT);
        return;
      }

      if (!media.audioFile) {
        const audioUrlError = validateAudioUrl(formState.audioUrl || '');
        if (audioUrlError) {
          onError(audioUrlError);
          return;
        }
      }

      let effectiveFormState = formState;
      if (!isPublicCreator && !submissionUrlTouched && !isValidSubmissionUrl(formState.submissionUrl)) {
        const fallbackUrl = getCachedSubmissionUrl() || await fetchTeacherSubmissionUrl();
        if (fallbackUrl) {
          effectiveFormState = {
            ...formState,
            submissionUrl: fallbackUrl,
            metadata: formState.metadata ? { ...formState.metadata, submissionUrl: fallbackUrl } : formState.metadata
          };
        }
      }

      const lessonForCompile = buildLessonObject(
        effectiveFormState,
        parsedResult.parsedContent,
        undefined,
        existingData,
        {
          audioFile: media.audioFile,
          removeExistingAudio
        }
      );

      const htmlCompiled = formState.lessonType === 'custom-html'
        ? parsedResult.parsedContent
        : generateEmbedCode(lessonForCompile, lessonForCompile.html);
      if (!htmlCompiled) {
        onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
        return;
      }

      const clearExistingAudioFile = Boolean(
        lessonId &&
        existingData?.audioFile &&
        !media.audioFile &&
        (removeExistingAudio || Boolean((formState.audioUrl || '').trim()))
      );
      const clearExistingVideoUrl = Boolean(
        lessonId &&
        existingData?.videoUrl &&
        !(lessonForCompile.videoUrl || '').trim()
      );

      const formData = generateFormData(
        lessonForCompile,
        htmlCompiled,
        media.imageFile,
        media.audioFile,
        { clearExistingAudioFile, clearExistingVideoUrl }
      );

      const savedRecord = lessonId
        ? await updateMutation.mutateAsync({ id: lessonId, data: formData })
        : await createMutation.mutateAsync(formData);

      onSave(savedRecord);
    } catch (err: any) {
      onError(err.message || VALIDATION_MESSAGES.FAILED_TO_SAVE_LESSON);
    }
  }, [
    isPublicCreator,
    submissionUrlTouched,
    removeExistingAudio,
    formState,
    jsonContent,
    media,
    existingData,
    lessonId,
    createMutation,
    updateMutation,
    onSave,
    onError
  ]);

  const handleDownloadJSON = useCallback(() => {
    try {
      const parsedResult = parseContentWithValidation(jsonContent, formState.title, formState.lessonType);
      if (!parsedResult.isValid) {
        onError(parsedResult.error || VALIDATION_MESSAGES.FAILED_TO_GENERATE_JSON);
        return;
      }

      const lessonForDownload = buildLessonObject(
        formState,
        parsedResult.parsedContent,
        undefined,
        existingData
      );

      downloadLessonAsJSON(lessonForDownload);
    } catch (e: any) {
      onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_JSON);
    }
  }, [jsonContent, formState, existingData, onError]);

  const handleCopyEmbed = useCallback(() => {
    try {
      const parsedResult = parseContentWithValidation(jsonContent, formState.title, formState.lessonType);
      if (!parsedResult.isValid) {
        onError(parsedResult.error || VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
        return;
      }

      if (formState.lessonType === 'custom-html') {
        navigator.clipboard.writeText(parsedResult.parsedContent);
        alert("HTML copied to clipboard!");
        return;
      }

      if (!media.audioFile) {
        const audioUrlError = validateAudioUrl(formState.audioUrl || '');
        if (audioUrlError) {
          onError(audioUrlError);
          return;
        }
      }

      let effectiveFormState = formState;
      if (!isPublicCreator && !submissionUrlTouched && !isValidSubmissionUrl(formState.submissionUrl)) {
        const fallbackUrl = getCachedSubmissionUrl();
        if (fallbackUrl) {
          effectiveFormState = {
            ...formState,
            submissionUrl: fallbackUrl,
            metadata: formState.metadata ? { ...formState.metadata, submissionUrl: fallbackUrl } : formState.metadata
          };
        }
      }

      const lessonForEmbed = buildLessonObject(
        effectiveFormState,
        parsedResult.parsedContent,
        lessonId || undefined,
        existingData,
        {
          audioFile: media.audioFile,
          removeExistingAudio
        }
      );

      const embedCode = generateEmbedCode(lessonForEmbed, lessonForEmbed.html);
      if (embedCode) {
        navigator.clipboard.writeText(embedCode);
        alert("Embed code copied to clipboard!");
      } else {
        onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
      }
    } catch (e: any) {
      onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
    }
  }, [jsonContent, formState, isPublicCreator, submissionUrlTouched, removeExistingAudio, media, lessonId, existingData, onError]);

  const handleDownloadHTML = useCallback(() => {
    try {
      const parsedResult = parseContentWithValidation(jsonContent, formState.title, formState.lessonType);
      if (!parsedResult.isValid) {
        onError(parsedResult.error || VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
        return;
      }

      if (!media.audioFile) {
        const audioUrlError = validateAudioUrl(formState.audioUrl || '');
        if (audioUrlError) {
          onError(audioUrlError);
          return;
        }
      }

      let effectiveFormState = formState;
      if (!isPublicCreator && !submissionUrlTouched && !isValidSubmissionUrl(formState.submissionUrl)) {
        const fallbackUrl = getCachedSubmissionUrl();
        if (fallbackUrl) {
          effectiveFormState = {
            ...formState,
            submissionUrl: fallbackUrl,
            metadata: formState.metadata ? { ...formState.metadata, submissionUrl: fallbackUrl } : formState.metadata
          };
        }
      }

      const lessonForHTML = buildLessonObject(
        effectiveFormState,
        parsedResult.parsedContent,
        lessonId || undefined,
        existingData,
        {
          audioFile: media.audioFile,
          removeExistingAudio
        }
      );

      if (formState.lessonType === 'custom-html') {
        downloadLessonAsHTML(lessonForHTML, parsedResult.parsedContent);
        return;
      }

      const embedCode = generateEmbedCode(lessonForHTML, lessonForHTML.html);
      if (!embedCode) {
        onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
        return;
      }

      const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${formState.title || 'TeacherJake Worksheet'}</title>
    <style>
        body { margin: 0; padding: 0; background-color: #f9fafb; font-family: sans-serif; }
    </style>
</head>
<body>
    <div style="max-w: 1000px; margin: 0 auto; padding: 20px;">
        ${embedCode}
    </div>
</body>
</html>`;

      downloadLessonAsHTML(lessonForHTML, htmlContent);
    } catch (e: any) {
      onError(VALIDATION_MESSAGES.FAILED_TO_GENERATE_EMBED);
    }
  }, [jsonContent, formState, isPublicCreator, submissionUrlTouched, lessonId, existingData, onError]);

  const handlePasteFromClipboard = useCallback(async (onContentChange: (content: string) => void): Promise<string | null> => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onContentChange(text);
        return text;
      }
      return null;
    } catch (err) {
      onError(VALIDATION_MESSAGES.CLIPBOARD_PERMISSION_DENIED);
      return null;
    }
  }, [onError]);

  const getGeminiUrlForLessonType = useCallback((lessonType: string) => {
    return getGeminiUrl(lessonType);
  }, []);

  return {
    handlePreview,
    handleSubmit,
    handleDownloadJSON,
    handleCopyEmbed,
    handleDownloadHTML,
    handlePasteFromClipboard,
    getGeminiUrlForLessonType,
    isLoading: createMutation.isPending || updateMutation.isPending
  };
};