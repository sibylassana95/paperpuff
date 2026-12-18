import { useMemo, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { IconDownload, IconPlus, IconSparkles } from "../../components/Icons";
import { Select } from "../../components/Select";
import { ConfigurableTemplateLayout } from "../../layouts/configurable/ConfigurableTemplateLayout";
import {
  DEFAULT_LAYOUT_ID,
  getCvLayout,
  MODERN_EXECUTIVE_LAYOUT_ID,
} from "../../layouts/registry";
import {
  CLASSIC_EDITORIAL_STYLE,
  cloneTemplateStyle,
  MODERN_EXECUTIVE_STYLE,
  sanitizeParagraphAlignment,
} from "../../layouts/templateStyleTokens";
import { slugifyFilenameSegment } from "../../services/api";
import type {
  ApiKeyStatus,
  CustomCvTemplate,
  CustomCvTemplateInput,
  CvTemplateStyle,
  GeneratedTemplatePreview,
  OAuthAccountStatus,
  PageSize,
  ParagraphAlignment,
  ProviderConfig,
  ProviderMetadata,
  UserProfile,
} from "../../types/domain";
import {
  CvPreviewStage,
  PREVIEW_ZOOM_OPTIONS,
  type PreviewZoomValue,
} from "../cv/CvPreviewStage";
import { usePdfExport } from "../cv/usePdfExport";
import { AiTemplateGeneratorPanel } from "./AiTemplateGeneratorPanel";
import {
  PARAGRAPH_ALIGNMENT_OPTIONS,
  ParagraphAlignmentPicker,
} from "./ParagraphAlignmentPicker";
import { buildPreviewCvDocument } from "./previewDocument";
import { TemplateLibraryPanel } from "./TemplateLibraryPanel";
import { TemplateStyleEditor } from "./TemplateStyleEditor";

type StudioTab = "library" | "customize" | "ai";

interface TemplateDraftState {
  id: string | null;
  name: string;
  description: string;
  style: CvTemplateStyle;
  createdWithAi: boolean;
  aiPromptSummary: string | null;
}

interface TemplatesViewProps {
  profile: UserProfile;
  customTemplates: CustomCvTemplate[];
  defaultLayoutId: string;
  defaultPageSize: PageSize;
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  onSaveTemplate: (input: CustomCvTemplateInput) => Promise<CustomCvTemplate>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSetDefaultLayout: (layoutId: string) => Promise<void>;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

const PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

export function TemplatesView({
  profile,
  customTemplates,
  defaultLayoutId,
  defaultPageSize,
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  onSaveTemplate,
  onDeleteTemplate,
  onSetDefaultLayout,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onNotify,
}: TemplatesViewProps) {
  const [tab, setTab] = useState<StudioTab>("library");
  const [selectedBuiltInId, setSelectedBuiltInId] = useState<string | null>(
    defaultLayoutId === MODERN_EXECUTIVE_LAYOUT_ID
      ? MODERN_EXECUTIVE_LAYOUT_ID
      : DEFAULT_LAYOUT_ID
  );
  const [draft, setDraft] = useState<TemplateDraftState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const { exporting, exportPdf } = usePdfExport(onNotify);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);
  const [zoom, setZoom] = useState<PreviewZoomValue>("fit");
  const [deleteTarget, setDeleteTarget] = useState<CustomCvTemplate | null>(null);

  const previewDocument = useMemo(() => buildPreviewCvDocument(profile), [profile]);

  const currentStyleForAi: CvTemplateStyle = useMemo(() => {
    if (draft) return draft.style;
    if (selectedBuiltInId === MODERN_EXECUTIVE_LAYOUT_ID) {
      return MODERN_EXECUTIVE_STYLE;
    }
    return CLASSIC_EDITORIAL_STYLE;
  }, [draft, selectedBuiltInId]);

  const handleSelectBuiltIn = (layoutId: string) => {
    setSelectedBuiltInId(layoutId);
    setDraft(null);
    setDirty(false);
  };

  const handleSelectCustom = (template: CustomCvTemplate) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: template.id,
      name: template.name,
      description: template.description,
      style: cloneTemplateStyle(template.style),
      createdWithAi: template.createdWithAi,
      aiPromptSummary: template.aiPromptSummary,
    });
    setDirty(false);
    setTab("customize");
  };

  const handleDuplicateStyle = (baseName: string, style: CvTemplateStyle) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: null,
      name: baseName.slice(0, 60),
      description: "Modèle de CV personnalisé.",
      style: cloneTemplateStyle(style),
      createdWithAi: false,
      aiPromptSummary: null,
    });
    setDirty(true);
    setTab("customize");
  };

  const handleNewBlank = () => {
    handleDuplicateStyle("Mon modèle personnalisé", MODERN_EXECUTIVE_STYLE);
  };

  const activeParagraphAlignment = sanitizeParagraphAlignment(
    currentStyleForAi.typography.paragraphAlignment
  );

  const handleQuickAlignmentChange = (alignment: ParagraphAlignment) => {
    if (draft) {
      if (sanitizeParagraphAlignment(draft.style.typography.paragraphAlignment) === alignment) {
        return;
      }
      setDraft({
        ...draft,
        style: {
          ...draft.style,
          typography: {
            ...draft.style.typography,
            paragraphAlignment: alignment,
          },
        },
      });
      setDirty(true);
      return;
    }

    if (alignment === activeParagraphAlignment) return;

    const baseId = selectedBuiltInId ?? DEFAULT_LAYOUT_ID;
    const baseStyle = cloneTemplateStyle(
      baseId === MODERN_EXECUTIVE_LAYOUT_ID
        ? MODERN_EXECUTIVE_STYLE
        : CLASSIC_EDITORIAL_STYLE
    );
    baseStyle.typography.paragraphAlignment = alignment;
    const baseName =
      baseId === MODERN_EXECUTIVE_LAYOUT_ID
        ? "Modern Executive personnalisé"
        : "Classic Editorial personnalisé";
    const alignLabel =
      PARAGRAPH_ALIGNMENT_OPTIONS.find((opt) => opt.value === alignment)?.label ??
      alignment;

    handleDuplicateStyle(baseName, baseStyle);
    onNotify(
      `Brouillon personnalisé créé avec l'alignement ${alignLabel}. Clique sur Enregistrer le modèle pour le garder.`
    );
  };

  const handleAiGenerated = (preview: GeneratedTemplatePreview) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: null,
      name: preview.template.name,
      description: preview.template.description,
      style: cloneTemplateStyle(preview.template.style),
      createdWithAi: true,
      aiPromptSummary: preview.template.aiPromptSummary,
    });
    setDirty(true);
    onNotify("Brouillon de modèle IA prêt. Prévisualise, ajuste puis clique sur Enregistrer le modèle.");
  };

  const handleSave = async () => {
    if (!draft) return;
    if (draft.name.trim().length < 2) {
      onNotify("Le nom du modèle doit contenir au moins 2 caractères.", "error");
      setTab("customize");
      return;
    }

    setSaving(true);
    try {
      const saved = await onSaveTemplate({
        id: draft.id,
        name: draft.name.trim(),
        description: draft.description.trim(),
        style: draft.style,
        createdWithAi: draft.createdWithAi,
        aiPromptSummary: draft.aiPromptSummary,
      });
      setDraft({
        id: saved.id,
        name: saved.name,
        description: saved.description,
        style: cloneTemplateStyle(saved.style),
        createdWithAi: saved.createdWithAi,
        aiPromptSummary: saved.aiPromptSummary,
      });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    await onDeleteTemplate(targetId);
    if (draft?.id === targetId) {
      setDraft(null);
      setSelectedBuiltInId(DEFAULT_LAYOUT_ID);
      setDirty(false);
    }
  };

  const activeLayoutIdForExport = draft?.id ?? selectedBuiltInId;
  const canExportSaved = Boolean(activeLayoutIdForExport && !dirty);

  const handleExportSamplePdf = async () => {
    if (!activeLayoutIdForExport) return;
    const slug = slugifyFilenameSegment(draft?.name ?? activeLayoutIdForExport, 32);
    await exportPdf({
      document: previewDocument,
      layoutId: activeLayoutIdForExport,
      pageSize,
      suggestedFileName: `Paperpuff_${slug || "Template"}_Sample.pdf`,
      dialogTitle: "Exporter un CV d'exemple en PDF",
      successMessage: (savedPath) => `PDF d'exemple exporté vers ${savedPath}`,
    });
  };

  const activePreviewLabel = draft
    ? `${draft.name || "Modèle sans titre"}${dirty ? " (non enregistré)" : ""}`
    : getCvLayout(selectedBuiltInId ?? DEFAULT_LAYOUT_ID, customTemplates).name;

  const BuiltInComponent = !draft
    ? getCvLayout(selectedBuiltInId ?? DEFAULT_LAYOUT_ID, customTemplates).Component
    : null;

  return (
    <>
      <header className="page-header no-print">
        <div className="page-header-text">
          <h1>Modèles de CV</h1>
          <p>
            Choisis une mise en page intégrée, crée tes propres styles ou génère de nouveaux modèles avec l'IA, avec un export PDF identique à l'aperçu.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setTab("ai")}
          >
            <IconSparkles size={14} />
            générateur IA
          </button>
          <button type="button" className="btn btn-sm" onClick={handleNewBlank}>
            <IconPlus size={14} />
            Nouveau modèle
          </button>
          <button
            type="button"
            id="save-template-btn"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={!draft || saving || !dirty}
          >
            {saving ? "Enregistrement…" : dirty ? "Enregistrer le modèle" : draft ? "Enregistré" : "Enregistrer le modèle"}
          </button>
        </div>
      </header>

      <div className="workspace-shell">
        <section className="workspace-left no-print" aria-label="Commandes du studio de modèles">
          <div className="tabs-bar" role="tablist" aria-label="Onglets du studio de modèles">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "library"}
              className="tab-btn"
              onClick={() => setTab("library")}
            >
              Bibliothèque ({customTemplates.length + 2})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "customize"}
              className="tab-btn"
              onClick={() => {
                if (!draft) {
                  const baseId = selectedBuiltInId ?? DEFAULT_LAYOUT_ID;
                  const baseStyle =
                    baseId === MODERN_EXECUTIVE_LAYOUT_ID
                      ? MODERN_EXECUTIVE_STYLE
                      : CLASSIC_EDITORIAL_STYLE;
                  const baseName =
                    baseId === MODERN_EXECUTIVE_LAYOUT_ID
                      ? "Modern Executive personnalisé"
                      : "Classic Editorial personnalisé";
                  handleDuplicateStyle(baseName, baseStyle);
                } else {
                  setTab("customize");
                }
              }}
            >
              Personnaliser le style
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ai"}
              className="tab-btn"
              onClick={() => setTab("ai")}
            >
              générateur IA
            </button>
          </div>

          <div className="workspace-left-scroll">
            {tab === "library" && (
              <TemplateLibraryPanel
                customTemplates={customTemplates}
                selectedLayoutId={draft?.id ?? selectedBuiltInId ?? DEFAULT_LAYOUT_ID}
                defaultLayoutId={defaultLayoutId}
                onSelectBuiltIn={handleSelectBuiltIn}
                onSelectCustom={handleSelectCustom}
                onDuplicateStyle={handleDuplicateStyle}
                onSetDefaultLayout={onSetDefaultLayout}
                onRequestDelete={setDeleteTarget}
              />
            )}

            {tab === "customize" && draft && (
              <TemplateStyleEditor
                name={draft.name}
                description={draft.description}
                style={draft.style}
                onNameChange={(name) => {
                  setDraft({ ...draft, name });
                  setDirty(true);
                }}
                onDescriptionChange={(description) => {
                  setDraft({ ...draft, description });
                  setDirty(true);
                }}
                onStyleChange={(style) => {
                  setDraft({ ...draft, style });
                  setDirty(true);
                }}
              />
            )}

            {tab === "ai" && (
              <AiTemplateGeneratorPanel
                activeProviderId={activeProviderId}
                providers={providers}
                providerConfigs={providerConfigs}
                keyStatuses={keyStatuses}
                oauthStatuses={oauthStatuses}
                currentStyle={currentStyleForAi}
                onGoToSettings={onGoToSettings}
                onOpenOAuthManageUsage={onOpenOAuthManageUsage}
                onGenerated={handleAiGenerated}
              />
            )}
          </div>
        </section>

        <div className="workspace-right">
          <div className="preview-toolbar no-print">
            <div className="preview-toolbar-group">
              <span
                className="preview-template-title"
                title={activePreviewLabel}
              >
                {activePreviewLabel}
              </span>
              <Select
                size="sm"
                ariaLabel="Format de page de l'aperçu"
                className="preview-compact-select"
                value={pageSize}
                onValueChange={(v) => setPageSize(v as PageSize)}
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
              <span className="template-toolbar-divider" aria-hidden="true" />
              <ParagraphAlignmentPicker
                id="preview-toolbar-paragraph-alignment"
                variant="toolbar"
                value={activeParagraphAlignment}
                onChange={handleQuickAlignmentChange}
              />
            </div>

            <div className="preview-toolbar-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleExportSamplePdf}
                disabled={exporting || !canExportSaved}
                title={
                  canExportSaved
                    ? "Exporter un PDF d'exemple avec ce modèle"
                    : "Enregistre d'abord ton brouillon pour exporter un PDF d'exemple"
                }
              >
                <IconDownload size={14} />
                {exporting ? "Export…" : "PDF d'exemple"}
              </button>
            </div>
          </div>

          <CvPreviewStage pageSize={pageSize} zoom={zoom}>
            {draft ? (
              <ConfigurableTemplateLayout
                document={previewDocument}
                pageSize={pageSize}
                styleSpec={draft.style}
              />
            ) : (
              BuiltInComponent && (
                <BuiltInComponent
                  document={previewDocument}
                  pageSize={pageSize}
                />
              )
            )}
          </CvPreviewStage>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer le modèle personnalisé ?"
        message={
          deleteTarget
            ? `Supprimer « ${deleteTarget.name} » de cet appareil ? Les candidatures qui l'utilisent repasseront automatiquement sur Classic Editorial.`
            : ""
        }
        confirmLabel="Supprimer le modèle"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
