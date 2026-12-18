import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  IconCheckCircle,
  IconClipboard,
  IconExternalLink,
  IconSparkles,
  IconUpload,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError, isTauriRuntime } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type ExtractedProfilePreview,
  type OAuthAccountStatus,
  type ParsedCvFile,
  type ProviderConfig,
  type ProviderMetadata,
  type UserProfile,
} from "../../types/domain";
import {
  applyImportedProfile,
  createDefaultSelection,
  formatImportToast,
  hasAnyContactData,
  hasAnyProfileData,
  type ImportMergeMode,
  type ImportSelection,
} from "./profileMerge";

export type ImportInitialTab = "file" | "paste";

interface ImportProfileModalProps {
  open: boolean;
  initialTab?: ImportInitialTab;
  existingProfile: UserProfile;
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  onClose: () => void;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onApplyProfile: (nextProfile: UserProfile, toastMessage: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImportProfileModal({
  open,
  initialTab = "file",
  existingProfile,
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  onClose,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onApplyProfile,
}: ImportProfileModalProps) {
  const [step, setStep] = useState<"source" | "extracting" | "review">("source");
  const [sourceTab, setSourceTab] = useState<ImportInitialTab>(initialTab);
  const [pastedText, setPastedText] = useState("");
  const [loadedFile, setLoadedFile] = useState<ParsedCvFile | null>(null);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [readingFile, setReadingFile] = useState(false);

  const [providerId, setProviderId] = useState(activeProviderId);
  const [autoFallbackNotice, setAutoFallbackNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [extracted, setExtracted] = useState<ExtractedProfilePreview | null>(null);
  const [selection, setSelection] = useState<ImportSelection | null>(null);
  const [mergeMode, setMergeMode] = useState<ImportMergeMode>("merge");
  const [applying, setApplying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync defaults cleanly whenever modal opens.
  useEffect(() => {
    if (!open) return;
    setStep("source");
    setSourceTab(initialTab);
    setError(null);
    setShowRawPreview(false);

    const activeMeta = providers.find((p) => p.id === activeProviderId);
    const activeReady = isProviderConfigured(
      activeMeta,
      providerConfigs[activeProviderId],
      keyStatuses.find((k) => k.providerId === activeProviderId),
      oauthStatuses.find((o) => o.providerId === activeProviderId)
    );

    // Never block first-time import if the user hasn't signed in or added an API key yet.
    if (!activeReady) {
      setProviderId("local-extractive");
      setAutoFallbackNotice(true);
    } else {
      setProviderId(activeProviderId);
      setAutoFallbackNotice(false);
    }
  }, [open, initialTab, activeProviderId, providers, providerConfigs, keyStatuses, oauthStatuses]);

  const selectedProvider = providers.find((p) => p.id === providerId);
  const selectedConfig = providerConfigs[providerId];
  const selectedKeyStatus = keyStatuses.find((k) => k.providerId === providerId);
  const selectedOAuthStatus = oauthStatuses.find((o) => o.providerId === providerId);
  const selectedAuthMethod = getEffectiveAuthMethod(selectedProvider, selectedConfig);
  const needsKey = !isProviderConfigured(
    selectedProvider,
    selectedConfig,
    selectedKeyStatus,
    selectedOAuthStatus
  );
  const usingOAuthPlan =
    selectedAuthMethod === "oauth" &&
    Boolean(selectedProvider?.oauth) &&
    Boolean(selectedOAuthStatus?.connected && selectedOAuthStatus.planUsageEnabled);

  const providerOptions = providers.map((p) => {
    const pCfg = providerConfigs[p.id];
    const pOAuth = oauthStatuses.find((o) => o.providerId === p.id);
    const isOAuthActive =
      Boolean(p.oauth) &&
      pCfg?.authMethod === "oauth" &&
      Boolean(pOAuth?.connected && pOAuth.planUsageEnabled);

    return {
      value: p.id,
      label: p.name,
      description: p.isOffline
        ? "Instantané · en local · sans IA"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : `${pCfg?.model || p.defaultModel} · extraction plus fine`,
    };
  });

  const existingHasData = hasAnyProfileData(existingProfile);

  const activeRawText =
    sourceTab === "file" ? loadedFile?.extractedText ?? "" : pastedText;
  const activeFileName = sourceTab === "file" ? loadedFile?.fileName ?? null : null;
  const canExtract = activeRawText.trim().length >= 20 && !needsKey && !readingFile;

  const resetAndClose = () => {
    setStep("source");
    setPastedText("");
    setLoadedFile(null);
    setExtracted(null);
    setSelection(null);
    setShowRawPreview(false);
    setError(null);
    setIsDragging(false);
    onClose();
  };

  const handleBrowseFile = async () => {
    setError(null);
    if (isTauriRuntime()) {
      setReadingFile(true);
      try {
        const parsed = await api.pickAndParseCvFile();
        if (parsed) {
          setLoadedFile(parsed);
          setShowRawPreview(false);
        }
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setReadingFile(false);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileFromBrowser = async (file: File) => {
    setError(null);
    setReadingFile(true);
    try {
      const parsed = await api.parseCvFileBytes(file);
      setLoadedFile(parsed);
      setShowRawPreview(false);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setReadingFile(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleFileFromBrowser(droppedFile);
    }
  };

  const handleExtract = async () => {
    if (!canExtract) return;
    setError(null);
    setStep("extracting");
    try {
      const preview = await api.extractProfileFromCvText(
        activeRawText,
        activeFileName,
        providerId
      );
      setExtracted(preview);
      setSelection(createDefaultSelection(preview.profile));
      setMergeMode(existingHasData ? "merge" : "replace");
      setStep("review");
    } catch (err) {
      setError(formatApiError(err));
      setStep("source");
    }
  };

  const handleApply = async () => {
    if (!extracted || !selection) return;
    setApplying(true);
    setError(null);
    try {
      const { profile: merged, stats } = applyImportedProfile(
        existingProfile,
        extracted.profile,
        selection,
        existingHasData ? mergeMode : "replace"
      );
      await onApplyProfile(merged, formatImportToast(stats));
      resetAndClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setApplying(false);
    }
  };

  const toggleExperience = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.experienceIds.includes(id);
      return {
        ...prev,
        experienceIds: exists
          ? prev.experienceIds.filter((x) => x !== id)
          : [...prev.experienceIds, id],
      };
    });
  };

  const toggleEducation = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.educationIds.includes(id);
      return {
        ...prev,
        educationIds: exists
          ? prev.educationIds.filter((x) => x !== id)
          : [...prev.educationIds, id],
      };
    });
  };

  const toggleCustomSection = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.customSectionIds.includes(id);
      return {
        ...prev,
        customSectionIds: exists
          ? prev.customSectionIds.filter((x) => x !== id)
          : [...prev.customSectionIds, id],
      };
    });
  };

  const selectedCount = selection
    ? (selection.contact ? 1 : 0) +
      (selection.summary ? 1 : 0) +
      selection.experienceIds.length +
      selection.educationIds.length +
      selection.customSectionIds.length +
      (selection.skills ? 1 : 0) +
      (selection.languages ? 1 : 0)
    : 0;

  const wordCount = pastedText.trim()
    ? pastedText.trim().split(/\s+/).length
    : 0;

  return (
    <Modal
      open={open}
      title="Pré-remplir le profil depuis un CV existant"
      onClose={resetAndClose}
      size="lg"
      footer={
        step === "source" ? (
          <>
            <button type="button" className="btn" onClick={resetAndClose}>
              Annuler
            </button>
            <button
              type="button"
              id="extract-profile-btn"
              className="btn btn-primary"
              disabled={!canExtract}
              onClick={handleExtract}
            >
              <IconSparkles size={14} />
              Extraire le profil
            </button>
          </>
        ) : step === "extracting" ? (
          <button type="button" className="btn" onClick={resetAndClose}>
            Annuler
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              disabled={applying}
              onClick={() => setStep("source")}
            >
              Retour
            </button>
            <button
              type="button"
              id="apply-import-btn"
              className="btn btn-primary"
              disabled={applying || selectedCount === 0}
              onClick={handleApply}
            >
              <IconCheckCircle size={14} />
              {applying ? "Enregistrement dans le profil…" : "Appliquer & enregistrer dans le profil"}
            </button>
          </>
        )
      }
    >
      {/* 2-Step Calm Progress Indicator */}
      <div className="import-stepper" aria-label="Progression de l'import">
        <div
          className={`import-step ${
            step === "review" ? "done" : "active"
          }`}
        >
          <span className="import-step-num" aria-hidden="true">
            {step === "review" ? "✓" : "1"}
          </span>
          <span>Ajouter un CV existant</span>
        </div>
        <span className="import-step-line" aria-hidden="true" />
        <div className={`import-step ${step === "review" ? "active" : ""}`}>
          <span className="import-step-num" aria-hidden="true">
            2
          </span>
          <span>Vérifier & appliquer</span>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {step === "source" && (
        <div className="section-stack">
          {/* Segmented Input Mode Switcher */}
          <div
            className="segmented-control"
            role="tablist"
            aria-label="Méthode d'import du CV"
          >
            <button
              type="button"
              role="tab"
              id="import-tab-file"
              aria-selected={sourceTab === "file"}
              className="segmented-btn"
              onClick={() => {
                setSourceTab("file");
                setError(null);
              }}
            >
              <IconUpload size={15} />
              <span>Importer un fichier</span>
            </button>
            <button
              type="button"
              role="tab"
              id="import-tab-paste"
              aria-selected={sourceTab === "paste"}
              className="segmented-btn"
              onClick={() => {
                setSourceTab("paste");
                setError(null);
              }}
            >
              <IconClipboard size={15} />
              <span>Coller le texte du CV</span>
            </button>
          </div>

          {sourceTab === "file" ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFileFromBrowser(file);
                  }
                  e.target.value = "";
                }}
              />

              {!loadedFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  id="cv-file-dropzone"
                  className={`pp-dropzone ${isDragging ? "dragging" : ""}`}
                  aria-label="Dépose un fichier CV ici ou appuie sur Entrée pour parcourir"
                  onClick={handleBrowseFile}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void handleBrowseFile();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                >
                  <div className="pp-dropzone-icon">
                    {readingFile ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <IconUpload size={20} />
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>
                      {readingFile
                        ? "Lecture de ton CV…"
                        : isDragging
                          ? "Dépose ton CV pour le lire"
                          : "Dépose ton CV ici, ou clique pour parcourir"}
                    </div>
                    <p className="text-muted" style={{ marginTop: 3 }}>
                      Paperpuff lit le texte localement sur ton appareil. 10 Mo max.
                    </p>
                  </div>
                  <div className="pp-format-row" aria-label="Formats acceptés">
                    <span className="pp-format-badge">PDF</span>
                    <span className="pp-format-badge">DOCX</span>
                    <span className="pp-format-badge">TXT</span>
                    <span className="pp-format-badge">MD</span>
                  </div>
                </div>
              ) : (
                <div className="file-loaded-card">
                  <div className="file-loaded-top">
                    <div className="file-loaded-meta">
                      <span className="file-format-pill">{loadedFile.format}</span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {loadedFile.fileName}
                        </div>
                        <div className="text-muted">
                          {formatBytes(loadedFile.byteSize)} ·{" "}
                          {loadedFile.characterCount.toLocaleString()} caractères lus
                        </div>
                      </div>
                    </div>

                    <div className="row-inline">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleBrowseFile}
                        disabled={readingFile}
                      >
                        Changer de fichier
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setLoadedFile(null)}
                      >
                        Retirer
                      </button>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ paddingLeft: 0 }}
                      onClick={() => setShowRawPreview((v) => !v)}
                    >
                      {showRawPreview
                        ? "Masquer l'aperçu du texte extrait"
                        : "Voir l'aperçu du texte extrait"}
                    </button>
                    {showRawPreview && (
                      <div className="file-extracted-preview" style={{ marginTop: 6 }}>
                        {loadedFile.extractedText}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="field">
              <div className="row-between">
                <label htmlFor="paste-cv-textarea">Colle ton CV existant</label>
                {pastedText.trim() && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPastedText("")}
                  >
                    Effacer
                  </button>
                )}
              </div>
              <textarea
                id="paste-cv-textarea"
                className="textarea"
                rows={9}
                style={{ minHeight: 205 }}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={
                  "Colle le texte de ton PDF, document Word, Google Doc ou profil LinkedIn...\n\nInclus tes coordonnées, expériences, formations, compétences et langues pour un résultat optimal."
                }
                autoFocus
              />
              <div className="row-between">
                <span className="field-hint">
                  Tout est analysé proprement : tu vérifieras chaque élément avant l'enregistrement.
                </span>
                <span className="text-muted">
                  {wordCount.toLocaleString()} words
                </span>
              </div>
            </div>
          )}

          {/* Extraction Provider Picker */}
          <div className="entry-card" style={{ background: "var(--bg-subtle)" }}>
            <div className="field">
              <label htmlFor="import-provider-select">Moteur d'extraction</label>
              <Select
                id="import-provider-select"
                value={providerId}
                onValueChange={(val) => {
                  setProviderId(val);
                  setAutoFallbackNotice(false);
                }}
                options={providerOptions}
              />
              {usingOAuthPlan && selectedProvider?.oauth && (
                <div className="oauth-plan-indicator">
                  <span className="oauth-plan-indicator-left">
                    <ProviderBrandIcon brandId={selectedProvider.oauth.brandId} size={14} />
                    <span>{selectedProvider.oauth.connectedBadgeLabel}</span>
                  </span>
                  {selectedProvider.oauth.manageUsageUrl && (
                    <button
                      type="button"
                      className="oauth-link-btn"
                      onClick={() => onOpenOAuthManageUsage(selectedProvider.id)}
                    >
                      Manage usage
                      <IconExternalLink size={12} />
                    </button>
                  )}
                </div>
              )}
              {autoFallbackNotice && (
                <span className="field-hint">
                  Le moteur hors ligne intégré te permet d'importer tout de suite, sans IA. Choisis Ollama (local) au-dessus ou dans les{" "}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{
                      display: "inline",
                      height: "auto",
                      padding: 0,
                      textDecoration: "underline",
                    }}
                    onClick={() => {
                      resetAndClose();
                      onGoToSettings();
                    }}
                  >
                    Réglages
                  </button>{" "}
                  pour une analyse plus fine des mises en page complexes.
                </span>
              )}
              {needsKey && (
                <div className="notice notice-warning" style={{ marginTop: 6 }}>
                  <span>
                    {selectedProvider?.oauth ? (
                      <>
                        <strong>{selectedProvider.name}</strong> isn&apos;t connected yet. Sign in
                        with your {selectedProvider.oauth.authMethodLabel} or add a key in
                        Settings, or switch to the Built-in Offline Matcher above.
                      </>
                    ) : (
                      <>
                        Aucune clé API enregistrée pour <strong>{selectedProvider?.name}</strong>. Choisis le moteur hors ligne intégré au-dessus ou ajoute une clé dans les Réglages.
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === "extracting" && (
        <div className="extracting-card" role="status" aria-live="polite">
          <div className="extracting-spinner-wrap">
            <span className="spinner" aria-hidden="true" />
          </div>
          <div>
            <h3>Structuration de ton profil…</h3>
            <p className="text-muted" style={{ marginTop: 4 }}>
              Extraction des coordonnées, expériences, formations, compétences et langues avec{" "}
              {selectedProvider?.name ?? "Paperpuff"}.
            </p>
          </div>
        </div>
      )}

      {step === "review" && extracted && selection && (
        <div className="section-stack">
          {/* At-a-glance Summary */}
          <div className="review-summary-strip">
            <span className="text-muted" style={{ marginRight: 4 }}>
              Détecté :
            </span>
            {hasAnyContactData(extracted.profile.contact) && (
              <span className="review-stat-pill">Coordonnées</span>
            )}
            <span className="review-stat-pill">
              {extracted.profile.experiences.length}{" "}
              {extracted.profile.experiences.length === 1 ? "Expérience" : "Expériences"}
            </span>
            {(extracted.profile.customSections ?? []).length > 0 && (
              <span className="review-stat-pill">
                {(extracted.profile.customSections ?? []).length}{" "}
                {(extracted.profile.customSections ?? []).length === 1
                  ? "Section personnalisée"
                  : "Sections personnalisées"}
              </span>
            )}
            <span className="review-stat-pill">
              {extracted.profile.education.length} Formation
            </span>
            <span className="review-stat-pill">
              {extracted.profile.skills.length} Compétences
            </span>
            <span className="review-stat-pill">
              {extracted.profile.languages.length} Langues
            </span>
          </div>

          {extracted.warnings.length > 0 && (
            <div className="notice notice-warning">
              {extracted.warnings.map((w, i) => (
                <span key={i}>{w}</span>
              ))}
            </div>
          )}

          {/* Merge vs Replace when existing profile already has saved items */}
          {existingHasData && (
            <div className="field">
              <label>Comment veux-tu mettre à jour ton profil existant ?</label>
              <div className="merge-mode-grid" role="radiogroup" aria-label="Mode de fusion de l'import">
                <label
                  className={`merge-option-card ${mergeMode === "merge" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="merge-mode"
                    checked={mergeMode === "merge"}
                    onChange={() => setMergeMode("merge")}
                  />
                  <div>
                    <div className="review-item-title">Fusionner (recommandé)</div>
                    <div className="review-item-sub">
                      Conserve les données existantes, remplit les champs vides et ajoute les entrées non dupliquées.
                    </div>
                  </div>
                </label>

                <label
                  className={`merge-option-card ${mergeMode === "replace" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="merge-mode"
                    checked={mergeMode === "replace"}
                    onChange={() => setMergeMode("replace")}
                  />
                  <div>
                    <div className="review-item-title">Remplacer les sections cochées</div>
                    <div className="review-item-sub">
                      Écrase les sections cochées avec les données extraites du CV.
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Contact & Summary Review */}
          {(hasAnyContactData(extracted.profile.contact) ||
            extracted.profile.summary.trim().length > 0) && (
            <div className="review-section-card">
              <h3>Coordonnées & résumé</h3>
              {hasAnyContactData(extracted.profile.contact) && (
                <label className="review-item-row">
                  <input
                    type="checkbox"
                    checked={selection.contact}
                    onChange={(e) =>
                      setSelection({ ...selection, contact: e.target.checked })
                    }
                  />
                  <div>
                    <div className="review-item-title">
                      {extracted.profile.contact.fullName || "Coordonnées"}
                      {extracted.profile.contact.headline
                        ? ` · ${extracted.profile.contact.headline}`
                        : ""}
                    </div>
                    <div className="review-item-sub">
                      {[
                        extracted.profile.contact.email,
                        extracted.profile.contact.phone,
                        extracted.profile.contact.location,
                        extracted.profile.contact.website,
                        extracted.profile.contact.linkedin,
                        extracted.profile.contact.github,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                </label>
              )}

              {extracted.profile.summary.trim().length > 0 && (
                <label className="review-item-row">
                  <input
                    type="checkbox"
                    checked={selection.summary}
                    onChange={(e) =>
                      setSelection({ ...selection, summary: e.target.checked })
                    }
                  />
                  <div>
                    <div className="review-item-title">Résumé professionnel</div>
                    <div className="review-item-sub">{extracted.profile.summary}</div>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* Experiences Review */}
          {extracted.profile.experiences.length > 0 && (
            <div className="review-section-card">
              <div className="row-between">
                <h3>
                  Expérience ({selection.experienceIds.length}/
                  {extracted.profile.experiences.length})
                </h3>
              </div>
              <div className="review-item-list">
                {extracted.profile.experiences.map((exp) => (
                  <label key={exp.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.experienceIds.includes(exp.id)}
                      onChange={() => toggleExperience(exp.id)}
                    />
                    <div>
                      <div className="review-item-title">
                        {exp.role} · {exp.company}
                      </div>
                      <div className="review-item-sub">
                        {[
                          exp.startDate &&
                            `${exp.startDate} – ${exp.current ? "Aujourd'hui" : exp.endDate || ""}`,
                          exp.location,
                          exp.highlights.length > 0
                            ? `${exp.highlights.length} point${exp.highlights.length === 1 ? "" : "s"} clé${exp.highlights.length === 1 ? "" : "s"}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Custom Sections Review */}
          {(extracted.profile.customSections ?? []).length > 0 && (
            <div className="review-section-card">
              <h3>
                Sections personnalisées ({selection.customSectionIds.length}/
                {(extracted.profile.customSections ?? []).length})
              </h3>
              <div className="review-item-list">
                {(extracted.profile.customSections ?? []).map((sec) => (
                  <label key={sec.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.customSectionIds.includes(sec.id)}
                      onChange={() => toggleCustomSection(sec.id)}
                    />
                    <div>
                      <div className="review-item-title">{sec.title}</div>
                      <div className="review-item-sub">
                        {sec.items.map((item) => item.title).filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Education Review */}
          {extracted.profile.education.length > 0 && (
            <div className="review-section-card">
              <h3>
                Formation ({selection.educationIds.length}/
                {extracted.profile.education.length})
              </h3>
              <div className="review-item-list">
                {extracted.profile.education.map((edu) => (
                  <label key={edu.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.educationIds.includes(edu.id)}
                      onChange={() => toggleEducation(edu.id)}
                    />
                    <div>
                      <div className="review-item-title">
                        {edu.degree}
                        {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ""}
                      </div>
                      <div className="review-item-sub">
                        {[
                          edu.institution,
                          edu.startDate && edu.endDate
                            ? `${edu.startDate} – ${edu.endDate}`
                            : edu.endDate || edu.startDate,
                          edu.honors,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Skills & Languages Review */}
          {extracted.profile.skills.length > 0 && (
            <div className="review-section-card">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={selection.skills}
                  onChange={(e) =>
                    setSelection({ ...selection, skills: e.target.checked })
                  }
                />
                <h3>Compétences ({extracted.profile.skills.length})</h3>
              </label>
              <div className="chip-list">
                {extracted.profile.skills.map((skill) => (
                  <span key={skill.id} className="chip">
                    {skill.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {extracted.profile.languages.length > 0 && (
            <div className="review-section-card">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={selection.languages}
                  onChange={(e) =>
                    setSelection({ ...selection, languages: e.target.checked })
                  }
                />
                <h3>Langues ({extracted.profile.languages.length})</h3>
              </label>
              <div className="chip-list">
                {extracted.profile.languages.map((lang) => (
                  <span key={lang.id} className="chip">
                    {lang.name} ({lang.proficiency})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
