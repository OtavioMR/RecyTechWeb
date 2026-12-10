import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { cropImageToDataUrl } from '@/lib/avatar';

interface AvatarCropDialogProps {
  open: boolean;
  file: File | null;
  isSaving?: boolean;
  confirmVariant?: 'primary' | 'teal';
  onClose: () => void;
  onConfirm: (dataUrl: string) => void | Promise<void>;
}

interface Size {
  width: number;
  height: number;
}

interface Offset {
  x: number;
  y: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const DEFAULT_VIEWPORT_SIZE = 300;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Modal interativo de recorte e ajuste de foto de perfil.
 * Permite arrastar e aplicar zoom dentro da moldura circular antes do envio.
 */
export function AvatarCropDialog({
  open,
  file,
  isSaving = false,
  confirmVariant = 'primary',
  onClose,
  onConfirm,
}: AvatarCropDialogProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<Size | null>(null);
  const [viewportSize, setViewportSize] = useState<number>(DEFAULT_VIEWPORT_SIZE);
  const [zoom, setZoom] = useState<number>(MIN_ZOOM);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Cria e revoga o Object URL sempre que o arquivo selecionado mudar
  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      setZoom(MIN_ZOOM);
      setOffset({ x: 0, y: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setNaturalSize(null);
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const computeBaseScale = useCallback(
    (nat: Size, vpSize: number) => Math.max(vpSize / nat.width, vpSize / nat.height),
    [],
  );

  const clampOffset = useCallback(
    (x: number, y: number, targetZoom: number, nat: Size | null, vpSize: number): Offset => {
      if (!nat || vpSize <= 0) return { x: 0, y: 0 };
      const baseScale = computeBaseScale(nat, vpSize);
      const scale = baseScale * targetZoom;
      const renderedW = nat.width * scale;
      const renderedH = nat.height * scale;
      const maxX = Math.max(0, (renderedW - vpSize) / 2);
      const maxY = Math.max(0, (renderedH - vpSize) / 2);
      return {
        x: clamp(x, -maxX, maxX),
        y: clamp(y, -maxY, maxY),
      };
    },
    [computeBaseScale],
  );

  const getInitialOffset = useCallback(
    (nat: Size, vpSize: number): Offset => {
      // Em fotos retrato (mais altas que largas), posiciona mais próximo do topo/rosto
      if (nat.height > nat.width) {
        const baseScale = computeBaseScale(nat, vpSize);
        const renderedH = nat.height * baseScale;
        const maxY = Math.max(0, (renderedH - vpSize) / 2);
        return clampOffset(0, maxY * 0.45, MIN_ZOOM, nat, vpSize);
      }
      return { x: 0, y: 0 };
    },
    [clampOffset, computeBaseScale],
  );

  // Mede o tamanho real do viewport quadrado para manter precisão no mobile e desktop
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !open) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setViewportSize(rect.width);
      }
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, imageUrl]);

  // Garante que o offset permaneça válido se viewportSize mudar
  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, naturalSize, viewportSize));
  }, [viewportSize, zoom, naturalSize, clampOffset]);

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = clamp(Number(nextZoomRaw.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, naturalSize, viewportSize));
    },
    [clampOffset, naturalSize, viewportSize],
  );

  // Zoom via roda do mouse sem rolar a página
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !open) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setZoom((prevZoom) => {
        const nextZoom = clamp(Number((prevZoom + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
        setOffset((prevOffset) =>
          clampOffset(prevOffset.x, prevOffset.y, nextZoom, naturalSize, viewportSize),
        );
        return nextZoom;
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [open, naturalSize, viewportSize, clampOffset]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    imgRef.current = img;
    const nat: Size = {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
    };
    setNaturalSize(nat);
    setZoom(MIN_ZOOM);
    setOffset(getInitialOffset(nat, viewportSize));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isSaving) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy, zoom, naturalSize, viewportSize));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!naturalSize || isSaving) return;
    const step = 10;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setOffset((prev) => clampOffset(prev.x - step, prev.y, zoom, naturalSize, viewportSize));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setOffset((prev) => clampOffset(prev.x + step, prev.y, zoom, naturalSize, viewportSize));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOffset((prev) => clampOffset(prev.x, prev.y - step, zoom, naturalSize, viewportSize));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOffset((prev) => clampOffset(prev.x, prev.y + step, zoom, naturalSize, viewportSize));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoom(zoom + 0.1);
    } else if (e.key === '-') {
      e.preventDefault();
      applyZoom(zoom - 0.1);
    }
  };

  const handleReset = () => {
    if (!naturalSize) return;
    setZoom(MIN_ZOOM);
    setOffset(getInitialOffset(naturalSize, viewportSize));
  };

  const handleConfirm = async () => {
    if (!imgRef.current || !naturalSize) return;

    try {
      const baseScale = computeBaseScale(naturalSize, viewportSize);
      const scale = baseScale * zoom;
      const renderedW = naturalSize.width * scale;
      const renderedH = naturalSize.height * scale;

      const sx = (renderedW / 2 - viewportSize / 2 - offset.x) / scale;
      const sy = (renderedH / 2 - viewportSize / 2 - offset.y) / scale;
      const size = viewportSize / scale;

      const dataUrl = cropImageToDataUrl(imgRef.current, { sx, sy, size }, 256);
      await onConfirm(dataUrl);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível processar a imagem.',
      );
    }
  };

  const baseScale = naturalSize ? computeBaseScale(naturalSize, viewportSize) : 1;
  const scale = baseScale * zoom;
  const renderedWidth = naturalSize ? naturalSize.width * scale : viewportSize;
  const renderedHeight = naturalSize ? naturalSize.height * scale : viewportSize;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSaving) {
          onClose();
        }
      }}
      title="Ajustar foto de perfil"
      description="Arraste a imagem e ajuste o zoom para escolher a área que aparecerá no seu perfil."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Área de recorte interativa */}
        <div
          ref={viewportRef}
          role="application"
          aria-label="Área de ajuste da foto de perfil. Use o mouse, toque ou setas do teclado para posicionar."
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={handleKeyDown}
          className={[
            'relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-2xl border border-border bg-black/90',
            'touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/50',
            isDragging ? 'cursor-grabbing' : 'cursor-grab',
          ].join(' ')}
        >
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Pré-visualização do recorte"
              draggable={false}
              onLoad={handleImageLoad}
              style={{
                width: `${renderedWidth}px`,
                height: `${renderedHeight}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: `translate(-50%, -50%) translate3d(${offset.x}px, ${offset.y}px, 0)`,
              }}
            />
          )}

          {/* Grade 3x3 sutil para auxiliar o enquadramento */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
          >
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-white/20" />
            <div className="border-r border-white/20" />
            <div />
          </div>

          {/* Máscara circular indicando a área visível do avatar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
          />
        </div>

        {/* Controles de zoom e centralização */}
        <div className="mx-auto flex w-full max-w-[300px] items-center gap-2">
          <button
            type="button"
            aria-label="Diminuir zoom"
            disabled={isSaving || !naturalSize || zoom <= MIN_ZOOM}
            onClick={() => applyZoom(zoom - 0.2)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            disabled={isSaving || !naturalSize}
            aria-label="Zoom da foto"
            onChange={(e) => applyZoom(Number(e.target.value))}
            className={[
              'h-2 w-full cursor-pointer rounded-lg bg-surface-subtle',
              confirmVariant === 'teal' ? 'accent-teal' : 'accent-emerald',
            ].join(' ')}
          />

          <button
            type="button"
            aria-label="Aumentar zoom"
            disabled={isSaving || !naturalSize || zoom >= MAX_ZOOM}
            onClick={() => applyZoom(zoom + 0.2)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="Centralizar foto"
            title="Centralizar foto"
            disabled={isSaving || !naturalSize}
            onClick={handleReset}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <p className="text-center text-xs text-muted">
          Arraste para enquadrar seu rosto dentro do círculo.
        </p>

        {/* Ações do modal */}
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            isLoading={isSaving}
            disabled={!naturalSize}
            onClick={() => void handleConfirm()}
          >
            Salvar foto
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
