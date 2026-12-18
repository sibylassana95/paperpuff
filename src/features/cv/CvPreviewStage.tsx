import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { PageSize } from "../../types/domain";

export type PreviewZoomValue = "fit" | "0.6" | "0.75" | "0.9" | "1";

export const PREVIEW_ZOOM_OPTIONS: { value: PreviewZoomValue; label: string }[] = [
  { value: "fit", label: "Ajuster" },
  { value: "0.6", label: "60%" },
  { value: "0.75", label: "75%" },
  { value: "0.9", label: "90%" },
  { value: "1", label: "100%" },
];

const FALLBACK_PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 794, height: 1123 },
  letter: { width: 816, height: 1056 },
};

const MIN_FIT_SCALE = 0.3;
const MAX_FIT_SCALE = 1;
const FALLBACK_SCALE = 0.75;

interface CvPreviewStageProps {
  pageSize: PageSize;
  zoom: PreviewZoomValue;
  children: ReactNode;
}

/**
 * Renders a fixed-millimeter CV sheet inside a responsive preview canvas.
 * In "fit" mode, automatically scales the sheet to fit the available width so
 * the right edge never gets clipped when resizing the window.
 * Wraps the transformed sheet in an exact-size container so scrolling and
 * centering work accurately at every zoom level.
 */
export function CvPreviewStage({ pageSize, zoom, children }: CvPreviewStageProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const scalerRef = useRef<HTMLDivElement | null>(null);

  const fallback = FALLBACK_PAGE_DIMENSIONS[pageSize];
  const [availableWidth, setAvailableWidth] = useState<number>(0);
  const [sheetSize, setSheetSize] = useState<{ width: number; height: number }>(fallback);

  useEffect(() => {
    setSheetSize((prev) => {
      // Reset width/height baseline immediately on pageSize toggle; ResizeObserver refines it.
      if (prev.width === fallback.width && prev.height === fallback.height) {
        return prev;
      }
      return fallback;
    });
  }, [fallback]);

  const measureCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const styles = window.getComputedStyle(canvas);
    const padX =
      (parseFloat(styles.paddingLeft) || 0) + (parseFloat(styles.paddingRight) || 0);
    const innerWidth = Math.max(0, canvas.clientWidth - padX - 2);
    setAvailableWidth((prev) => (Math.abs(prev - innerWidth) > 0.5 ? innerWidth : prev));
  };

  const measureSheet = () => {
    const scaler = scalerRef.current;
    if (!scaler) return;
    const measuredWidth = scaler.offsetWidth;
    const measuredHeight = scaler.offsetHeight;
    if (measuredWidth > 0 && measuredHeight > 0) {
      setSheetSize((prev) =>
        Math.abs(prev.width - measuredWidth) > 0.5 ||
        Math.abs(prev.height - measuredHeight) > 0.5
          ? { width: measuredWidth, height: measuredHeight }
          : prev
      );
    }
  };

  useLayoutEffect(() => {
    measureCanvas();
    measureSheet();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const canvasObserver = new ResizeObserver(() => {
      measureCanvas();
    });
    if (canvasRef.current) {
      canvasObserver.observe(canvasRef.current);
    }

    const sheetObserver = new ResizeObserver(() => {
      measureSheet();
    });
    if (scalerRef.current) {
      sheetObserver.observe(scalerRef.current);
    }

    return () => {
      canvasObserver.disconnect();
      sheetObserver.disconnect();
    };
  }, [pageSize]);

  let effectiveScale: number;
  if (zoom === "fit") {
    if (availableWidth > 0 && sheetSize.width > 0) {
      const rawFit = availableWidth / sheetSize.width;
      const clamped = Math.min(MAX_FIT_SCALE, Math.max(MIN_FIT_SCALE, rawFit));
      // Floor to 3 decimal places to avoid sub-pixel horizontal overflow.
      effectiveScale = Math.floor(clamped * 1000) / 1000;
    } else {
      effectiveScale = FALLBACK_SCALE;
    }
  } else {
    const parsed = Number(zoom);
    effectiveScale = Number.isFinite(parsed) && parsed > 0 ? parsed : FALLBACK_SCALE;
  }

  const scaledWidth = Math.floor(sheetSize.width * effectiveScale);
  const scaledHeight = Math.ceil(sheetSize.height * effectiveScale);

  return (
    <div ref={canvasRef} className="preview-canvas">
      <div
        className="cv-preview-sizer"
        data-testid="cv-preview-sizer"
        data-scale={effectiveScale.toFixed(3)}
        style={{
          width: scaledWidth,
          height: scaledHeight,
        }}
      >
        <div
          ref={scalerRef}
          className="cv-preview-scaler"
          style={{
            transform: `scale(${effectiveScale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
