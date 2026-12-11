import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Clapperboard,
  Download,
  Film,
  Music,
  RefreshCw,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { AppSettings, MediaLabMode, PendingMediaRoute, TrimMode } from '../types/app';
import { computeSavingsPercent, formatBytes, getBaseName } from '../utils/fileHelpers';
import { triggerBlobDownload } from '../utils/imageEngine';
import {
  AudioFormatOption,
  compressVideoClipFile,
  convertVideoToGifFile,
  decodeAudioBufferFromFile,
  detectSupportedAudioFormats,
  extractAudioFromVideoFile,
  transcodeAudioBufferToWav,
  transcodeAudioBufferViaMediaRecorder,
} from '../utils/mediaEngine';
import { formatTimePrecise } from '../utils/mediaTimeline';
import { appendConversionHistory } from '../utils/storage';
import { VideoTimelineTrimmer } from './VideoTimelineTrimmer';
import { WaveformTrimmer } from './WaveformTrimmer';

interface MediaLabTabProps {
  t: Translations;
  settings: AppSettings;
  pendingRoute: PendingMediaRoute | null;
  onConsumedPendingRoute: () => void;
  onActiveModeChange: (mode: MediaLabMode) => void;
  onOpenGlobalPicker: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  onHistoryUpdated: () => void;
}

function defaultCutWindow(dur: number): { start: number; end: number } {
  const safe = Math.max(0.5, dur);
  return {
    start: Number((safe * 0.3).toFixed(2)),
    end: Number((safe * 0.7).toFixed(2)),
  };
}

export const MediaLabTab: React.FC<MediaLabTabProps> = ({
  t,
  settings,
  pendingRoute,
  onConsumedPendingRoute,
  onActiveModeChange,
  onOpenGlobalPicker,
  onNotify,
  onHistoryUpdated,
}) => {
  const uid = useId().replace(/:/g, '');
  const [labMode, setLabMode] = useState<MediaLabMode>(MediaLabMode.AudioConverter);

  const supportedAudioFormats = useMemo(() => detectSupportedAudioFormats(), []);

  useEffect(() => {
    onActiveModeChange(labMode);
  }, [labMode, onActiveModeChange]);

  // 1: Audio Converter state
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [decodedAudio, setDecodedAudio] = useState<AudioBuffer | null>(null);
  const [audioDuration, setAudioDuration] = useState<number>(1);
  const [audioTrimMode, setAudioTrimMode] = useState<TrimMode>('keep');
  const [audioStart, setAudioStart] = useState<number>(0);
  const [audioEnd, setAudioEnd] = useState<number>(1);
  const [selectedAudioFmtId, setSelectedAudioFmtId] = useState<string>('wav');
  const [wavRate, setWavRate] = useState<'original' | 44100 | 22050>('original');
  const [wavChannels, setWavChannels] = useState<1 | 2>(2);
  const [isConvertingAudio, setIsConvertingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioOutput, setAudioOutput] = useState<{
    blob: Blob;
    url: string;
    name: string;
    ext: string;
  } | null>(null);

  // 2: Video -> Audio Extractor state
  const extractVideoInputRef = useRef<HTMLInputElement>(null);
  const [extractVideoFile, setExtractVideoFile] = useState<File | null>(null);
  const [extractVideoUrl, setExtractVideoUrl] = useState<string | null>(null);
  const [extractDuration, setExtractDuration] = useState<number>(10);
  const [extractTrimMode, setExtractTrimMode] = useState<TrimMode>('keep');
  const [extractStart, setExtractStart] = useState<number>(0);
  const [extractEnd, setExtractEnd] = useState<number>(10);
  const [extractFmtId, setExtractFmtId] = useState<string>('wav');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const [extractOutput, setExtractOutput] = useState<{
    blob: Blob;
    url: string;
    name: string;
  } | null>(null);

  // 3: Video Compressor & GIF Studio state
  const clipInputRef = useRef<HTMLInputElement>(null);
  const [clipMode, setClipMode] = useState<'compress' | 'gif'>('compress');
  const [clipFile, setClipFile] = useState<File | null>(null);
  const [clipPreviewUrl, setClipPreviewUrl] = useState<string | null>(null);
  const [clipDuration, setClipDuration] = useState<number>(10);
  const [clipDims, setClipDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [clipTrimMode, setClipTrimMode] = useState<TrimMode>('keep');
  const [clipStart, setClipStart] = useState<number>(0);
  const [clipEnd, setClipEnd] = useState<number>(10);
  const [gifWidth, setGifWidth] = useState<320 | 480>(480);
  const [gifFps, setGifFps] = useState<8 | 12 | 15>(12);
  const [compressRes, setCompressRes] = useState<'original' | 720 | 480 | 360>('original');
  const [compressBitrate, setCompressBitrate] = useState<'high' | 'balanced' | 'compact'>('balanced');
  const [isProcessingClip, setIsProcessingClip] = useState(false);
  const [clipProgress, setClipProgress] = useState(0);
  const [clipOutput, setClipOutput] = useState<{
    blob: Blob;
    url: string;
    name: string;
    kind: 'gif' | 'video';
  } | null>(null);

  // Revoke URLs on unmount
  const urlsRef = useRef<(string | null)[]>([]);
  urlsRef.current = [
    audioPreviewUrl,
    audioOutput?.url || null,
    extractVideoUrl,
    extractOutput?.url || null,
    clipPreviewUrl,
    clipOutput?.url || null,
  ];
  useEffect(() => {
    return () => {
      urlsRef.current.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const loadAudioFile = async (file: File) => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    if (audioOutput?.url) URL.revokeObjectURL(audioOutput.url);
    setAudioOutput(null);
    setAudioFile(file);
    setAudioTrimMode('keep');
    setAudioPreviewUrl(URL.createObjectURL(file));
    try {
      const buf = await decodeAudioBufferFromFile(file);
      setDecodedAudio(buf);
      const dur = Math.max(0.25, buf.duration || 1);
      setAudioDuration(dur);
      setAudioStart(0);
      setAudioEnd(dur);
      setWavChannels(buf.numberOfChannels >= 2 ? 2 : 1);
    } catch {
      setDecodedAudio(null);
      onNotify(t.mediaLab.mediaError, 'error');
    }
  };

  const clearAudio = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    if (audioOutput?.url) URL.revokeObjectURL(audioOutput.url);
    setAudioFile(null);
    setAudioPreviewUrl(null);
    setDecodedAudio(null);
    setAudioOutput(null);
    setAudioStart(0);
    setAudioEnd(1);
    setAudioTrimMode('keep');
  };

  const loadExtractVideoFile = (file: File) => {
    if (extractVideoUrl) URL.revokeObjectURL(extractVideoUrl);
    if (extractOutput?.url) URL.revokeObjectURL(extractOutput.url);
    setExtractOutput(null);
    setExtractVideoFile(file);
    setExtractTrimMode('keep');
    setExtractStart(0);
    setExtractEnd(10);
    setExtractDuration(10);
    setExtractVideoUrl(URL.createObjectURL(file));
  };

  const clearExtractVideo = () => {
    if (extractVideoUrl) URL.revokeObjectURL(extractVideoUrl);
    if (extractOutput?.url) URL.revokeObjectURL(extractOutput.url);
    setExtractVideoFile(null);
    setExtractVideoUrl(null);
    setExtractOutput(null);
    setExtractTrimMode('keep');
  };

  const loadClipFile = (file: File) => {
    if (clipPreviewUrl) URL.revokeObjectURL(clipPreviewUrl);
    if (clipOutput?.url) URL.revokeObjectURL(clipOutput.url);
    setClipOutput(null);
    setClipFile(file);
    setClipTrimMode('keep');
    setClipStart(0);
    setClipEnd(10);
    setClipDuration(10);
    setClipDims({ w: 0, h: 0 });
    setClipPreviewUrl(URL.createObjectURL(file));
  };

  const clearClipFile = () => {
    if (clipPreviewUrl) URL.revokeObjectURL(clipPreviewUrl);
    if (clipOutput?.url) URL.revokeObjectURL(clipOutput.url);
    setClipFile(null);
    setClipPreviewUrl(null);
    setClipOutput(null);
    setClipTrimMode('keep');
  };

  // Consume routed media file from Center '+' Button or Global Drag & Drop
  useEffect(() => {
    if (!pendingRoute) return;
    setLabMode(pendingRoute.mode);
    if (pendingRoute.mode === MediaLabMode.AudioConverter) {
      void loadAudioFile(pendingRoute.file);
    } else if (pendingRoute.mode === MediaLabMode.VideoToAudio) {
      loadExtractVideoFile(pendingRoute.file);
    } else if (pendingRoute.mode === MediaLabMode.ClipsAndGif) {
      loadClipFile(pendingRoute.file);
    }
    onConsumedPendingRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRoute]);

  const handleChangeAudioTrimMode = (mode: TrimMode) => {
    setAudioTrimMode(mode);
    if (mode === 'cut-middle' && audioStart <= 0.05 && audioEnd >= audioDuration - 0.1) {
      const win = defaultCutWindow(audioDuration);
      setAudioStart(win.start);
      setAudioEnd(win.end);
    } else if (mode === 'keep' && audioStart > 0.05 && audioEnd < audioDuration - 0.1) {
      setAudioStart(0);
      setAudioEnd(audioDuration);
    }
  };

  const handleChangeExtractTrimMode = (mode: TrimMode) => {
    setExtractTrimMode(mode);
    if (mode === 'cut-middle' && extractStart <= 0.05 && extractEnd >= extractDuration - 0.1) {
      const win = defaultCutWindow(extractDuration);
      setExtractStart(win.start);
      setExtractEnd(win.end);
    } else if (mode === 'keep' && extractStart > 0.05 && extractEnd < extractDuration - 0.1) {
      setExtractStart(0);
      setExtractEnd(extractDuration);
    }
  };

  const handleChangeClipTrimMode = (mode: TrimMode) => {
    setClipTrimMode(mode);
    if (mode === 'cut-middle' && clipStart <= 0.05 && clipEnd >= clipDuration - 0.1) {
      const win = defaultCutWindow(clipDuration);
      setClipStart(win.start);
      setClipEnd(win.end);
    } else if (mode === 'keep' && clipStart > 0.05 && clipEnd < clipDuration - 0.1) {
      setClipStart(0);
      setClipEnd(clipDuration);
    }
  };

  const recordHistory = async (
    sourceName: string,
    targetName: string,
    sourceFormat: string,
    targetFormat: string,
    sourceBytes: number,
    targetBytes: number
  ) => {
    await appendConversionHistory({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceName,
      targetName,
      sourceFormat,
      targetFormat,
      sourceBytes,
      targetBytes,
      createdAt: Date.now(),
    });
    onHistoryUpdated();
  };

  // --- Mode 1: Audio Convert ---
  const handleConvertAudio = async () => {
    if (!audioFile || !decodedAudio) return;
    const fmt: AudioFormatOption =
      supportedAudioFormats.find((f) => f.id === selectedAudioFmtId) || supportedAudioFormats[0];
    setIsConvertingAudio(true);
    setAudioProgress(10);
    if (audioOutput?.url) URL.revokeObjectURL(audioOutput.url);
    setAudioOutput(null);

    const trim = { mode: audioTrimMode, startSec: audioStart, endSec: audioEnd };

    try {
      let outBlob: Blob;
      if (fmt.id === 'wav') {
        const targetSampleRate = wavRate === 'original' ? decodedAudio.sampleRate : wavRate;
        outBlob = transcodeAudioBufferToWav(
          decodedAudio,
          { targetSampleRate, channels: wavChannels },
          trim
        );
        setAudioProgress(100);
      } else {
        outBlob = await transcodeAudioBufferViaMediaRecorder(
          decodedAudio,
          fmt.mimeType,
          setAudioProgress,
          trim
        );
      }

      const outName = settings.sequentialRename
        ? `Muhawwil_01.${fmt.extension}`
        : `${getBaseName(audioFile.name) || 'audio'}.${fmt.extension}`;
      const url = URL.createObjectURL(outBlob);
      setAudioOutput({ blob: outBlob, url, name: outName, ext: fmt.extension });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.mediaLab.mediaError, 'error');
    } finally {
      setIsConvertingAudio(false);
    }
  };

  // --- Mode 2: Extract Audio from Video ---
  const handleExtractAudio = async () => {
    if (!extractVideoFile) return;
    const fmt: AudioFormatOption =
      supportedAudioFormats.find((f) => f.id === extractFmtId) || supportedAudioFormats[0];
    setIsExtracting(true);
    setExtractProgress(10);
    if (extractOutput?.url) URL.revokeObjectURL(extractOutput.url);
    setExtractOutput(null);

    const trim = { mode: extractTrimMode, startSec: extractStart, endSec: extractEnd };

    try {
      const outBlob = await extractAudioFromVideoFile(
        extractVideoFile,
        fmt,
        { channels: 2 },
        setExtractProgress,
        trim
      );
      const outName = settings.sequentialRename
        ? `Muhawwil_01.${fmt.extension}`
        : `${getBaseName(extractVideoFile.name) || 'extracted_audio'}.${fmt.extension}`;
      const url = URL.createObjectURL(outBlob);
      setExtractOutput({ blob: outBlob, url, name: outName });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.mediaLab.mediaError, 'error');
    } finally {
      setIsExtracting(false);
    }
  };

  // --- Mode 3: Video -> GIF or Compress / Trim ---
  const handleRunClipTool = async () => {
    if (!clipFile) return;
    setIsProcessingClip(true);
    setClipProgress(5);
    if (clipOutput?.url) URL.revokeObjectURL(clipOutput.url);
    setClipOutput(null);

    try {
      if (clipMode === 'gif') {
        const gifBlob = await convertVideoToGifFile(
          clipFile,
          {
            trimMode: clipTrimMode,
            startSec: clipStart,
            endSec: clipEnd,
            width: gifWidth,
            fps: gifFps,
          },
          setClipProgress
        );
        const outName = settings.sequentialRename
          ? 'Muhawwil_01.gif'
          : `${getBaseName(clipFile.name) || 'clip'}.gif`;
        setClipOutput({
          blob: gifBlob,
          url: URL.createObjectURL(gifBlob),
          name: outName,
          kind: 'gif',
        });
      } else {
        const res = await compressVideoClipFile(
          clipFile,
          {
            resolution: compressRes,
            bitrateTier: compressBitrate,
            trim: { mode: clipTrimMode, startSec: clipStart, endSec: clipEnd },
          },
          setClipProgress
        );
        const outName = settings.sequentialRename
          ? `Muhawwil_01.${res.extension}`
          : `${getBaseName(clipFile.name) || 'clip'}_muhawwil.${res.extension}`;
        setClipOutput({
          blob: res.blob,
          url: URL.createObjectURL(res.blob),
          name: outName,
          kind: 'video',
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.mediaLab.mediaError, 'error');
    } finally {
      setIsProcessingClip(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Sub-Bar: Audio Converter | Video -> Audio | Clips & GIF */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
        role="tablist"
        aria-label={t.tabs.media}
      >
        {[
          { id: MediaLabMode.AudioConverter, label: t.mediaLab.modes.audioConverter, Icon: AudioLines },
          { id: MediaLabMode.VideoToAudio, label: t.mediaLab.modes.videoToAudio, Icon: Music },
          { id: MediaLabMode.ClipsAndGif, label: t.mediaLab.modes.clipsAndGif, Icon: Clapperboard },
        ].map(({ id, label, Icon }) => {
          const active = labMode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLabMode(id)}
              className="min-h-[42px] px-1.5 sm:px-2 py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/* MODE 1: AUDIO CONVERTER */}
      {/* ============================================================ */}
      {labMode === MediaLabMode.AudioConverter && (
        <>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm,.aac"
            name={`mw_audio_up_${uid}`}
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadAudioFile(f);
              e.target.value = '';
            }}
          />

          {!audioFile ? (
            <div
              role="button"
              tabIndex={0}
              data-testid="media-audio-stage1-empty"
              onClick={() => audioInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  audioInputRef.current?.click();
                }
              }}
              className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <AudioLines className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                {t.mediaLab.audioTitle}
              </h3>
              <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                {t.workspace.emptyTitle} · {t.mediaLab.audioSub}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  audioInputRef.current?.click();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{t.mediaLab.uploadAudioBtn}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Stage 2 Slim Collapsed Header Strip */}
              <div
                data-testid="media-audio-stage2-strip"
                className="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t.workspace.changeFileBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGlobalPicker}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                  >
                    + {t.workspace.addMoreBtn}
                  </button>
                  <button
                    type="button"
                    onClick={clearAudio}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.clearBtn}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  <span className="font-semibold truncate max-w-[160px]" style={{ color: 'var(--text-main)' }}>
                    {audioFile.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatBytes(audioFile.size)}</span>
                  {decodedAudio && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{formatTimePrecise(audioDuration)}</span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{decodedAudio.sampleRate} Hz</span>
                    </>
                  )}
                </div>
              </div>

              {/* Stage 3: 2-Column Above-the-Fold Waveform Trimmer + Export & Output */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                <div
                  className="lg:col-span-7 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {audioPreviewUrl && (
                    <WaveformTrimmer
                      audioBuffer={decodedAudio}
                      audioUrl={audioPreviewUrl}
                      duration={audioDuration}
                      trimMode={audioTrimMode}
                      startSec={audioStart}
                      endSec={audioEnd}
                      onChangeTrimMode={handleChangeAudioTrimMode}
                      onChangeRange={(s, e) => {
                        setAudioStart(s);
                        setAudioEnd(e);
                      }}
                      t={t}
                    />
                  )}
                </div>

                <div
                  className="lg:col-span-5 rounded-2xl border p-3.5 flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      {t.mediaLab.targetAudioFormat}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {supportedAudioFormats.map((fmt) => {
                        const active = selectedAudioFmtId === fmt.id;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => setSelectedAudioFmtId(fmt.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap"
                            style={{
                              backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                              borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                              color: active ? '#FFFFFF' : 'var(--text-main)',
                            }}
                          >
                            {fmt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedAudioFmtId === 'wav' && (
                    <div className="flex flex-col gap-2.5">
                      <div>
                        <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          {t.mediaLab.wavRateLabel}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            {
                              id: 'original' as const,
                              label: decodedAudio
                                ? `${t.mediaLab.rateOriginal} (${Math.round(decodedAudio.sampleRate / 100) / 10}k)`
                                : t.mediaLab.rateOriginal,
                            },
                            { id: 44100 as const, label: '44.1 kHz' },
                            { id: 22050 as const, label: '22 kHz' },
                          ].map((opt) => {
                            const active = wavRate === opt.id;
                            return (
                              <button
                                key={String(opt.id)}
                                type="button"
                                onClick={() => setWavRate(opt.id)}
                                className="min-h-[38px] px-1.5 rounded-xl border text-[11px] font-semibold whitespace-nowrap truncate"
                                style={{
                                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          {t.mediaLab.wavChannelsLabel}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { ch: 2 as const, label: t.mediaLab.stereoLabel },
                            { ch: 1 as const, label: t.mediaLab.monoLabel },
                          ].map((opt) => {
                            const active = wavChannels === opt.ch;
                            return (
                              <button
                                key={opt.ch}
                                type="button"
                                onClick={() => setWavChannels(opt.ch)}
                                className="min-h-[38px] rounded-xl border text-xs font-semibold whitespace-nowrap"
                                style={{
                                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="convert-audio-btn"
                    disabled={!decodedAudio || isConvertingAudio}
                    onClick={handleConvertAudio}
                    className="min-h-[44px] w-full px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <AudioLines className="w-4 h-4" />
                    <span>
                      {isConvertingAudio
                        ? `${t.mediaLab.convertingMsg} ${audioProgress}%`
                        : t.mediaLab.convertAudioBtn}
                    </span>
                  </button>

                  {audioOutput && (
                    <div
                      data-testid="audio-output-card"
                      className="rounded-xl border p-3 flex flex-col gap-2.5"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold truncate max-w-[150px]">{audioOutput.name}</span>
                        <span dir="ltr" className="font-mono-tabular inline-flex items-center gap-1.5">
                          <span>{formatBytes(audioFile.size)}</span>
                          <span>→</span>
                          <span style={{ color: 'var(--accent-strong)' }}>
                            {formatBytes(audioOutput.blob.size)}
                          </span>
                        </span>
                      </div>

                      <audio controls src={audioOutput.url} className="w-full h-10" />

                      <button
                        type="button"
                        onClick={async () => {
                          triggerBlobDownload(audioOutput.blob, audioOutput.name);
                          await recordHistory(
                            audioFile.name,
                            audioOutput.name,
                            'AUDIO',
                            audioOutput.ext.toUpperCase(),
                            audioFile.size,
                            audioOutput.blob.size
                          );
                        }}
                        className="min-h-[42px] w-full px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <Download className="w-4 h-4" />
                        <span>{t.mediaLab.downloadOutputBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================ */}
      {/* MODE 2: EXTRACT AUDIO FROM VIDEO */}
      {/* ============================================================ */}
      {labMode === MediaLabMode.VideoToAudio && (
        <>
          <input
            ref={extractVideoInputRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            name={`mw_extract_vid_${uid}`}
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadExtractVideoFile(f);
              e.target.value = '';
            }}
          />

          {!extractVideoFile ? (
            <div
              role="button"
              tabIndex={0}
              data-testid="media-extract-stage1-empty"
              onClick={() => extractVideoInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  extractVideoInputRef.current?.click();
                }
              }}
              className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Music className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                {t.mediaLab.extractTitle}
              </h3>
              <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                {t.workspace.emptyTitle} · {t.mediaLab.extractSub}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  extractVideoInputRef.current?.click();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{t.mediaLab.uploadVideoBtn}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Stage 2 Slim Header Strip */}
              <div
                data-testid="media-extract-stage2-strip"
                className="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => extractVideoInputRef.current?.click()}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t.workspace.changeFileBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearExtractVideo}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.clearBtn}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  <span className="font-semibold truncate max-w-[180px]" style={{ color: 'var(--text-main)' }}>
                    {extractVideoFile.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatBytes(extractVideoFile.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatTimePrecise(extractDuration)}</span>
                </div>
              </div>

              {/* Stage 3: 2-Column Above-the-Fold Video Timeline + Extract Audio Output */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                <div
                  className="lg:col-span-7 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {extractVideoUrl && (
                    <VideoTimelineTrimmer
                      videoUrl={extractVideoUrl}
                      duration={extractDuration}
                      trimMode={extractTrimMode}
                      startSec={extractStart}
                      endSec={extractEnd}
                      onLoadedMetadata={(dur) => {
                        setExtractDuration(dur);
                        if (extractTrimMode === 'cut-middle') {
                          const win = defaultCutWindow(dur);
                          setExtractStart(win.start);
                          setExtractEnd(win.end);
                        } else {
                          setExtractStart(0);
                          setExtractEnd(dur);
                        }
                      }}
                      onChangeTrimMode={handleChangeExtractTrimMode}
                      onChangeRange={(s, e) => {
                        setExtractStart(s);
                        setExtractEnd(e);
                      }}
                      t={t}
                    />
                  )}
                </div>

                <div
                  className="lg:col-span-5 rounded-2xl border p-3.5 flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      {t.mediaLab.targetAudioFormat}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {supportedAudioFormats.map((fmt) => {
                        const active = extractFmtId === fmt.id;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => setExtractFmtId(fmt.id)}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap"
                            style={{
                              backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                              borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                              color: active ? '#FFFFFF' : 'var(--text-main)',
                            }}
                          >
                            {fmt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="extract-audio-btn"
                    disabled={isExtracting}
                    onClick={handleExtractAudio}
                    className="min-h-[44px] w-full px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Music className="w-4 h-4" />
                    <span>
                      {isExtracting
                        ? `${t.mediaLab.extractingMsg} ${extractProgress}%`
                        : t.mediaLab.extractBtn}
                    </span>
                  </button>

                  {isExtracting && (
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-subcard)' }}
                    >
                      <div
                        className="h-full transition-all duration-150"
                        style={{ width: `${extractProgress}%`, backgroundColor: 'var(--brand-primary)' }}
                      />
                    </div>
                  )}

                  {extractOutput && (
                    <div
                      data-testid="extract-output-card"
                      className="rounded-xl border p-3 flex flex-col gap-2.5"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate max-w-[160px]">{extractOutput.name}</span>
                        <span dir="ltr" className="font-mono-tabular">{formatBytes(extractOutput.blob.size)}</span>
                      </div>
                      <audio controls src={extractOutput.url} className="w-full h-10" />
                      <button
                        type="button"
                        onClick={async () => {
                          triggerBlobDownload(extractOutput.blob, extractOutput.name);
                          await recordHistory(
                            extractVideoFile.name,
                            extractOutput.name,
                            'VIDEO',
                            'AUDIO',
                            extractVideoFile.size,
                            extractOutput.blob.size
                          );
                        }}
                        className="min-h-[42px] w-full px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <Download className="w-4 h-4" />
                        <span>{t.mediaLab.downloadOutputBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================ */}
      {/* MODE 3: VIDEO STUDIO & GIF MAKER */}
      {/* ============================================================ */}
      {labMode === MediaLabMode.ClipsAndGif && (
        <>
          <input
            ref={clipInputRef}
            type="file"
            accept="video/*,.mp4,.webm,.mov,.mkv"
            name={`mw_clip_vid_${uid}`}
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadClipFile(f);
              e.target.value = '';
            }}
          />

          {!clipFile ? (
            <div
              role="button"
              tabIndex={0}
              data-testid="media-clip-stage1-empty"
              onClick={() => clipInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  clipInputRef.current?.click();
                }
              }}
              className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Clapperboard className="w-6 h-6 text-white" />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                {t.mediaLab.modes.clipsAndGif}
              </h3>
              <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                {t.workspace.emptyTitle} · {t.mediaLab.shortClipBadge}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  clipInputRef.current?.click();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{t.mediaLab.uploadVideoBtn}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Stage 2 Slim Header Strip */}
              <div
                data-testid="media-clip-stage2-strip"
                className="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => clipInputRef.current?.click()}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t.workspace.changeFileBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGlobalPicker}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                  >
                    + {t.workspace.addMoreBtn}
                  </button>
                  <button
                    type="button"
                    onClick={clearClipFile}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.clearBtn}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  <span className="font-semibold truncate max-w-[160px]" style={{ color: 'var(--text-main)' }}>
                    {clipFile.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatBytes(clipFile.size)}</span>
                  {clipDims.w > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{clipDims.w}×{clipDims.h}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Stage 3: 2-Column Above-the-Fold Live Video Player + Timeline & Export Studio */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                <div
                  className="lg:col-span-7 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {clipPreviewUrl && (
                    <VideoTimelineTrimmer
                      videoUrl={clipPreviewUrl}
                      duration={clipDuration}
                      trimMode={clipTrimMode}
                      startSec={clipStart}
                      endSec={clipEnd}
                      onLoadedMetadata={(dur, vw, vh) => {
                        setClipDuration(dur);
                        setClipDims({ w: vw, h: vh });
                        if (clipTrimMode === 'cut-middle') {
                          const win = defaultCutWindow(dur);
                          setClipStart(win.start);
                          setClipEnd(win.end);
                        } else {
                          setClipStart(0);
                          setClipEnd(dur);
                        }
                      }}
                      onChangeTrimMode={handleChangeClipTrimMode}
                      onChangeRange={(s, e) => {
                        setClipStart(s);
                        setClipEnd(e);
                      }}
                      t={t}
                    />
                  )}
                </div>

                <div
                  className="lg:col-span-5 rounded-2xl border p-3.5 flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'compress' as const, label: t.mediaLab.clipModeCompress, Icon: Film },
                      { id: 'gif' as const, label: t.mediaLab.clipModeGif, Icon: Scissors },
                    ].map(({ id, label, Icon }) => {
                      const active = clipMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`clip-mode-${id}`}
                          onClick={() => setClipMode(id)}
                          className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                          style={{
                            backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                            borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                            color: active ? '#FFFFFF' : 'var(--text-main)',
                          }}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {clipMode === 'gif' ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <div className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                            {t.mediaLab.gifWidthLabel}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {([320, 480] as const).map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => setGifWidth(w)}
                                className="min-h-[38px] rounded-xl border text-xs font-mono-tabular font-semibold"
                                style={{
                                  backgroundColor: gifWidth === w ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: gifWidth === w ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: gifWidth === w ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {w}px
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                            {t.mediaLab.gifFpsLabel}
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {([8, 12, 15] as const).map((fps) => (
                              <button
                                key={fps}
                                type="button"
                                onClick={() => setGifFps(fps)}
                                className="min-h-[38px] rounded-xl border text-xs font-mono-tabular font-semibold"
                                style={{
                                  backgroundColor: gifFps === fps ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: gifFps === fps ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: gifFps === fps ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {fps}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {t.mediaLab.maxSegmentHint}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      <div>
                        <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          {t.mediaLab.resolutionLabel}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { val: 'original' as const, label: t.mediaLab.resOriginal },
                              { val: 720 as const, label: '720p' },
                              { val: 480 as const, label: '480p' },
                              { val: 360 as const, label: '360p' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={String(opt.val)}
                              type="button"
                              data-testid={`video-res-${opt.val}`}
                              onClick={() => setCompressRes(opt.val)}
                              className="min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold whitespace-nowrap truncate"
                              style={{
                                backgroundColor: compressRes === opt.val ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                borderColor: compressRes === opt.val ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                color: compressRes === opt.val ? '#FFFFFF' : 'var(--text-main)',
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {compressRes !== 'original' && (
                        <div>
                          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                            {t.mediaLab.bitrateLabel}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { val: 'high' as const, label: t.mediaLab.bitrateHigh },
                              { val: 'balanced' as const, label: t.mediaLab.bitrateBalanced },
                              { val: 'compact' as const, label: t.mediaLab.bitrateCompact },
                            ].map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() => setCompressBitrate(opt.val)}
                                className="min-h-[38px] px-2 rounded-xl border text-xs font-semibold truncate"
                                style={{
                                  backgroundColor: compressBitrate === opt.val ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: compressBitrate === opt.val ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: compressBitrate === opt.val ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="run-clip-tool-btn"
                    disabled={isProcessingClip}
                    onClick={handleRunClipTool}
                    className="min-h-[44px] w-full px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Clapperboard className="w-4 h-4" />
                    <span>
                      {isProcessingClip
                        ? `${clipMode === 'gif' ? t.mediaLab.creatingGifMsg : t.mediaLab.compressingMsg} ${clipProgress}%`
                        : clipMode === 'gif'
                          ? t.mediaLab.createGifBtn
                          : t.mediaLab.compressVideoBtn}
                    </span>
                  </button>

                  {isProcessingClip && (
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-subcard)' }}
                    >
                      <div
                        className="h-full transition-all duration-150"
                        style={{ width: `${clipProgress}%`, backgroundColor: 'var(--brand-primary)' }}
                      />
                    </div>
                  )}

                  {clipOutput && (
                    <div
                      data-testid="clip-output-card"
                      className="rounded-xl border p-3 flex flex-col gap-2.5"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold truncate max-w-[140px]">{clipOutput.name}</span>
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono-tabular inline-flex items-center gap-1">
                            <span>{formatBytes(clipFile.size)}</span>
                            <span>→</span>
                            <span style={{ color: 'var(--accent-strong)' }}>
                              {formatBytes(clipOutput.blob.size)}
                            </span>
                          </span>
                          {computeSavingsPercent(clipFile.size, clipOutput.blob.size) > 0 && (
                            <span className="font-mono-tabular" style={{ color: 'var(--success)' }}>
                              {t.mediaLab.savedLabel}{' '}
                              {computeSavingsPercent(clipFile.size, clipOutput.blob.size)}%
                            </span>
                          )}
                        </div>
                      </div>

                      {clipOutput.kind === 'gif' ? (
                        <img
                          src={clipOutput.url}
                          alt={clipOutput.name}
                          className="max-h-44 rounded-xl object-contain border bg-black/20 self-start"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                      ) : (
                        <video
                          controls
                          src={clipOutput.url}
                          className="w-full max-h-44 rounded-xl border bg-black"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          triggerBlobDownload(clipOutput.blob, clipOutput.name);
                          await recordHistory(
                            clipFile.name,
                            clipOutput.name,
                            'VIDEO',
                            clipOutput.kind === 'gif' ? 'GIF' : 'VIDEO',
                            clipFile.size,
                            clipOutput.blob.size
                          );
                        }}
                        className="min-h-[42px] w-full px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <Download className="w-4 h-4" />
                        <span>{t.mediaLab.downloadOutputBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
