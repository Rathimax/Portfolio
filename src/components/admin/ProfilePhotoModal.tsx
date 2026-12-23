import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Crop,
  Link2,
  Loader2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_PROFILE_PHOTO } from "@/lib/profileService";

interface ProfilePhotoModalProps {
  isOpen: boolean;
  currentPhotoUrl: string;
  isCustomPhoto: boolean;
  onClose: () => void;
  onSave: (photoUrl: string) => Promise<void>;
  onResetToDefault: () => Promise<void>;
}

const PREVIEW_SIZE = 240; // CSS px diameter of the circular crop viewport
const EXPORT_SIZE = 640; // Crisp square output stored for retina avatars
const MAX_DATA_URL_LENGTH = 420_000; // Comfortably under Firestore rule cap (450,000)

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Apply brightness/contrast/saturation pixel-by-pixel as a reliable fallback
 * when older Safari WebKit builds ignore `ctx.filter`.
 */
function applyPixelAdjustments(
  ctx: CanvasRenderingContext2D,
  size: number,
  brightness: number,
  contrast: number,
  saturation: number
) {
  const b = brightness / 100;
  const c = contrast / 100;
  const s = saturation / 100;
  if (b === 1 && c === 1 && s === 1) return;

  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * b;
    let g = d[i + 1] * b;
    let bl = d[i + 2] * b;

    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    bl = (bl - 128) * c + 128;

    const luma = 0.299 * r + 0.587 * g + 0.114 * bl;
    r = luma + (r - luma) * s;
    g = luma + (g - luma) * s;
    bl = luma + (bl - luma) * s;

    d[i] = clamp(r, 0, 255);
    d[i + 1] = clamp(g, 0, 255);
    d[i + 2] = clamp(bl, 0, 255);
  }
  ctx.putImageData(imgData, 0, 0);
}

export default function ProfilePhotoModal({
  isOpen,
  currentPhotoUrl,
  isCustomPhoto,
  onClose,
  onSave,
  onResetToDefault,
}: ProfilePhotoModalProps) {
  const [sourceUrl, setSourceUrl] = useState<string>("");
  const [urlInput, setUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgNatural, setImgNatural] = useState({ w: 1, h: 1 });
  const [loadingImg, setLoadingImg] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [tab, setTab] = useState<"crop" | "adjust">("crop");

  // Crop & transform controls
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0); // px in PREVIEW_SIZE space
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0); // degrees (-180..180)

  // Color adjustment controls (percentages)
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    pointerId: number | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    pointerId: null,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const resetTransforms = useCallback(() => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
  }, []);

  // Initialize modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setTab("crop");
    setShowUrlInput(false);
    setUrlInput("");
    resetTransforms();
    setSourceUrl(currentPhotoUrl || DEFAULT_PROFILE_PHOTO);
  }, [isOpen, currentPhotoUrl, resetTransforms]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !resetting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, saving, resetting, onClose]);

  // Load selected image safely
  useEffect(() => {
    if (!isOpen || !sourceUrl) return;
    let cancelled = false;
    setLoadingImg(true);
    setError(null);

    const img = new Image();
    if (/^https?:\/\//i.test(sourceUrl)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (cancelled) return;
      setImgEl(img);
      setImgNatural({
        w: img.naturalWidth || 1,
        h: img.naturalHeight || 1,
      });
      setLoadingImg(false);
    };
    img.onerror = () => {
      if (cancelled) return;
      setImgEl(null);
      setLoadingImg(false);
      setError(
        "Could not load this image for cropping. Try choosing a file from your device or a CORS-enabled URL like Cloudinary."
      );
    };
    img.src = sourceUrl;

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceUrl]);

  // Draw live preview onto circular canvas
  const renderToCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      size: number,
      img: HTMLImageElement,
      applyCssFilter: boolean
    ) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = "#111111";
      ctx.fillRect(0, 0, size, size);

      const scaleFactor = size / PREVIEW_SIZE;
      const baseScale = Math.max(size / imgNatural.w, size / imgNatural.h);
      const drawW = imgNatural.w * baseScale * zoom;
      const drawH = imgNatural.h * baseScale * zoom;

      ctx.save();
      if (applyCssFilter && typeof ctx.filter === "string") {
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
      }
      ctx.translate(size / 2 + offsetX * scaleFactor, size / 2 + offsetY * scaleFactor);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // If browser doesn't support ctx.filter, apply pixel fallback cleanly
      if (!applyCssFilter || typeof ctx.filter !== "string") {
        applyPixelAdjustments(ctx, size, brightness, contrast, saturation);
      }
    },
    [brightness, contrast, imgNatural.h, imgNatural.w, offsetX, offsetY, rotation, saturation, zoom]
  );

  useEffect(() => {
    if (!imgEl || !previewCanvasRef.current) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = previewCanvasRef.current;
    renderToCanvas(canvas, Math.round(PREVIEW_SIZE * dpr), imgEl, true);
  }, [imgEl, renderToCanvas]);

  if (!isOpen) return null;

  const isBusy = saving || resetting;

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resetTransforms();
        setSourceUrl(reader.result);
        setShowUrlInput(false);
      }
    };
    reader.onerror = () => setError("Could not read that image file.");
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleLoadUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/.test(trimmed) && !trimmed.startsWith("/images/")) {
      setError("URL must start with https://, http://, or /images/.");
      return;
    }
    resetTransforms();
    setSourceUrl(trimmed);
    setUrlInput("");
    setShowUrlInput(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imgEl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offsetX,
      origY: offsetY,
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffsetX(clamp(dragRef.current.origX + dx, -220, 220));
    setOffsetY(clamp(dragRef.current.origY + dy, -220, 220));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
  };

  const handleSave = async () => {
    if (!imgEl) {
      setError("Please select a photo first.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const exportCanvas = document.createElement("canvas");
      // Always export via pixel-level adjustments so Safari/iOS matches preview 1:1
      renderToCanvas(exportCanvas, EXPORT_SIZE, imgEl, false);

      // Compress progressively until safely under Firestore's rule cap
      let output = "";
      const qualities = [0.88, 0.8, 0.72, 0.62, 0.5];
      for (const q of qualities) {
        const candidate = exportCanvas.toDataURL("image/jpeg", q);
        if (candidate.length <= MAX_DATA_URL_LENGTH) {
          output = candidate;
          break;
        }
      }
      if (!output) {
        // Resize slightly as final safety fallback
        const smaller = document.createElement("canvas");
        renderToCanvas(smaller, 480, imgEl, false);
        output = smaller.toDataURL("image/jpeg", 0.7);
      }

      await onSave(output);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save profile photo.";
      setError(
        msg.toLowerCase().includes("tainted")
          ? "This external image blocked cropping (CORS). Please download it and pick it from your device, or use a Cloudinary URL."
          : msg
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setResetting(true);
    setError(null);
    try {
      await onResetToDefault();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not reset photo.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Update portfolio photo"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-md max-h-[94dvh] sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-white/70 dark:border-white/15 bg-white/75 dark:bg-zinc-950/75 backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-border" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-coral-adaptive/15 text-coral-adaptive">
              <Camera className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold leading-tight">
                Portfolio Photo
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Drag to frame · Adjust before saving
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="p-2 rounded-full hover:bg-muted transition-colors disabled:opacity-40"
            aria-label="Close photo editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Source picker buttons */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFilePick}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 h-9 rounded-xl text-xs font-semibold"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadCloud className="w-3.5 h-3.5 mr-1.5 text-coral-adaptive" />
              Choose Photo
            </Button>
            <Button
              type="button"
              variant={showUrlInput ? "secondary" : "outline"}
              size="sm"
              className="h-9 px-3 rounded-xl text-xs font-semibold"
              onClick={() => setShowUrlInput((v) => !v)}
            >
              <Link2 className="w-3.5 h-3.5 mr-1.5" />
              URL
            </Button>
          </div>

          {showUrlInput && (
            <div className="flex gap-2">
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLoadUrl();
                  }
                }}
                placeholder="Cloudinary / HTTPS image URL"
                className="h-9 rounded-xl text-xs bg-white/80 dark:bg-black/40"
              />
              <Button
                type="button"
                size="sm"
                className="h-9 px-3.5 rounded-xl text-xs bg-foreground text-background shrink-0"
                onClick={handleLoadUrl}
              >
                Load
              </Button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive leading-relaxed">
              {error}
            </div>
          )}

          {/* Circular Crop Viewport (matches AboutSection avatar) */}
          <div className="flex flex-col items-center">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative rounded-full border-4 border-coral-adaptive overflow-hidden bg-zinc-900 shadow-lg select-none touch-none cursor-grab active:cursor-grabbing"
              style={{ width: `${PREVIEW_SIZE}px`, height: `${PREVIEW_SIZE}px` }}
            >
              {loadingImg ? (
                <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-coral-adaptive" />
                </div>
              ) : imgEl ? (
                <canvas
                  ref={previewCanvasRef}
                  className="w-full h-full block pointer-events-none"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs px-6 text-center">
                  Pick a photo to crop
                </div>
              )}

              {/* Subtle rule-of-thirds circular guide while framing */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/20"
              />
            </div>
          </div>

          {/* Crop / Adjust Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setTab("crop")}
              className={`flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-semibold transition-all ${
                tab === "crop"
                  ? "bg-white dark:bg-zinc-900 text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              Crop & Frame
            </button>
            <button
              type="button"
              onClick={() => setTab("adjust")}
              className={`flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs font-semibold transition-all ${
                tab === "adjust"
                  ? "bg-white dark:bg-zinc-900 text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Adjust
            </button>
          </div>

          {/* Controls */}
          {tab === "crop" ? (
            <div className="space-y-3 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.03] p-3.5">
              {/* Zoom */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ZoomIn className="w-3.5 h-3.5 text-coral-adaptive" />
                    Zoom
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-[#D4776B] cursor-pointer"
                />
              </div>

              {/* Straighten & 90° Rotate */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Rotation</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRotation((r) => clamp(r - 90, -180, 180))}
                      className="p-1 rounded-lg hover:bg-muted"
                      title="Rotate left 90°"
                      aria-label="Rotate left 90 degrees"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <span className="tabular-nums text-muted-foreground w-10 text-center">
                      {rotation}°
                    </span>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => clamp(r + 90, -180, 180))}
                      className="p-1 rounded-lg hover:bg-muted"
                      title="Rotate right 90°"
                      aria-label="Rotate right 90 degrees"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={1}
                  value={clamp(rotation, -45, 45)}
                  onChange={(e) => setRotation(parseInt(e.target.value, 10))}
                  className="w-full accent-[#D4776B] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffsetX(0);
                    setOffsetY(0);
                    setRotation(0);
                  }}
                  className="text-[11px] font-semibold text-coral-adaptive hover:underline"
                >
                  Reset framing
                </button>
                {isCustomPhoto && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleResetDefault()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-destructive"
                  >
                    {resetting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    Use default photo
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.03] p-3.5">
              {/* Brightness */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Brightness</span>
                  <span className="tabular-nums text-muted-foreground">
                    {brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={150}
                  step={1}
                  value={brightness}
                  onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                  className="w-full accent-[#D4776B] cursor-pointer"
                />
              </div>

              {/* Contrast */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Contrast</span>
                  <span className="tabular-nums text-muted-foreground">
                    {contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={150}
                  step={1}
                  value={contrast}
                  onChange={(e) => setContrast(parseInt(e.target.value, 10))}
                  className="w-full accent-[#D4776B] cursor-pointer"
                />
              </div>

              {/* Saturation */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Saturation</span>
                  <span className="tabular-nums text-muted-foreground">
                    {saturation}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={1}
                  value={saturation}
                  onChange={(e) => setSaturation(parseInt(e.target.value, 10))}
                  className="w-full accent-[#D4776B] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => setSaturation((s) => (s === 0 ? 100 : 0))}
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  {saturation === 0 ? "Restore color" : "B&W mode"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBrightness(100);
                    setContrast(100);
                    setSaturation(100);
                  }}
                  className="text-[11px] font-semibold text-coral-adaptive hover:underline"
                >
                  Reset adjustments
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center gap-2 px-5 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] border-t border-white/50 dark:border-white/10 bg-white/45 dark:bg-zinc-950/55 backdrop-blur-xl shrink-0">
          <Button
            type="button"
            variant="ghost"
            className="flex-1 rounded-full h-10"
            disabled={isBusy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isBusy || !imgEl || loadingImg}
            onClick={() => void handleSave()}
            className="flex-1 rounded-full h-10 bg-coral hover:bg-coral-deep text-white font-semibold"
          >
            {saving ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="mr-1.5 h-4 w-4" />
                Save Photo
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
