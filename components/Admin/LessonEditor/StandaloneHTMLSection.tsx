import React, { useRef } from 'react';
import { FileCode2, ClipboardPaste, Upload, AlertCircle, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Button } from '../../UI/Button';
import { DetectedContent } from '../../../utils/contentFormat';
import { getFormatLabel, getFormatBadgeStyle, getFormatTooltip, getFormatDetail } from '../../../utils/contentValidation';
import { TEXTAREA_HEIGHT } from '../../../config/lessonEditor';

interface StandaloneHTMLSectionProps {
  htmlContent: string;
  liveDetection: DetectedContent;
  isContentValid: boolean;
  validationMessage: { ok: boolean; text: string } | null;
  error: string | null;
  onContentChange: (content: string) => void;
  onPasteFromClipboard: () => void;
  onUploadFile: (file: File) => void;
}

export const StandaloneHTMLSection: React.FC<StandaloneHTMLSectionProps> = ({
  htmlContent,
  liveDetection,
  isContentValid,
  validationMessage,
  error,
  onContentChange,
  onPasteFromClipboard,
  onUploadFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const format = liveDetection.format;
  const badgeStyle = getFormatBadgeStyle(format);
  const tooltip = getFormatTooltip(liveDetection);
  const detail = getFormatDetail(liveDetection);
  const isFragment =
    liveDetection.format === 'standalone-html' && !liveDetection.value.isFullDocument;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="mb-10">
      <div className="flex flex-wrap items-center justify-between mb-3 ml-1 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-black text-gray-700 uppercase tracking-wider flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-purple-600" /> Standalone HTML Page
          </label>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${badgeStyle}`}
            title={tooltip}
          >
            {getFormatLabel(format)}{detail}
          </span>
          {isFragment && (
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-200 inline-flex items-center gap-1"
              title="No <!DOCTYPE html> or <html> wrapper detected; browsers will still render this fragment."
            >
              <AlertTriangle className="w-3 h-3" /> HTML Fragment
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,text/html"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="text-[10px] font-bold flex items-center gap-1.5 border-purple-200 text-purple-700 hover:bg-purple-50"
          >
            <Upload className="w-4 h-4" /> Upload .html
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPasteFromClipboard}
            className="text-[10px] font-bold flex items-center gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <ClipboardPaste className="w-4 h-4" /> Paste HTML
          </Button>
        </div>
      </div>

      <textarea
        value={htmlContent}
        onChange={(e) => onContentChange(e.target.value)}
        required
        aria-invalid={!isContentValid}
        placeholder="<!DOCTYPE html>&#10;<html lang=&quot;en&quot;>&#10;  <head>...</head>&#10;  <body>...</body>&#10;</html>"
        className={`w-full ${TEXTAREA_HEIGHT} p-6 bg-gray-900 text-green-400 font-mono text-sm leading-relaxed rounded-2xl focus:ring-2 outline-none border-2 shadow-inner ${
          isContentValid
            ? 'border-transparent focus:ring-purple-500'
            : 'border-red-500/70 focus:ring-red-500'
        }`}
        spellCheck={false}
      />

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
          <p className="text-sm font-bold">
            {liveDetection.format === 'invalid' ? liveDetection.error : 'Invalid HTML content.'}
          </p>
        </div>
      )}

      {error && (
        <div className="my-2 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="text-sm font-bold">{error}</p>
        </div>
      )}
    </div>
  );
};
