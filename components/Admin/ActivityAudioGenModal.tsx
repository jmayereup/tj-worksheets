import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Volume2, Loader2, CheckCircle2, AlertTriangle, Trash2, Sparkles } from 'lucide-react';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import {
  FALLBACK_MODELS,
  TTSModelMetadata,
  fetchTTSModels,
  previewTTSVoice,
  generateBatchTTSAudio,
  estimateBatchTTSCost,
} from '../../services/tts';
import {
  extractLessonAudioItems,
  applyAudioMapToContent,
  getDefaultTtsConfigForLanguage,
} from '../../utils/ttsAudioMap';

const CHUNK_SIZE = 100;

interface ActivityAudioGenModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  language: string;
  lessonType: string;
  jsonContent: string;
  onApplyContent: (updatedContent: string, summaryMessage: string) => void;
}

export const ActivityAudioGenModal: React.FC<ActivityAudioGenModalProps> = ({
  isOpen,
  onClose,
  title = 'Lesson',
  language,
  lessonType,
  jsonContent,
  onApplyContent,
}) => {
  const extraction = useMemo(
    () => extractLessonAudioItems(jsonContent, lessonType, language),
    [jsonContent, lessonType, language],
  );

  const [models, setModels] = useState<Record<string, TTSModelMetadata>>(FALLBACK_MODELS);
  const [loadingModels, setLoadingModels] = useState(false);
  const [r2Configured, setR2Configured] = useState(true);

  const [modelId, setModelId] = useState('hexgrad/kokoro-82m');
  const [voice, setVoice] = useState('af_heart');
  const [instructions, setInstructions] = useState('');
  const [forceRegenerate, setForceRegenerate] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());

  const [previewLoading, setPreviewLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<{
    generated: number;
    cached: number;
    failed: number;
    estimatedCost: string;
    cleared?: boolean;
    errors: string[];
  } | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      setError('');
      setSummary(null);
      setProgressText('');
      return;
    }

    const effectiveLang = extraction.detectedLanguage || language || 'English';
    const defaults = getDefaultTtsConfigForLanguage(effectiveLang);
    setModelId(defaults.modelId);
    setVoice(defaults.voice);
    setInstructions(defaults.instructions || '');
    setForceRegenerate(false);
    setSelectedCategories(new Set(extraction.categories.map((c) => c.id)));
    setError('');
    setSummary(null);

    let active = true;
    setLoadingModels(true);
    fetchTTSModels()
      .then((res) => {
        if (!active) return;
        const loaded = res.models || FALLBACK_MODELS;
        setModels(loaded);
        setR2Configured(Boolean(res.r2Configured));

        const chosenModel = loaded[defaults.modelId] ? defaults.modelId : Object.keys(loaded)[0];
        if (chosenModel) {
          setModelId(chosenModel);
          const availVoices = loaded[chosenModel]?.voices || [];
          const hasDefault = availVoices.some((v) => v.id === defaults.voice);
          setVoice(hasDefault ? defaults.voice : availVoices[0]?.id || '');
        }
      })
      .finally(() => {
        if (active) setLoadingModels(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, language]);

  const activeModel = models[modelId] || FALLBACK_MODELS[modelId] || Object.values(models)[0];
  const voicesList = activeModel?.voices || [];
  const defaultLangCode = useMemo(
    () => getDefaultTtsConfigForLanguage(extraction.detectedLanguage || language).language,
    [extraction.detectedLanguage, language],
  );

  const targetItems = useMemo(() => {
    return extraction.items.filter((item) => {
      if (!selectedCategories.has(item.category)) return false;
      if (forceRegenerate) return true;
      return !item.existingUrl;
    });
  }, [extraction.items, selectedCategories, forceRegenerate]);

  const estimatedCost = useMemo(
    () => estimateBatchTTSCost(models, modelId, targetItems.map((i) => i.text)),
    [models, modelId, targetItems],
  );

  const toggleCategory = (catId: string) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const handleModelChange = (nextModelId: string) => {
    setModelId(nextModelId);
    const meta = models[nextModelId];
    setVoice(meta?.voices?.[0]?.id || '');
    setInstructions(meta?.defaultInstructions || '');
  };

  const handlePreviewVoice = async () => {
    if (!voice) return;
    setError('');
    setPreviewLoading(true);
    try {
      const url = await previewTTSVoice(modelId, voice, defaultLangCode);
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      const audio = new Audio(url);
      previewAudioRef.current = audio;
      await audio.play();
    } catch (err: any) {
      setError(err?.message || 'Failed to preview voice.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (targetItems.length === 0 || generating) return;
    setError('');
    setSummary(null);
    setGenerating(true);

    try {
      const nextAudioMap: Record<string, string> = { ...extraction.existingAudioMap };
      let totalGenerated = 0;
      let totalCached = 0;
      let totalFailed = 0;
      let totalCost = 0;
      const errors: string[] = [];

      const idToKey = new Map<string, string>();
      targetItems.forEach((item) => idToKey.set(item.id, item.key));

      for (let i = 0; i < targetItems.length; i += CHUNK_SIZE) {
        const chunk = targetItems.slice(i, i + CHUNK_SIZE);
        setProgressText(
          targetItems.length > CHUNK_SIZE
            ? `Generating ${i + 1}–${Math.min(i + CHUNK_SIZE, targetItems.length)} of ${targetItems.length}...`
            : `Generating ${chunk.length} ${chunk.length === 1 ? 'clip' : 'clips'}...`,
        );

        const res = await generateBatchTTSAudio({
          items: chunk.map((item) => ({ id: item.id, text: item.text })),
          modelId,
          voice,
          language: defaultLangCode,
          instructions: activeModel?.supportsInstructions ? instructions : undefined,
          forceRegenerate,
        });

        for (const result of res.results || []) {
          const key = idToKey.get(String(result.id));
          if (result.audioUrl && key) {
            nextAudioMap[key] = result.audioUrl;
          } else if (result.error) {
            errors.push(`${result.text || result.id}: ${result.error}`);
          }
        }

        totalGenerated += res.stats?.generated || 0;
        totalCached += res.stats?.cached || 0;
        totalFailed += res.stats?.failed || 0;
        totalCost += parseFloat(res.stats?.estimatedCost || '0') || 0;
      }

      if (totalGenerated > 0 || totalCached > 0) {
        const updatedContent = applyAudioMapToContent(jsonContent, nextAudioMap);
        onApplyContent(
          updatedContent,
          `MP3 audio URLs added to lesson JSON (${totalGenerated} generated, ${totalCached} cached) — click Save / Update Worksheet to persist.`,
        );
      }

      setSummary({
        generated: totalGenerated,
        cached: totalCached,
        failed: totalFailed,
        estimatedCost: totalCost.toFixed(6),
        errors,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to generate MP3 audio.');
    } finally {
      setGenerating(false);
      setProgressText('');
    }
  };

  const handleClearAudio = () => {
    if (generating || extraction.existingCount === 0) return;
    const updatedContent = applyAudioMapToContent(jsonContent, {});
    onApplyContent(
      updatedContent,
      'Cleared audioMap MP3 links from lesson JSON — click Save / Update Worksheet to persist.',
    );
    setSummary({
      generated: 0,
      cached: 0,
      failed: 0,
      estimatedCost: '0.000000',
      cleared: true,
      errors: [],
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!generating) onClose();
      }}
      title="Generate Activity MP3 Audio"
      maxWidth="max-w-xl"
    >
      <div className="p-5 space-y-4 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              {extraction.kind === 'pronunciation' ? 'Pronunciation Activities' : 'Worksheet Activities'}
            </p>
            <p className="text-sm font-bold text-gray-900 truncate max-w-[340px]">
              {title} ({extraction.detectedLanguage} • {defaultLangCode})
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            {extraction.existingCount} / {extraction.totalCount} MP3 ready
          </span>
        </div>

        {!r2Configured && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            Cloudflare R2 is not configured on tj-gen — clips will be stored locally on tj-gen.
          </div>
        )}

        {/* Categories */}
        <div>
          <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
            Activity Sections to Include
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {extraction.categories.map((cat) => {
              const checked = selectedCategories.has(cat.id);
              return (
                <label
                  key={cat.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-teal-50/60 border-teal-300 text-teal-900'
                      : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(cat.id)}
                      disabled={generating}
                      className="w-4 h-4 accent-teal-600"
                    />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="font-mono text-[11px] shrink-0">
                    {cat.withAudio}/{cat.total}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Model & Voice */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              TTS Model {loadingModels && <span className="text-gray-400 font-normal">(loading...)</span>}
            </label>
            <select
              value={modelId}
              onChange={(e) => handleModelChange(e.target.value)}
              disabled={generating}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-teal-500"
            >
              {Object.values(models).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {activeModel?.description && (
              <p className="text-[11px] text-gray-500 mt-1">{activeModel.description}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Voice</label>
            <div className="flex gap-2">
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                disabled={generating || voicesList.length === 0}
                className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-teal-500"
              >
                {voicesList.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePreviewVoice}
                disabled={generating || previewLoading || !voice}
                className="items-center gap-1.5 px-3 shrink-0"
              >
                {previewLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Volume2 className="w-4 h-4 text-teal-600" />
                )}
                Preview
              </Button>
            </div>
          </div>

          {activeModel?.supportsInstructions && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Delivery Instructions (Optional)
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                disabled={generating}
                placeholder="Pronounce clearly at a natural pace for language learners."
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}

          <label className="inline-flex items-center gap-2 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={forceRegenerate}
              onChange={(e) => setForceRegenerate(e.target.checked)}
              disabled={generating}
              className="w-4 h-4 accent-teal-600"
            />
            <span className="text-xs font-semibold text-gray-700">
              Regenerate existing MP3s in selected sections
            </span>
          </label>
        </div>

        <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs flex items-center justify-between gap-2">
          <span className="text-gray-600 font-medium">
            To process: <strong>{targetItems.length}</strong> {targetItems.length === 1 ? 'clip' : 'clips'}
          </span>
          <span className="text-gray-800 font-bold tabular-nums">
            Est. cost: ~${estimatedCost > 0 && estimatedCost < 0.0001 ? '<0.0001' : estimatedCost.toFixed(4)}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-1 ${
              summary.failed > 0
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-green-50 border-green-200 text-green-900'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {summary.cleared
                ? 'Cleared audioMap MP3 links. Remember to Save / Update Worksheet.'
                : `Done: ${summary.generated} generated, ${summary.cached} reused from cache, ${summary.failed} failed (est. $${summary.estimatedCost}).`}
            </div>
            {summary.errors.length > 0 && (
              <ul className="list-disc pl-5 max-h-24 overflow-y-auto space-y-0.5">
                {summary.errors.slice(0, 8).map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
          {extraction.existingCount > 0 ? (
            <button
              type="button"
              onClick={handleClearAudio}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear MP3s
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={generating}
            >
              Close
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleGenerate}
              disabled={generating || targetItems.length === 0 || !voice}
              className="items-center gap-1.5"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {progressText || 'Generating...'}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {targetItems.length === 0
                    ? 'All Selected Ready'
                    : `Generate MP3 Audio (${targetItems.length})`}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
