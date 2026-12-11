import JSZip from 'jszip';
import { CropAspect, ImageTargetFormat, NormalizedCropRect } from '../types/app';
import {
  buildOutputFilename,
  computeCropRectFromNormalized,
  computeOrientedDimensions,
  computeTargetDimensions,
  getFileExtension,
  mimeFromImageFormat,
} from './fileHelpers';
import { encodeIcoBlobFromPngs } from './icoEncoder';

export interface ImageConvertOptions {
  targetFormat: ImageTargetFormat;
  quality: number; // 10 - 100
  jpgBackground: string;
  maxDimension: number | null;
  cropAspect: CropAspect;
  normalizedCrop?: NormalizedCropRect | null;
  rotationDeg: number;
  flipH?: boolean;
  flipV?: boolean;
  icoSize: number; // 32, 48, 64, 128, 256
  sequentialRename: boolean;
  index: number;
}

export interface DecodedImageSource {
  drawable: HTMLImageElement;
  width: number;
  height: number;
  revokeUrl: () => void;
}

function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const viewBoxMatch = svgText.match(/viewBox\s*=\s*["']\s*([-\d.]+)[,\s]+([-\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)\s*["']/i);
  const widthMatch = svgText.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const heightMatch = svgText.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);

  let width = widthMatch ? parseFloat(widthMatch[1]) : 0;
  let height = heightMatch ? parseFloat(heightMatch[1]) : 0;

  if ((!width || !height) && viewBoxMatch) {
    width = parseFloat(viewBoxMatch[3]);
    height = parseFloat(viewBoxMatch[4]);
  }

  if (!Number.isFinite(width) || width <= 0) width = 1024;
  if (!Number.isFinite(height) || height <= 0) height = 1024;

  // Ensure crisp high-res rasterization for small SVGs
  const minSide = Math.min(width, height);
  if (minSide < 512) {
    const scale = 512 / minSide;
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  return { width: Math.round(width), height: Math.round(height) };
}

export async function decodeImageFile(file: File): Promise<DecodedImageSource> {
  const ext = getFileExtension(file.name);
  const isSvg = file.type === 'image/svg+xml' || ext === 'svg';

  if (isSvg) {
    const rawSvg = await file.text();
    const dims = parseSvgDimensions(rawSvg);
    const svgBlob = new Blob([rawSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await loadImageElement(url, dims.width, dims.height);
      const finalWidth = img.naturalWidth > 0 ? Math.max(img.naturalWidth, dims.width) : dims.width;
      const finalHeight = img.naturalHeight > 0 ? Math.max(img.naturalHeight, dims.height) : dims.height;
      return {
        drawable: img,
        width: finalWidth,
        height: finalHeight,
        revokeUrl: () => URL.revokeObjectURL(url),
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(url);
    return {
      drawable: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      revokeUrl: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function loadImageElement(src: string, fallbackWidth?: number, fallbackHeight?: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    if (fallbackWidth) img.width = fallbackWidth;
    if (fallbackHeight) img.height = fallbackHeight;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode ${mime}`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality
    );
  });
}

/**
 * Renders the source image with rotation and flip applied into an oriented canvas
 * matching what the interactive cropper displays.
 */
function renderOrientedCanvas(
  source: DecodedImageSource,
  rotationDeg: number,
  flipH: boolean,
  flipV: boolean
): HTMLCanvasElement {
  const oriented = computeOrientedDimensions(source.width, source.height, rotationDeg);
  const canvas = document.createElement('canvas');
  canvas.width = oriented.width;
  canvas.height = oriented.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D Canvas context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const normalizedRot = ((rotationDeg % 360) + 360) % 360;
  ctx.save();
  ctx.translate(oriented.width / 2, oriented.height / 2);
  ctx.rotate((normalizedRot * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(
    source.drawable,
    -source.width / 2,
    -source.height / 2,
    source.width,
    source.height
  );
  ctx.restore();

  return canvas;
}

function renderToCanvas(
  source: DecodedImageSource,
  cropAspect: CropAspect,
  rotationDeg: number,
  targetWidth: number,
  targetHeight: number,
  fillBackground: string | null,
  normalizedCrop?: NormalizedCropRect | null,
  flipH = false,
  flipV = false
): HTMLCanvasElement {
  const orientedCanvas = renderOrientedCanvas(source, rotationDeg, flipH, flipV);
  const crop = computeCropRectFromNormalized(
    orientedCanvas.width,
    orientedCanvas.height,
    normalizedCrop,
    cropAspect
  );

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D Canvas context unavailable');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  } else {
    ctx.clearRect(0, 0, targetWidth, targetHeight);
  }

  ctx.drawImage(
    orientedCanvas,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    targetWidth,
    targetHeight
  );

  return canvas;
}

export interface ConvertedImageResult {
  blob: Blob;
  previewBlob: Blob | null; // PNG preview for formats like ICO that browsers fail to render in <img>
  outputWidth: number;
  outputHeight: number;
  sourceWidth: number;
  sourceHeight: number;
  outputName: string;
}

export async function convertImageFile(
  file: File,
  options: ImageConvertOptions
): Promise<ConvertedImageResult> {
  const decoded = await decodeImageFile(file);
  try {
    const oriented = computeOrientedDimensions(decoded.width, decoded.height, options.rotationDeg);
    const crop = computeCropRectFromNormalized(
      oriented.width,
      oriented.height,
      options.normalizedCrop,
      options.cropAspect
    );

    if (options.targetFormat === ImageTargetFormat.ICO) {
      const icoDimension = Math.min(256, Math.max(16, options.icoSize || 256));
      const canvas = renderToCanvas(
        decoded,
        options.cropAspect,
        options.rotationDeg,
        icoDimension,
        icoDimension,
        null,
        options.normalizedCrop,
        Boolean(options.flipH),
        Boolean(options.flipV)
      );
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const icoBlob = encodeIcoBlobFromPngs([
        { width: icoDimension, height: icoDimension, pngBytes },
      ]);
      return {
        blob: icoBlob,
        previewBlob: pngBlob,
        outputWidth: icoDimension,
        outputHeight: icoDimension,
        sourceWidth: decoded.width,
        sourceHeight: decoded.height,
        outputName: buildOutputFilename(
          file.name,
          options.targetFormat,
          options.sequentialRename,
          options.index
        ),
      };
    }

    const targetDims = computeTargetDimensions(
      crop.sw,
      crop.sh,
      0, // Already oriented in renderOrientedCanvas
      options.maxDimension
    );

    const fillBg =
      options.targetFormat === ImageTargetFormat.JPG
        ? options.jpgBackground || '#FFFFFF'
        : null;

    const canvas = renderToCanvas(
      decoded,
      options.cropAspect,
      options.rotationDeg,
      targetDims.width,
      targetDims.height,
      fillBg,
      options.normalizedCrop,
      Boolean(options.flipH),
      Boolean(options.flipV)
    );

    const mime = mimeFromImageFormat(options.targetFormat);
    const qualityRatio = Math.max(0.1, Math.min(1, options.quality / 100));
    const blob = await canvasToBlob(
      canvas,
      mime,
      options.targetFormat === ImageTargetFormat.PNG ? undefined : qualityRatio
    );

    return {
      blob,
      previewBlob: null,
      outputWidth: targetDims.width,
      outputHeight: targetDims.height,
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      outputName: buildOutputFilename(
        file.name,
        options.targetFormat,
        options.sequentialRename,
        options.index
      ),
    };
  } finally {
    decoded.revokeUrl();
  }
}

export async function generateBatchZip(
  items: { outputName: string; outputBlob: Blob }[]
): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of items) {
    let finalName = item.outputName;
    const count = usedNames.get(finalName) || 0;
    if (count > 0) {
      const dotIdx = finalName.lastIndexOf('.');
      const stem = dotIdx > 0 ? finalName.slice(0, dotIdx) : finalName;
      const ext = dotIdx > 0 ? finalName.slice(dotIdx) : '';
      finalName = `${stem}_${count + 1}${ext}`;
    }
    usedNames.set(item.outputName, count + 1);
    zip.file(finalName, item.outputBlob);
  }

  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export interface IconPackSummary {
  zipBlob: Blob;
  entries: { name: string; sizeBytes: number; dimensionLabel: string }[];
}

export async function generateAppIconPackZip(file: File): Promise<IconPackSummary> {
  const decoded = await decodeImageFile(file);
  try {
    const zip = new JSZip();
    const entries: { name: string; sizeBytes: number; dimensionLabel: string }[] = [];

    const renderSquarePngBytes = async (size: number): Promise<Uint8Array> => {
      const canvas = renderToCanvas(decoded, CropAspect.Square, 0, size, size, null);
      const blob = await canvasToBlob(canvas, 'image/png');
      return new Uint8Array(await blob.arrayBuffer());
    };

    // 1. Multi-resolution favicon.ico (32x32 + 48x48)
    const png32 = await renderSquarePngBytes(32);
    const png48 = await renderSquarePngBytes(48);
    const faviconBlob = encodeIcoBlobFromPngs([
      { width: 32, height: 32, pngBytes: png32 },
      { width: 48, height: 48, pngBytes: png48 },
    ]);
    zip.file('favicon.ico', faviconBlob);
    entries.push({
      name: 'favicon.ico',
      sizeBytes: faviconBlob.size,
      dimensionLabel: '32×32 + 48×48',
    });

    // 2. Standard app PNG sizes
    const targets: { name: string; size: number }[] = [
      { name: 'apple-touch-icon-180.png', size: 180 },
      { name: 'icon-192.png', size: 192 },
      { name: 'icon-512.png', size: 512 },
      { name: 'icon-1024.png', size: 1024 },
    ];

    for (const target of targets) {
      const bytes = await renderSquarePngBytes(target.size);
      zip.file(target.name, bytes);
      entries.push({
        name: target.name,
        sizeBytes: bytes.byteLength,
        dimensionLabel: `${target.size}×${target.size}`,
      });
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    return { zipBlob, entries };
  } finally {
    decoded.revokeUrl();
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as Data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
