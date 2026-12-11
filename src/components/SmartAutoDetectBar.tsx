import React, { useId, useRef, useState } from 'react';
import { FileSearch, Sparkles, Upload, X } from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  DocsLabMode,
  ImageTargetFormat,
  MediaLabMode,
  PdfToolMode,
} from '../types/app';
import { DetectedFileInfo, detectFileInfo, formatBytes } from '../utils/fileHelpers';

interface SmartAutoDetectBarProps {
  t: Translations;
  onQuickConvertImages: (files: File[], target: ImageTargetFormat) => void;
  onQuickRouteDocs: (files: File[], mode: DocsLabMode, pdfTool?: PdfToolMode) => void;
  onQuickRouteMedia: (file: File, mode: MediaLabMode) => void;
}

interface DetectedEntry {
  files: File[];
  info: DetectedFileInfo;
}

export const SmartAutoDetectBar: React.FC<SmartAutoDetectBarProps> = ({
  t,
  onQuickConvertImages,
  onQuickRouteDocs,
  onQuickRouteMedia,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const uniqueSuffix = useId().replace(/:/g, '');
  const [isDragging, setIsDragging] = useState(false);
  const [detected, setDetected] = useState<DetectedEntry | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const info = detectFileInfo(files[0]);
    setDetected({ files, info });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const firstFile = detected?.files[0] || null;

  return (
    <section
      aria-label={t.smartHub.title}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="rounded-2xl border p-4 transition-colors"
      style={{
        backgroundColor: isDragging ? 'var(--bg-subcard)' : 'var(--bg-card)',
        borderColor: isDragging ? 'var(--accent-strong)' : 'var(--border-subtle)',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        name={`mw_smart_detect_${uniqueSuffix}`}
        autoComplete="off"
        spellCheck={false}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--accent-strong)' }}
          >
            <FileSearch className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold truncate">{t.smartHub.title}</h2>
            <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.smartHub.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shrink-0 transition-opacity hover:opacity-90 whitespace-nowrap"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          <Upload className="w-4 h-4 shrink-0" />
          <span>{t.smartHub.pickFiles}</span>
        </button>
      </div>

      {detected && firstFile && (
        <div
          className="mt-3 pt-3 border-t flex flex-col gap-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-strong)' }} />
              <span style={{ color: 'var(--text-muted)' }}>{t.smartHub.detectedLabel}</span>
              <span className="font-semibold truncate">{firstFile.name}</span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
              <span className="font-mono-tabular uppercase shrink-0" style={{ color: 'var(--accent-strong)' }}>
                {detected.info.extension}
              </span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
              <span dir="ltr" className="font-mono-tabular shrink-0" style={{ color: 'var(--text-muted)' }}>
                {formatBytes(firstFile.size)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDetected(null)}
              aria-label={t.smartHub.clearDetected}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg shrink-0"
              style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {detected.info.category === 'image' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {t.smartHub.convertTo}
              </span>
              {detected.info.suggestedImageTargets.map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => {
                    onQuickConvertImages(detected.files, target);
                    setDetected(null);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-bold uppercase transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--bg-subcard)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-main)',
                  }}
                >
                  {target}
                </button>
              ))}
            </div>
          ) : detected.info.subkind === 'pdf' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onQuickRouteDocs(detected.files, DocsLabMode.Pdf, PdfToolMode.PdfToImages);
                  setDetected(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {t.smartHub.openInPdfToImages}
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickRouteDocs(detected.files, DocsLabMode.Pdf, PdfToolMode.SplitPdf);
                  setDetected(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-main)',
                }}
              >
                {t.smartHub.openInPdfSplit}
              </button>
            </div>
          ) : detected.info.subkind === 'text-data' || detected.info.subkind === 'subtitle' ? (
            <button
              type="button"
              onClick={() => {
                onQuickRouteDocs(
                  detected.files,
                  detected.info.subkind === 'subtitle'
                    ? DocsLabMode.SubtitlesQr
                    : DocsLabMode.TextData
                );
                setDetected(null);
              }}
              className="min-h-[44px] self-start px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t.smartHub.openInDocs}
            </button>
          ) : detected.info.subkind === 'audio' ? (
            <button
              type="button"
              onClick={() => {
                onQuickRouteMedia(firstFile, MediaLabMode.AudioConverter);
                setDetected(null);
              }}
              className="min-h-[44px] self-start px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t.smartHub.openInAudioConvert}
            </button>
          ) : detected.info.subkind === 'video' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onQuickRouteMedia(firstFile, MediaLabMode.VideoToAudio);
                  setDetected(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {t.smartHub.openInVideoExtract}
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickRouteMedia(firstFile, MediaLabMode.ClipsAndGif);
                  setDetected(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-main)',
                }}
              >
                {t.smartHub.openInVideoGif}
              </button>
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {t.smartHub.unsupportedHint}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
