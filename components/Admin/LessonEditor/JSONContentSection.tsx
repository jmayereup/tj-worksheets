import React from 'react';
import { FileJson, ShieldCheck, ClipboardPaste, Layout, Info, AlertCircle, Mic } from 'lucide-react';
import { Button } from '../../UI/Button';
import { Modal } from '../../UI/Modal';
import { JSONKeyValueEditor } from '../JSONKeyValueEditor';
import { ActivityAudioGenModal } from '../ActivityAudioGenModal';
import { DetectedContent } from '../../../utils/contentFormat';
import { getFormatLabel, getFormatBadgeStyle, getFormatTooltip, getFormatDetail } from '../../../utils/contentValidation';
import { extractLessonAudioItems } from '../../../utils/ttsAudioMap';
import { TEXTAREA_HEIGHT, getGeminiUrl } from '../../../config/lessonEditor';

interface JSONContentSectionProps {
  jsonContent: string;
  lessonType: string;
  language?: string;
  title?: string;
  isPublicCreator?: boolean;
  liveDetection: DetectedContent;
  isContentValid: boolean;
  isJsonContent: boolean;
  showVisualEditor: boolean;
  validationMessage: { ok: boolean; text: string } | null;
  error: string | null;
  onContentChange: (content: string) => void;
  onVisualEditorToggle: () => void;
  onVisualEditorApply: (data: any) => void;
  onPasteFromClipboard: () => void;
  onCheckFormat: () => void;
}

export const JSONContentSection: React.FC<JSONContentSectionProps> = ({
  jsonContent,
  lessonType,
  language = 'English',
  title = 'Lesson',
  isPublicCreator = false,
  liveDetection,
  isContentValid,
  isJsonContent,
  showVisualEditor,
  validationMessage,
  error,
  onContentChange,
  onVisualEditorToggle,
  onVisualEditorApply,
  onPasteFromClipboard,
  onCheckFormat
}) => {
  const [showLessonTypeModal, setShowLessonTypeModal] = React.useState(false);
  const [showAudioModal, setShowAudioModal] = React.useState(false);
  const [audioNotice, setAudioNotice] = React.useState<string | null>(null);

  const audioExtraction = React.useMemo(
    () => extractLessonAudioItems(jsonContent, lessonType, language),
    [jsonContent, lessonType, language],
  );

  const format = liveDetection.format;
  const badgeStyle = getFormatBadgeStyle(format);
  const tooltip = getFormatTooltip(liveDetection);
  const detail = getFormatDetail(liveDetection);

  return (
    <div className="mb-10">
      <div className="flex flex-wrap items-center justify-between mb-3 ml-1 gap-2">
        <div className="flex items-center gap-3">
          <label className="text-sm font-black text-gray-700 uppercase tracking-wider flex items-center gap-2">
            <FileJson className="w-4 h-4" /> Worksheet JSON Content
          </label>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${badgeStyle}`}
            title={tooltip}
          >
            {getFormatLabel(format)}{detail}
          </span>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCheckFormat}
            disabled={!jsonContent.trim()}
            className="text-[10px] font-bold flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" /> Check Format
          </Button>
          
          {!isPublicCreator && audioExtraction.supported && audioExtraction.totalCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAudioModal(true)}
              className={`text-[10px] font-bold flex items-center gap-1.5 ${
                audioExtraction.existingCount === audioExtraction.totalCount
                  ? 'border-green-300 bg-green-50 text-green-700 hover:bg-green-100'
                  : 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100'
              }`}
              title="Generate pre-recorded MP3 audio for pronunciation and worksheet activities via tj-gen"
            >
              <Mic className="w-4 h-4" /> Activity MP3s ({audioExtraction.existingCount}/{audioExtraction.totalCount})
            </Button>
          )}

          {isJsonContent && lessonType !== 'quiz-element' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onVisualEditorToggle}
              className="text-[10px] font-bold flex items-center gap-1.5"
            >
              <Layout className="w-4 h-4" /> Visual Editor
            </Button>
          )}
          
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPasteFromClipboard}
            className="text-[10px] font-bold flex items-center gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <ClipboardPaste className="w-4 h-4" /> Paste
          </Button>
          
          {lessonType ? (
            <a
              href={getGeminiUrl(lessonType)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md border border-blue-100 transition-colors"
            >
              <Info className="w-4 h-4" /> Get JSON from Gemini
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowLessonTypeModal(true)}
              className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md border border-blue-100 transition-colors cursor-pointer"
            >
              <Info className="w-4 h-4" /> Get JSON from Gemini
            </button>
          )}
        </div>
      </div>

      <textarea
        value={jsonContent}
        onChange={(e) => {
          onContentChange(e.target.value);
        }}
        required
        aria-invalid={!isContentValid}
        className={`w-full ${TEXTAREA_HEIGHT} p-6 bg-gray-900 text-green-400 font-mono text-sm leading-relaxed rounded-2xl focus:ring-2 outline-none border-2 shadow-inner ${
          isContentValid
            ? 'border-transparent focus:ring-green-500'
            : 'border-red-500/70 focus:ring-red-500'
        }`}
        spellCheck={false}
      />

      {audioNotice && (
        <div className="my-2 p-3 bg-purple-50 border border-purple-200 rounded-xl flex items-start gap-2.5 text-purple-800">
          <Mic className="w-4 h-4 shrink-0 mt-0.5 text-purple-600" />
          <p className="text-xs font-bold">{audioNotice}</p>
        </div>
      )}

      {validationMessage && (
        <div
          className={`my-2 p-4 border rounded-xl flex items-start gap-3 ${
            validationMessage.ok
              ? 'bg-green-50 border-green-200 text-green-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {validationMessage.ok
            ? <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <p className="text-sm font-bold">{validationMessage.text}</p>
        </div>
      )}

      {!isContentValid && !validationMessage && (
        <div className="my-2 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-sm font-bold">{liveDetection.format === 'invalid' ? liveDetection.error : 'Invalid content.'}</p>
        </div>
      )}

      {error && (
        <div className="my-2 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-sm font-bold">{error}</p>
        </div>
      )}

      <Modal
        isOpen={showVisualEditor}
        onClose={onVisualEditorToggle}
        title="Worksheet Content Editor"
      >
        {liveDetection.format !== 'json' ? (
          <div className="p-12 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">Visual Editor is JSON-only</h3>
            <p className="text-gray-500 max-w-sm mx-auto">
              The visual editor works on JSON content. Switch your content to a JSON object
              (starts with <code className="bg-gray-100 px-1 rounded">&#123;</code> or <code className="bg-gray-100 px-1 rounded">[</code>)
              to use it.
            </p>
            <Button variant="outline" onClick={onVisualEditorToggle} className="mt-8">
              Go Back
            </Button>
          </div>
        ) : (
          <JSONKeyValueEditor
            initialData={liveDetection.value}
            onApply={onVisualEditorApply}
            onCancel={onVisualEditorToggle}
          />
        )}
      </Modal>

      <Modal
        isOpen={showLessonTypeModal}
        onClose={() => setShowLessonTypeModal(false)}
        title="Select a Lesson Type First"
        maxWidth="max-w-md"
      >
        <div className="p-6 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
            <Info className="w-6 h-6" />
          </div>
          <p className="text-gray-600 text-sm leading-relaxed mb-6">
            Please select a <strong>Lesson Type</strong> first so we can open the right Gemini generator link for your worksheet.
          </p>
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowLessonTypeModal(false)}
            className="w-full"
          >
            Got it
          </Button>
        </div>
      </Modal>
      <ActivityAudioGenModal
        isOpen={showAudioModal}
        onClose={() => setShowAudioModal(false)}
        title={title || 'Lesson'}
        language={language}
        lessonType={lessonType}
        jsonContent={jsonContent}
        onApplyContent={(updatedContent, summaryMsg) => {
          onContentChange(updatedContent);
          setAudioNotice(summaryMsg);
        }}
      />
    </div>
  );
};