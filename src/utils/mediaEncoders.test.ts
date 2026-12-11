import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeWavFromChannelData, resampleChannel, spliceAudioChannelData } from './wavEncoder';
import { encodeAnimatedGif } from './gifEncoder';
import {
  buildActiveTimeRanges,
  computeTotalSegmentDuration,
  mapOutputTimeToSource,
} from './mediaTimeline';

test('encodeWavFromChannelData writes valid RIFF/WAVE 16-bit PCM header and samples', () => {
  const left = new Float32Array([0, 0.5, -0.5, 1.0]);
  const right = new Float32Array([0, -0.5, 0.5, -1.0]);

  // Stereo at 44100 Hz
  const wavStereo = encodeWavFromChannelData([left, right], 44100, {
    targetSampleRate: 44100,
    channels: 2,
  });

  // 44 header + 4 frames * 2 channels * 2 bytes = 60 bytes
  assert.equal(wavStereo.byteLength, 60);
  const ascii = String.fromCharCode(...wavStereo.slice(0, 4)) + String.fromCharCode(...wavStereo.slice(8, 12));
  assert.equal(ascii, 'RIFFWAVE');

  const dv = new DataView(wavStereo.buffer, wavStereo.byteOffset, wavStereo.byteLength);
  assert.equal(dv.getUint16(20, true), 1); // PCM
  assert.equal(dv.getUint16(22, true), 2); // Stereo
  assert.equal(dv.getUint32(24, true), 44100);
  assert.equal(dv.getUint16(34, true), 16); // 16-bit
  assert.equal(dv.getUint32(40, true), 16); // data bytes

  // Mono downsampled to 22050 Hz
  const wavMono = encodeWavFromChannelData([left, right], 44100, {
    targetSampleRate: 22050,
    channels: 1,
  });
  const dvMono = new DataView(wavMono.buffer, wavMono.byteOffset, wavMono.byteLength);
  assert.equal(dvMono.getUint16(22, true), 1);
  assert.equal(dvMono.getUint32(24, true), 22050);
  assert.equal(resampleChannel(left, 44100, 22050).length, 2);
});

test('spliceAudioChannelData supports keep-segment slicing and cut-middle with 5ms crossfade', () => {
  // 1000 Hz sample rate -> 1 second = 1000 samples; 5ms crossfade = 5 samples
  const sampleRate = 1000;
  const ch = new Float32Array(1000);
  for (let i = 0; i < 400; i++) ch[i] = 1.0; // first 0.4s = +1.0
  for (let i = 400; i < 600; i++) ch[i] = 0.0; // middle 0.4..0.6s = 0.0 (cut region)
  for (let i = 600; i < 1000; i++) ch[i] = -1.0; // last 0.4s = -1.0

  // Keep segment [0.4 -> 0.6]
  const [kept] = spliceAudioChannelData([ch], sampleRate, {
    mode: 'keep',
    startSec: 0.4,
    endSec: 0.6,
  });
  assert.equal(kept.length, 200);
  assert.equal(kept[0], 0);

  // Cut middle [0.4 -> 0.6] -> head 400 + tail 400 - 5ms crossfade (5) = 795 samples
  const [spliced] = spliceAudioChannelData([ch], sampleRate, {
    mode: 'cut-middle',
    startSec: 0.4,
    endSec: 0.6,
  });
  assert.equal(spliced.length, 795);
  // Before crossfade: +1.0
  assert.equal(spliced[394], 1.0);
  // Midpoint of 5-sample linear crossfade (index 395+2=397, alpha=0.5): 0.5*1 + 0.5*(-1) = 0
  assert.ok(Math.abs(spliced[397]) < 0.001);
  // End of crossfade (index 399, alpha=1): -1.0
  assert.equal(spliced[399], -1.0);
});

test('mediaTimeline builds keep and cut-middle segments and maps output timestamps accurately', () => {
  const keepSegs = buildActiveTimeRanges(10, 'keep', 2, 6);
  assert.deepEqual(keepSegs, [{ start: 2, end: 6 }]);
  assert.equal(computeTotalSegmentDuration(keepSegs), 4);
  assert.equal(mapOutputTimeToSource(keepSegs, 1.5), 3.5);

  const cutSegs = buildActiveTimeRanges(10, 'cut-middle', 3, 7);
  assert.deepEqual(cutSegs, [
    { start: 0, end: 3 },
    { start: 7, end: 10 },
  ]);
  assert.equal(computeTotalSegmentDuration(cutSegs), 6);
  assert.equal(mapOutputTimeToSource(cutSegs, 2), 2);
  assert.equal(mapOutputTimeToSource(cutSegs, 4), 8);
});

test('encodeAnimatedGif produces valid GIF89a multi-frame binary with NETSCAPE2.0 loop and 0x3B trailer', () => {
  const w = 16;
  const h = 16;
  const frame1 = new Uint8ClampedArray(w * h * 4);
  const frame2 = new Uint8ClampedArray(w * h * 4);

  for (let i = 0; i < w * h; i++) {
    // Frame 1: Titanium silver
    frame1[i * 4] = 91;
    frame1[i * 4 + 1] = 100;
    frame1[i * 4 + 2] = 114;
    frame1[i * 4 + 3] = 255;

    // Frame 2: Pure white
    frame2[i * 4] = 255;
    frame2[i * 4 + 1] = 255;
    frame2[i * 4 + 2] = 255;
    frame2[i * 4 + 3] = 255;
  }

  const gif = encodeAnimatedGif(w, h, [
    { rgba: frame1, delayMs: 100 },
    { rgba: frame2, delayMs: 120 },
  ]);

  // Header "GIF89a"
  const header = String.fromCharCode(...gif.slice(0, 6));
  assert.equal(header, 'GIF89a');

  // Logical screen width & height
  const dv = new DataView(gif.buffer, gif.byteOffset, gif.byteLength);
  assert.equal(dv.getUint16(6, true), w);
  assert.equal(dv.getUint16(8, true), h);

  // Trailer byte 0x3B
  assert.equal(gif[gif.byteLength - 1], 0x3b);

  // Contains NETSCAPE2.0 signature
  const text = String.fromCharCode(...gif);
  assert.equal(text.includes('NETSCAPE2.0'), true);
});
