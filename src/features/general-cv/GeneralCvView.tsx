import { useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { IconRefresh, IconUpload, IconUser } from "../../components/Icons";
import { buildGeneralCvPdfFilename } from "../../services/api";
import type {
  CustomCvTemplate,
  CvDocument,
  PageSize,
  UserProfile,
} from "../../types/domain";
import { CvEditorPanel } from "../cv/CvEditorPanel";
import { CvPreviewPanel } from "../cv/CvPreviewPanel";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { usePdfExport } from "../cv/usePdfExport";

type ResetConfirmReason = "reset" | "sync";

interface GeneralCvViewProps {
  profile: UserProfile;
  document: CvDocument;
  isCustomized: boolean;
  profileOutOfSync: boolean;
  layoutId: string;
  pageSize: PageSize;
  customTemplates?: CustomCvTemplate[];
  onDocumentChange: (next: CvDocument) => void;
  onResetToProfile: () => void;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onOpenProfile: () => void;
  onImportCv: () => void;
  onOpenTemplates?: () => void;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

export function GeneralCvView({
  profile,
  document,
  isCustomized,
  profileOutOfSync,
  layoutId,
  pageSize,
  customTemplates = [],
  onDocumentChange,
  onResetToProfile,
  onLayoutChange,
  onPageSizeChange,
  onOpenProfile,
  onImportCv,
  onOpenTemplates,
  onNotify,
}: GeneralCvViewProps) {
  const { exporting, exportPdf } = usePdfExport(onNotify);
  const [confirmReason, setConfirmReason] = useState<ResetConfirmReason | null>(null);
  const hasContent = hasExportableProfileContent(profile);

  const handleExportPdf = async () => {
    const fileName = buildGeneralCvPdfFilename(document.contact.fullName);
    await exportPdf({
      document,
      layoutId,
      pageSize,
      suggestedFileName: fileName,
      dialogTitle: "Exporter le CV général en PDF",
      successMessage: (savedPath) => `CV général exporté en PDF vers ${savedPath}`,
    });
  };

  const handleConfirmReset = () => {
    setConfirmReason(null);
    onResetToProfile();
  };

  return (
    <>
      <header className="page-header no-print">
        <div className="page-header-text">
          <h1>CV général</h1>
          <p>
            Prévisualise, ajuste et exporte un CV général directement depuis ton profil principal, sans offre ciblée.
          </p>
        </div>

        <div className="page-header-actions">
          {hasContent && isCustomized && (
            <button
              type="button"
              id="reset-general-cv-btn"
              className="btn btn-sm"
              onClick={() => setConfirmReason("reset")}
            >
              <IconRefresh size={14} />
              Réinitialiser depuis le profil
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenProfile}
          >
            <IconUser size={14} />
            Modifier le profil
          </button>
        </div>
      </header>

      {!hasContent ? (
        <div className="page-scroll">
          <EmptyState
            title="Remplis ton profil pour exporter un CV général"
            description="Ton CV général est généré directement depuis ton profil enregistré, sans IA ni lien d'offre. Pré-remplis-le depuis un CV existant ou saisis tes informations une seule fois, puis exporte un PDF quand tu veux."
            action={
              <div className="row-inline" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onImportCv}
                >
                  <IconUpload size={15} />
                  Pré-remplir depuis un CV existant
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={onOpenProfile}
                >
                  Modifier le profil
                </button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="workspace-shell">
          <section
            className="workspace-left no-print"
            aria-label="Contenu du CV général"
          >
            <div className="workspace-left-scroll">
              {profileOutOfSync ? (
                <div
                  className="notice notice-warning"
                  style={{ marginBottom: 16 }}
                  role="status"
                >
                  <strong>Ton profil principal a été modifié.</strong>
                  <span>
                    Synchronise pour récupérer tes dernières entrées du profil (cela annule les retouches locales de l'export).
                  </span>
                  <div style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setConfirmReason("sync")}
                    >
                      <IconRefresh size={13} />
                      Synchroniser depuis le profil
                    </button>
                  </div>
                </div>
              ) : (
                <div className="notice" style={{ marginBottom: 16 }}>
                  <span>
                    Construit à partir de ton profil enregistré. Active ou masque des entrées, réordonne-les ou ajuste la formulation ici sans modifier ton profil principal.
                  </span>
                </div>
              )}

              <CvEditorPanel
                cv={document}
                mode="general"
                onChange={onDocumentChange}
              />
            </div>
          </section>

          <CvPreviewPanel
            document={document}
            layoutId={layoutId}
            customTemplates={customTemplates}
            pageSize={pageSize}
            exporting={exporting}
            onLayoutChange={onLayoutChange}
            onPageSizeChange={onPageSizeChange}
            onExportPdf={handleExportPdf}
            onOpenTemplates={onOpenTemplates}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmReason !== null}
        title={
          confirmReason === "sync"
            ? "Synchroniser le CV général avec le profil ?"
            : "Réinitialiser le CV général depuis le profil ?"
        }
        message={
          confirmReason === "sync"
            ? "Récupérer ton dernier profil enregistré annulera tes retouches locales du CV général (points reformulés, entrées masquées, ordre personnalisé). Ton profil principal n'est pas modifié."
            : "Cela annule tes retouches locales du CV général (points reformulés, entrées masquées, ordre personnalisé) et restaure les entrées de ton profil enregistré."
        }
        confirmLabel={
          confirmReason === "sync" ? "Synchroniser depuis le profil" : "Réinitialiser depuis le profil"
        }
        danger
        onCancel={() => setConfirmReason(null)}
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
