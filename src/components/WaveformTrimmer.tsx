import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Scissors } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { TrimMode } from '../types/app';
import { clampTrimRange, formatTimePrecise } from '../utils/mediaTimeline';

interface WaveformTrimmerProps {
  audioBuffer: AudioBuffer | null;
  audioUrl: string;
  duration: number;
  trimMode: TrimMode;
  startSec: number;
  endSec: number;
  onChangeTrimMode: (mode: TrimMode) => void;
  onChangeRange: (start: number, end: number) => void;
  t: Translations;
}

export const WaveformTrimmer: React.FC<WaveformTrimmerProps> = ({
  audioBuffer,
  audioUrl,
  duration,
  trimMode,
  startSec,
  endSec,
  onChangeTrimMode,
  onChangeRange,
  t,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | null>(null);

  const safeDur = Math.max(0.1, duration || audioBuffer?.duration || 1);

  const peaks = useMemo(() => {
    const barCount = 96;
    if (!audioBuffer || audioBuffer.length === 0) {
      return Array.from({ length: barCount }, () => 0.18);
    }
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const step = Math.max(1, Math.floor(ch0.length / barCount));
    const out: number[] = [];
    let maxPeak = 0.001;
    for (let i = 0; i < barCount; i++) {
      const from = i * step;
      const to = Math.min(ch0.length, from + step);
      let peak = 0;
      const innerStep = Math.max(1, Math.floor((to - from) / 64));
      for (let j = from; j < to; j += innerStep) {
        const val = ch1 ? (Math.abs(ch0[j]) + Math.abs(ch1[j])) * 0.5 : Math.abs(ch0[j]);
        if (val > peak) peak = val;
      }
      if (peak > maxPeak) maxPeak = peak;
      out.push(peak);
    }
    return out.map((p) => Math.max(0.08, p / maxPeak));
  }, [audioBuffer]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
  }, [audioUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(240, canvas.clientWidth || 480);
    const height = Math.max(64, canvas.clientHeight || 80);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const startRatio = Math.max(0, Math.min(1, startSec / safeDur));
    const endRatio = Math.max(0, Math.min(1, endSec / safeDur));
    const barSlot = width / peaks.length;
    const barW = Math.max(2, barSlot * 0.58);
    const midY = height / 2;

    peaks.forEach((amp, i) => {
      const ratio = (i + 0.5) / peaks.length;
      const insideRange = ratio >= startRatio && ratio <= endRatio;
      const barH = Math.max(4, amp * (height - 14));
      const x = i * barSlot + (barSlot - barW) * 0.5;
      const y = midY - barH * 0.5;

      if (trimMode === 'keep') {
        ctx.fillStyle = insideRange ? '#94A3B8' : 'rgba(148, 163, 184, 0.25)';
      } else {
        ctx.fillStyle = insideRange ? '#EF4444' : '#94A3B8';
      }
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, Math.min(2, barW / 2));
      ctx.fill();
    });
  }, [peaks, startSec, endSec, safeDur, trimMode]);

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
    const targetTime = timeFromClientX(e.clientX);
    setCurrentTime(targetTime);
    if (audioRef.current) {
      audioRef.current.currentTime = targetTime;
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
        const clamped = clampTrimRange(safeDur, Math.min(tSec, endSec - 0.2), endSec, 0.2);
        onChangeRange(clamped.start, clamped.end);
      } else {
        const clamped = clampTrimRange(safeDur, startSec, Math.max(tSec, startSec + 0.2), 0.2);
        onChangeRange(clamped.start, clamped.end);
      }
    };

  const handleHandlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingHandle(null);
  };

  const togglePlay = () => {
    const el = audioRef.current;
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
    const el = audioRef.current;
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
      className="rounded-xl border p-3.5 flex flex-col gap-3"
      style={{
        backgroundColor: 'var(--bg-subcard)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={handleTimeUpdate}
      />

      {/* Play button + live timecode */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="waveform-play-btn"
          onClick={togglePlay}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? t.mediaLab.pauseLabel : t.mediaLab.playLabel}</span>
        </button>

        <div
          dir="ltr"
          data-testid="waveform-time-readout"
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

      {/* Interactive Waveform Track */}
      <div
        ref={trackRef}
        dir="ltr"
        data-testid="audio-waveform-track"
        onPointerDown={handleTrackPointerDown}
        className="relative h-20 rounded-xl border overflow-hidden select-none touch-none cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <canvas
          ref={canvasRef}
          data-testid="audio-waveform-canvas"
          className="w-full h-full block"
        />

        {/* Highlight / Cut Overlay Band */}
        <div
          className="absolute top-0 bottom-0 pointer-events-none"
          style={{
            left: `${startPct}%`,
            width: `${Math.max(0, endPct - startPct)}%`,
            backgroundColor:
              trimMode === 'keep' ? 'rgba(148, 163, 184, 0.14)' : 'rgba(239, 68, 68, 0.18)',
            borderLeft: `2px solid ${trimMode === 'keep' ? '#94A3B8' : '#EF4444'}`,
            borderRight: `2px solid ${trimMode === 'keep' ? '#94A3B8' : '#EF4444'}`,
          }}
        />

        {/* Playback Cursor */}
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
          data-testid="audio-trim-handle-start"
          aria-label={t.mediaLab.trimFromLabel}
          onPointerDown={handleHandlePointerDown('start')}
          onPointerMove={handleHandlePointerMove('start')}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-12 rounded-md border flex items-center justify-center touch-none cursor-ew-resize"
          style={{
            left: `${startPct}%`,
            backgroundColor: trimMode === 'keep' ? '#647082' : '#DC2626',
            borderColor: 'rgba(255,255,255,0.7)',
          }}
        >
          <span className="w-0.5 h-5 rounded-full bg-white/80" />
        </button>

        {/* End Trim Handle */}
        <button
          type="button"
          data-testid="audio-trim-handle-end"
          aria-label={t.mediaLab.trimToLabel}
          onPointerDown={handleHandlePointerDown('end')}
          onPointerMove={handleHandlePointerMove('end')}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-12 rounded-md border flex items-center justify-center touch-none cursor-ew-resize"
          style={{
            left: `${endPct}%`,
            backgroundColor: trimMode === 'keep' ? '#647082' : '#DC2626',
            borderColor: 'rgba(255,255,255,0.7)',
          }}
        >
          <span className="w-0.5 h-5 rounded-full bg-white/80" />
        </button>
      </div>

      {/* Dual-Mode Trim Toggle + From / To Time Readout */}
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
                data-testid={`audio-trim-mode-${opt.id}`}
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
