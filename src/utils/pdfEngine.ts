import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import QRCode from 'qrcode';
import { PdfPageSize } from '../types/app';
import { parsePageRanges } from './docsTextEngine';
import { decodeImageFile } from './imageEngine';

let workerConfigured = false;
function ensurePdfWorker(): void {
  if (workerConfigured) return;
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    // Graceful fallback if bundler cannot resolve worker URL
  }
  workerConfigured = true;
}

export type ImagesToPdfSize = PdfPageSize | 'image';
export type PdfMarginMode = 'none' | 'medium';

export async function imagesToPdfBlob(
  files: File[],
  pageSize: ImagesToPdfSize,
  marginMode: PdfMarginMode
): Promise<Blob> {
  if (files.length === 0) {
    throw new Error('No images selected');
  }

  const pdfDoc = await PDFDocument.create();
  const marginPt = marginMode === 'medium' ? 32 : 0;

  for (const file of files) {
    const decoded = await decodeImageFile(file);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = decoded.width;
      canvas.height = decoded.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');

      // Render onto white canvas if JPEG or transparent PNG/WEBP/SVG
      const isJpeg =
        file.type === 'image/jpeg' ||
        /\.jpe?g$/i.test(file.name);
      if (isJpeg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(decoded.drawable, 0, 0, canvas.width, canvas.height);

      const mime = isJpeg ? 'image/jpeg' : 'image/png';
      const imgBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to rasterize image'))),
          mime,
          isJpeg ? 0.92 : undefined
        );
      });
      const bytes = new Uint8Array(await imgBlob.arrayBuffer());
      const embedded = isJpeg
        ? await pdfDoc.embedJpg(bytes)
        : await pdfDoc.embedPng(bytes);

      let pageW: number;
      let pageH: number;
      if (pageSize === PdfPageSize.A4) {
        pageW = 595.28;
        pageH = 841.89;
      } else if (pageSize === PdfPageSize.A5) {
        pageW = 419.53;
        pageH = 595.28;
      } else {
        pageW = decoded.width + marginPt * 2;
        pageH = decoded.height + marginPt * 2;
      }

      const page = pdfDoc.addPage([pageW, pageH]);
      const availW = Math.max(10, pageW - marginPt * 2);
      const availH = Math.max(10, pageH - marginPt * 2);
      const scale = Math.min(availW / decoded.width, availH / decoded.height);
      const drawW = decoded.width * scale;
      const drawH = decoded.height * scale;
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;

      page.drawImage(embedded, { x, y, width: drawW, height: drawH });
    } finally {
      decoded.revokeUrl();
    }
  }

  const pdfBytes = await pdfDoc.save();
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export interface RenderedPdfPage {
  pageNumber: number;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

export async function renderPdfToImages(
  file: File,
  scale: 1.5 | 2,
  format: 'png' | 'jpg',
  onProgress?: (done: number, total: number) => void
): Promise<RenderedPdfPage[]> {
  ensurePdfWorker();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const pages: RenderedPdfPage[] = [];

  for (let p = 1; p <= total; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))),
        mime,
        format === 'jpg' ? 0.9 : undefined
      );
    });
    pages.push({
      pageNumber: p,
      blob,
      previewUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
    });
    onProgress?.(p, total);
  }

  return pages;
}

export async function mergePdfFiles(files: File[]): Promise<Blob> {
  if (files.length < 2) {
    throw new Error('Select at least 2 PDF files to merge');
  }
  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const outBytes = await merged.save();
  const copy = new Uint8Array(outBytes.byteLength);
  copy.set(outBytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}

export async function splitPdfByRanges(
  file: File,
  rangeStr: string
): Promise<{ blob: Blob; extractedCount: number }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(bytes);
  const total = src.getPageCount();
  const indices = parsePageRanges(rangeStr, total);
  if (indices.length === 0) {
    throw new Error('No valid pages matched the specified range');
  }

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(src, indices);
  copied.forEach((p) => outDoc.addPage(p));

  const outBytes = await outDoc.save();
  const copy = new Uint8Array(outBytes.byteLength);
  copy.set(outBytes);
  return {
    blob: new Blob([copy.buffer], { type: 'application/pdf' }),
    extractedCount: indices.length,
  };
}

/**
 * Renders UTF-8 text (including Arabic RTL paragraphs) cleanly onto crisp 2x A4/A5 canvas pages
 * and embeds them into a real downloadable PDF via pdf-lib so Arabic glyphs never fail WinAnsi encoding.
 */
export async function textToUtf8PdfBlob(
  text: string,
  pageSize: PdfPageSize = PdfPageSize.A4
): Promise<Blob> {
  const isA4 = pageSize === PdfPageSize.A4;
  const ptW = isA4 ? 595.28 : 419.53;
  const ptH = isA4 ? 841.89 : 595.28;
  const scale = 2;
  const pxW = Math.round(ptW * scale);
  const pxH = Math.round(ptH * scale);
  const margin = 48 * scale;
  const maxLineW = pxW - margin * 2;
  const fontSize = 14 * scale;
  const lineHeight = 23 * scale;

  const hasArabic = /[\u0600-\u06FF]/.test(text);
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas 2D unavailable');
  mCtx.font = `${fontSize}px 'IBM Plex Sans Arabic', system-ui, sans-serif`;

  const wrapParagraph = (para: string): string[] => {
    if (!para) return [''];
    const words = para.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (mCtx.measureText(candidate).width <= maxLineW) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
  };

  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const wrappedLines: string[] = [];
  for (const para of rawLines) {
    wrappedLines.push(...wrapParagraph(para));
  }
  if (wrappedLines.length === 0) wrappedLines.push('');

  const linesPerPage = Math.max(1, Math.floor((pxH - margin * 2) / lineHeight));
  const pdfDoc = await PDFDocument.create();

  for (let start = 0; start < wrappedLines.length; start += linesPerPage) {
    const chunk = wrappedLines.slice(start, start + linesPerPage);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = pxW;
    pageCanvas.height = pxH;
    const ctx = pageCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pxW, pxH);
    ctx.fillStyle = '#0F172A';
    ctx.font = `${fontSize}px 'IBM Plex Sans Arabic', system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.direction = hasArabic ? 'rtl' : 'ltr';
    ctx.textAlign = hasArabic ? 'right' : 'left';

    const textX = hasArabic ? pxW - margin : margin;
    chunk.forEach((line, idx) => {
      ctx.fillText(line, textX, margin + idx * lineHeight);
    });

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      pageCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))),
        'image/png'
      );
    });
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const embedded = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([ptW, ptH]);
    page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
  }

  const pdfBytes = await pdfDoc.save();
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}

export async function generateQrAssets(
  content: string
): Promise<{ pngDataUrl: string; svgString: string }> {
  const payload = content.trim();
  if (!payload) {
    throw new Error('QR content is empty');
  }
  const pngDataUrl = await QRCode.toDataURL(payload, {
    width: 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const svgString = await QRCode.toString(payload, {
    type: 'svg',
    width: 512,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  return { pngDataUrl, svgString };
}
