import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCw, Sparkles, Upload, X, ZoomIn } from 'lucide-react';
import { useBodyScrollLock, useEscapeKey } from '../hooks/useBodyScrollLock';
import { Button, Toggle } from './ui';

interface ImageCropModalProps {
  file: File;
  onCancel: () => void;
  onUploadOriginal: (file: File) => Promise<void>;
  onUploadEdited: (file: File) => Promise<void>;
}

const PREVIEW_W = 800;
const PREVIEW_H = 450; // 16:9
const EXPORT_W = 1600;
const EXPORT_H = 900; // 16:9

interface RenderParams {
  img: HTMLImageElement;
  logo: HTMLImageElement | null;
  zoom: number;
  rotation: number;
  panX: number;
  panY: number;
  autoEnhance: boolean;
  showBadge: boolean;
}

function clampPan(
  panX: number,
  panY: number,
  imgW: number,
  imgH: number,
  rotation: number,
  zoom: number
): { x: number; y: number } {
  const effW = rotation % 180 === 0 ? imgW : imgH;
  const effH = rotation % 180 === 0 ? imgH : imgW;
  const coverScale = Math.max(PREVIEW_W / effW, PREVIEW_H / effH);
  const scale = coverScale * zoom;
  const maxX = Math.max(0, (effW * scale - PREVIEW_W) / 2);
  const maxY = Math.max(0, (effH * scale - PREVIEW_H) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, panX)),
    y: Math.min(maxY, Math.max(-maxY, panY)),
  };
}

function drawFrame(canvas: HTMLCanvasElement, params: RenderParams, outW: number, outH: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { img, logo, zoom, rotation, panX, panY, autoEnhance, showBadge } = params;
  const ratio = outW / PREVIEW_W;
  const effW = rotation % 180 === 0 ? img.naturalWidth : img.naturalHeight;
  const effH = rotation % 180 === 0 ? img.naturalHeight : img.naturalWidth;
  const coverScale = Math.max(PREVIEW_W / effW, PREVIEW_H / effH);
  const drawScale = coverScale * zoom * ratio;

  ctx.clearRect(0, 0, outW, outH);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.filter = autoEnhance ? 'brightness(1.06) contrast(1.09) saturate(1.12)' : 'none';
  ctx.translate(outW / 2 + panX * ratio, outH / 2 + panY * ratio);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  if (showBadge && logo && logo.naturalWidth > 0) {
    const pad = Math.round(16 * ratio);
    const badgeH = Math.round(28 * ratio);
    const badgeW = Math.round((logo.naturalWidth / logo.naturalHeight) * badgeH);
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8 * ratio;
    ctx.drawImage(logo, outW - badgeW - pad, outH - badgeH - pad, badgeW, badgeH);
    ctx.restore();
  }
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  file,
  onCancel,
  onUploadOriginal,
  onUploadEdited,
}) => {
  useBodyScrollLock(true);
  useEscapeKey(true, onCancel);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [autoEnhance, setAutoEnhance] = useState(false);
  const [showBadge, setShowBadge] = useState(false);
  const [busy, setBusy] = useState<'original' | 'edited' | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => setImg(el);
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const el = new Image();
    el.onload = () => setLogo(el);
    el.src = '/ipulse-logo-wide.png';
  }, []);

  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const clamped = clampPan(pan.x, pan.y, img.naturalWidth, img.naturalHeight, rotation, zoom);
    drawFrame(
      canvasRef.current,
      { img, logo, zoom, rotation, panX: clamped.x, panY: clamped.y, autoEnhance, showBadge },
      PREVIEW_W,
      PREVIEW_H
    );
  }, [img, logo, zoom, rotation, pan, autoEnhance, showBadge]);

  const handleZoom = (nextZoom: number) => {
    setZoom(nextZoom);
    if (img) setPan((p) => clampPan(p.x, p.y, img.naturalWidth, img.naturalHeight, rotation, nextZoom));
  };

  const handleRotate = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    if (img) setPan((p) => clampPan(p.x, p.y, img.naturalWidth, img.naturalHeight, nextRot, zoom));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current || !img || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = PREVIEW_W / Math.max(1, rect.width);
    const scaleY = PREVIEW_H / Math.max(1, rect.height);
    const dx = (e.clientX - dragRef.current.startX) * scaleX;
    const dy = (e.clientY - dragRef.current.startY) * scaleY;
    setPan(clampPan(dragRef.current.panX + dx, dragRef.current.panY + dy, img.naturalWidth, img.naturalHeight, rotation, zoom));
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleSkipOriginal = async () => {
    setBusy('original');
    try {
      await onUploadOriginal(file);
    } finally {
      setBusy(null);
    }
  };

  const handleApplyAndUpload = async () => {
    if (!img) return;
    setBusy('edited');
    try {
      const clamped = clampPan(pan.x, pan.y, img.naturalWidth, img.naturalHeight, rotation, zoom);
      const out = document.createElement('canvas');
      out.width = EXPORT_W;
      out.height = EXPORT_H;
      drawFrame(
        out,
        { img, logo, zoom, rotation, panX: clamped.x, panY: clamped.y, autoEnhance, showBadge },
        EXPORT_W,
        EXPORT_H
      );
      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Could not export edited image.');
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'cover';
      const editedFile = new File([blob], `${baseName}-16x9.jpg`, { type: 'image/jpeg' });
      await onUploadEdited(editedFile);
    } finally {
      setBusy(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[130] h-[100dvh] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onMouseDown={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Cover Photo"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        <div className="px-4 sm:px-5 py-3 bg-gray-950 text-white flex items-center justify-between">
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold">Edit Cover Photo</h3>
            <p className="text-[11px] text-gray-400">Drag to pan • Locked 16:9 high-res export (1600 × 900 px)</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel photo edit"
            className="w-9 h-9 inline-flex items-center justify-center rounded-full text-gray-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-gray-900 border border-gray-200 select-none">
            <canvas
              ref={canvasRef}
              width={PREVIEW_W}
              height={PREVIEW_H}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-8 flex items-center gap-2.5">
              <ZoomIn className="w-4 h-4 text-gray-500 shrink-0" />
              <input
                type="range"
                min={1}
                max={2.5}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoom(Number(e.target.value))}
                aria-label="Zoom"
                className="flex-1 h-1.5 bg-gray-200 accent-[#D90429] rounded cursor-pointer"
              />
              <span className="text-xs font-mono font-bold text-gray-700 w-10 text-right">
                {zoom.toFixed(1)}×
              </span>
            </div>

            <div className="sm:col-span-4 flex justify-end">
              <Button type="button" size="sm" variant="secondary" onClick={handleRotate}>
                <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-gray-100">
            <Toggle
              checked={autoEnhance}
              onChange={setAutoEnhance}
              label="Auto-Enhance (clarity & contrast)"
            />
            <Toggle
              checked={showBadge}
              onChange={setShowBadge}
              label="iPulse24 Corner Badge"
            />
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy !== null}>
            Cancel
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              loading={busy === 'original'}
              disabled={busy === 'edited'}
              onClick={handleSkipOriginal}
            >
              Skip & Upload Original
            </Button>
            <Button
              type="button"
              loading={busy === 'edited'}
              disabled={!img || busy === 'original'}
              onClick={handleApplyAndUpload}
            >
              {busy !== 'edited' && <Sparkles className="w-3.5 h-3.5" />}
              <Upload className="w-3.5 h-3.5" />
              Apply & Upload
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
