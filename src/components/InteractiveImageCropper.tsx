import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CropAspect, NormalizedCropRect } from '../types/app';
import { computeOrientedDimensions } from '../utils/fileHelpers';

interface InteractiveImageCropperProps {
  sourceUrl: string;
  outputPreviewUrl: string | null;
  sourceWidth: number;
  sourceHeight: number;
  rotationDeg: number;
  flipH: boolean;
  flipV: boolean;
  cropModeActive: boolean;
  cropAspect: CropAspect;
  normalizedCrop: NormalizedCropRect;
  onChangeCrop: (next: NormalizedCropRect) => void;
  cropDimsLabel: string;
  alt: string;
}

type DragMode =
  | 'move'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | null;

function targetAspectRatio(aspect: CropAspect): number | null {
  if (aspect === CropAspect.Square) return 1;
  if (aspect === CropAspect.Portrait) return 4 / 5;
  if (aspect === CropAspect.Wide) return 16 / 9;
  return null;
}

export const InteractiveImageCropper: React.FC<InteractiveImageCropperProps> = ({
  sourceUrl,
  outputPreviewUrl,
  sourceWidth,
  sourceHeight,
  rotationDeg,
  flipH,
  flipV,
  cropModeActive,
  cropAspect,
  normalizedCrop,
  onChangeCrop,
  cropDimsLabel,
  alt,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: sourceWidth || 1,
    h: sourceHeight || 1,
  });

  const dragStateRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    initialCrop: NormalizedCropRect;
    stageW: number;
    stageH: number;
  } | null>(null);

  const oriented = useMemo(
    () =>
      computeOrientedDimensions(
        naturalSize.w || sourceWidth || 1,
        naturalSize.h || sourceHeight || 1,
        rotationDeg
      ),
    [naturalSize.w, naturalSize.h, sourceWidth, sourceHeight, rotationDeg]
  );

  // Render oriented source onto canvas when in interactive crop mode
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      const w = img.naturalWidth || sourceWidth || 1;
      const h = img.naturalHeight || sourceHeight || 1;
      setNaturalSize({ w, h });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dims = computeOrientedDimensions(w, h, rotationDeg);
      // Cap preview canvas resolution for snappy mobile rendering while keeping aspect exact
      const maxPreview = 1200;
      const scale = Math.min(1, maxPreview / Math.max(dims.width, dims.height));
      canvas.width = Math.max(2, Math.round(dims.width * scale));
      canvas.height = Math.max(2, Math.round(dims.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((((rotationDeg % 360) + 360) % 360) * (Math.PI / 180));
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(
        img,
        (-w * scale) / 2,
        (-h * scale) / 2,
        w * scale,
        h * scale
      );
      ctx.restore();
    };
    img.src = sourceUrl;
    return () => {
      active = false;
    };
  }, [sourceUrl, rotationDeg, flipH, flipV, cropModeActive, sourceWidth, sourceHeight]);

  const croppedPixelW = Math.max(1, Math.round(oriented.width * normalizedCrop.width));
  const croppedPixelH = Math.max(1, Math.round(oriented.height * normalizedCrop.height));

  const beginDrag = (mode: DragMode, e: React.PointerEvent) => {
    if (!cropModeActive || !stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initialCrop: { ...normalizedCrop },
      stageW: rect.width,
      stageH: rect.height,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || !drag.mode) return;
    e.preventDefault();

    const dx = (e.clientX - drag.startX) / drag.stageW;
    const dy = (e.clientY - drag.startY) / drag.stageH;
    const init = drag.initialCrop;
    const minFrac = 0.08;
    const ratio = targetAspectRatio(cropAspect);

    let next: NormalizedCropRect = { ...init };

    if (drag.mode === 'move') {
      next.x = Math.max(0, Math.min(1 - init.width, init.x + dx));
      next.y = Math.max(0, Math.min(1 - init.height, init.y + dy));
      onChangeCrop(next);
      return;
    }

    let left = init.x;
    let top = init.y;
    let right = init.x + init.width;
    let bottom = init.y + init.height;

    if (drag.mode.includes('w')) {
      left = Math.max(0, Math.min(right - minFrac, init.x + dx));
    }
    if (drag.mode.includes('e')) {
      right = Math.min(1, Math.max(left + minFrac, init.x + init.width + dx));
    }
    if (drag.mode.includes('n')) {
      top = Math.max(0, Math.min(bottom - minFrac, init.y + dy));
    }
    if (drag.mode.includes('s')) {
      bottom = Math.min(1, Math.max(top + minFrac, init.y + init.height + dy));
    }

    let w = right - left;
    let h = bottom - top;

    // Enforce locked aspect ratio in real pixel space if an aspect preset is active
    if (ratio && oriented.width > 0 && oriented.height > 0) {
      const pixelRatioNorm = (ratio * oriented.height) / oriented.width;
      if (drag.mode === 'n' || drag.mode === 's') {
        w = h * pixelRatioNorm;
        if (left + w > 1) {
          w = 1 - left;
          h = w / pixelRatioNorm;
        }
      } else {
        h = w / pixelRatioNorm;
        if (top + h > 1) {
          h = 1 - top;
          w = h * pixelRatioNorm;
        }
      }
      if (drag.mode.includes('w')) {
        left = Math.max(0, right - w);
      }
      if (drag.mode.includes('n')) {
        top = Math.max(0, bottom - h);
      }
    }

    next = {
      x: Math.max(0, Math.min(1 - minFrac, left)),
      y: Math.max(0, Math.min(1 - minFrac, top)),
      width: Math.max(minFrac, Math.min(1 - Math.max(0, left), w)),
      height: Math.max(minFrac, Math.min(1 - Math.max(0, top), h)),
    };
    onChangeCrop(next);
  };

  const endDrag = () => {
    dragStateRef.current = null;
  };

  const cropLeftPct = normalizedCrop.x * 100;
  const cropTopPct = normalizedCrop.y * 100;
  const cropWidthPct = normalizedCrop.width * 100;
  const cropHeightPct = normalizedCrop.height * 100;

  return (
    <div
      className="w-full rounded-xl border overflow-hidden flex flex-col items-center justify-center relative"
      style={{
        backgroundColor: 'var(--bg-subcard)',
        borderColor: 'var(--border-subtle)',
        minHeight: '220px',
      }}
    >
      {cropModeActive ? (
        <div className="w-full p-2.5 flex items-center justify-center">
          <div
            ref={stageRef}
            data-testid="interactive-crop-stage"
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative inline-block max-w-full max-h-[260px] select-none touch-none overflow-hidden rounded-lg"
            style={{
              aspectRatio: `${oriented.width} / ${oriented.height}`,
            }}
          >
            <canvas
              ref={canvasRef}
              className="block w-full h-full max-h-[260px] object-contain"
            />

            {/* Dark scrim outside crop box using box-shadow */}
            <div
              data-testid="crop-box-rect"
              onPointerDown={(e) => beginDrag('move', e)}
              className="absolute cursor-move touch-none"
              style={{
                left: `${cropLeftPct}%`,
                top: `${cropTopPct}%`,
                width: `${cropWidthPct}%`,
                height: `${cropHeightPct}%`,
                boxShadow: '0 0 0 9999px rgba(7, 10, 14, 0.68)',
                border: '2px solid #E2E8F0',
              }}
            >
              {/* Rule of thirds grid */}
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                <div className="border-e border-b border-white/25" />
                <div className="border-e border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-e border-b border-white/25" />
                <div className="border-e border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-e border-white/25" />
                <div className="border-e border-white/25" />
                <div />
              </div>

              {/* 4 Corner Handles */}
              {(
                [
                  { mode: 'nw' as const, cls: '-top-2 -left-2 cursor-nwse-resize' },
                  { mode: 'ne' as const, cls: '-top-2 -right-2 cursor-nesw-resize' },
                  { mode: 'sw' as const, cls: '-bottom-2 -left-2 cursor-nesw-resize' },
                  { mode: 'se' as const, cls: '-bottom-2 -right-2 cursor-nwse-resize' },
                ] as const
              ).map((h) => (
                <button
                  key={h.mode}
                  type="button"
                  aria-label={`Crop handle ${h.mode}`}
                  onPointerDown={(e) => beginDrag(h.mode, e)}
                  className={`absolute w-5 h-5 rounded-full bg-white border-2 border-[#464F5D] shadow touch-none ${h.cls}`}
                />
              ))}

              {/* 4 Edge Handles */}
              <button
                type="button"
                aria-label="Crop top edge"
                onPointerDown={(e) => beginDrag('n', e)}
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full bg-white/90 border border-[#464F5D] cursor-ns-resize touch-none"
              />
              <button
                type="button"
                aria-label="Crop bottom edge"
                onPointerDown={(e) => beginDrag('s', e)}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full bg-white/90 border border-[#464F5D] cursor-ns-resize touch-none"
              />
              <button
                type="button"
                aria-label="Crop left edge"
                onPointerDown={(e) => beginDrag('w', e)}
                className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-8 rounded-full bg-white/90 border border-[#464F5D] cursor-ew-resize touch-none"
              />
              <button
                type="button"
                aria-label="Crop right edge"
                onPointerDown={(e) => beginDrag('e', e)}
                className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-8 rounded-full bg-white/90 border border-[#464F5D] cursor-ew-resize touch-none"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full p-2.5 flex items-center justify-center">
          <img
            src={outputPreviewUrl || sourceUrl}
            alt={alt}
            data-testid="active-image-preview"
            className="max-w-full max-h-[250px] object-contain rounded-lg"
          />
        </div>
      )}

      {/* Live pixel dimension readout bar */}
      <div
        className="w-full px-3 py-1.5 border-t flex items-center justify-between text-[11px]"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="font-semibold">{cropDimsLabel}</span>
        <span dir="ltr" data-testid="crop-pixel-dims" className="font-mono-tabular font-semibold" style={{ color: 'var(--text-main)' }}>
          {croppedPixelW} × {croppedPixelH} px
        </span>
      </div>
    </div>
  );
};
