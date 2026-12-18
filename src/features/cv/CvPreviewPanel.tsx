import { useState } from "react";
import { IconDownload, IconPalette } from "../../components/Icons";
import { Select } from "../../components/Select";
import { getCvLayout, resolveCvLayouts } from "../../layouts/registry";
import type { CustomCvTemplate, CvDocument, PageSize } from "../../types/domain";
import {
  CvPreviewStage,
  PREVIEW_ZOOM_OPTIONS,
  type PreviewZoomValue,
} from "./CvPreviewStage";

interface CvPreviewPanelProps {
  document: CvDocument;
  layoutId: string;
  customTemplates?: CustomCvTemplate[];
  pageSize: PageSize;
  exporting: boolean;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onExportPdf: () => void;
  onOpenTemplates?: () => void;
}

const PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

export function CvPreviewPanel({
  document,
  layoutId,
  customTemplates = [],
  pageSize,
  exporting,
  onLayoutChange,
  onPageSizeChange,
  onExportPdf,
  onOpenTemplates,
}: CvPreviewPanelProps) {
  const [zoom, setZoom] = useState<PreviewZoomValue>("fit");
  const allLayouts = resolveCvLayouts(customTemplates);
  const layout = getCvLayout(layoutId, customTemplates);
  const LayoutComponent = layout.Component;

  const layoutOptions = allLayouts.map((item) => ({
    value: item.id,
    label: item.name,
    description: item.isCustom
      ? item.customTemplate?.createdWithAi
        ? "Personnalisé · stylé par IA"
        : "Modèle personnalisé"
      : "Intégré",
  }));

  return (
    <div className="workspace-right">
      <div className="preview-toolbar no-print">
        <div className="preview-toolbar-group">
          <label htmlFor="cv-layout-select" className="text-muted preview-toolbar-label">
            Mise en page
          </label>
          <Select
            id="cv-layout-select"
            size="sm"
            className="preview-layout-select"
            value={layout.id}
            onValueChange={onLayoutChange}
            options={layoutOptions}
          />

          {onOpenTemplates && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onOpenTemplates}
              title="Personnaliser le style ou générer un nouveau modèle de CV avec l'IA"
            >
              <IconPalette size={13} />
              Studio
            </button>
          )}

          <Select
            size="sm"
            ariaLabel="Format de page"
            className="preview-compact-select"
            value={pageSize}
            onValueChange={(v) => onPageSizeChange(v as PageSize)}
            options={PAGE_SIZE_OPTIONS}
          />

          <Select
            size="sm"
            ariaLabel="Zoom de l'aperçu"
            className="preview-zoom-select"
            value={zoom}
            onValueChange={(v) => setZoom(v as PreviewZoomValue)}
            options={PREVIEW_ZOOM_OPTIONS}
          />
        </div>

        <div className="preview-toolbar-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => window.print()}
          >
            Imprimer
          </button>
          <button
            type="button"
            id="export-pdf-btn"
            className="btn btn-primary btn-sm"
            onClick={onExportPdf}
            disabled={exporting}
          >
            <IconDownload size={14} />
            {exporting ? "Export…" : "Exporter en PDF"}
          </button>
        </div>
      </div>

      <CvPreviewStage pageSize={pageSize} zoom={zoom}>
        <LayoutComponent
          document={document}
          pageSize={pageSize}
          customStyle={layout.customTemplate?.style}
        />
      </CvPreviewStage>
    </div>
  );
}
