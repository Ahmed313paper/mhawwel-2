import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Scissors } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { TrimMode } from '../types/app';
import { clampTrimRange, formatTimePrecise } from '../utils/mediaTimeline';

interface VideoTimelineTrimmerProps {
  videoUrl: string;
  duration: number;
  trimMode: TrimMode;
  startSec: number;
  endSec: number;
  onLoadedMetadata?: (durationSec: number, width: number, height: number) => void;
  onChangeTrimMode: (mode: TrimMode) => void;
  onChangeRange: (start: number, end: number) => void;
  t: Translations;
}

export const VideoTimelineTrimmer: React.FC<VideoTimelineTrimmerProps> = ({
  videoUrl,
  duration,
  trimMode,
  startSec,
  endSec,
  onLoadedMetadata,
  onChangeTrimMode,
  onChangeRange,
  t,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null);

  const safeDur = Math.max(0.1, duration || 1);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
  }, [videoUrl]);

  const timeFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return 0;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return ratio * safeDur;
    },
    [safeDur]
  );

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingHandle) return;
    const tSec = timeFromClientX(e.clientX);
    setCurrentTime(tSec);
    if (videoRef.current) {
      videoRef.current.currentTime = tSec;
    }
  };

  const handleHandlePointerDown =
    (which: 'start' | 'end') => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingHandle(which);
    };

  const handleHandlePointerMove =
    (which: 'start' | 'end') => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (draggingHandle !== which) return;
      const tSec = timeFromClientX(e.clientX);
      if (which === 'start') {
        const clamped = clampTrimRange(safeDur, Math.min(tSec, endSec - 0.25), endSec, 0.25);
        onChangeRange(clamped.start, clamped.end);
        if (videoRef.current) videoRef.current.currentTime = clamped.start;
      } else {
        const clamped = clampTrimRange(safeDur, startSec, Math.max(tSec, startSec + 0.25), 0.25);
        onChangeRange(clamped.start, clamped.end);
        if (videoRef.current) videoRef.current.currentTime = clamped.end;
      }
    };

  const handleHandlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingHandle(null);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    if (trimMode === 'keep') {
      if (el.currentTime < startSec || el.currentTime >= endSec - 0.05) {
        el.currentTime = startSec;
      }
    } else if (el.currentTime >= startSec && el.currentTime < endSec - 0.05) {
      el.currentTime = endSec;
    }
    void el.play().catch(() => undefined);
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const tNow = el.currentTime;
    if (!el.paused) {
      if (trimMode === 'keep' && tNow >= endSec) {
        el.pause();
        el.currentTime = startSec;
        setCurrentTime(startSec);
        return;
      }
      if (trimMode === 'cut-middle' && tNow >= startSec && tNow < endSec - 0.04) {
        el.currentTime = endSec;
        setCurrentTime(endSec);
        return;
      }
    }
    setCurrentTime(tNow);
  };

  const startPct = Math.max(0, Math.min(100, (startSec / safeDur) * 100));
  const endPct = Math.max(startPct, Math.min(100, (endSec / safeDur) * 100));
  const cursorPct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  return (
    <div
      className="rounded-xl border p-3 flex flex-col gap-3"
      style={{
        backgroundColor: 'var(--bg-subcard)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Live Video Preview Frame */}
      <div
        className="relative rounded-xl overflow-hidden border bg-black flex items-center justify-center"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          preload="metadata"
          data-testid="live-video-player"
          onClick={togglePlay}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (Number.isFinite(v.duration) && v.duration > 0) {
              onLoadedMetadata?.(v.duration, v.videoWidth || 0, v.videoHeight || 0);
            } else if (v.duration === Infinity) {
              const handleDurationFix = () => {
                v.removeEventListener('timeupdate', handleDurationFix);
                const resolved =
                  Number.isFinite(v.duration) && v.duration > 0 ? v.duration : safeDur;
                v.currentTime = 0;
                onLoadedMetadata?.(resolved, v.videoWidth || 0, v.videoHeight || 0);
              };
              v.addEventListener('timeupdate', handleDurationFix);
              v.currentTime = 1e10;
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={handleTimeUpdate}
          className="w-full max-h-56 object-contain cursor-pointer"
        />
      </div>

      {/* Play/Pause & Exact Timecode Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="video-play-btn"
          onClick={togglePlay}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? t.mediaLab.pauseLabel : t.mediaLab.playLabel}</span>
        </button>

        <div
          dir="ltr"
          data-testid="video-time-readout"
          className="text-xs font-mono-tabular font-semibold px-2.5 py-1 rounded-lg border"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-main)',
          }}
        >
          {formatTimePrecise(currentTime)} / {formatTimePrecise(safeDur)}
        </div>
      </div>

      {/* Interactive Timeline Scrubber + Dual Trim Handles */}
      <div
        ref={trackRef}
        dir="ltr"
        data-testid="video-timeline-track"
        onPointerDown={handleTrackPointerDown}
        className="relative h-11 rounded-xl border overflow-hidden select-none touch-none cursor-pointer flex items-center"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Base Track Fill */}
        <div
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2.5 rounded-full mx-1"
          style={{
            backgroundColor:
              trimMode === 'cut-middle' ? 'rgba(148, 163, 184, 0.6)' : 'rgba(148, 163, 184, 0.2)',
          }}
        />

        {/* Selected / Cut Segment Bar */}
        <div
          className="absolute top-1.5 bottom-1.5 rounded-lg pointer-events-none"
          style={{
            left: `${startPct}%`,
            width: `${Math.max(0, endPct - startPct)}%`,
            backgroundColor:
              trimMode === 'keep' ? 'rgba(148, 163, 184, 0.34)' : 'rgba(239, 68, 68, 0.36)',
            borderLeft: `2px solid ${trimMode === 'keep' ? '#CBD5E1' : '#EF4444'}`,
            borderRight: `2px solid ${trimMode === 'keep' ? '#CBD5E1' : '#EF4444'}`,
          }}
        />

        {/* Scrubber Cursor */}
        <div
          className="absolute top-0 bottom-0 w-0.5 pointer-events-none"
          style={{
            left: `${cursorPct}%`,
            backgroundColor: '#FFFFFF',
            boxShadow: '0 0 6px rgba(0,0,0,0.45)',
          }}
        />

        {/* Start Trim Handle */}
        <button
          type="button"
          data-testid="video-trim-handle-start"
          aria-label={t.mediaLab.trimFromLabel}
          onPointerDown={handleHandlePointerDown('start')}
          onPointerMove={handleHandlePointerMove('start')}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-9 rounded-md border flex items-center justify-center touch-none cursor-ew-resize"
          style={{
            left: `${startPct}%`,
            backgroundColor: trimMode === 'keep' ? '#647082' : '#DC2626',
            borderColor: 'rgba(255,255,255,0.75)',
          }}
        >
          <span className="w-0.5 h-4 rounded-full bg-white/85" />
        </button>

        {/* End Trim Handle */}
        <button
          type="button"
          data-testid="video-trim-handle-end"
          aria-label={t.mediaLab.trimToLabel}
          onPointerDown={handleHandlePointerDown('end')}
          onPointerMove={handleHandlePointerMove('end')}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-9 rounded-md border flex items-center justify-center touch-none cursor-ew-resize"
          style={{
            left: `${endPct}%`,
            backgroundColor: trimMode === 'keep' ? '#647082' : '#DC2626',
            borderColor: 'rgba(255,255,255,0.75)',
          }}
        >
          <span className="w-0.5 h-4 rounded-full bg-white/85" />
        </button>
      </div>

      {/* Dual-Mode Toggle + Precision Time Range */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'keep' as const, label: t.mediaLab.trimKeepLabel },
            { id: 'cut-middle' as const, label: t.mediaLab.trimCutMiddleLabel },
          ].map((opt) => {
            const active = trimMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`video-trim-mode-${opt.id}`}
                onClick={() => onChangeTrimMode(opt.id)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                style={{
                  backgroundColor: active
                    ? opt.id === 'cut-middle'
                      ? '#B91C1C'
                      : 'var(--brand-primary)'
                    : 'var(--bg-card)',
                  borderColor: active
                    ? opt.id === 'cut-middle'
                      ? '#F87171'
                      : 'var(--accent-strong)'
                    : 'var(--border-subtle)',
                  color: active ? '#FFFFFF' : 'var(--text-main)',
                }}
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2" style={{ color: 'var(--text-main)' }}>
            <span>
              {t.mediaLab.trimFromLabel}:{' '}
              <span dir="ltr" className="font-mono-tabular font-bold">{formatTimePrecise(startSec)}</span>
            </span>
            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
            <span>
              {t.mediaLab.trimToLabel}:{' '}
              <span dir="ltr" className="font-mono-tabular font-bold">{formatTimePrecise(endSec)}</span>
            </span>
          </div>
          <span
            className="text-[11px]"
            style={{ color: trimMode === 'cut-middle' ? '#F87171' : 'var(--text-muted)' }}
          >
            {trimMode === 'keep' ? t.mediaLab.trimKeptHint : t.mediaLab.trimCutHint}
          </span>
        </div>
      </div>
    </div>
  );
};
