import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOutputFilename,
  computeCropRect,
  computeCropRectFromNormalized,
  computeDefaultNormalizedCrop,
  computeOrientedDimensions,
  computeSavingsPercent,
  computeTargetDimensions,
  detectFileInfo,
  formatBytes,
} from './fileHelpers';
import { CropAspect, ImageTargetFormat } from '../types/app';

test('formatBytes and computeSavingsPercent format accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024 * 1024 * 2.4), '2.4 MB');
  assert.equal(computeSavingsPercent(1000, 130), 87);
  assert.equal(computeSavingsPercent(1000, 1200), -20);
});

test('buildOutputFilename handles original and sequential Muhawwil_XX naming', () => {
  assert.equal(
    buildOutputFilename('photo.png', ImageTargetFormat.WEBP, false, 0),
    'photo.webp'
  );
  assert.equal(
    buildOutputFilename('photo.png', ImageTargetFormat.ICO, true, 0),
    'Muhawwil_01.ico'
  );
  assert.equal(
    buildOutputFilename('another.svg', ImageTargetFormat.PNG, true, 11),
    'Muhawwil_12.png'
  );
});

test('detectFileInfo identifies images, documents, and media cleanly', () => {
  const pngInfo = detectFileInfo({ name: 'banner.PNG', type: 'image/png' });
  assert.equal(pngInfo.category, 'image');
  assert.equal(pngInfo.suggestedImageTargets.includes(ImageTargetFormat.WEBP), true);
  assert.equal(pngInfo.suggestedImageTargets.includes(ImageTargetFormat.PNG), false);

  const svgInfo = detectFileInfo({ name: 'logo.svg', type: '' });
  assert.equal(svgInfo.category, 'image');
  assert.equal(svgInfo.suggestedImageTargets.length, 4);

  assert.equal(detectFileInfo({ name: 'contract.pdf', type: 'application/pdf' }).category, 'document');
  assert.equal(detectFileInfo({ name: 'clip.mp4', type: 'video/mp4' }).category, 'media');
});

test('computeCropRect and computeTargetDimensions handle aspect crop and 90deg rotation', () => {
  // 1600x800 cropped to 1:1 -> 800x800 centered at sx=400
  const square = computeCropRect(1600, 800, CropAspect.Square);
  assert.deepEqual(square, { sx: 400, sy: 0, sw: 800, sh: 800 });

  // 1600x800 cropped to 4:5 -> 640x800 centered at sx=480
  const portrait = computeCropRect(1600, 800, CropAspect.Portrait);
  assert.deepEqual(portrait, { sx: 480, sy: 0, sw: 640, sh: 800 });

  // Rotated 90deg & constrained to max 500px
  const dims = computeTargetDimensions(1000, 500, 90, 500);
  assert.deepEqual(dims, { width: 250, height: 500 });
});

test('computeOrientedDimensions and normalized crop mapping are pixel-accurate', () => {
  assert.deepEqual(computeOrientedDimensions(1920, 1080, 90), { width: 1080, height: 1920 });
  assert.deepEqual(computeOrientedDimensions(1920, 1080, 180), { width: 1920, height: 1080 });

  const normSquare = computeDefaultNormalizedCrop(2000, 1000, CropAspect.Square);
  assert.equal(normSquare.x, 0.25);
  assert.equal(normSquare.width, 0.5);
  assert.equal(normSquare.height, 1);

  const pixelRect = computeCropRectFromNormalized(2000, 1000, normSquare);
  assert.deepEqual(pixelRect, { sx: 500, sy: 0, sw: 1000, sh: 1000 });
});
