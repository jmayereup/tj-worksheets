import pronunciationPlaceholder from '../assets/pronunciation-placeholder.jpg';
import wordBlasterPlaceholder from '../assets/word-blaster-placeholder.png';
import grammarHeartsPlaceholder from '../assets/grammar-hearts-placeholder.jpg';
import speedReviewPlaceholder from '../assets/speed-review-placeholder.jpg';
import infoGapPlaceholder from '../assets/info-gap-placeholder.jpg';

export interface DefaultLessonPlaceholder {
  src: string;
  label: string;
}

const DEFAULT_LESSON_PLACEHOLDERS: Record<string, DefaultLessonPlaceholder> = {
  'pronunciation': {
    src: pronunciationPlaceholder,
    label: 'Pronunciation',
  },
  'word-blaster': {
    src: wordBlasterPlaceholder,
    label: 'Word Blaster',
  },
  'grammar-hearts': {
    src: grammarHeartsPlaceholder,
    label: 'Grammar Hearts',
  },
  'speed-review': {
    src: speedReviewPlaceholder,
    label: 'Speed Review',
  },
  'information-gap': {
    src: infoGapPlaceholder,
    label: 'Information Gap',
  },
  'info-gap': {
    src: infoGapPlaceholder,
    label: 'Information Gap',
  },
};

export const getDefaultLessonPlaceholder = (
  lessonType?: string | null
): DefaultLessonPlaceholder | null => {
  if (!lessonType) return null;
  return DEFAULT_LESSON_PLACEHOLDERS[lessonType.toLowerCase()] || null;
};
