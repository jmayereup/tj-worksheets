import { useState, useEffect, useMemo } from 'react';
import { parseContentWithValidation, syncSEOFromContent, syncTitleFromContent } from '../utils/lessonEditorHelpers';
import { ParsedContentResult } from '../types/lessonEditor';
import { parseContent, parseStandaloneHtml, DetectedContent } from '../utils/contentFormat';

export const useContentParsing = (
  jsonContent: string,
  title: string,
  seo: string,
  lessonType?: string
) => {
  const [parsedResult, setParsedResult] = useState<ParsedContentResult>(() =>
    parseContentWithValidation(jsonContent, title, lessonType)
  );

  const liveDetection = useMemo<DetectedContent>(() => {
    if (lessonType === 'custom-html') {
      return parseStandaloneHtml(jsonContent);
    }
    if (!jsonContent.trim()) return { format: 'invalid', error: 'Empty content' };
    return parseContent(jsonContent);
  }, [jsonContent, lessonType]);

  const isContentValid = liveDetection.format !== 'invalid';
  const isJsonContent = liveDetection.format === 'json';

  useEffect(() => {
    setParsedResult(parseContentWithValidation(jsonContent, title, lessonType));
  }, [jsonContent, title, lessonType]);

  const autoSEO = useMemo(() => {
    return syncSEOFromContent(jsonContent, seo, lessonType);
  }, [jsonContent, seo, lessonType]);

  const autoTitle = useMemo(() => {
    return syncTitleFromContent(jsonContent, lessonType);
  }, [jsonContent, lessonType]);

  return {
    parsedResult,
    liveDetection,
    isContentValid,
    isJsonContent,
    autoSEO,
    autoTitle
  };
};