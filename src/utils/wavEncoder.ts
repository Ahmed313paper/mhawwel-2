import { TrimMode } from '../types/app';

/**
 * Pure TypeScript RIFF/PCM 16-bit WAV binary encoder.
 * Supports arbitrary input sample rates, linear resampling (e.g. 44.1kHz / 22.05kHz),
 * Mono / Stereo channel mixdown, and dual-mode trimming (Keep Selection / Cut Middle with 5ms crossfade).
 */

export interface WavEncodeOptions {
  targetSampleRate?: number; // e.g. 44100 or 22050
  channels?: 1 | 2;
}

export interface AudioTrimOptions {
  mode: TrimMode;
  startSec: number;
  endSec: number;
}

/**
 * Splices Float32Array PCM channels according to TrimMode:
 * - 'keep': slices [startSec -> endSec]
 * - 'cut-middle': concatenates [0 -> startSec] + [endSec -> total] with a 5ms linear crossfade
 *   at the join boundary to eliminate clicks/pops.
 */
export function spliceAudioChannelData(
  channelArrays: Float32Array[],
  sampleRate: number,
  trim?: AudioTrimOptions
): Float32Array[] {
  if (!trim || channelArrays.length === 0 || channelArrays[0].length === 0 || sampleRate <= 0) {
    return channelArrays;
  }

  const totalSamples = channelArrays[0].length;
  const startSample = Math.max(0, Math.min(totalSamples, Math.round(trim.startSec * sampleRate)));
  const endSample = Math.max(startSample, Math.min(totalSamples, Math.round(trim.endSec * sampleRate)));

  if (trim.mode === 'keep') {
    if (startSample === 0 && endSample === totalSamples) {
      return channelArrays;
    }
    const safeEnd = Math.max(startSample + 1, endSample);
    return channelArrays.map((ch) => ch.slice(startSample, Math.min(totalSamples, safeEnd)));
  }

  // 'cut-middle': keep [0 -> startSample] + [endSample -> totalSamples]
  if (endSample <= startSample) {
    return channelArrays;
  }

  const headLen = startSample;
  const tailLen = totalSamples - endSample;

  if (headLen === 0 && tailLen === 0) {
    // Everything cut -> return tiny 1-frame silence to keep valid buffer
    return channelArrays.map(() => new Float32Array(1));
  }
  if (headLen === 0) {
    return channelArrays.map((ch) => ch.slice(endSample));
  }
  if (tailLen === 0) {
    return channelArrays.map((ch) => ch.slice(0, headLen));
  }

  // 5ms linear crossfade across join boundary
  const crossfadeTarget = Math.max(1, Math.round(sampleRate * 0.005));
  const fadeLen = Math.min(crossfadeTarget, headLen, tailLen);
  const outLen = headLen + tailLen - fadeLen;

  return channelArrays.map((ch) => {
    const out = new Float32Array(outLen);
    const preFadeLen = headLen - fadeLen;

    // 1. Copy untouched head before crossfade
    if (preFadeLen > 0) {
      out.set(ch.subarray(0, preFadeLen), 0);
    }

    // 2. Linear crossfade over fadeLen samples
    for (let i = 0; i < fadeLen; i++) {
      const alpha = fadeLen === 1 ? 0.5 : i / (fadeLen - 1);
      const sampleA = ch[preFadeLen + i];
      const sampleB = ch[endSample + i];
      out[preFadeLen + i] = sampleA * (1 - alpha) + sampleB * alpha;
    }

    // 3. Copy remaining tail after crossfade
    if (tailLen > fadeLen) {
      out.set(ch.subarray(endSample + fadeLen), preFadeLen + fadeLen);
    }

    return out;
  });
}

export function resampleChannel(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || input.length === 0) {
    return input;
  }
  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[Math.min(idx, input.length - 1)];
    const s1 = input[Math.min(idx + 1, input.length - 1)];
    output[i] = s0 + (s1 - s0) * frac;
  }

  return output;
}

export function encodeWavFromChannelData(
  channelArrays: Float32Array[],
  sourceSampleRate: number,
  options: WavEncodeOptions = {}
): Uint8Array {
  if (channelArrays.length === 0 || channelArrays[0].length === 0) {
    throw new Error('Cannot encode empty audio buffer to WAV');
  }

  const targetSampleRate = options.targetSampleRate || sourceSampleRate;
  const numChannels: 1 | 2 = options.channels ?? (channelArrays.length >= 2 ? 2 : 1);

  let left = channelArrays[0];
  let right = channelArrays.length >= 2 ? channelArrays[1] : channelArrays[0];

  if (numChannels === 1 && channelArrays.length >= 2) {
    const mono = new Float32Array(left.length);
    for (let i = 0; i < left.length; i++) {
      mono[i] = 0.5 * (left[i] + right[i]);
    }
    left = mono;
  }

  const resampledLeft = resampleChannel(left, sourceSampleRate, targetSampleRate);
  const resampledRight =
    numChannels === 2
      ? resampleChannel(right, sourceSampleRate, targetSampleRate)
      : null;

  const numFrames = resampledLeft.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = targetSampleRate * blockAlign;
  const dataByteLength = numFrames * blockAlign;
  const totalBytes = 44 + dataByteLength;

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF chunk descriptor
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');

  // fmt sub-chunk
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, resampledLeft[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    offset += 2;

    if (numChannels === 2 && resampledRight) {
      const r = Math.max(-1, Math.min(1, resampledRight[i]));
      view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

export function encodeWavBlobFromAudioBuffer(
  audioBuffer: AudioBuffer,
  options: WavEncodeOptions = {},
  trim?: AudioTrimOptions
): Blob {
  const rawChannels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, audioBuffer.numberOfChannels); c++) {
    rawChannels.push(audioBuffer.getChannelData(c));
  }
  const spliced = spliceAudioChannelData(rawChannels, audioBuffer.sampleRate, trim);
  const bytes = encodeWavFromChannelData(spliced, audioBuffer.sampleRate, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'audio/wav' });
}
