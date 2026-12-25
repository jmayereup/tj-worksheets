import { useState, useEffect, useRef } from 'react';
import { LessonFormState, LessonFormActions, MediaState, MetadataState, UIState } from '../types/lessonEditor';
import { fetchTeacherSubmissionUrl, getCachedSubmissionUrl, isValidSubmissionUrl } from '../services/pocketbase';

const initialMediaState: MediaState = {
  imageFile: null,
  audioFile: null,
  audioPreviewUrl: null,
  imagePreview: null
};

const isTestLessonType = (type: string) => ['tj-test', 'test', 'quiz-element'].includes(type);

const initialMetadataState: MetadataState = {
  seo: '',
  html: '',
  teacherCode: '',
  startCode: '',
  passThreshold: '75%',
  submissionUrl: '',
  customConfig: {},
  testMode: false
};

const initialUIState: UIState = {
  showVisualEditor: false,
  validationMessage: null,
  error: null
};

export const useLessonFormState = (
  lesson: any, 
  lessonId: string | null, 
  initialData?: any,
  isPublicCreator: boolean = false
) => {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('');
  const [level, setLevel] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [isVideoLesson, setIsVideoLesson] = useState(false);
  const [notForBlog, setNotForBlog] = useState(false);
  const [lessonType, setLessonTypeState] = useState('');
  
  const [media, setMediaState] = useState<MediaState>(initialMediaState);
  const [metadata, setMetadataState] = useState<MetadataState>(initialMetadataState);
  const [ui, setUIState] = useState<UIState>(initialUIState);
  const submissionUrlTouchedRef = useRef(false);
  const [submissionUrlTouched, setSubmissionUrlTouched] = useState(false);

  const setMedia = (updates: Partial<MediaState>) => {
    setMediaState(prev => ({ ...prev, ...updates }));
  };

  const setMetadata = (updates: Partial<MetadataState>) => {
    if ('submissionUrl' in updates) {
      submissionUrlTouchedRef.current = true;
      setSubmissionUrlTouched(true);
    }
    setMetadataState(prev => ({ ...prev, ...updates }));
  };

  const setUI = (updates: Partial<UIState>) => {
    setUIState(prev => ({ ...prev, ...updates }));
  };

  const setLessonType = (newType: string) => {
    setLessonTypeState(newType);
    if (newType === 'custom-html') {
      setNotForBlog(true);
      setLanguage(prev => prev || 'English');
      setSelectedTags(prev => (prev.length ? prev : ['general']));
    }
    if (isTestLessonType(newType)) {
      setMetadataState(prev => ({
        ...prev,
        startCode: prev.startCode || '6767',
        teacherCode: (!prev.teacherCode || prev.teacherCode === '6767') ? '7676' : prev.teacherCode,
        passThreshold: prev.passThreshold || '75%'
      }));
    } else {
      setMetadataState(prev => ({
        ...prev,
        teacherCode: prev.teacherCode === '7676' ? '6767' : prev.teacherCode
      }));
    }
  };

  useEffect(() => {
    if (lesson) {
      submissionUrlTouchedRef.current = false;
      setSubmissionUrlTouched(false);
      const type = lesson.lessonType || 'worksheet';
      const isTest = isTestLessonType(type);
      const existingSubUrl = (lesson.submissionUrl || lesson.customConfig?.submissionUrl || '').trim();
      const defaultSubUrl = !isPublicCreator && !isValidSubmissionUrl(existingSubUrl)
        ? (getCachedSubmissionUrl() || '')
        : existingSubUrl;

      setTitle(lesson.title || '');
      setLanguage(lesson.language);
      setLevel(lesson.level);
      setSelectedTags(lesson.tags || []);
      setVideoUrl(lesson.videoUrl || '');
      setAudioUrl(typeof lesson.customConfig?.audioUrl === 'string' ? lesson.customConfig.audioUrl : '');
      setIsVideoLesson(lesson.isVideoLesson || false);
      setNotForBlog(lesson.notForBlog || false);
      setLessonTypeState(type);
      
      setMetadataState({
        seo: lesson.seo || '',
        html: lesson.html || '',
        teacherCode: lesson.teacherCode || (isTest ? '7676' : '6767'),
        startCode: lesson.startCode || lesson.customConfig?.startCode || (isTest ? '6767' : ''),
        passThreshold: lesson.passThreshold || lesson.customConfig?.passThreshold || (isTest ? '75%' : ''),
        submissionUrl: defaultSubUrl,
        customConfig: lesson.customConfig || {},
        testMode: (lesson.customConfig?.testMode) || false
      });
      
      setMedia({
        imagePreview: lesson.imageUrl || null,
        imageFile: null,
        audioFile: null,
        audioPreviewUrl: null
      });
    }
  }, [lesson, isPublicCreator]);

  useEffect(() => {
    if (!lessonId) {
      submissionUrlTouchedRef.current = false;
      setSubmissionUrlTouched(false);
      if (initialData) {
        try {
          const type = initialData.lessonType || '';
          const isTest = isTestLessonType(type);
          const initSubUrl = (initialData.submissionUrl || initialData.customConfig?.submissionUrl || '').trim();
          const defaultSubUrl = !isPublicCreator && !isValidSubmissionUrl(initSubUrl)
            ? (getCachedSubmissionUrl() || '')
            : initSubUrl;

          setTitle(initialData.title || '');
          setLessonTypeState(type);
          setNotForBlog(initialData.notForBlog || false);
          
          setMetadataState({
            seo: initialData.seo || '',
            html: initialData.html || '',
            teacherCode: initialData.teacherCode || (isTest ? '7676' : '6767'),
            startCode: initialData.startCode || initialData.customConfig?.startCode || (isTest ? '6767' : ''),
            passThreshold: initialData.passThreshold || initialData.customConfig?.passThreshold || (isTest ? '75%' : ''),
            submissionUrl: defaultSubUrl,
            customConfig: initialData.customConfig || {},
            testMode: (initialData.customConfig?.testMode) || false
          });
          
          setSelectedTags([]);
          setVideoUrl('');
          setAudioUrl(typeof initialData.customConfig?.audioUrl === 'string' ? initialData.customConfig.audioUrl : '');
          setIsVideoLesson(false);
          setMedia(initialMediaState);
        } catch (e) {
          console.error("Failed to parse init data in useLessonFormState", e);
        }
      } else {
        const defaultSubUrl = !isPublicCreator ? (getCachedSubmissionUrl() || '') : '';
        setTitle('');
        setLessonTypeState('');
        setLanguage('');
        setLevel('');
        setSelectedTags([]);
        setVideoUrl('');
        setAudioUrl('');
        setIsVideoLesson(false);
        setNotForBlog(false);
        setMetadataState({
          ...initialMetadataState,
          submissionUrl: defaultSubUrl
        });
        setMedia(initialMediaState);
      }
    }
  }, [lessonId, initialData, isPublicCreator]);

  // For Admin (new worksheets or existing worksheets without a GAS URL), auto-populate the teacher's default GAS URL.
  // For Create tab (isPublicCreator=true), this is skipped so submissionUrl starts empty.
  useEffect(() => {
    if (!isPublicCreator) {
      let cancelled = false;
      fetchTeacherSubmissionUrl().then(url => {
        if (!cancelled && url && !submissionUrlTouchedRef.current) {
          setMetadataState(prev => {
            if (!isValidSubmissionUrl(prev.submissionUrl)) {
              return { ...prev, submissionUrl: url };
            }
            return prev;
          });
        }
      });
      return () => { cancelled = true; };
    }
  }, [isPublicCreator, lessonId, lesson?.id, initialData]);

  const resetForm = () => {
    submissionUrlTouchedRef.current = false;
    setSubmissionUrlTouched(false);
    setTitle('');
    setLanguage('');
    setLevel('');
    setSelectedTags([]);
    setVideoUrl('');
    setAudioUrl('');
    setIsVideoLesson(false);
    setNotForBlog(false);
    setLessonTypeState('');
    setMetadataState({
      ...initialMetadataState,
      submissionUrl: !isPublicCreator ? (getCachedSubmissionUrl() || '') : ''
    });
    setMedia(initialMediaState);
    setUI(initialUIState);
  };

  const formState: LessonFormState = {
    title,
    language,
    level,
    selectedTags,
    videoUrl,
    audioUrl,
    isVideoLesson,
    notForBlog,
    lessonType,
    media,
    metadata,
    ui
  };

  const actions: LessonFormActions = {
    setTitle,
    setLanguage,
    setLevel,
    setSelectedTags,
    setVideoUrl,
    setAudioUrl,
    setIsVideoLesson,
    setNotForBlog,
    setLessonType,
    setMedia,
    setMetadata,
    setUI
  };

  return {
    formState,
    actions,
    resetForm,
    submissionUrlTouched
  };
};