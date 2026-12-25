import React from 'react';
import { Video, ImageIcon, Music, ClipboardPaste, Info, EyeOff, Send, Link, X, Mic } from 'lucide-react';
import { Button } from '../../UI/Button';
import { MediaState } from '../../../types/lessonEditor';
import { getDefaultLessonPlaceholder } from '../../../utils/lessonPlaceholders';

interface MediaSectionProps {
  videoUrl: string;
  audioUrl: string;
  teacherCode: string;
  startCode?: string;
  passThreshold?: string;
  submissionUrl?: string;
  lessonType: string;
  testMode: boolean;
  isVideoLesson: boolean;
  notForBlog?: boolean;
  isPublicCreator: boolean;
  media: MediaState;
  existingImageUrl?: string;
  existingAudioFile?: string;
  existingAudioFileUrl?: string;
  removeExistingAudio?: boolean;
  onVideoUrlChange: (url: string) => void;
  onAudioUrlChange: (url: string) => void;
  onTeacherCodeChange: (code: string) => void;
  onStartCodeChange?: (code: string) => void;
  onPassThresholdChange?: (threshold: string) => void;
  onSubmissionUrlChange?: (url: string) => void;
  onTestModeChange: (enabled: boolean) => void;
  onIsVideoLessonChange: (isVideo: boolean) => void;
  onNotForBlogChange?: (notForBlog: boolean) => void;
  onImageFileChange: (file: File | null) => void;
  onAudioFileChange: (file: File | null) => void;
  onPasteImageFromClipboard: () => void;
  onRemoveNewAudio: () => void;
  onRemoveExistingAudio?: () => void;
  onOpenTTSStudio?: () => void;
}

export const MediaSection: React.FC<MediaSectionProps> = ({
  videoUrl,
  audioUrl,
  teacherCode,
  startCode = '',
  passThreshold = '75%',
  submissionUrl = '',
  lessonType,
  testMode,
  isVideoLesson,
  notForBlog = false,
  isPublicCreator,
  media,
  existingImageUrl,
  existingAudioFile,
  existingAudioFileUrl,
  removeExistingAudio = false,
  onVideoUrlChange,
  onAudioUrlChange,
  onTeacherCodeChange,
  onStartCodeChange,
  onPassThresholdChange,
  onSubmissionUrlChange,
  onTestModeChange,
  onIsVideoLessonChange,
  onNotForBlogChange,
  onImageFileChange,
  onAudioFileChange,
  onPasteImageFromClipboard,
  onRemoveNewAudio,
  onRemoveExistingAudio,
  onOpenTTSStudio
}) => {
  const isTest = ['quiz-element', 'tj-test', 'test'].includes(lessonType);
  const isCustomHtml = lessonType === 'custom-html';
  const defaultPlaceholder = getDefaultLessonPlaceholder(lessonType);
  const customImagePreview = media.imagePreview || existingImageUrl || null;
  const displayedImageSrc = customImagePreview || defaultPlaceholder?.src || null;
  const isShowingDefaultPlaceholder = !customImagePreview && Boolean(defaultPlaceholder);

  return (
    <div className="space-y-6">
      {!isCustomHtml && (
        <>
          <div>
            <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">YouTube URL</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Video className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => onVideoUrlChange(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
          </div>

          {isTest ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">Start Code</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <span className="text-gray-400 font-bold text-sm">#</span>
                    </div>
                    <input
                      type="text"
                      value={startCode}
                      onChange={(e) => onStartCodeChange && onStartCodeChange(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                      placeholder="6767 (Default)"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">Teacher Code</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <span className="text-gray-400 font-bold text-sm">#</span>
                    </div>
                    <input
                      type="text"
                      value={teacherCode}
                      onChange={(e) => onTeacherCodeChange(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                      placeholder="7676 (Default)"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">
                    {lessonType === 'quiz-element' ? 'Quiz Settings (Legacy)' : 'Test Settings'}
                  </label>
                  <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl min-h-[50px]">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-gray-800">Test Mode</span>
                      <span className="text-xs text-gray-400">
                        {lessonType === 'quiz-element' ? 'Lock quiz behind Start Code' : 'Lock test behind Start / Teacher Code'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={testMode} 
                        onChange={(e) => onTestModeChange(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">Pass Threshold</label>
                  <select
                    value={passThreshold || '75%'}
                    onChange={(e) => onPassThresholdChange && onPassThresholdChange(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none text-sm font-bold text-gray-800"
                  >
                    <option value="0%">Disabled (0% - No minimum)</option>
                    <option value="50%">50%</option>
                    <option value="60%">60%</option>
                    <option value="70%">70%</option>
                    <option value="75%">75% (Default)</option>
                    <option value="80%">80%</option>
                    <option value="85%">85%</option>
                    <option value="90%">90%</option>
                    <option value="100%">100%</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">Teacher Code</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <span className="text-gray-400 font-bold text-sm">#</span>
                </div>
                <input
                  type="text"
                  value={teacherCode}
                  onChange={(e) => onTeacherCodeChange(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                  placeholder="6767 (Default)"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">
              Submission URL (Google Apps Script)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Send className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="url"
                value={submissionUrl}
                onChange={(e) => onSubmissionUrlChange && onSubmissionUrlChange(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none text-sm font-mono"
                placeholder="https://script.google.com/macros/s/.../exec"
              />
            </div>
            <p className="text-xs text-gray-400 mt-1 ml-1 font-medium">
              {isPublicCreator 
                ? 'Optional: Enter your Google Apps Script Web App URL to receive score submissions.' 
                : 'Scores and responses will be submitted to this Google Apps Script Web App URL.'}
            </p>
          </div>
        </>
      )}

      {!isPublicCreator && (
        <>
          <div>
            <label className="block text-sm font-black text-gray-700 mb-2 ml-1 uppercase tracking-wider">Worksheet Image</label>
            <div className="flex flex-col gap-3">
              {displayedImageSrc && (
                <div className="relative w-full aspect-video rounded-xl bg-gray-100 overflow-hidden border border-gray-200">
                  <img
                    src={displayedImageSrc}
                    alt={isShowingDefaultPlaceholder ? `Default ${defaultPlaceholder!.label} placeholder` : 'Preview'}
                    className="w-full h-full object-contain"
                  />
                  {isShowingDefaultPlaceholder && (
                    <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
                      Default Image
                    </span>
                  )}
                  {media.imageFile && (
                    <button
                      type="button"
                      onClick={() => onImageFileChange(null)}
                      className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/85 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
              {isShowingDefaultPlaceholder && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-3 py-2 text-xs font-medium flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>
                    This default image is used automatically on the blog for <strong>{defaultPlaceholder!.label}</strong> lessons. No need to upload unless you want a custom image.
                  </span>
                </div>
              )}
              <div className="relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => onImageFileChange(e.target.files?.[0] || null)}
                  className="hidden"
                  id="image-upload"
                />
                <div className="flex gap-2">
                  <label
                    htmlFor="image-upload"
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white border-2 border-dashed border-gray-300 rounded-xl hover:border-green-500 hover:bg-green-50 cursor-pointer transition-all text-gray-600 font-bold text-sm"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span className="truncate">
                      {media.imageFile
                        ? media.imageFile.name
                        : existingImageUrl
                          ? 'Replace Image (JPG/PNG)'
                          : isShowingDefaultPlaceholder
                            ? 'Upload Custom Image (Optional)'
                            : 'Upload Image (JPG/PNG)'}
                    </span>
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={onPasteImageFromClipboard}
                    className="px-4 py-3 h-auto"
                    title="Paste image from clipboard"
                  >
                    <ClipboardPaste className="w-5 h-5 shrink-0" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {!isCustomHtml && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-black text-gray-700 ml-1 uppercase tracking-wider">
                  Audio (MP3 File or URL)
                </label>
                {onOpenTTSStudio && (
                  <button
                    type="button"
                    onClick={onOpenTTSStudio}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" /> TTS Studio
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Link className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="url"
                    value={audioUrl}
                    onChange={(e) => onAudioUrlChange(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none text-sm"
                    placeholder="https://files.teacherjake.com/.../audio.mp3"
                  />
                  {audioUrl && (
                    <button
                      type="button"
                      onClick={() => onAudioUrlChange('')}
                      aria-label="Clear audio URL"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {media.audioFile && (
                  <div className="flex flex-col gap-2 p-3 bg-blue-50/50 rounded-xl border border-blue-200">
                    <div className="flex items-center gap-2 text-sm text-blue-700 font-medium">
                      <Music className="w-4 h-4 text-blue-500 shrink-0" />
                      <span className="font-bold text-blue-800 shrink-0">New:</span>
                      <span className="truncate" title={media.audioFile.name}>{media.audioFile.name}</span>
                      <button 
                        type="button" 
                        onClick={onRemoveNewAudio}
                        className="ml-auto text-xs text-red-500 hover:text-red-700 font-bold"
                      >
                        Remove
                      </button>
                    </div>
                    {media.audioPreviewUrl && (
                      <audio 
                        src={media.audioPreviewUrl} 
                        controls 
                        className="w-full h-8 text-xs" 
                      />
                    )}
                  </div>
                )}

                {!media.audioFile && audioUrl.trim() && (
                  <div className="flex flex-col gap-2 p-3 bg-purple-50/50 rounded-xl border border-purple-200">
                    <div className="flex items-center gap-2 text-sm text-purple-700 font-medium">
                      <Link className="w-4 h-4 text-purple-500 shrink-0" />
                      <span className="font-bold text-purple-800 shrink-0">Audio URL:</span>
                      <span className="truncate font-mono text-xs" title={audioUrl.trim()}>{audioUrl.trim()}</span>
                      <button
                        type="button"
                        onClick={() => onAudioUrlChange('')}
                        className="ml-auto text-xs text-red-500 hover:text-red-700 font-bold shrink-0"
                      >
                        Clear
                      </button>
                    </div>
                    <audio
                      key={audioUrl.trim()}
                      src={audioUrl.trim()}
                      controls
                      className="w-full h-8 text-xs"
                    />
                  </div>
                )}

                {!media.audioFile && !audioUrl.trim() && existingAudioFile && !removeExistingAudio && (
                  <div className="flex flex-col gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200">
                    <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                      <Music className="w-4 h-4 text-blue-500 shrink-0" />
                      <span className="font-bold text-gray-800 shrink-0">Current:</span>
                      <span className="truncate" title={existingAudioFile}>{existingAudioFile}</span>
                      {onRemoveExistingAudio && (
                        <button
                          type="button"
                          onClick={onRemoveExistingAudio}
                          className="ml-auto text-xs text-red-500 hover:text-red-700 font-bold shrink-0"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {existingAudioFileUrl && (
                      <audio 
                        src={existingAudioFileUrl} 
                        controls 
                        className="w-full h-8 text-xs" 
                      />
                    )}
                  </div>
                )}

                <div className="relative">
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp3"
                    onChange={(e) => onAudioFileChange(e.target.files?.[0] || null)}
                    className="hidden"
                    id="audio-upload"
                  />
                  <label
                    htmlFor="audio-upload"
                    className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-white border-2 border-dashed border-gray-300 rounded-xl hover:border-blue-500 hover:bg-blue-50 cursor-pointer transition-all text-gray-600 font-bold text-sm"
                  >
                    <Music className="w-4 h-4" />
                    {media.audioFile ? 'Change New Audio' : ((existingAudioFile && !removeExistingAudio) || audioUrl.trim() ? 'Replace Audio (MP3)' : 'Upload Audio (MP3)')}
                  </label>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className={`grid grid-cols-1 ${!isPublicCreator && !isCustomHtml ? 'sm:grid-cols-2' : ''} gap-4`}>
        {!isCustomHtml && (
          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="flex items-center h-5">
              <input
                type="checkbox"
                id="isVideoLesson"
                checked={isVideoLesson}
                onChange={(e) => onIsVideoLessonChange(e.target.checked)}
                className="w-5 h-5 text-green-600 border-gray-300 rounded focus:ring-green-500 cursor-pointer"
              />
            </div>
            <label htmlFor="isVideoLesson" className="text-sm font-bold text-gray-700 cursor-pointer flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500" /> Mark as Video Lesson
            </label>
          </div>
        )}

        {!isPublicCreator && (
          <div className="flex flex-col gap-1 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="flex items-center h-5">
                <input
                  type="checkbox"
                  id="notForBlog"
                  checked={notForBlog}
                  onChange={(e) => onNotForBlogChange && onNotForBlogChange(e.target.checked)}
                  className="w-5 h-5 text-amber-600 border-gray-300 rounded focus:ring-amber-500 cursor-pointer"
                />
              </div>
              <label
                htmlFor="notForBlog"
                className="text-sm font-bold text-gray-700 flex items-center gap-2 cursor-pointer"
              >
                <EyeOff className="w-4 h-4 text-amber-500" /> Exclude from Blog
              </label>
            </div>
            {isCustomHtml && (
              <p className="text-xs text-amber-700 ml-8 font-medium">
                Excluded from the blog by default. Uncheck to publish on teacherjake.com.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};