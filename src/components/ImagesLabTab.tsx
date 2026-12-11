import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Code2,
  Copy,
  Crop,
  Download,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Layers,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  AppSettings,
  CropAspect,
  ImageLabMode,
  ImageTargetFormat,
  NormalizedCropRect,
  ProcessedImageItem,
} from '../types/app';
import {
  computeDefaultNormalizedCrop,
  computeOrientedDimensions,
  computeSavingsPercent,
  formatBytes,
  getFileExtension,
} from '../utils/fileHelpers';
import {
  convertImageFile,
  fileToDataUrl,
  generateAppIconPackZip,
  generateBatchZip,
  IconPackSummary,
  triggerBlobDownload,
} from '../utils/imageEngine';
import { appendConversionHistory } from '../utils/storage';
import { CustomSelectSheet, PickerOption } from './CustomModals';
import { InteractiveImageCropper } from './InteractiveImageCropper';

interface ImagesLabTabProps {
  t: Translations;
  settings: AppSettings;
  pendingQuickFiles: { files: File[]; target?: ImageTargetFormat; requestId: number } | null;
  onConsumedPendingQuickFiles: () => void;
  onOpenGlobalPicker: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
  onHistoryUpdated: () => void;
  pushLayer: (id: string, onClose: () => void) => void;
  popLayer: (id: string) => void;
}

const IMAGE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg';

const DEFAULT_FULL_CROP: NormalizedCropRect = { x: 0, y: 0, width: 1, height: 1 };

export const ImagesLabTab: React.FC<ImagesLabTabProps> = ({
  t,
  settings,
  pendingQuickFiles,
  onConsumedPendingQuickFiles,
  onOpenGlobalPicker,
  onNotify,
  onHistoryUpdated,
  pushLayer,
  popLayer,
}) => {
  const uniqueId = useId().replace(/:/g, '');
  const batchInputRef = useRef<HTMLInputElement>(null);
  const iconPackInputRef = useRef<HTMLInputElement>(null);
  const base64InputRef = useRef<HTMLInputElement>(null);

  const [labMode, setLabMode] = useState<ImageLabMode>(ImageLabMode.Converter);

  // Converter controls
  const [targetFormat, setTargetFormat] = useState<ImageTargetFormat>(ImageTargetFormat.WEBP);
  const [losslessMode, setLosslessMode] = useState<boolean>(true);
  const [quality, setQuality] = useState<number>(settings.defaultImageQuality);
  const [jpgBackground, setJpgBackground] = useState<string>('#FFFFFF');
  const [maxDimension, setMaxDimension] = useState<number | null>(null);
  const [cropModeActive, setCropModeActive] = useState<boolean>(false);
  const [cropAspect, setCropAspect] = useState<CropAspect>(CropAspect.Original);
  const [normalizedCrop, setNormalizedCrop] = useState<NormalizedCropRect>(DEFAULT_FULL_CROP);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [icoSize, setIcoSize] = useState<number>(256);

  const [items, setItems] = useState<ProcessedImageItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPackagingZip, setIsPackagingZip] = useState(false);
  const [resizeSheetOpen, setResizeSheetOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<ProcessedImageItem | null>(null);

  // Icon Pack mode state
  const [iconSourceFile, setIconSourceFile] = useState<File | null>(null);
  const [iconSourcePreview, setIconSourcePreview] = useState<string | null>(null);
  const [iconPackResult, setIconPackResult] = useState<IconPackSummary | null>(null);
  const [isBuildingIconPack, setIsBuildingIconPack] = useState(false);

  // Base64 mode state
  const [base64File, setBase64File] = useState<{
    name: string;
    bytes: number;
    dataUrl: string;
  } | null>(null);

  // Sync default quality when settings update
  useEffect(() => {
    setQuality(settings.defaultImageQuality);
  }, [settings.defaultImageQuality]);

  // Back guard for Preview Modal
  useEffect(() => {
    if (previewItem) {
      const handleClose = () => setPreviewItem(null);
      pushLayer('image-preview-modal', handleClose);
      return () => popLayer('image-preview-modal');
    }
  }, [previewItem, pushLayer, popLayer]);

  // Cleanup object URLs on unmount
  const itemsRef = useRef<ProcessedImageItem[]>([]);
  itemsRef.current = items;
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.sourceUrl);
        if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeItemId) || items[0] || null,
    [items, activeItemId]
  );

  const effectiveQuality = losslessMode ? 100 : quality;
  const effectiveMaxDim = losslessMode ? null : maxDimension;

  const processBatchFiles = useCallback(
    async (
      sourceList: { id: string; file: File; sourceUrl: string }[],
      opts: {
        targetFormat: ImageTargetFormat;
        quality: number;
        jpgBackground: string;
        maxDimension: number | null;
        cropAspect: CropAspect;
        normalizedCrop: NormalizedCropRect | null;
        rotationDeg: number;
        flipH: boolean;
        flipV: boolean;
        icoSize: number;
        sequentialRename: boolean;
      }
    ) => {
      await Promise.all(
        sourceList.map(async (entry, idx) => {
          try {
            const result = await convertImageFile(entry.file, {
              ...opts,
              index: idx,
            });
            const outputUrl = URL.createObjectURL(result.blob);
            const previewUrl = result.previewBlob ? URL.createObjectURL(result.previewBlob) : null;

            setItems((prev) =>
              prev.map((item) => {
                if (item.id !== entry.id) return item;
                if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
                if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
                return {
                  ...item,
                  sourceWidth: result.sourceWidth,
                  sourceHeight: result.sourceHeight,
                  outputBlob: result.blob,
                  outputUrl,
                  previewUrl,
                  outputWidth: result.outputWidth,
                  outputHeight: result.outputHeight,
                  outputBytes: result.blob.size,
                  outputName: result.outputName,
                  status: 'ready',
                  errorMessage: undefined,
                };
              })
            );
          } catch (err) {
            setItems((prev) =>
              prev.map((item) =>
                item.id === entry.id
                  ? {
                      ...item,
                      status: 'error',
                      errorMessage: err instanceof Error ? err.message : t.imagesLab.errorLabel,
                    }
                  : item
              )
            );
          }
        })
      );
    },
    [t.imagesLab.errorLabel]
  );

  const hasCustomNormalizedCrop =
    normalizedCrop.x > 0.001 ||
    normalizedCrop.y > 0.001 ||
    normalizedCrop.width < 0.999 ||
    normalizedCrop.height < 0.999;

  const enqueueFiles = useCallback(
    (files: File[], overrideTarget?: ImageTargetFormat) => {
      if (files.length === 0) return;
      const effectiveTarget = overrideTarget ?? targetFormat;
      if (overrideTarget) {
        setTargetFormat(overrideTarget);
      }
      setLabMode(ImageLabMode.Converter);

      const newEntries: ProcessedImageItem[] = files.map((file) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        file,
        sourceUrl: URL.createObjectURL(file),
        sourceWidth: 0,
        sourceHeight: 0,
        sourceBytes: file.size,
        sourceFormat: (getFileExtension(file.name) || 'img').toUpperCase(),
        outputBlob: null,
        outputUrl: null,
        previewUrl: null,
        outputWidth: 0,
        outputHeight: 0,
        outputBytes: 0,
        outputName: file.name,
        status: 'processing',
      }));

      setActiveItemId((prev) => prev || newEntries[0].id);

      setItems((prev) => {
        const merged = [...prev, ...newEntries];
        const toRun = merged.map((m) => ({
          id: m.id,
          file: m.file,
          sourceUrl: m.sourceUrl,
        }));
        void processBatchFiles(toRun, {
          targetFormat: effectiveTarget,
          quality: effectiveQuality,
          jpgBackground,
          maxDimension: effectiveMaxDim,
          cropAspect,
          normalizedCrop: hasCustomNormalizedCrop ? normalizedCrop : null,
          rotationDeg,
          flipH,
          flipV,
          icoSize,
          sequentialRename: settings.sequentialRename,
        });
        return merged;
      });
    },
    [
      targetFormat,
      effectiveQuality,
      jpgBackground,
      effectiveMaxDim,
      cropAspect,
      hasCustomNormalizedCrop,
      normalizedCrop,
      rotationDeg,
      flipH,
      flipV,
      icoSize,
      settings.sequentialRename,
      processBatchFiles,
    ]
  );

  // Consume routed image files from Center '+' Button or Global Drag & Drop
  useEffect(() => {
    if (pendingQuickFiles && pendingQuickFiles.files.length > 0) {
      enqueueFiles(pendingQuickFiles.files, pendingQuickFiles.target);
      onConsumedPendingQuickFiles();
    }
  }, [pendingQuickFiles, enqueueFiles, onConsumedPendingQuickFiles]);

  // Re-convert active queue whenever conversion/transform settings change
  useEffect(() => {
    if (itemsRef.current.length === 0) return;
    const snapshot = itemsRef.current.map((m) => ({
      id: m.id,
      file: m.file,
      sourceUrl: m.sourceUrl,
    }));
    setItems((prev) => prev.map((m) => ({ ...m, status: 'processing' })));
    const timer = window.setTimeout(() => {
      void processBatchFiles(snapshot, {
        targetFormat,
        quality: effectiveQuality,
        jpgBackground,
        maxDimension: effectiveMaxDim,
        cropAspect,
        normalizedCrop: hasCustomNormalizedCrop ? normalizedCrop : null,
        rotationDeg,
        flipH,
        flipV,
        icoSize,
        sequentialRename: settings.sequentialRename,
      });
    }, 110);
    return () => window.clearTimeout(timer);
  }, [
    targetFormat,
    effectiveQuality,
    jpgBackground,
    effectiveMaxDim,
    cropAspect,
    hasCustomNormalizedCrop,
    normalizedCrop,
    rotationDeg,
    flipH,
    flipV,
    icoSize,
    settings.sequentialRename,
    processBatchFiles,
  ]);

  const handleSelectAspect = (aspect: CropAspect) => {
    setCropAspect(aspect);
    if (aspect === CropAspect.Original || aspect === CropAspect.Free) {
      if (aspect === CropAspect.Original) {
        setNormalizedCrop(DEFAULT_FULL_CROP);
      }
      return;
    }
    const w = activeItem?.sourceWidth || 1000;
    const h = activeItem?.sourceHeight || 1000;
    const oriented = computeOrientedDimensions(w, h, rotationDeg);
    setNormalizedCrop(computeDefaultNormalizedCrop(oriented.width, oriented.height, aspect));
  };

  const handleResetTransforms = () => {
    setRotationDeg(0);
    setFlipH(false);
    setFlipV(false);
    setCropAspect(CropAspect.Original);
    setNormalizedCrop(DEFAULT_FULL_CROP);
    setCropModeActive(false);
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.sourceUrl);
        if (target.outputUrl) URL.revokeObjectURL(target.outputUrl);
        if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((i) => i.id !== id);
      if (activeItemId === id) {
        setActiveItemId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleClearQueue = () => {
    for (const item of items) {
      URL.revokeObjectURL(item.sourceUrl);
      if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setItems([]);
    setActiveItemId(null);
    handleResetTransforms();
  };

  const handleDownloadSingle = async (item: ProcessedImageItem) => {
    if (!item.outputBlob) return;
    triggerBlobDownload(item.outputBlob, item.outputName);
    await appendConversionHistory({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceName: item.file.name,
      targetName: item.outputName,
      sourceFormat: item.sourceFormat,
      targetFormat: targetFormat.toUpperCase(),
      sourceBytes: item.sourceBytes,
      targetBytes: item.outputBytes,
      createdAt: Date.now(),
    });
    onHistoryUpdated();
  };

  const handleDownloadAllZip = async () => {
    const readyItems = items.filter((i) => i.status === 'ready' && i.outputBlob);
    if (readyItems.length === 0) return;

    setIsPackagingZip(true);
    try {
      const zipBlob = await generateBatchZip(
        readyItems.map((i) => ({
          outputName: i.outputName,
          outputBlob: i.outputBlob as Blob,
        }))
      );
      triggerBlobDownload(zipBlob, `Muhawwil_Images_${Date.now()}.zip`);
      for (const item of readyItems) {
        await appendConversionHistory({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          sourceName: item.file.name,
          targetName: item.outputName,
          sourceFormat: item.sourceFormat,
          targetFormat: targetFormat.toUpperCase(),
          sourceBytes: item.sourceBytes,
          targetBytes: item.outputBytes,
          createdAt: Date.now(),
        });
      }
      onHistoryUpdated();
    } finally {
      setIsPackagingZip(false);
    }
  };

  const batchSummary = useMemo(() => {
    const totalInputBytes = items.reduce((acc, i) => acc + i.sourceBytes, 0);
    const ready = items.filter((i) => i.status === 'ready');
    const totalBefore = ready.reduce((acc, i) => acc + i.sourceBytes, 0);
    const totalAfter = ready.reduce((acc, i) => acc + i.outputBytes, 0);
    const savedPct = computeSavingsPercent(totalBefore, totalAfter);
    return {
      totalCount: items.length,
      totalInputBytes,
      readyCount: ready.length,
      totalBefore,
      totalAfter,
      savedPct,
    };
  }, [items]);

  const resizeOptions: PickerOption<number>[] = [
    { value: 0, label: t.imagesLab.resizeOriginal },
    { value: 1920, label: '1920 px (Full HD)' },
    { value: 1280, label: '1280 px (HD)' },
    { value: 800, label: '800 px (Web)' },
  ];

  // Icon Pack handlers
  const handleIconPackUpload = async (file: File | undefined) => {
    if (!file) return;
    if (iconSourcePreview) URL.revokeObjectURL(iconSourcePreview);
    const url = URL.createObjectURL(file);
    setIconSourceFile(file);
    setIconSourcePreview(url);
    setIconPackResult(null);
  };

  const handleBuildIconPack = async () => {
    if (!iconSourceFile) return;
    setIsBuildingIconPack(true);
    try {
      const summary = await generateAppIconPackZip(iconSourceFile);
      setIconPackResult(summary);
      triggerBlobDownload(summary.zipBlob, 'app-icons-pack.zip');
      onNotify(t.imagesLab.iconPackReady, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.imagesLab.errorLabel, 'error');
    } finally {
      setIsBuildingIconPack(false);
    }
  };

  // Base64 handlers
  const handleBase64Upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setBase64File({ name: file.name, bytes: file.size, dataUrl });
    } catch {
      onNotify(t.imagesLab.errorLabel, 'error');
    }
  };

  const handleCopyBase64 = async () => {
    if (!base64File) return;
    try {
      await navigator.clipboard.writeText(base64File.dataUrl);
      onNotify(t.imagesLab.base64CopiedToast, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = base64File.dataUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onNotify(t.imagesLab.base64CopiedToast, 'success');
    }
  };

  const isTransformed =
    rotationDeg !== 0 || flipH || flipV || cropAspect !== CropAspect.Original || hasCustomNormalizedCrop;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Sub-tool Segmented Switcher */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
        role="tablist"
        aria-label={t.tabs.images}
      >
        {[
          { id: ImageLabMode.Converter, label: t.imagesLab.modes.converter, Icon: Layers },
          { id: ImageLabMode.IconPack, label: t.imagesLab.modes.iconPack, Icon: Archive },
          { id: ImageLabMode.Base64, label: t.imagesLab.modes.base64, Icon: Code2 },
        ].map(({ id, label, Icon }) => {
          const active = labMode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLabMode(id)}
              className="min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap truncate"
              style={{
                backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* MODE 1: BATCH IMAGE CONVERTER (3-STAGE ABOVE-THE-FOLD WORKSPACE) */}
      {labMode === ImageLabMode.Converter && (
        <div className="flex flex-col gap-3.5">
          <input
            ref={batchInputRef}
            type="file"
            multiple
            accept={IMAGE_ACCEPT}
            name={`mw_batch_img_${uniqueId}`}
            data-testid="images-lab-file-input"
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                enqueueFiles(Array.from(e.target.files));
              }
              e.target.value = '';
            }}
          />

          {/* STAGE 1: EMPTY STATE (Single clean card, disappears immediately on file load) */}
          {items.length === 0 ? (
            <div
              data-testid="images-stage1-empty"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) {
                  enqueueFiles(Array.from(e.dataTransfer.files));
                }
              }}
              className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center gap-3.5 transition-colors"
              style={{
                backgroundColor: isDragging ? 'var(--bg-subcard)' : 'var(--bg-card)',
                borderColor: isDragging ? 'var(--accent-strong)' : 'var(--border-subtle)',
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--accent-strong)' }}
              >
                <ImagePlus className="w-6 h-6" />
              </div>

              <div>
                <h2 className="font-display text-sm font-bold">{t.workspace.emptyTitle}</h2>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t.workspace.emptySub}
                </p>
              </div>

              <button
                type="button"
                onClick={() => batchInputRef.current?.click()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <ImagePlus className="w-4 h-4" />
                <span>{t.imagesLab.selectImagesBtn}</span>
              </button>
            </div>
          ) : (
            <>
              {/* STAGE 2: AUTO-COLLAPSED SLIM HEADER STRIP */}
              <div
                data-testid="images-stage2-strip"
                className="rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => batchInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.workspace.addMoreBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearQueue}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--bg-subcard)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.clearBtn}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  <span>
                    {batchSummary.totalCount} {t.workspace.filesCountLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr">{formatBytes(batchSummary.totalInputBytes)}</span>
                </div>
              </div>

              {/* STAGE 3: ABOVE-THE-FOLD LIVE EDITOR, SETTINGS & INSTANT DOWNLOAD */}
              {activeItem && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                  {/* Left Column (7 cols): Live Preview + Visual Crop + Transform Bar */}
                  <div
                    className="lg:col-span-7 rounded-2xl border p-3.5 flex flex-col gap-3"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {/* Thumbnail Strip when multiple images loaded */}
                    {items.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {items.map((item) => {
                          const isSelected = item.id === activeItem.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveItemId(item.id)}
                              className="relative w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-transform"
                              style={{
                                borderColor: isSelected ? '#CBD5E1' : 'var(--border-subtle)',
                              }}
                              aria-label={item.outputName}
                            >
                              <img
                                src={item.previewUrl || item.outputUrl || item.sourceUrl}
                                alt={item.outputName}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Live Interactive Image & Crop Preview */}
                    <InteractiveImageCropper
                      sourceUrl={activeItem.sourceUrl}
                      outputPreviewUrl={activeItem.previewUrl || activeItem.outputUrl}
                      sourceWidth={activeItem.sourceWidth}
                      sourceHeight={activeItem.sourceHeight}
                      rotationDeg={rotationDeg}
                      flipH={flipH}
                      flipV={flipV}
                      cropModeActive={cropModeActive}
                      cropAspect={cropAspect}
                      normalizedCrop={normalizedCrop}
                      onChangeCrop={setNormalizedCrop}
                      cropDimsLabel={t.imagesLab.cropDimsLabel}
                      alt={activeItem.outputName}
                    />

                    {/* Visual Transform Bar directly beneath Preview */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRotationDeg((p) => (p + 270) % 360)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)',
                        }}
                        title={t.imagesLab.rotateLeft90}
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>-90°</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRotationDeg((p) => (p + 90) % 360)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)',
                        }}
                        title={t.imagesLab.rotateRight90}
                      >
                        <RotateCw className="w-3.5 h-3.5 shrink-0" />
                        <span>+90°</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRotationDeg((p) => (p + 180) % 360)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-mono-tabular font-semibold"
                        style={{
                          backgroundColor: rotationDeg === 180 ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: rotationDeg === 180 ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: rotationDeg === 180 ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        {t.imagesLab.rotate180}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFlipH((p) => !p)}
                        aria-pressed={flipH}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                        style={{
                          backgroundColor: flipH ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: flipH ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: flipH ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        <FlipHorizontal2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.imagesLab.flipH}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFlipV((p) => !p)}
                        aria-pressed={flipV}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                        style={{
                          backgroundColor: flipV ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: flipV ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: flipV ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        <FlipVertical2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.imagesLab.flipV}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="toggle-interactive-crop-btn"
                        aria-pressed={cropModeActive}
                        onClick={() => setCropModeActive((p) => !p)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5"
                        style={{
                          backgroundColor: cropModeActive ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                          borderColor: cropModeActive ? 'var(--accent-strong)' : 'var(--border-subtle)',
                          color: cropModeActive ? '#FFFFFF' : 'var(--text-main)',
                        }}
                      >
                        <Crop className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.imagesLab.interactiveCropBtn}</span>
                      </button>

                      {isTransformed && (
                        <button
                          type="button"
                          onClick={handleResetTransforms}
                          className="min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-subcard)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {t.imagesLab.resetTransformBtn}
                        </button>
                      )}
                    </div>

                    {/* Aspect Ratio Presets when Interactive Crop is toggled */}
                    {cropModeActive && (
                      <div className="grid grid-cols-5 gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        {[
                          { val: CropAspect.Free, label: t.imagesLab.cropFree },
                          { val: CropAspect.Original, label: t.imagesLab.cropOriginal },
                          { val: CropAspect.Square, label: '1:1' },
                          { val: CropAspect.Portrait, label: '4:5' },
                          { val: CropAspect.Wide, label: '16:9' },
                        ].map((opt) => {
                          const active = cropAspect === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => handleSelectAspect(opt.val)}
                              className="min-h-[38px] px-2 rounded-xl border text-xs font-semibold"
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
                    )}
                  </div>

                  {/* Right Column (5 cols): Lossless Toggle, Format, & Instant Output Card */}
                  <div className="lg:col-span-5 flex flex-col gap-3.5">
                    <div
                      className="rounded-2xl border p-4 flex flex-col gap-3.5"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      {/* 2-Option Lossless vs Custom Compression Toggle */}
                      <div
                        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg-subcard)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          data-testid="lossless-mode-btn"
                          aria-pressed={losslessMode}
                          onClick={() => setLosslessMode(true)}
                          className="min-h-[40px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors leading-tight"
                          style={{
                            backgroundColor: losslessMode ? 'var(--brand-primary)' : 'transparent',
                            color: losslessMode ? '#FFFFFF' : 'var(--text-muted)',
                          }}
                        >
                          {t.imagesLab.qualityModeLossless}
                        </button>
                        <button
                          type="button"
                          data-testid="custom-compression-btn"
                          aria-pressed={!losslessMode}
                          onClick={() => setLosslessMode(false)}
                          className="min-h-[40px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors leading-tight"
                          style={{
                            backgroundColor: !losslessMode ? 'var(--brand-primary)' : 'transparent',
                            color: !losslessMode ? '#FFFFFF' : 'var(--text-muted)',
                          }}
                        >
                          {t.imagesLab.qualityModeCustom}
                        </button>
                      </div>

                      {/* Target Format Selector */}
                      <div>
                        <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          {t.imagesLab.targetFormatLabel}
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {[
                            ImageTargetFormat.WEBP,
                            ImageTargetFormat.PNG,
                            ImageTargetFormat.JPG,
                            ImageTargetFormat.ICO,
                          ].map((fmt) => {
                            const active = targetFormat === fmt;
                            return (
                              <button
                                key={fmt}
                                type="button"
                                data-testid={`format-btn-${fmt}`}
                                onClick={() => setTargetFormat(fmt)}
                                className="min-h-[42px] rounded-xl border text-xs font-bold uppercase transition-colors"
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

                      {/* Custom Compression Controls (Hidden in 100% Lossless mode) */}
                      {!losslessMode && targetFormat !== ImageTargetFormat.ICO && (
                        <div className="flex flex-col gap-2.5">
                          {(targetFormat === ImageTargetFormat.JPG ||
                            targetFormat === ImageTargetFormat.WEBP) && (
                            <div
                              className="rounded-xl p-3 border flex flex-col gap-2"
                              style={{
                                backgroundColor: 'var(--bg-subcard)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>
                                  {t.imagesLab.qualityLabel}
                                </span>
                                <span className="font-mono-tabular font-bold">{quality}%</span>
                              </div>
                              <input
                                type="range"
                                min={10}
                                max={100}
                                step={5}
                                value={quality}
                                aria-label={t.imagesLab.qualityLabel}
                                onChange={(e) => setQuality(Number(e.target.value))}
                                className="muhawwil-slider w-full"
                              />
                            </div>
                          )}

                          <div>
                            <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                              {t.imagesLab.resizeLabel}
                            </div>
                            <button
                              type="button"
                              onClick={() => setResizeSheetOpen(true)}
                              className="min-h-[42px] w-full px-3 rounded-xl border text-xs font-semibold truncate text-start"
                              style={{
                                backgroundColor: 'var(--bg-subcard)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-main)',
                              }}
                            >
                              {maxDimension ? `${maxDimension} px` : t.imagesLab.resizeOriginal}
                            </button>
                          </div>
                        </div>
                      )}

                      {targetFormat === ImageTargetFormat.JPG && (
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { hex: '#FFFFFF', label: t.imagesLab.bgWhite },
                            { hex: '#000000', label: t.imagesLab.bgBlack },
                            { hex: '#5B6472', label: t.imagesLab.bgSilver },
                          ].map((bg) => {
                            const active = jpgBackground === bg.hex;
                            return (
                              <button
                                key={bg.hex}
                                type="button"
                                onClick={() => setJpgBackground(bg.hex)}
                                className="min-h-[38px] px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5"
                                style={{
                                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                <span
                                  className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                                  style={{ backgroundColor: bg.hex }}
                                />
                                <span className="truncate">{bg.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {targetFormat === ImageTargetFormat.ICO && (
                        <div className="grid grid-cols-5 gap-1.5">
                          {[32, 48, 64, 128, 256].map((sz) => {
                            const active = icoSize === sz;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setIcoSize(sz)}
                                className="min-h-[38px] rounded-lg border text-xs font-mono-tabular font-semibold"
                                style={{
                                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subcard)',
                                  borderColor: active ? 'var(--accent-strong)' : 'var(--border-subtle)',
                                  color: active ? '#FFFFFF' : 'var(--text-main)',
                                }}
                              >
                                {sz}px
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Instant Download & Size Comparison Card (Above the Fold!) */}
                    <div
                      data-testid="instant-output-card"
                      className="rounded-2xl border p-4 flex flex-col gap-3"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{activeItem.outputName}</div>
                          <div className="text-[11px] font-mono-tabular mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                            <span dir="ltr">
                              {activeItem.sourceFormat} → {targetFormat.toUpperCase()}
                            </span>
                            {activeItem.status === 'ready' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span dir="ltr">
                                  {activeItem.outputWidth}×{activeItem.outputHeight}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPreviewItem(activeItem)}
                          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-subcard)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-main)',
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{t.imagesLab.previewBtn}</span>
                        </button>
                      </div>

                      {activeItem.status === 'processing' ? (
                        <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                          {t.imagesLab.processing}
                        </div>
                      ) : activeItem.status === 'error' ? (
                        <div className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                          {activeItem.errorMessage || t.imagesLab.errorLabel}
                        </div>
                      ) : (
                        (() => {
                          const savings = computeSavingsPercent(
                            activeItem.sourceBytes,
                            activeItem.outputBytes
                          );
                          return (
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center justify-between text-xs font-mono-tabular">
                                <span dir="ltr" className="inline-flex items-center gap-1">
                                  <span>{formatBytes(activeItem.sourceBytes)}</span>
                                  <span>→</span>
                                  <span>{formatBytes(activeItem.outputBytes)}</span>
                                </span>
                                <span
                                  className="font-bold"
                                  style={{
                                    color:
                                      savings > 0
                                        ? 'var(--success)'
                                        : savings < 0
                                          ? 'var(--warning)'
                                          : 'var(--text-muted)',
                                  }}
                                >
                                  {savings > 0
                                    ? `${t.imagesLab.savedBadge} ${savings}%`
                                    : savings < 0
                                      ? `${t.imagesLab.largerBadge} ${Math.abs(savings)}%`
                                      : t.imagesLab.sameSizeBadge}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  data-testid="download-active-image-btn"
                                  onClick={() => handleDownloadSingle(activeItem)}
                                  className="min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2"
                                  style={{ backgroundColor: 'var(--brand-primary)' }}
                                >
                                  <Download className="w-4 h-4 shrink-0" />
                                  <span>{t.imagesLab.downloadSingle}</span>
                                </button>

                                {items.length > 1 && batchSummary.readyCount > 1 && (
                                  <button
                                    type="button"
                                    disabled={isPackagingZip}
                                    onClick={handleDownloadAllZip}
                                    className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                                    style={{
                                      backgroundColor: 'var(--bg-subcard)',
                                      borderColor: 'var(--border-strong)',
                                      color: 'var(--text-main)',
                                    }}
                                  >
                                    <Archive className="w-4 h-4 shrink-0" />
                                    <span>
                                      {isPackagingZip
                                        ? t.imagesLab.packagingZip
                                        : t.imagesLab.downloadAllZip}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })()
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Batch List (shown when multiple files loaded) */}
              {items.length > 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="converted-images-list">
                  {items.map((item) => {
                    const savings =
                      item.status === 'ready'
                        ? computeSavingsPercent(item.sourceBytes, item.outputBytes)
                        : 0;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border p-3 flex items-center gap-3"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor:
                            item.id === activeItem?.id
                              ? 'var(--border-strong)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        <img
                          src={item.previewUrl || item.outputUrl || item.sourceUrl}
                          alt={item.outputName}
                          className="w-12 h-12 rounded-xl object-cover border shrink-0 bg-black/15"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{item.outputName}</div>
                          <div className="text-[11px] font-mono-tabular mt-0.5 flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                            <span dir="ltr">
                              {formatBytes(item.sourceBytes)} → {formatBytes(item.outputBytes)}
                            </span>
                            {item.status === 'ready' && (
                              <span
                                style={{
                                  color: savings > 0 ? 'var(--success)' : 'var(--text-muted)',
                                }}
                              >
                                ({savings > 0 ? `-${savings}%` : `${Math.abs(savings)}%`})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDownloadSingle(item)}
                            disabled={!item.outputBlob}
                            aria-label={`${t.imagesLab.downloadSingle} ${item.outputName}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white disabled:opacity-50"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label={`${t.imagesLab.removeItem} ${item.outputName}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl"
                            style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--text-muted)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODE 2: APP ICON PACK GENERATOR */}
      {labMode === ImageLabMode.IconPack && (
        <div
          className="rounded-2xl border p-5 flex flex-col gap-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <input
            ref={iconPackInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            name={`mw_icon_pack_${uniqueId}`}
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              void handleIconPackUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div>
            <h3 className="font-display text-base font-bold">{t.imagesLab.iconPackTitle}</h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.imagesLab.iconPackSub}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {iconSourcePreview && (
              <img
                src={iconSourcePreview}
                alt={iconSourceFile?.name || 'Icon source'}
                className="w-20 h-20 rounded-2xl object-cover border shrink-0"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => iconPackInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                }}
              >
                <ImagePlus className="w-4 h-4" />
                <span>{t.imagesLab.iconPackUploadBtn}</span>
              </button>

              {iconSourceFile && (
                <button
                  type="button"
                  disabled={isBuildingIconPack}
                  onClick={handleBuildIconPack}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <Archive className="w-4 h-4" />
                  <span>{t.imagesLab.iconPackGenerateBtn}</span>
                </button>
              )}
            </div>
          </div>

          <div
            className="rounded-xl p-3.5 border"
            style={{
              backgroundColor: 'var(--bg-subcard)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
              {t.imagesLab.iconPackIncluded}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono-tabular">
              {(
                iconPackResult?.entries || [
                  { name: 'favicon.ico', dimensionLabel: '32×32 + 48×48', sizeBytes: 0 },
                  { name: 'apple-touch-icon-180.png', dimensionLabel: '180×180', sizeBytes: 0 },
                  { name: 'icon-192.png', dimensionLabel: '192×192', sizeBytes: 0 },
                  { name: 'icon-512.png', dimensionLabel: '512×512', sizeBytes: 0 },
                  { name: 'icon-1024.png', dimensionLabel: '1024×1024', sizeBytes: 0 },
                ]
              ).map((entry) => (
                <div
                  key={entry.name}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <span className="font-semibold">{entry.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {entry.dimensionLabel}
                    {entry.sizeBytes > 0 ? ` · ${formatBytes(entry.sizeBytes)}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: BASE64 / DATA URL COPY TOOL */}
      {labMode === ImageLabMode.Base64 && (
        <div
          className="rounded-2xl border p-5 flex flex-col gap-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <input
            ref={base64InputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            name={`mw_base64_img_${uniqueId}`}
            autoComplete="off"
            spellCheck={false}
            className="hidden"
            onChange={(e) => {
              void handleBase64Upload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div>
            <h3 className="font-display text-base font-bold">{t.imagesLab.base64Title}</h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t.imagesLab.base64Sub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => base64InputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-subcard)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)',
              }}
            >
              <ImagePlus className="w-4 h-4" />
              <span>{t.imagesLab.base64UploadBtn}</span>
            </button>

            {base64File && (
              <button
                type="button"
                onClick={handleCopyBase64}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Copy className="w-4 h-4" />
                <span>{t.imagesLab.base64CopyBtn}</span>
              </button>
            )}
          </div>

          {base64File && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                  {base64File.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(base64File.bytes)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {t.imagesLab.base64LengthLabel}: {base64File.dataUrl.length.toLocaleString()}
                </span>
              </div>

              <textarea
                readOnly
                name={`mw_base64_out_${uniqueId}`}
                autoComplete="off"
                spellCheck={false}
                value={base64File.dataUrl}
                rows={5}
                className="w-full rounded-xl border p-3 text-xs font-mono-tabular outline-none"
                style={{
                  backgroundColor: 'var(--bg-subcard)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)',
                  direction: 'ltr',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Custom Resize Picker Sheet (No native <select>) */}
      <CustomSelectSheet
        open={resizeSheetOpen}
        title={t.imagesLab.resizeLabel}
        cancelLabel={t.picker.cancel}
        options={resizeOptions}
        selectedValue={maxDimension ?? 0}
        onSelect={(val) => setMaxDimension(val === 0 ? null : val)}
        onClose={() => setResizeSheetOpen(false)}
        pushLayer={pushLayer}
        popLayer={popLayer}
        layerId="images-resize-picker"
      />

      {/* Quick Thumbnail Comparison Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--overlay-scrim)' }}
          onClick={() => setPreviewItem(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t.imagesLab.previewModalTitle}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border p-5 shadow-2xl max-h-[88dvh] overflow-y-auto"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold truncate">
                {previewItem.outputName}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={t.imagesLab.closeBtn}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0"
                style={{ backgroundColor: 'var(--bg-subcard)', color: 'var(--text-muted)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="font-semibold">{t.imagesLab.beforeLabel}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatBytes(previewItem.sourceBytes)} · {previewItem.sourceWidth}×{previewItem.sourceHeight}
                  </span>
                </div>
                <img
                  src={previewItem.sourceUrl}
                  alt={t.imagesLab.beforeLabel}
                  className="w-full h-56 object-contain rounded-xl border bg-black/20"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="font-semibold">{t.imagesLab.afterLabel}</span>
                  <span style={{ color: 'var(--success)' }}>
                    {formatBytes(previewItem.outputBytes)} · {previewItem.outputWidth}×{previewItem.outputHeight}
                  </span>
                </div>
                <img
                  src={previewItem.previewUrl || previewItem.outputUrl || previewItem.sourceUrl}
                  alt={t.imagesLab.afterLabel}
                  className="w-full h-56 object-contain rounded-xl border bg-black/20"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
