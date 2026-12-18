import { useEffect, useState } from "react";
import { IconArrowLeft } from "../../components/Icons";
import { StatusBadge } from "../../components/StatusBadge";
import { api, buildSuggestedPdfFilename, formatApiError } from "../../services/api";
import type {
  ApplicationRecord,
  ApplicationStatus,
  CustomCvTemplate,
  CvDocument,
  JobPosting,
  PageSize,
} from "../../types/domain";
import { CvEditorPanel } from "../cv/CvEditorPanel";
import { CvPreviewPanel } from "../cv/CvPreviewPanel";
import { usePdfExport } from "../cv/usePdfExport";
import { GroundingPanel } from "./GroundingPanel";
import { JobDetailsPanel } from "./JobDetailsPanel";

type WorkspaceTab = "editor" | "details" | "grounding";

interface ApplicationWorkspaceProps {
  application: ApplicationRecord;
  customTemplates?: CustomCvTemplate[];
  defaultPageSize: PageSize;
  onBack: () => void;
  onUpdated: (record: ApplicationRecord) => void;
  onOpenTemplates?: () => void;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

export function ApplicationWorkspace({
  application,
  customTemplates = [],
  defaultPageSize,
  onBack,
  onUpdated,
  onOpenTemplates,
  onNotify,
}: ApplicationWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>("editor");
  const [cvDraft, setCvDraft] = useState<CvDocument>(application.tailoredCv);
  const [layoutId, setLayoutId] = useState<string>(application.layoutId);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);

  const [jobDraft, setJobDraft] = useState<JobPosting>(application.job);
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>(application.status);
  const [dateDraft, setDateDraft] = useState<string>(application.appliedDate);
  const [notesDraft, setNotesDraft] = useState<string>(application.notes);

  const [cvDirty, setCvDirty] = useState(false);
  const [savingCv, setSavingCv] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [retailoring, setRetailoring] = useState(false);
  const { exporting, exportPdf } = usePdfExport(onNotify);

  useEffect(() => {
    setCvDraft(application.tailoredCv);
    setLayoutId(application.layoutId);
    setJobDraft(application.job);
    setStatusDraft(application.status);
    setDateDraft(application.appliedDate);
    setNotesDraft(application.notes);
    setCvDirty(false);
  }, [application]);

  const handleSaveCv = async () => {
    setSavingCv(true);
    try {
      const updated = await api.updateApplicationCv(
        application.id,
        cvDraft,
        layoutId
      );
      onUpdated(updated);
      setCvDirty(false);
      onNotify("CV adapté enregistré.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setSavingCv(false);
    }
  };

  const handleSaveDetails = async () => {
    setSavingDetails(true);
    try {
      const updated = await api.updateApplicationDetails(
        application.id,
        jobDraft,
        statusDraft,
        dateDraft,
        notesDraft
      );
      onUpdated(updated);
      onNotify("Détails de la candidature mis à jour.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setSavingDetails(false);
    }
  };

  const handleRetailor = async () => {
    setRetailoring(true);
    try {
      const updated = await api.retailorApplication(application.id);
      onUpdated(updated);
      onNotify("CV réadapté à partir de ton dernier profil.");
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setRetailoring(false);
    }
  };

  const handleExportPdf = async () => {
    const fileName = buildSuggestedPdfFilename(
      cvDraft.contact.fullName,
      jobDraft.company,
      jobDraft.title
    );
    await exportPdf({
      document: cvDraft,
      layoutId,
      pageSize,
      suggestedFileName: fileName,
      successMessage: (savedPath) => `PDF exporté vers ${savedPath}`,
    });
  };

  return (
    <>
      <header className="page-header no-print">
        <div className="workspace-header-lead">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onBack}
            aria-label="Retour aux candidatures"
          >
            <IconArrowLeft size={14} />
            Retour
          </button>
          <div className="page-header-text">
            <div className="workspace-header-title-row">
              <h1>{jobDraft.title || "Poste sans titre"}</h1>
              <StatusBadge status={statusDraft} />
            </div>
            <p>
              {[jobDraft.company, jobDraft.location, `Postulé le ${dateDraft}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleRetailor}
            disabled={retailoring}
          >
            {retailoring ? "Réadaptation…" : "Réadapter"}
          </button>
          <button
            type="button"
            id="save-cv-btn"
            className="btn btn-primary btn-sm"
            onClick={handleSaveCv}
            disabled={savingCv || !cvDirty}
          >
            {savingCv ? "Enregistrement…" : cvDirty ? "Enregistrer les modifications du CV" : "Enregistré"}
          </button>
        </div>
      </header>

      <div className="workspace-shell">
        <section className="workspace-left no-print" aria-label="Éditeur de CV et détails">
          <div className="tabs-bar" role="tablist" aria-label="Panneaux de l'espace de travail">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "editor"}
              className="tab-btn"
              onClick={() => setTab("editor")}
            >
              Modifier le CV
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "details"}
              className="tab-btn"
              onClick={() => setTab("details")}
            >
              Offre & statut
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "grounding"}
              className="tab-btn"
              onClick={() => setTab("grounding")}
            >
              Vérification des faits ({application.groundingReport.missingRequirements.length} écarts)
            </button>
          </div>

          <div className="workspace-left-scroll">
            {tab === "editor" && (
              <CvEditorPanel
                cv={cvDraft}
                onChange={(next) => {
                  setCvDraft(next);
                  setCvDirty(true);
                }}
              />
            )}

            {tab === "details" && (
              <JobDetailsPanel
                job={jobDraft}
                status={statusDraft}
                appliedDate={dateDraft}
                notes={notesDraft}
                saving={savingDetails}
                onChange={(patch) => {
                  if (patch.job) setJobDraft(patch.job);
                  if (patch.status) setStatusDraft(patch.status);
                  if (patch.appliedDate !== undefined) setDateDraft(patch.appliedDate);
                  if (patch.notes !== undefined) setNotesDraft(patch.notes);
                }}
                onSave={handleSaveDetails}
              />
            )}

            {tab === "grounding" && (
              <GroundingPanel
                report={application.groundingReport}
                providerUsed={application.providerUsed}
              />
            )}
          </div>
        </section>

        <CvPreviewPanel
          document={cvDraft}
          layoutId={layoutId}
          customTemplates={customTemplates}
          pageSize={pageSize}
          exporting={exporting}
          onLayoutChange={(nextId) => {
            setLayoutId(nextId);
            setCvDirty(true);
          }}
          onPageSizeChange={setPageSize}
          onExportPdf={handleExportPdf}
          onOpenTemplates={onOpenTemplates}
        />
      </div>
    </>
  );
}
