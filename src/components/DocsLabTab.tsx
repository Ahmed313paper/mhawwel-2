import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Code2,
  Download,
  FileCode2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Languages,
  QrCode,
  RefreshCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  AppSettings,
  DocsLabMode,
  PdfPageSize,
  PdfToolMode,
  PendingDocsRoute,
} from '../types/app';
import {
  csvToJson,
  decodeWindows1256Bytes,
  htmlToMarkdown,
  htmlToPlainText,
  jsonToCsv,
  markdownToHtmlDocument,
  markdownToPlainText,
  srtToVtt,
  subtitlesToPlainText,
  vttToSrt,
} from '../utils/docsTextEngine';
import { formatBytes, getBaseName, getFileExtension } from '../utils/fileHelpers';
import { generateBatchZip, triggerBlobDownload } from '../utils/imageEngine';
import {
  generateQrAssets,
  getPdfPageCount,
  ImagesToPdfSize,
  imagesToPdfBlob,
  mergePdfFiles,
  PdfMarginMode,
  RenderedPdfPage,
  renderPdfToImages,
  splitPdfByRanges,
  textToUtf8PdfBlob,
} from '../utils/pdfEngine';
import { appendConversionHistory } from '../utils/storage';

interface DocsLabTabProps {
  t: Translations;
  settings: AppSettings;
  pendingRoute: PendingDocsRoute | null;
  onConsumedPendingRoute: () => void;
  onOpenGlobalPicker: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  onHistoryUpdated: () => void;
}

interface PdfListEntry {
  id: string;
  file: File;
  pageCount: number | null;
}

type TextFormatKind = 'txt' | 'md' | 'html';

export const DocsLabTab: React.FC<DocsLabTabProps> = ({
  t,
  settings,
  pendingRoute,
  onConsumedPendingRoute,
  onOpenGlobalPicker,
  onNotify,
  onHistoryUpdated,
}) => {
  const uid = useId().replace(/:/g, '');
  const [labMode, setLabMode] = useState<DocsLabMode>(DocsLabMode.Pdf);
  const [pdfTool, setPdfTool] = useState<PdfToolMode>(PdfToolMode.ImagesToPdf);

  // 1A: Images -> PDF
  const imgPdfInputRef = useRef<HTMLInputElement>(null);
  const [pdfImages, setPdfImages] = useState<{ id: string; file: File; previewUrl: string }[]>([]);
  const [imgPdfSize, setImgPdfSize] = useState<ImagesToPdfSize>(settings.defaultPdfPageSize);
  const [imgPdfMargin, setImgPdfMargin] = useState<PdfMarginMode>('medium');
  const [isCompilingPdf, setIsCompilingPdf] = useState(false);

  // 1B: PDF -> Images
  const pdfToImgInputRef = useRef<HTMLInputElement>(null);
  const [pdfRenderFile, setPdfRenderFile] = useState<File | null>(null);
  const [pdfRenderScale, setPdfRenderScale] = useState<1.5 | 2>(1.5);
  const [pdfRenderFmt, setPdfRenderFmt] = useState<'png' | 'jpg'>('png');
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [isRenderingPdf, setIsRenderingPdf] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number } | null>(null);

  // 1C: Merge PDF
  const mergePdfInputRef = useRef<HTMLInputElement>(null);
  const [mergeList, setMergeList] = useState<PdfListEntry[]>([]);
  const [isMerging, setIsMerging] = useState(false);

  // 1D: Split / Extract PDF
  const splitPdfInputRef = useRef<HTMLInputElement>(null);
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitTotalPages, setSplitTotalPages] = useState<number>(0);
  const [splitRange, setSplitRange] = useState<string>('1');
  const [isSplitting, setIsSplitting] = useState(false);

  // 2A: TXT <-> MD <-> HTML <-> PDF
  const textUploadRef = useRef<HTMLInputElement>(null);
  const [textInput, setTextInput] = useState<string>('');
  const [textFilename, setTextFilename] = useState<string>('document');
  const [sourceTextFmt, setSourceTextFmt] = useState<TextFormatKind>('md');
  const [targetTextFmt, setTargetTextFmt] = useState<TextFormatKind>('html');
  const [isExportingTextPdf, setIsExportingTextPdf] = useState(false);

  // 2B: JSON <-> CSV
  const dataUploadRef = useRef<HTMLInputElement>(null);
  const [dataInput, setDataInput] = useState<string>('');
  const [dataOutput, setDataOutput] = useState<string>('');
  const [dataOutExt, setDataOutExt] = useState<'csv' | 'json'>('csv');
  const [dataFilename, setDataFilename] = useState<string>('table');

  // 3A: Subtitles SRT <-> VTT <-> TXT + Windows-1256 fixer
  const subUploadRef = useRef<HTMLInputElement>(null);
  const [subText, setSubText] = useState<string>('');
  const [subRawBytes, setSubRawBytes] = useState<Uint8Array | null>(null);
  const [subFilename, setSubFilename] = useState<string>('subtitles');

  // 3B: Offline QR Studio
  const [qrInput, setQrInput] = useState<string>('https://mirva.app');
  const [qrAssets, setQrAssets] = useState<{ pngDataUrl: string; svgString: string } | null>(null);

  useEffect(() => {
    setImgPdfSize(settings.defaultPdfPageSize);
  }, [settings.defaultPdfPageSize]);

  // Cleanup previews on unmount
  const pdfImagesRef = useRef(pdfImages);
  pdfImagesRef.current = pdfImages;
  const renderedPagesRef = useRef(renderedPages);
  renderedPagesRef.current = renderedPages;
  useEffect(() => {
    return () => {
      pdfImagesRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      renderedPagesRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  // Generate QR preview live
  useEffect(() => {
    let active = true;
    if (!qrInput.trim()) {
      setQrAssets(null);
      return;
    }
    void generateQrAssets(qrInput)
      .then((res) => {
        if (active) setQrAssets(res);
      })
      .catch(() => {
        if (active) setQrAssets(null);
      });
    return () => {
      active = false;
    };
  }, [qrInput]);

  // Handle routed files from Smart Auto-Detect Hub
  useEffect(() => {
    if (!pendingRoute || pendingRoute.files.length === 0) return;
    const first = pendingRoute.files[0];
    const ext = getFileExtension(first.name);

    setLabMode(pendingRoute.mode);

    if (pendingRoute.mode === DocsLabMode.Pdf) {
      const tool = pendingRoute.pdfTool || PdfToolMode.PdfToImages;
      setPdfTool(tool);
      if (tool === PdfToolMode.PdfToImages) {
        renderedPagesRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        setRenderedPages([]);
        setPdfRenderFile(first);
      } else if (tool === PdfToolMode.SplitPdf) {
        setSplitFile(first);
        void getPdfPageCount(first)
          .then((count) => {
            setSplitTotalPages(count);
            setSplitRange(count > 1 ? `1-${Math.min(2, count)}` : '1');
          })
          .catch(() => setSplitTotalPages(0));
      } else if (tool === PdfToolMode.MergePdf) {
        void addMergePdfs(pendingRoute.files);
      }
    } else if (pendingRoute.mode === DocsLabMode.TextData) {
      void first.text().then((txt) => {
        const stem = getBaseName(first.name) || 'document';
        if (ext === 'json' || ext === 'csv') {
          setDataFilename(stem);
          setDataInput(txt);
          try {
            if (ext === 'json') {
              setDataOutput(jsonToCsv(txt, true));
              setDataOutExt('csv');
            } else {
              setDataOutput(csvToJson(txt));
              setDataOutExt('json');
            }
          } catch {
            setDataOutput('');
          }
        } else {
          setTextFilename(stem);
          setTextInput(txt);
          if (ext === 'html' || ext === 'htm') {
            setSourceTextFmt('html');
            setTargetTextFmt('md');
          } else if (ext === 'md' || ext === 'markdown') {
            setSourceTextFmt('md');
            setTargetTextFmt('html');
          } else {
            setSourceTextFmt('txt');
            setTargetTextFmt('md');
          }
        }
      });
    } else if (pendingRoute.mode === DocsLabMode.SubtitlesQr) {
      void first.arrayBuffer().then((buf) => {
        const bytes = new Uint8Array(buf);
        setSubRawBytes(bytes);
        setSubFilename(getBaseName(first.name) || 'subtitles');
        setSubText(new TextDecoder('utf-8').decode(bytes));
      });
    }

    onConsumedPendingRoute();
  }, [pendingRoute, onConsumedPendingRoute]);

  const recordHistory = async (
    sourceName: string,
    targetName: string,
    sourceFormat: string,
    targetFormat: string,
    sourceBytes: number,
    targetBytes: number
  ) => {
    await appendConversionHistory({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceName,
      targetName,
      sourceFormat,
      targetFormat,
      sourceBytes,
      targetBytes,
      createdAt: Date.now(),
    });
    onHistoryUpdated();
  };

  // --- PDF Tool Handlers ---
  const addPdfImages = (files: FileList | null) => {
    if (!files) return;
    const additions = Array.from(files).map((file) => ({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPdfImages((prev) => [...prev, ...additions]);
  };

  const moveItemInList = <T,>(list: T[], idx: number, dir: -1 | 1): T[] => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return list;
    const copy = [...list];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    return copy;
  };

  const handleCompileImagesToPdf = async () => {
    if (pdfImages.length === 0) return;
    setIsCompilingPdf(true);
    try {
      const blob = await imagesToPdfBlob(
        pdfImages.map((p) => p.file),
        imgPdfSize,
        imgPdfMargin
      );
      const outName = settings.sequentialRename
        ? 'Muhawwil_01.pdf'
        : `Muhawwil_Document_${Date.now()}.pdf`;
      triggerBlobDownload(blob, outName);
      const totalSrc = pdfImages.reduce((acc, i) => acc + i.file.size, 0);
      await recordHistory(`${pdfImages.length} images`, outName, 'IMG', 'PDF', totalSrc, blob.size);
      onNotify(t.docsLab.pdfCompiledToast, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.docsLab.errorInvalidInput, 'error');
    } finally {
      setIsCompilingPdf(false);
    }
  };

  const handleRenderPdfPages = async () => {
    if (!pdfRenderFile) return;
    setIsRenderingPdf(true);
    setRenderProgress({ done: 0, total: 1 });
    renderedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setRenderedPages([]);
    try {
      const pages = await renderPdfToImages(
        pdfRenderFile,
        pdfRenderScale,
        pdfRenderFmt,
        (done, total) => setRenderProgress({ done, total })
      );
      setRenderedPages(pages);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.docsLab.errorInvalidInput, 'error');
    } finally {
      setIsRenderingPdf(false);
    }
  };

  const handleDownloadPdfPagesZip = async () => {
    if (renderedPages.length === 0 || !pdfRenderFile) return;
    const base = getBaseName(pdfRenderFile.name) || 'document';
    const zipBlob = await generateBatchZip(
      renderedPages.map((p, idx) => ({
        outputName: settings.sequentialRename
          ? `Muhawwil_${String(idx + 1).padStart(2, '0')}.${pdfRenderFmt}`
          : `${base}_page_${p.pageNumber}.${pdfRenderFmt}`,
        outputBlob: p.blob,
      }))
    );
    triggerBlobDownload(zipBlob, `${base}_pages.zip`);
    await recordHistory(
      pdfRenderFile.name,
      `${base}_pages.zip`,
      'PDF',
      pdfRenderFmt.toUpperCase(),
      pdfRenderFile.size,
      zipBlob.size
    );
  };

  const addMergePdfs = async (files: FileList | File[] | null) => {
    if (!files) return;
    const arr = Array.from(files);
    const loaded: PdfListEntry[] = await Promise.all(
      arr.map(async (file) => {
        let count: number | null = null;
        try {
          count = await getPdfPageCount(file);
        } catch {
          count = null;
        }
        return {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          pageCount: count,
        };
      })
    );
    setMergeList((prev) => [...prev, ...loaded]);
  };

  const handleMergePdfs = async () => {
    if (mergeList.length < 2) return;
    setIsMerging(true);
    try {
      const blob = await mergePdfFiles(mergeList.map((m) => m.file));
      const outName = settings.sequentialRename ? 'Muhawwil_01.pdf' : 'Muhawwil_Merged.pdf';
      triggerBlobDownload(blob, outName);
      const totalSrc = mergeList.reduce((acc, m) => acc + m.file.size, 0);
      await recordHistory(`${mergeList.length} PDFs`, outName, 'PDF', 'PDF', totalSrc, blob.size);
      onNotify(t.docsLab.pdfMergedToast, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.docsLab.errorInvalidInput, 'error');
    } finally {
      setIsMerging(false);
    }
  };

  const handleSelectSplitPdf = async (file: File | undefined) => {
    if (!file) return;
    setSplitFile(file);
    try {
      const count = await getPdfPageCount(file);
      setSplitTotalPages(count);
      setSplitRange(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch {
      setSplitTotalPages(0);
      onNotify(t.docsLab.errorInvalidInput, 'error');
    }
  };

  const handleSplitPdf = async () => {
    if (!splitFile) return;
    setIsSplitting(true);
    try {
      const { blob } = await splitPdfByRanges(splitFile, splitRange);
      const base = getBaseName(splitFile.name) || 'document';
      const outName = settings.sequentialRename ? 'Muhawwil_01.pdf' : `${base}_extracted.pdf`;
      triggerBlobDownload(blob, outName);
      await recordHistory(splitFile.name, outName, 'PDF', 'PDF', splitFile.size, blob.size);
      onNotify(t.docsLab.pdfSplitToast, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.docsLab.errorInvalidInput, 'error');
    } finally {
      setIsSplitting(false);
    }
  };

  // --- Text & Data Handlers ---
  const liveConvertedText = useMemo(() => {
    if (!textInput) return '';
    if (sourceTextFmt === targetTextFmt) return textInput;

    if (sourceTextFmt === 'txt') {
      if (targetTextFmt === 'md') return textInput;
      if (targetTextFmt === 'html') return markdownToHtmlDocument(textInput, textFilename);
    }
    if (sourceTextFmt === 'md') {
      if (targetTextFmt === 'html') return markdownToHtmlDocument(textInput, textFilename);
      if (targetTextFmt === 'txt') return markdownToPlainText(textInput);
    }
    if (sourceTextFmt === 'html') {
      if (targetTextFmt === 'md') return htmlToMarkdown(textInput);
      if (targetTextFmt === 'txt') return htmlToPlainText(textInput);
    }
    return textInput;
  }, [textInput, sourceTextFmt, targetTextFmt, textFilename]);

  const handleDownloadConvertedText = async () => {
    if (!textInput.trim()) return;
    const mime =
      targetTextFmt === 'html'
        ? 'text/html;charset=utf-8'
        : targetTextFmt === 'md'
          ? 'text/markdown;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const blob = new Blob([liveConvertedText], { type: mime });
    const outName = `${textFilename}.${targetTextFmt}`;
    triggerBlobDownload(blob, outName);
    await recordHistory(
      `${textFilename}.${sourceTextFmt}`,
      outName,
      sourceTextFmt.toUpperCase(),
      targetTextFmt.toUpperCase(),
      new Blob([textInput]).size,
      blob.size
    );
  };

  const handleExportTextToPdf = async () => {
    if (!textInput.trim()) return;
    setIsExportingTextPdf(true);
    try {
      const plain =
        sourceTextFmt === 'html'
          ? htmlToPlainText(textInput)
          : sourceTextFmt === 'md'
            ? markdownToPlainText(textInput)
            : textInput;
      const blob = await textToUtf8PdfBlob(plain, settings.defaultPdfPageSize);
      const outName = `${textFilename}.pdf`;
      triggerBlobDownload(blob, outName);
      await recordHistory(
        `${textFilename}.${sourceTextFmt}`,
        outName,
        sourceTextFmt.toUpperCase(),
        'PDF',
        new Blob([textInput]).size,
        blob.size
      );
      onNotify(t.docsLab.pdfCompiledToast, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.docsLab.errorInvalidInput, 'error');
    } finally {
      setIsExportingTextPdf(false);
    }
  };

  const handleJsonToCsv = () => {
    try {
      const out = jsonToCsv(dataInput, true);
      setDataOutput(out);
      setDataOutExt('csv');
    } catch {
      onNotify(t.docsLab.errorInvalidInput, 'error');
    }
  };

  const handleCsvToJson = () => {
    try {
      const out = csvToJson(dataInput);
      setDataOutput(out);
      setDataOutExt('json');
    } catch {
      onNotify(t.docsLab.errorInvalidInput, 'error');
    }
  };

  const handleDownloadDataResult = async () => {
    if (!dataOutput) return;
    const mime =
      dataOutExt === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'application/json;charset=utf-8';
    const blob = new Blob([dataOutput], { type: mime });
    const outName = `${dataFilename}.${dataOutExt}`;
    triggerBlobDownload(blob, outName);
    await recordHistory(
      `${dataFilename}`,
      outName,
      dataOutExt === 'csv' ? 'JSON' : 'CSV',
      dataOutExt.toUpperCase(),
      new Blob([dataInput]).size,
      blob.size
    );
  };

  // --- Subtitles & QR Handlers ---
  const handleFixWindows1256 = () => {
    if (subRawBytes) {
      setSubText(decodeWindows1256Bytes(subRawBytes));
      onNotify(t.docsLab.win1256FixedToast, 'success');
      return;
    }
    if (!subText.trim()) return;
    // Reinterpret Latin-1/Windows-1252 single-byte characters pasted directly
    const bytes = new Uint8Array(subText.length);
    for (let i = 0; i < subText.length; i++) {
      bytes[i] = subText.charCodeAt(i) & 0xff;
    }
    setSubText(decodeWindows1256Bytes(bytes));
    onNotify(t.docsLab.win1256FixedToast, 'success');
  };

  const handleDownloadSub = async (target: 'vtt' | 'srt' | 'txt') => {
    if (!subText.trim()) return;
    let out = subText;
    if (target === 'vtt') out = srtToVtt(subText);
    else if (target === 'srt') out = vttToSrt(subText);
    else out = subtitlesToPlainText(subText);

    const mime = target === 'vtt' ? 'text/vtt;charset=utf-8' : 'text/plain;charset=utf-8';
    const blob = new Blob([out], { type: mime });
    const outName = `${subFilename}.${target}`;
    triggerBlobDownload(blob, outName);
    await recordHistory(
      subFilename,
      outName,
      'SUB',
      target.toUpperCase(),
      new Blob([subText]).size,
      blob.size
    );
  };

  const handleDownloadQrPng = async () => {
    if (!qrAssets) return;
    const res = await fetch(qrAssets.pngDataUrl);
    const blob = await res.blob();
    triggerBlobDownload(blob, 'muhawwil-qr.png');
  };

  const handleDownloadQrSvg = () => {
    if (!qrAssets) return;
    const blob = new Blob([qrAssets.svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, 'muhawwil-qr.svg');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-Bar: PDF | Text & Data | Subtitles & QR */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
        role="tablist"
        aria-label={t.tabs.docs}
      >
        {[
          { id: DocsLabMode.Pdf, label: t.docsLab.modes.pdf, Icon: FileText },
          { id: DocsLabMode.TextData, label: t.docsLab.modes.textData, Icon: FileSpreadsheet },
          { id: DocsLabMode.SubtitlesQr, label: t.docsLab.modes.subtitlesQr, Icon: QrCode },
        ].map(({ id, label, Icon }) => {
          const active = labMode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLabMode(id)}
              className="min-h-[44px] px-1.5 sm:px-2 py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/* MODE 1: PDF STUDIO */}
      {/* ============================================================ */}
      {labMode === DocsLabMode.Pdf && (
        <div className="flex flex-col gap-4">
          {/* 4-Pill PDF Tool Switcher */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: PdfToolMode.ImagesToPdf, label: t.docsLab.pdfTools.imagesToPdf },
              { id: PdfToolMode.PdfToImages, label: t.docsLab.pdfTools.pdfToImages },
              { id: PdfToolMode.MergePdf, label: t.docsLab.pdfTools.mergePdf },
              { id: PdfToolMode.SplitPdf, label: t.docsLab.pdfTools.splitPdf },
            ].map((tool) => {
              const active = pdfTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setPdfTool(tool.id)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-card)',
                    borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                    color: active ? '#FFFFFF' : 'var(--text-main)',
                  }}
                >
                  {tool.label}
                </button>
              );
            })}
          </div>

          {/* 1A: Images -> PDF */}
          {pdfTool === PdfToolMode.ImagesToPdf && (
            <>
              <input
                ref={imgPdfInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
                name={`mw_img_pdf_${uid}`}
                autoComplete="off"
                spellCheck={false}
                className="hidden"
                onChange={(e) => {
                  addPdfImages(e.target.files);
                  e.target.value = '';
                }}
              />

              {pdfImages.length === 0 ? (
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="docs-imgpdf-stage1-empty"
                  onClick={() => imgPdfInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      imgPdfInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                    {t.docsLab.pdfTools.imagesToPdf}
                  </h3>
                  <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                    {t.workspace.emptyTitle} · {t.workspace.emptySub}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      imgPdfInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>{t.docsLab.addImagesBtn}</span>
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-4 flex flex-col gap-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Stage 2 Slim Header Strip */}
                  <div
                    data-testid="docs-imgpdf-stage2-strip"
                    className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => imgPdfInputRef.current?.click()}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>+ {t.workspace.addMoreBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          pdfImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                          setPdfImages([]);
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--danger)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.workspace.clearBtn}</span>
                      </button>
                    </div>
                    <div className="text-xs font-mono-tabular flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {pdfImages.length} {t.workspace.filesCountLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">
                        {formatBytes(pdfImages.reduce((acc, p) => acc + p.file.size, 0))}
                      </span>
                    </div>
                  </div>

                  {/* Stage 3 Options & Compile */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                        {t.docsLab.pageSizeLabel}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { val: PdfPageSize.A4 as ImagesToPdfSize, label: 'A4' },
                          { val: PdfPageSize.A5 as ImagesToPdfSize, label: 'A5' },
                          { val: 'image' as ImagesToPdfSize, label: t.docsLab.sizeImage },
                        ].map((opt) => {
                          const active = imgPdfSize === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setImgPdfSize(opt.val)}
                              className="min-h-[40px] px-2 rounded-xl border text-xs font-semibold"
                              style={{
                                backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                color: active ? '#FFFFFF' : 'var(--text-main)',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                        {t.docsLab.marginLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { val: 'none' as PdfMarginMode, label: t.docsLab.marginNone },
                          { val: 'medium' as PdfMarginMode, label: t.docsLab.marginMedium },
                        ].map((opt) => {
                          const active = imgPdfMargin === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setImgPdfMargin(opt.val)}
                              className="min-h-[40px] px-2 rounded-xl border text-xs font-semibold"
                              style={{
                                backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                color: active ? '#FFFFFF' : 'var(--text-main)',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isCompilingPdf}
                    onClick={handleCompileImagesToPdf}
                    className="min-h-[44px] self-start px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Download className="w-4 h-4" />
                    <span>{isCompilingPdf ? t.docsLab.compilingPdf : t.docsLab.compilePdfBtn}</span>
                  </button>

                  <div className="flex flex-col gap-2">
                    {pdfImages.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border p-2.5 flex items-center gap-3"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span className="font-mono-tabular text-xs font-bold w-6 text-center">
                          {idx + 1}
                        </span>
                        <img
                          src={entry.previewUrl}
                          alt={entry.file.name}
                          className="w-11 h-11 rounded-lg object-cover border shrink-0"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{entry.file.name}</div>
                          <div
                            dir="ltr"
                            className="text-[11px] font-mono-tabular inline-block"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {formatBytes(entry.file.size)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`${t.docsLab.moveUp} ${entry.file.name}`}
                            onClick={() => setPdfImages((prev) => moveItemInList(prev, idx, -1))}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pdfImages.length - 1}
                            aria-label={`${t.docsLab.moveDown} ${entry.file.name}`}
                            onClick={() => setPdfImages((prev) => moveItemInList(prev, idx, 1))}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`${t.docsLab.removeBtn} ${entry.file.name}`}
                            onClick={() => {
                              URL.revokeObjectURL(entry.previewUrl);
                              setPdfImages((prev) => prev.filter((p) => p.id !== entry.id));
                            }}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--danger)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 1B: PDF -> Images */}
          {pdfTool === PdfToolMode.PdfToImages && (
            <>
              <input
                ref={pdfToImgInputRef}
                type="file"
                accept="application/pdf,.pdf"
                name={`mw_pdf_to_img_${uid}`}
                autoComplete="off"
                spellCheck={false}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    renderedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                    setRenderedPages([]);
                    setPdfRenderFile(f);
                  }
                  e.target.value = '';
                }}
              />

              {!pdfRenderFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="docs-pdfimg-stage1-empty"
                  onClick={() => pdfToImgInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      pdfToImgInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FileText className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                    {t.docsLab.pdfTools.pdfToImages}
                  </h3>
                  <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                    {t.workspace.emptyTitle} · {t.workspace.emptySub}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pdfToImgInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>{t.docsLab.selectPdfBtn}</span>
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-4 flex flex-col gap-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Stage 2 Slim Header Strip */}
                  <div
                    data-testid="docs-pdfimg-stage2-strip"
                    className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => pdfToImgInputRef.current?.click()}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t.workspace.changeFileBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenGlobalPicker}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)',
                        }}
                      >
                        + {t.workspace.addMoreBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          renderedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                          setRenderedPages([]);
                          setPdfRenderFile(null);
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--danger)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.workspace.clearBtn}</span>
                      </button>
                    </div>
                    <div className="text-xs font-mono-tabular flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span className="truncate max-w-[180px] font-semibold" style={{ color: 'var(--text-main)' }}>
                        {pdfRenderFile.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{formatBytes(pdfRenderFile.size)}</span>
                    </div>
                  </div>

                  {/* Stage 3 Controls + Output Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                        {t.docsLab.renderScaleLabel}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { val: 1.5 as const, label: t.docsLab.scaleStandard },
                          { val: 2 as const, label: t.docsLab.scaleHigh },
                        ].map((opt) => {
                          const active = pdfRenderScale === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setPdfRenderScale(opt.val)}
                              className="min-h-[40px] px-2 rounded-xl border text-xs font-semibold"
                              style={{
                                backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                color: active ? '#FFFFFF' : 'var(--text-main)',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                        {t.docsLab.outputImgFormat}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['png', 'jpg'] as const).map((fmt) => {
                          const active = pdfRenderFmt === fmt;
                          return (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => setPdfRenderFmt(fmt)}
                              className="min-h-[40px] px-2 rounded-xl border text-xs font-bold uppercase"
                              style={{
                                backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                color: active ? '#FFFFFF' : 'var(--text-main)',
                              }}
                            >
                              {fmt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="pdf-render-pages-btn"
                      disabled={isRenderingPdf}
                      onClick={handleRenderPdfPages}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                      <FileText className="w-4 h-4" />
                      <span>
                        {isRenderingPdf
                          ? `${t.docsLab.renderingPages} (${renderProgress?.done || 0}/${renderProgress?.total || 1})`
                          : t.docsLab.renderPagesBtn}
                      </span>
                    </button>

                    {renderedPages.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDownloadPdfPagesZip}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <Archive className="w-4 h-4" />
                        <span>{t.docsLab.downloadAllZip}</span>
                      </button>
                    )}
                  </div>

                  {renderedPages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {renderedPages.map((pg) => (
                        <div
                          key={pg.pageNumber}
                          className="rounded-xl border p-2.5 flex flex-col gap-2"
                          style={{
                            backgroundColor: 'var(--bg-subcard)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <img
                            src={pg.previewUrl}
                            alt={`Page ${pg.pageNumber}`}
                            className="w-full h-36 object-contain rounded-lg bg-white"
                          />
                          <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                            <span dir="ltr">#{pg.pageNumber}</span>
                            <span dir="ltr" style={{ color: 'var(--text-muted)' }}>
                              {formatBytes(pg.blob.size)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              triggerBlobDownload(
                                pg.blob,
                                `${getBaseName(pdfRenderFile?.name || 'doc')}_p${pg.pageNumber}.${pdfRenderFmt}`
                              )
                            }
                            className="min-h-[38px] w-full px-2 py-1.5 rounded-lg text-xs font-bold text-white flex items-center justify-center gap-1"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t.docsLab.downloadPage}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* 1C: Merge PDF */}
          {pdfTool === PdfToolMode.MergePdf && (
            <>
              <input
                ref={mergePdfInputRef}
                type="file"
                multiple
                accept="application/pdf,.pdf"
                name={`mw_merge_pdf_${uid}`}
                autoComplete="off"
                spellCheck={false}
                className="hidden"
                onChange={(e) => {
                  void addMergePdfs(e.target.files);
                  e.target.value = '';
                }}
              />

              {mergeList.length === 0 ? (
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="docs-merge-stage1-empty"
                  onClick={() => mergePdfInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      mergePdfInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                    {t.docsLab.pdfTools.mergePdf}
                  </h3>
                  <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                    {t.docsLab.mergeMinHint}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      mergePdfInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>{t.docsLab.addPdfsBtn}</span>
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-4 flex flex-col gap-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Stage 2 Slim Header Strip */}
                  <div
                    data-testid="docs-merge-stage2-strip"
                    className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => mergePdfInputRef.current?.click()}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>+ {t.workspace.addMoreBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergeList([])}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--danger)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.workspace.clearBtn}</span>
                      </button>
                    </div>
                    <div className="text-xs font-mono-tabular flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        {mergeList.length} {t.workspace.filesCountLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">
                        {formatBytes(mergeList.reduce((acc, m) => acc + m.file.size, 0))}
                      </span>
                    </div>
                  </div>

                  {mergeList.length < 2 && (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t.docsLab.mergeMinHint}
                    </p>
                  )}

                  {mergeList.length >= 2 && (
                    <button
                      type="button"
                      disabled={isMerging}
                      onClick={handleMergePdfs}
                      className="min-h-[44px] self-start px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                      <Download className="w-4 h-4" />
                      <span>{isMerging ? t.docsLab.mergingPdfs : t.docsLab.mergePdfsBtn}</span>
                    </button>
                  )}

                  <div className="flex flex-col gap-2">
                    {mergeList.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border p-3 flex items-center gap-3"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span className="font-mono-tabular text-xs font-bold w-6 text-center">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{entry.file.name}</div>
                          <div
                            className="text-[11px] font-mono-tabular mt-0.5 flex items-center gap-1.5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {entry.pageCount !== null && (
                              <>
                                <span>
                                  {entry.pageCount} {t.docsLab.pagesCountLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span dir="ltr">{formatBytes(entry.file.size)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`${t.docsLab.moveUp} ${entry.file.name}`}
                            onClick={() => setMergeList((prev) => moveItemInList(prev, idx, -1))}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === mergeList.length - 1}
                            aria-label={`${t.docsLab.moveDown} ${entry.file.name}`}
                            onClick={() => setMergeList((prev) => moveItemInList(prev, idx, 1))}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg disabled:opacity-30"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`${t.docsLab.removeBtn} ${entry.file.name}`}
                            onClick={() =>
                              setMergeList((prev) => prev.filter((item) => item.id !== entry.id))
                            }
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--danger)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 1D: Split / Extract PDF */}
          {pdfTool === PdfToolMode.SplitPdf && (
            <>
              <input
                ref={splitPdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                name={`mw_split_pdf_${uid}`}
                autoComplete="off"
                spellCheck={false}
                className="hidden"
                onChange={(e) => {
                  void handleSelectSplitPdf(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {!splitFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="docs-split-stage1-empty"
                  onClick={() => splitPdfInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      splitPdfInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Scissors className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold mb-1">
                    {t.docsLab.pdfTools.splitPdf}
                  </h3>
                  <p className="text-xs mb-4 max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                    {t.workspace.emptyTitle} · {t.workspace.emptySub}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      splitPdfInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>{t.docsLab.selectPdfBtn}</span>
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-4 flex flex-col gap-3.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Stage 2 Slim Header Strip */}
                  <div
                    data-testid="docs-split-stage2-strip"
                    className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => splitPdfInputRef.current?.click()}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t.workspace.changeFileBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSplitFile(null);
                          setSplitTotalPages(0);
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--danger)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.workspace.clearBtn}</span>
                      </button>
                    </div>
                    <div className="text-xs font-mono-tabular flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span className="truncate max-w-[160px] font-semibold" style={{ color: 'var(--text-main)' }}>
                        {splitFile.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.docsLab.totalPagesLabel}: {splitTotalPages}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span dir="ltr">{formatBytes(splitFile.size)}</span>
                    </div>
                  </div>

                  {/* Stage 3 Controls */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`split-range-${uid}`}
                      className="text-xs font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {t.docsLab.splitRangeLabel}
                    </label>
                    <input
                      id={`split-range-${uid}`}
                      type="text"
                      name={`mw_page_ranges_${uid}`}
                      autoComplete="off"
                      spellCheck={false}
                      value={splitRange}
                      placeholder={t.docsLab.splitRangePlaceholder}
                      onChange={(e) => setSplitRange(e.target.value)}
                      dir="ltr"
                      className="min-h-[44px] w-full rounded-xl border px-3.5 py-2 text-sm font-mono-tabular outline-none"
                      style={{
                        backgroundColor: 'var(--bg-subcard)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)',
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSplitting || !splitRange.trim()}
                    onClick={handleSplitPdf}
                    className="min-h-[44px] self-start px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Scissors className="w-4 h-4" />
                    <span>{isSplitting ? t.docsLab.splittingPdf : t.docsLab.splitPdfBtn}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* MODE 2: TEXT & DATA CONVERTER */}
      {/* ============================================================ */}
      {labMode === DocsLabMode.TextData && (
        <div className="flex flex-col gap-4">
          {/* 2A: TXT <-> MD <-> HTML <-> PDF */}
          <section
            className="rounded-2xl border p-4 flex flex-col gap-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <input
              ref={textUploadRef}
              type="file"
              accept=".txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html"
              name={`mw_text_upload_${uid}`}
              autoComplete="off"
              spellCheck={false}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const ext = getFileExtension(f.name);
                  setTextFilename(getBaseName(f.name) || 'document');
                  if (ext === 'html' || ext === 'htm') setSourceTextFmt('html');
                  else if (ext === 'md' || ext === 'markdown') setSourceTextFmt('md');
                  else setSourceTextFmt('txt');
                  void f.text().then(setTextInput);
                }
                e.target.value = '';
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">{t.docsLab.textSectionTitle}</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.textSectionSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => textUploadRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 self-start"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <FileCode2 className="w-4 h-4" />
                <span>{t.docsLab.uploadTextBtn}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.sourceFormatLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['txt', 'md', 'html'] as const).map((fmt) => {
                    const active = sourceTextFmt === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setSourceTextFmt(fmt)}
                        className="min-h-[40px] rounded-xl border text-xs font-bold uppercase"
                        style={{
                          backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: active ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.targetFormatLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['txt', 'md', 'html'] as const).map((fmt) => {
                    const active = targetTextFmt === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setTargetTextFmt(fmt)}
                        className="min-h-[40px] rounded-xl border text-xs font-bold uppercase"
                        style={{
                          backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: active ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <textarea
              name={`mw_text_editor_${uid}`}
              autoComplete="off"
              spellCheck={false}
              rows={5}
              value={textInput}
              placeholder={t.docsLab.inputTextPlaceholder}
              onChange={(e) => setTextInput(e.target.value)}
              className="w-full rounded-xl border p-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)',
              }}
            />

            {textInput.trim() && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.livePreviewLabel} ({targetTextFmt.toUpperCase()})
                </div>

                {targetTextFmt === 'html' ? (
                  <iframe
                    title={t.docsLab.livePreviewLabel}
                    sandbox=""
                    srcDoc={liveConvertedText}
                    className="w-full h-44 rounded-xl border bg-white"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                ) : (
                  <textarea
                    readOnly
                    name={`mw_text_preview_${uid}`}
                    autoComplete="off"
                    spellCheck={false}
                    rows={4}
                    value={liveConvertedText}
                    className="w-full rounded-xl border p-3 text-xs font-mono-tabular outline-none"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                  />
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDownloadConvertedText}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {t.docsLab.downloadConvertedBtn} (.{targetTextFmt})
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingTextPdf}
                    onClick={handleExportTextToPdf}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t.docsLab.exportPdfBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2B: JSON <-> CSV */}
          <section
            className="rounded-2xl border p-4 flex flex-col gap-3"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <input
              ref={dataUploadRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              name={`mw_data_upload_${uid}`}
              autoComplete="off"
              spellCheck={false}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setDataFilename(getBaseName(f.name) || 'table');
                  void f.text().then(setDataInput);
                }
                e.target.value = '';
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">{t.docsLab.dataSectionTitle}</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.dataSectionSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dataUploadRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 self-start"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <Code2 className="w-4 h-4" />
                <span>{t.docsLab.uploadDataBtn}</span>
              </button>
            </div>

            <textarea
              name={`mw_data_editor_${uid}`}
              autoComplete="off"
              spellCheck={false}
              rows={4}
              value={dataInput}
              dir="ltr"
              placeholder={t.docsLab.dataInputPlaceholder}
              onChange={(e) => setDataInput(e.target.value)}
              className="w-full rounded-xl border p-3 text-xs font-mono-tabular outline-none"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)',
              }}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!dataInput.trim()}
                onClick={handleJsonToCsv}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {t.docsLab.jsonToCsvBtn}
              </button>
              <button
                type="button"
                disabled={!dataInput.trim()}
                onClick={handleCsvToJson}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-main)',
                }}
              >
                {t.docsLab.csvToJsonBtn}
              </button>
            </div>

            {dataOutput && (
              <div className="flex flex-col gap-2">
                <textarea
                  readOnly
                  name={`mw_data_output_${uid}`}
                  autoComplete="off"
                  spellCheck={false}
                  rows={4}
                  value={dataOutput}
                  dir="ltr"
                  className="w-full rounded-xl border p-3 text-xs font-mono-tabular outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subcard)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleDownloadDataResult}
                  className="min-h-[44px] self-start px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {t.docsLab.downloadResultBtn} (.{dataOutExt})
                  </span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODE 3: SUBTITLES FIXER & OFFLINE QR STUDIO */}
      {/* ============================================================ */}
      {labMode === DocsLabMode.SubtitlesQr && (
        <div className="flex flex-col gap-4">
          {/* 3A: SRT <-> VTT <-> TXT + Windows-1256 Fixer */}
          <section
            className="rounded-2xl border p-4 flex flex-col gap-3"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <input
              ref={subUploadRef}
              type="file"
              accept=".srt,.vtt,.txt,text/vtt,text/plain"
              name={`mw_sub_upload_${uid}`}
              autoComplete="off"
              spellCheck={false}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setSubFilename(getBaseName(f.name) || 'subtitles');
                  void f.arrayBuffer().then((buf) => {
                    const bytes = new Uint8Array(buf);
                    setSubRawBytes(bytes);
                    setSubText(new TextDecoder('utf-8').decode(bytes));
                  });
                }
                e.target.value = '';
              }}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">{t.docsLab.subTitle}</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.docsLab.subSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => subUploadRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 self-start"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <FileText className="w-4 h-4" />
                <span>{t.docsLab.uploadSubBtn}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleFixWindows1256}
              disabled={!subRawBytes && !subText.trim()}
              className="min-h-[44px] self-start px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-strong)',
              }}
            >
              <Languages className="w-4 h-4" />
              <span>{t.docsLab.fixWin1256Btn}</span>
            </button>

            <textarea
              name={`mw_sub_editor_${uid}`}
              autoComplete="off"
              spellCheck={false}
              rows={5}
              value={subText}
              placeholder={t.docsLab.subPlaceholder}
              onChange={(e) => {
                setSubRawBytes(null);
                setSubText(e.target.value);
              }}
              className="w-full rounded-xl border p-3 text-xs font-mono-tabular outline-none"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)',
              }}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!subText.trim()}
                onClick={() => handleDownloadSub('vtt')}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Download className="w-4 h-4" />
                <span>{t.docsLab.subToVttBtn}</span>
              </button>
              <button
                type="button"
                disabled={!subText.trim()}
                onClick={() => handleDownloadSub('srt')}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>{t.docsLab.subToSrtBtn}</span>
              </button>
              <button
                type="button"
                disabled={!subText.trim()}
                onClick={() => handleDownloadSub('txt')}
                className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>{t.docsLab.subToTxtBtn}</span>
              </button>
            </div>
          </section>

          {/* 3B: Offline QR Code Studio */}
          <section
            className="rounded-2xl border p-4 flex flex-col gap-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <h3 className="font-display text-sm font-bold">{t.docsLab.qrTitle}</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t.docsLab.qrSub}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-8 flex flex-col gap-3">
                <input
                  type="text"
                  name={`mw_qr_payload_${uid}`}
                  autoComplete="off"
                  spellCheck={false}
                  value={qrInput}
                  placeholder={t.docsLab.qrInputPlaceholder}
                  onChange={(e) => setQrInput(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border px-3.5 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-subcard)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)',
                  }}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!qrAssets}
                    onClick={handleDownloadQrPng}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.docsLab.qrDownloadPng}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!qrAssets}
                    onClick={handleDownloadQrSvg}
                    className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.docsLab.qrDownloadSvg}</span>
                  </button>
                </div>
              </div>

              <div className="sm:col-span-4 flex items-center justify-center">
                {qrAssets ? (
                  <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm">
                    <img
                      src={qrAssets.pngDataUrl}
                      alt="QR Code"
                      className="w-36 h-36 object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="w-36 h-36 rounded-2xl border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <QrCode className="w-10 h-10" />
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
