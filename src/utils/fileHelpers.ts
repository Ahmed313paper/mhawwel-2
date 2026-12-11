import { CropAspect, ImageTargetFormat, NormalizedCropRect } from '../types/app';

export type DetectedFileCategory = 'image' | 'document' | 'media' | 'unknown';

export type DetectedSubkind =
  | 'image'
  | 'pdf'
  | 'text-data'
  | 'subtitle'
  | 'audio'
  | 'video'
  | 'unknown';

export interface DetectedFileInfo {
  category: DetectedFileCategory;
  subkind: DetectedSubkind;
  extension: string;
  mime: string;
  suggestedImageTargets: ImageTargetFormat[];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  const formatted = exp === 0 ? `${Math.round(value)}` : value >= 100 ? value.toFixed(0) : value.toFixed(1);
  return `${formatted} ${units[exp]}`;
}

export function computeSavingsPercent(sourceBytes: number, targetBytes: number): number {
  if (!Number.isFinite(sourceBytes) || sourceBytes <= 0 || !Number.isFinite(targetBytes)) {
    return 0;
  }
  return Math.round(((sourceBytes - targetBytes) / sourceBytes) * 100);
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot === -1 || lastDot === filename.length - 1) return '';
  return filename.slice(lastDot + 1).toLowerCase();
}

export function getBaseName(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function mimeFromImageFormat(format: ImageTargetFormat): string {
  switch (format) {
    case ImageTargetFormat.PNG:
      return 'image/png';
    case ImageTargetFormat.JPG:
      return 'image/jpeg';
    case ImageTargetFormat.WEBP:
      return 'image/webp';
    case ImageTargetFormat.ICO:
      return 'image/x-icon';
  }
}

export function extFromImageFormat(format: ImageTargetFormat): string {
  switch (format) {
    case ImageTargetFormat.PNG:
      return 'png';
    case ImageTargetFormat.JPG:
      return 'jpg';
    case ImageTargetFormat.WEBP:
      return 'webp';
    case ImageTargetFormat.ICO:
      return 'ico';
  }
}

export function buildOutputFilename(
  originalName: string,
  targetFormat: ImageTargetFormat,
  sequentialRename: boolean,
  index: number
): string {
  const ext = extFromImageFormat(targetFormat);
  if (sequentialRename) {
    const padded = String(index + 1).padStart(2, '0');
    return `Muhawwil_${padded}.${ext}`;
  }
  const base = getBaseName(originalName) || 'image';
  return `${base}.${ext}`;
}

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'avif']);
const PDF_EXTS = new Set(['pdf']);
const TEXT_DATA_EXTS = new Set(['txt', 'md', 'markdown', 'html', 'htm', 'csv', 'json']);
const SUBTITLE_EXTS = new Set(['srt', 'vtt']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v']);

export function detectFileInfo(file: { name: string; type?: string }): DetectedFileInfo {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) {
    const allTargets = [
      ImageTargetFormat.WEBP,
      ImageTargetFormat.PNG,
      ImageTargetFormat.JPG,
      ImageTargetFormat.ICO,
    ];
    const normalizedExt = ext === 'jpeg' ? 'jpg' : ext;
    const filtered = allTargets.filter((fmt) => fmt !== normalizedExt);
    return {
      category: 'image',
      subkind: 'image',
      extension: ext || mime.replace('image/', '') || 'img',
      mime: mime || `image/${ext || 'png'}`,
      suggestedImageTargets: filtered.length > 0 ? filtered : allTargets,
    };
  }

  if (mime === 'application/pdf' || PDF_EXTS.has(ext)) {
    return {
      category: 'document',
      subkind: 'pdf',
      extension: ext || 'pdf',
      mime: mime || 'application/pdf',
      suggestedImageTargets: [],
    };
  }

  if (SUBTITLE_EXTS.has(ext) || mime === 'text/vtt' || mime === 'application/x-subrip') {
    return {
      category: 'document',
      subkind: 'subtitle',
      extension: ext || 'srt',
      mime: mime || 'text/plain',
      suggestedImageTargets: [],
    };
  }

  if (
    TEXT_DATA_EXTS.has(ext) ||
    mime.startsWith('text/') ||
    mime === 'application/json'
  ) {
    return {
      category: 'document',
      subkind: 'text-data',
      extension: ext || 'txt',
      mime: mime || 'text/plain',
      suggestedImageTargets: [],
    };
  }

  if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) {
    return {
      category: 'media',
      subkind: 'audio',
      extension: ext || 'audio',
      mime: mime || 'audio/mpeg',
      suggestedImageTargets: [],
    };
  }

  if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) {
    return {
      category: 'media',
      subkind: 'video',
      extension: ext || 'mp4',
      mime: mime || 'video/mp4',
      suggestedImageTargets: [],
    };
  }

  return {
    category: 'unknown',
    subkind: 'unknown',
    extension: ext || 'bin',
    mime: mime || 'application/octet-stream',
    suggestedImageTargets: [],
  };
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function computeCropRect(
  sourceWidth: number,
  sourceHeight: number,
  aspect: CropAspect
): CropRect {
  if (
    aspect === CropAspect.Original ||
    aspect === CropAspect.Free ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight };
  }

  let targetRatio = sourceWidth / sourceHeight;
  if (aspect === CropAspect.Square) targetRatio = 1;
  else if (aspect === CropAspect.Portrait) targetRatio = 4 / 5;
  else if (aspect === CropAspect.Wide) targetRatio = 16 / 9;

  const currentRatio = sourceWidth / sourceHeight;

  if (currentRatio > targetRatio) {
    // Too wide: crop width centered
    const sw = Math.max(1, Math.round(sourceHeight * targetRatio));
    const sx = Math.round((sourceWidth - sw) / 2);
    return { sx, sy: 0, sw, sh: sourceHeight };
  } else {
    // Too tall: crop height centered
    const sh = Math.max(1, Math.round(sourceWidth / targetRatio));
    const sy = Math.round((sourceHeight - sh) / 2);
    return { sx: 0, sy, sw: sourceWidth, sh };
  }
}

export function computeOrientedDimensions(
  sourceWidth: number,
  sourceHeight: number,
  rotationDeg: number
): { width: number; height: number } {
  const normalizedRot = ((rotationDeg % 360) + 360) % 360;
  if (normalizedRot === 90 || normalizedRot === 270) {
    return { width: Math.max(1, sourceHeight), height: Math.max(1, sourceWidth) };
  }
  return { width: Math.max(1, sourceWidth), height: Math.max(1, sourceHeight) };
}

export function computeDefaultNormalizedCrop(
  orientedWidth: number,
  orientedHeight: number,
  aspect: CropAspect
): NormalizedCropRect {
  if (
    aspect === CropAspect.Original ||
    aspect === CropAspect.Free ||
    orientedWidth <= 0 ||
    orientedHeight <= 0
  ) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const rect = computeCropRect(orientedWidth, orientedHeight, aspect);
  return {
    x: rect.sx / orientedWidth,
    y: rect.sy / orientedHeight,
    width: rect.sw / orientedWidth,
    height: rect.sh / orientedHeight,
  };
}

export function computeCropRectFromNormalized(
  orientedWidth: number,
  orientedHeight: number,
  normalized: NormalizedCropRect | null | undefined,
  fallbackAspect: CropAspect = CropAspect.Original
): CropRect {
  if (!normalized || orientedWidth <= 0 || orientedHeight <= 0) {
    return computeCropRect(orientedWidth, orientedHeight, fallbackAspect);
  }
  const x = Math.max(0, Math.min(1, normalized.x));
  const y = Math.max(0, Math.min(1, normalized.y));
  const w = Math.max(0.02, Math.min(1 - x, normalized.width));
  const h = Math.max(0.02, Math.min(1 - y, normalized.height));

  const sx = Math.max(0, Math.min(orientedWidth - 1, Math.round(x * orientedWidth)));
  const sy = Math.max(0, Math.min(orientedHeight - 1, Math.round(y * orientedHeight)));
  const sw = Math.max(1, Math.min(orientedWidth - sx, Math.round(w * orientedWidth)));
  const sh = Math.max(1, Math.min(orientedHeight - sy, Math.round(h * orientedHeight)));
  return { sx, sy, sw, sh };
}

export function computeTargetDimensions(
  croppedWidth: number,
  croppedHeight: number,
  rotationDeg: number,
  maxDimension: number | null
): { width: number; height: number } {
  const normalizedRot = ((rotationDeg % 360) + 360) % 360;
  const rotatedW = normalizedRot === 90 || normalizedRot === 270 ? croppedHeight : croppedWidth;
  const rotatedH = normalizedRot === 90 || normalizedRot === 270 ? croppedWidth : croppedHeight;

  if (!maxDimension || maxDimension <= 0) {
    return { width: Math.max(1, rotatedW), height: Math.max(1, rotatedH) };
  }

  const longest = Math.max(rotatedW, rotatedH);
  if (longest <= maxDimension) {
    return { width: Math.max(1, rotatedW), height: Math.max(1, rotatedH) };
  }

  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(rotatedW * scale)),
    height: Math.max(1, Math.round(rotatedH * scale)),
  };
}
