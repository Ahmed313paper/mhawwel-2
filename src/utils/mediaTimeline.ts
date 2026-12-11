import { TrimMode } from '../types/app';

export interface TimeSegment {
  start: number;
  end: number;
}

export function clampTrimRange(
  durationSec: number,
  startSec: number,
  endSec: number,
  minGapSec = 0.25
): { start: number; end: number } {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 1;
  const gap = Math.min(minGapSec, safeDur * 0.25);
  let start = Math.max(0, Math.min(startSec, Math.max(0, safeDur - gap)));
  let end = Math.min(safeDur, Math.max(start + gap, endSec));
  if (end - start < gap) {
    start = Math.max(0, safeDur - gap);
    end = safeDur;
  }
  return { start, end };
}

/**
 * Computes active time ranges from duration + trim mode ('keep' or 'cut-middle').
 */
export function buildActiveTimeRanges(
  durationSec: number,
  mode: TrimMode,
  startSec: number,
  endSec: number
): TimeSegment[] {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDur <= 0) return [];

  const { start, end } = clampTrimRange(safeDur, startSec, endSec, 0.1);

  if (mode === 'keep') {
    return [{ start, end }];
  }

  // 'cut-middle': retain [0 -> start] and [end -> duration]
  const segments: TimeSegment[] = [];
  if (start > 0.04) {
    segments.push({ start: 0, end: start });
  }
  if (safeDur - end > 0.04) {
    segments.push({ start: end, end: safeDur });
  }
  if (segments.length === 0) {
    // Fallback if user selected entire clip to cut
    return [{ start: 0, end: Math.min(safeDur, 0.5) }];
  }
  return segments;
}

export function computeTotalSegmentDuration(segments: TimeSegment[]): number {
  return segments.reduce((sum, seg) => sum + Math.max(0, seg.end - seg.start), 0);
}

/**
 * Maps an output timeline timestamp (0..totalDuration) into the corresponding
 * source media timestamp across non-contiguous segments.
 */
export function mapOutputTimeToSource(segments: TimeSegment[], outputTimeSec: number): number {
  if (segments.length === 0) return 0;
  let remaining = Math.max(0, outputTimeSec);
  for (const seg of segments) {
    const len = Math.max(0, seg.end - seg.start);
    if (remaining <= len) {
      return seg.start + remaining;
    }
    remaining -= len;
  }
  const last = segments[segments.length - 1];
  return last.end;
}

export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const centis = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}
