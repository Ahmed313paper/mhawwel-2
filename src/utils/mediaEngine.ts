import { TrimMode } from '../types/app';
import { encodeAnimatedGifBlob, GifFrameInput } from './gifEncoder';
import {
  buildActiveTimeRanges,
  computeTotalSegmentDuration,
  mapOutputTimeToSource,
  TimeSegment,
} from './mediaTimeline';
import {
  AudioTrimOptions,
  encodeWavBlobFromAudioBuffer,
  spliceAudioChannelData,
  WavEncodeOptions,
} from './wavEncoder';

export interface AudioFormatOption {
  id: string;
  label: string;
  extension: string;
  mimeType: string;
}

export function detectSupportedAudioFormats(): AudioFormatOption[] {
  const formats: AudioFormatOption[] = [
    {
      id: 'wav',
      label: 'WAV (Lossless PCM 100%)',
      extension: 'wav',
      mimeType: 'audio/wav',
    },
  ];

  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    const candidates: AudioFormatOption[] = [
      {
        id: 'webm-opus',
        label: 'WEBM (Opus)',
        extension: 'webm',
        mimeType: 'audio/webm;codecs=opus',
      },
      {
        id: 'ogg-opus',
        label: 'OGG (Opus)',
        extension: 'ogg',
        mimeType: 'audio/ogg;codecs=opus',
      },
      {
        id: 'm4a-mp4',
        label: 'M4A (MP4 Audio)',
        extension: 'm4a',
        mimeType: 'audio/mp4',
      },
    ];

    for (const candidate of candidates) {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        formats.push(candidate);
      }
    }
  }

  return formats;
}

export function detectSupportedVideoMime(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    const candidates = [
      { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4' },
      { mimeType: 'video/mp4', extension: 'mp4' },
      { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
      { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
      { mimeType: 'video/webm', extension: 'webm' },
    ];
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function decodeAudioBufferFromFile(file: File): Promise<AudioBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser');
  }
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return decoded;
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export function createTrimmedAudioBuffer(
  audioBuffer: AudioBuffer,
  trim?: AudioTrimOptions
): AudioBuffer {
  if (!trim) return audioBuffer;
  const rawChannels: Float32Array[] = [];
  for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
    rawChannels.push(audioBuffer.getChannelData(c));
  }
  const spliced = spliceAudioChannelData(rawChannels, audioBuffer.sampleRate, trim);
  const outLength = Math.max(1, spliced[0]?.length || 1);
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const offline = new (window.OfflineAudioContext || AudioCtx)(
    spliced.length,
    outLength,
    audioBuffer.sampleRate
  );
  const outBuf = offline.createBuffer(spliced.length, outLength, audioBuffer.sampleRate);
  for (let c = 0; c < spliced.length; c++) {
    outBuf.copyToChannel(new Float32Array(spliced[c]), c);
  }
  return outBuf;
}

export function transcodeAudioBufferToWav(
  audioBuffer: AudioBuffer,
  options: WavEncodeOptions,
  trim?: AudioTrimOptions
): Blob {
  return encodeWavBlobFromAudioBuffer(audioBuffer, options, trim);
}

export async function transcodeAudioBufferViaMediaRecorder(
  audioBuffer: AudioBuffer,
  mimeType: string,
  onProgress?: (pct: number) => void,
  trim?: AudioTrimOptions
): Promise<Blob> {
  const workingBuffer = trim ? createTrimmedAudioBuffer(audioBuffer, trim) : audioBuffer;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const dest = ctx.createMediaStreamDestination();
  const source = ctx.createBufferSource();
  source.buffer = workingBuffer;
  source.connect(dest);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(dest.stream, { mimeType });

  return await new Promise<Blob>((resolve, reject) => {
    let progressTimer: number | null = null;
    const startMs = Date.now();
    const totalMs = Math.max(200, workingBuffer.duration * 1000);

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onerror = () => {
      if (progressTimer) window.clearInterval(progressTimer);
      void ctx.close().catch(() => undefined);
      reject(new Error('MediaRecorder audio encoding failed'));
    };

    recorder.onstop = () => {
      if (progressTimer) window.clearInterval(progressTimer);
      onProgress?.(100);
      void ctx.close().catch(() => undefined);
      resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
    };

    source.onended = () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    };

    progressTimer = window.setInterval(() => {
      const elapsed = Date.now() - startMs;
      onProgress?.(Math.min(95, Math.round((elapsed / totalMs) * 100)));
    }, 150);

    recorder.start(100);
    source.start(0);
  });
}

function loadVideoMetadata(video: HTMLVideoElement, srcUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    video.preload = 'auto';
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.onloadedmetadata = () => {
      if (video.duration === Infinity) {
        const onTimeFix = () => {
          video.removeEventListener('timeupdate', onTimeFix);
          video.currentTime = 0;
          resolve();
        };
        video.addEventListener('timeupdate', onTimeFix);
        video.currentTime = 1e10;
      } else {
        resolve();
      }
    };
    video.onerror = () => reject(new Error('Browser cannot decode this video container'));
    video.src = srcUrl;
  });
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const safeTime = Math.max(0, timeSec);
    if (Math.abs(video.currentTime - safeTime) < 0.01 && video.readyState >= 2) {
      resolve();
      return;
    }
    const handleSeeked = () => {
      video.removeEventListener('seeked', handleSeeked);
      resolve();
    };
    video.addEventListener('seeked', handleSeeked);
    video.currentTime = safeTime;
  });
}

/**
 * Extracts audio from a video file with optional Keep Selection or Cut Middle & Merge trim.
 */
export async function extractAudioFromVideoFile(
  file: File,
  targetFormat: AudioFormatOption,
  wavOptions: WavEncodeOptions,
  onProgress?: (pct: number) => void,
  trim?: AudioTrimOptions
): Promise<Blob> {
  try {
    onProgress?.(15);
    const audioBuffer = await decodeAudioBufferFromFile(file);
    onProgress?.(55);
    if (targetFormat.id === 'wav') {
      const wavBlob = transcodeAudioBufferToWav(
        audioBuffer,
        {
          targetSampleRate: wavOptions.targetSampleRate || audioBuffer.sampleRate,
          channels: wavOptions.channels ?? (audioBuffer.numberOfChannels >= 2 ? 2 : 1),
        },
        trim
      );
      onProgress?.(100);
      return wavBlob;
    }
    return await transcodeAudioBufferViaMediaRecorder(
      audioBuffer,
      targetFormat.mimeType,
      (p) => onProgress?.(55 + Math.round(p * 0.45)),
      trim
    );
  } catch {
    // Automatic fallback to <video> + MediaElementAudioSourceNode capture
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = false;
    video.volume = 1;
    try {
      await loadVideoMetadata(video, url);
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      const segments: TimeSegment[] = trim
        ? buildActiveTimeRanges(dur, trim.mode, trim.startSec, trim.endSec)
        : [{ start: 0, end: dur }];

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(video);
      const dest = ctx.createMediaStreamDestination();
      source.connect(dest);

      const fallbackMime =
        targetFormat.id !== 'wav'
          ? targetFormat.mimeType
          : detectSupportedAudioFormats().find((f) => f.id !== 'wav')?.mimeType || 'audio/webm';

      const recorder = new MediaRecorder(dest.stream, { mimeType: fallbackMime });
      const chunks: BlobPart[] = [];
      let segIdx = 0;
      let isJumping = false;

      const recordedBlob = await new Promise<Blob>((resolve, reject) => {
        const totalOut = Math.max(0.1, computeTotalSegmentDuration(segments));
        const timer = window.setInterval(async () => {
          if (isJumping || segIdx >= segments.length) return;
          const activeSeg = segments[segIdx];
          if (video.currentTime >= activeSeg.end - 0.03 || video.ended) {
            if (segIdx + 1 < segments.length) {
              isJumping = true;
              try {
                if (recorder.state === 'recording' && typeof recorder.pause === 'function') {
                  recorder.pause();
                }
              } catch { /* ignore */ }
              segIdx += 1;
              video.pause();
              await seekVideo(video, segments[segIdx].start);
              try {
                if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
                  recorder.resume();
                }
              } catch { /* ignore */ }
              await video.play().catch(() => undefined);
              isJumping = false;
            } else {
              window.clearInterval(timer);
              video.pause();
              if (recorder.state !== 'inactive') recorder.stop();
            }
          } else {
            const doneBefore = segments
              .slice(0, segIdx)
              .reduce((acc, s) => acc + (s.end - s.start), 0);
            const currentInSeg = Math.max(0, video.currentTime - activeSeg.start);
            onProgress?.(Math.min(95, Math.round(((doneBefore + currentInSeg) / totalOut) * 100)));
          }
        }, 60);

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onerror = () => {
          window.clearInterval(timer);
          void ctx.close().catch(() => undefined);
          reject(new Error('Audio extraction failed on this video'));
        };
        recorder.onstop = () => {
          window.clearInterval(timer);
          void ctx.close().catch(() => undefined);
          resolve(new Blob(chunks, { type: fallbackMime.split(';')[0] }));
        };

        void seekVideo(video, segments[0].start).then(() => {
          recorder.start(100);
          void video.play().catch((err) => {
            window.clearInterval(timer);
            reject(err);
          });
        });
      });

      if (targetFormat.id === 'wav') {
        const buf = await new File([recordedBlob], 'temp.webm', { type: recordedBlob.type }).arrayBuffer();
        const ctx2 = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        try {
          const decoded = await ctx2.decodeAudioData(buf);
          onProgress?.(100);
          return transcodeAudioBufferToWav(decoded, wavOptions);
        } finally {
          await ctx2.close().catch(() => undefined);
        }
      }
      onProgress?.(100);
      return recordedBlob;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export interface GifConvertOptions {
  trimMode: TrimMode;
  startSec: number;
  endSec: number;
  width: 320 | 480;
  fps: 8 | 12 | 15;
}

export async function convertVideoToGifFile(
  file: File,
  opts: GifConvertOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  try {
    await loadVideoMetadata(video, url);
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
    const rawSegments = buildActiveTimeRanges(duration, opts.trimMode, opts.startSec, opts.endSec);
    const totalAvailable = computeTotalSegmentDuration(rawSegments);
    const segmentDuration = Math.min(15, Math.max(0.5, totalAvailable));

    const targetW = opts.width;
    const vw = video.videoWidth || 480;
    const vh = video.videoHeight || 270;
    const targetH = Math.max(2, Math.round((vh / vw) * targetW));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');

    const totalFrames = Math.max(2, Math.min(225, Math.round(segmentDuration * opts.fps)));
    const delayMs = Math.round(1000 / opts.fps);
    const frames: GifFrameInput[] = [];

    for (let i = 0; i < totalFrames; i++) {
      const outTime = i / opts.fps;
      const srcTimestamp = mapOutputTimeToSource(rawSegments, outTime);
      await seekVideo(video, Math.min(duration - 0.02, srcTimestamp));
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      frames.push({
        rgba: new Uint8ClampedArray(imageData.data),
        delayMs,
      });
      onProgress?.(Math.round(((i + 1) / totalFrames) * 85));
    }

    const gifBlob = encodeAnimatedGifBlob(targetW, targetH, frames);
    onProgress?.(100);
    return gifBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface VideoCompressOptions {
  resolution: 'original' | 720 | 480 | 360;
  bitrateTier: 'high' | 'balanced' | 'compact';
  trim?: AudioTrimOptions;
}

export async function compressVideoClipFile(
  file: File,
  opts: VideoCompressOptions,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; extension: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = false;

  try {
    await loadVideoMetadata(video, url);
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;

    const targetH = opts.resolution === 'original' ? vh : Math.min(vh, opts.resolution);
    const targetW =
      opts.resolution === 'original'
        ? Math.max(2, vw & ~1)
        : Math.max(2, Math.round((vw / vh) * targetH) & ~1);
    const evenH = Math.max(2, targetH & ~1);

    const segments: TimeSegment[] = opts.trim
      ? buildActiveTimeRanges(dur, opts.trim.mode, opts.trim.startSec, opts.trim.endSec)
      : [{ start: 0, end: dur }];
    const totalOutDur = Math.max(0.1, computeTotalSegmentDuration(segments));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = evenH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    const videoStream = canvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    let audioCtx: AudioContext | null = null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => combinedTracks.push(tr));
    } catch {
      // Video may have no audio track; continue video-only cleanly
    }

    const combinedStream = new MediaStream(combinedTracks);
    const { mimeType, extension } = detectSupportedVideoMime();

    const videoBitsPerSecond =
      opts.resolution === 'original'
        ? 8_000_000
        : opts.bitrateTier === 'high'
          ? 2_200_000
          : opts.bitrateTier === 'balanced'
            ? 1_000_000
            : 450_000;

    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond,
    });
    const chunks: BlobPart[] = [];
    let rafId = 0;
    let segIdx = 0;
    let isSwitchingSegment = false;

    const blob = await new Promise<Blob>((resolve, reject) => {
      const finishRecording = () => {
        cancelAnimationFrame(rafId);
        video.pause();
        ctx.drawImage(video, 0, 0, targetW, evenH);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      const drawLoop = () => {
        if (isSwitchingSegment) return;
        const activeSeg = segments[segIdx];
        if (!activeSeg) {
          finishRecording();
          return;
        }

        if (video.currentTime >= activeSeg.end - 0.025 || video.ended) {
          if (segIdx + 1 < segments.length) {
            isSwitchingSegment = true;
            cancelAnimationFrame(rafId);
            video.pause();
            try {
              if (recorder.state === 'recording' && typeof recorder.pause === 'function') {
                recorder.pause();
              }
            } catch { /* ignore */ }
            segIdx += 1;
            void seekVideo(video, segments[segIdx].start).then(() => {
              ctx.drawImage(video, 0, 0, targetW, evenH);
              try {
                if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
                  recorder.resume();
                }
              } catch { /* ignore */ }
              isSwitchingSegment = false;
              void video.play().then(() => {
                rafId = requestAnimationFrame(drawLoop);
              });
            });
            return;
          } else {
            finishRecording();
            return;
          }
        }

        if (!video.paused && !video.ended) {
          ctx.drawImage(video, 0, 0, targetW, evenH);
          const doneBefore = segments
            .slice(0, segIdx)
            .reduce((acc, s) => acc + (s.end - s.start), 0);
          const inSeg = Math.max(0, video.currentTime - activeSeg.start);
          onProgress?.(Math.min(96, Math.round(((doneBefore + inSeg) / totalOutDur) * 100)));
          rafId = requestAnimationFrame(drawLoop);
        }
      };

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = () => {
        cancelAnimationFrame(rafId);
        reject(new Error('Video compression failed in MediaRecorder'));
      };
      recorder.onstop = () => {
        cancelAnimationFrame(rafId);
        onProgress?.(100);
        resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
      };

      video.onended = () => {
        if (!isSwitchingSegment) {
          finishRecording();
        }
      };

      void seekVideo(video, segments[0].start).then(() => {
        ctx.drawImage(video, 0, 0, targetW, evenH);
        recorder.start(200);
        void video
          .play()
          .then(() => {
            drawLoop();
          })
          .catch((err) => {
            cancelAnimationFrame(rafId);
            reject(err);
          });
      });
    });

    if (audioCtx) {
      await audioCtx.close().catch(() => undefined);
    }

    return { blob, extension, width: targetW, height: evenH };
  } finally {
    URL.revokeObjectURL(url);
  }
}
