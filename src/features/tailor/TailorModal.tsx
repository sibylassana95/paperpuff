import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  IconCheckCircle,
  IconExternalLink,
  IconShield,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type ApplicationRecord,
  type JobPosting,
  type JobSkillRequirement,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
  type UserProfile,
} from "../../types/domain";
import {
  analyzeJobSkills,
  mergeConfirmedSkillsIntoProfile,
  SKILL_PROFICIENCY_NONE,
} from "./skillCheckIn";
import {
  buildConfirmedSkillDrafts,
  SkillCheckInStep,
  type CheckInItemState,
} from "./SkillCheckInStep";

interface TailorModalProps {
  open: boolean;
  profile: UserProfile;
  activeProviderId: string;
  defaultLayoutId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  profileReady: boolean;
  onClose: () => void;
  onSaveProfile: (next: UserProfile, customMessage?: string) => Promise<void>;
  onGoToProfile: () => void;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onCreated: (record: ApplicationRecord) => void;
}

type TailorStep = "input" | "checkin" | "review";

export function TailorModal({
  open,
  profile,
  activeProviderId,
  defaultLayoutId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  profileReady,
  onClose,
  onSaveProfile,
  onGoToProfile,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onCreated,
}: TailorModalProps) {
  const [step, setStep] = useState<TailorStep>("input");
  const [jobUrl, setJobUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [showManualText, setShowManualText] = useState(false);
  const [providerId, setProviderId] = useState(activeProviderId);
  const [jobDraft, setJobDraft] = useState<JobPosting | null>(null);

  // Skill Check-In state
  const [matchedJobSkills, setMatchedJobSkills] = useState<JobSkillRequirement[]>([]);
  const [checkInItems, setCheckInItems] = useState<CheckInItemState[]>([]);
  const [checkInIndex, setCheckInIndex] = useState(0);
  const [checkInViewMode, setCheckInViewMode] = useState<"deck" | "summary">("deck");
  const [savedSkillsInSession, setSavedSkillsInSession] = useState<string[]>([]);

  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProviderId(activeProviderId);
    }
  }, [open, activeProviderId]);

  const selectedProvider = providers.find((p) => p.id === providerId);
  const selectedConfig = providerConfigs[providerId];
  const selectedKeyStatus = keyStatuses.find((k) => k.providerId === providerId);
  const selectedOAuthStatus = oauthStatuses.find((o) => o.providerId === providerId);
  const selectedAuthMethod = getEffectiveAuthMethod(selectedProvider, selectedConfig);
  const providerReady = isProviderConfigured(
    selectedProvider,
    selectedConfig,
    selectedKeyStatus,
    selectedOAuthStatus
  );
  const needsKey = !providerReady;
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
        ? "Aucun réseau · en local"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : pCfg?.model || p.defaultModel,
    };
  });

  const confirmedCount = useMemo(
    () => checkInItems.filter((item) => item.decision === "yes").length,
    [checkInItems]
  );
  const hasCheckInStep = checkInItems.length > 0;

  const resetAndClose = () => {
    setStep("input");
    setJobUrl("");
    setPageTitle("");
    setRawText("");
    setShowManualText(false);
    setJobDraft(null);
    setMatchedJobSkills([]);
    setCheckInItems([]);
    setCheckInIndex(0);
    setCheckInViewMode("deck");
    setSavedSkillsInSession([]);
    setError(null);
    setBusyLabel(null);
    onClose();
  };

  const handleFetchAndExtract = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = jobUrl.trim();
    let effectiveText = rawText.trim();
    let effectiveTitle = pageTitle.trim();
    let effectiveUrl = trimmedUrl;

    if (!trimmedUrl && effectiveText.length < 20) {
      setError("Saisis le lien d'une offre d'emploi ou colle sa description.");
      return;
    }

    try {
      if (trimmedUrl && effectiveText.length < 20) {
        setBusyLabel("Récupération de l'offre…");
        const scraped = await api.scrapeJobUrl(trimmedUrl);
        effectiveUrl = scraped.finalUrl || scraped.url;
        effectiveTitle = scraped.pageTitle;
        effectiveText = scraped.extractedText;
        setPageTitle(effectiveTitle);
        setRawText(effectiveText);
      }

      setBusyLabel("Analyse de l'offre…");
      const extracted = await api.extractJobDetails(
        effectiveUrl,
        effectiveTitle,
        effectiveText,
        providerId
      );
      setJobDraft(extracted);
      setSavedSkillsInSession([]);

      const gapAnalysis = analyzeJobSkills(extracted, profile);
      setMatchedJobSkills(gapAnalysis.matchedSkills);

      if (gapAnalysis.missingSkills.length > 0) {
        setCheckInItems(
          gapAnalysis.missingSkills.map((candidate) => ({
            candidate,
            decision: "pending",
            category: candidate.skill.category,
            proficiency: SKILL_PROFICIENCY_NONE,
          }))
        );
        setCheckInIndex(0);
        setCheckInViewMode("deck");
        setStep("checkin");
      } else {
        setCheckInItems([]);
        setStep("review");
      }
    } catch (err) {
      const msg = formatApiError(err);
      setError(msg);
      if (trimmedUrl && !rawText.trim()) {
        setShowManualText(true);
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleUpdateCheckInItem = useCallback(
    (id: string, patch: Partial<Omit<CheckInItemState, "candidate">>) => {
      setCheckInItems((prev) =>
        prev.map((item) => (item.candidate.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleCheckInDecide = useCallback(
    (id: string, decision: "yes" | "no") => {
      setCheckInItems((prev) => {
        const next = prev.map((item) =>
          item.candidate.id === id ? { ...item, decision } : item
        );

        const decidedIdx = next.findIndex((item) => item.candidate.id === id);
        if (checkInViewMode === "deck") {
          const nextAfter = next.findIndex(
            (item, idx) => idx > decidedIdx && item.decision === "pending"
          );
          if (nextAfter !== -1) {
            setCheckInIndex(nextAfter);
          } else {
            const anyPending = next.findIndex((item) => item.decision === "pending");
            if (anyPending !== -1) {
              setCheckInIndex(anyPending);
            } else {
              setCheckInViewMode("summary");
            }
          }
        }
        return next;
      });
    },
    [checkInViewMode]
  );

  const handleContinueFromCheckIn = async () => {
    setError(null);
    const confirmedDrafts = buildConfirmedSkillDrafts(checkInItems);
    const { nextProfile, addedSkills } = mergeConfirmedSkillsIntoProfile(
      profile,
      confirmedDrafts
    );

    if (addedSkills.length > 0) {
      setBusyLabel(
        `Enregistrement de ${addedSkills.length} ${addedSkills.length === 1 ? "compétence" : "compétences"} dans le profil…`
      );
      try {
        const toastMsg =
          addedSkills.length === 1
            ? `« ${addedSkills[0].name} » ajoutée à ton profil.`
            : `${addedSkills.length} compétences ajoutées à ton profil.`;
        await onSaveProfile(nextProfile, toastMsg);
        setSavedSkillsInSession((prev) => [
          ...prev,
          ...addedSkills
            .map((s) => s.name)
            .filter((name) => !prev.includes(name)),
        ]);
      } catch (err) {
        setError(formatApiError(err));
        setBusyLabel(null);
        return;
      } finally {
        setBusyLabel(null);
      }
    }

    setStep("review");
  };

  const handleTailor = async () => {
    if (!jobDraft) return;
    setError(null);
    setBusyLabel("Adaptation du CV à partir de ton profil…");
    try {
      const created = await api.createTailoredApplication(
        jobDraft,
        defaultLayoutId,
        providerId
      );
      resetAndClose();
      onCreated(created);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyLabel(null);
    }
  };

  const modalTitle =
    step === "input"
      ? "Nouvelle candidature adaptée"
      : step === "checkin"
        ? "Vérification rapide des compétences"
        : "Vérifier l'offre & adapter le CV";

  const renderFooter = () => {
    if (step === "input") {
      return (
        <>
          <button
            type="button"
            className="btn"
            onClick={resetAndClose}
            disabled={Boolean(busyLabel)}
          >
            Annuler
          </button>
          <button
            type="submit"
            form="tailor-step-1-form"
            className="btn btn-primary"
            disabled={Boolean(busyLabel) || !profileReady || needsKey}
          >
            {busyLabel ? (
              <>
                <span className="spinner" aria-hidden="true" />
                {busyLabel}
              </>
            ) : (
              "Continuer"
            )}
          </button>
        </>
      );
    }

    if (step === "checkin") {
      return (
        <div className="skill-checkin-footer-bar">
          <span className="skill-checkin-footer-note">
            <IconShield size={14} />
            <span>Seules les compétences que tu confirmes sont enregistrées dans ton profil.</span>
          </span>
          <div className="row-inline" style={{ gap: 8 }}>
            {checkInViewMode === "deck" ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (checkInIndex > 0) {
                      setCheckInIndex((idx) => idx - 1);
                    } else {
                      setStep("input");
                    }
                  }}
                  disabled={Boolean(busyLabel)}
                >
                  {checkInIndex > 0 ? "← Précédent" : "Retour"}
                </button>
                {confirmedCount > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setCheckInViewMode("summary")}
                    disabled={Boolean(busyLabel)}
                  >
                    Vérifier {confirmedCount} confirmée(s) →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setStep("review")}
                    disabled={Boolean(busyLabel)}
                  >
                    Passer la vérification →
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCheckInIndex(0);
                    setCheckInViewMode("deck");
                  }}
                  disabled={Boolean(busyLabel)}
                >
                  Vérifier les compétences
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleContinueFromCheckIn}
                  disabled={Boolean(busyLabel)}
                >
                  {busyLabel ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      {busyLabel}
                    </>
                  ) : confirmedCount > 0 ? (
                    `Enregistrer ${confirmedCount} ${confirmedCount === 1 ? "compétence" : "compétences"} & continuer →`
                  ) : (
                    "Continuer vers la vérification →"
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      );
    }

    return (
      <>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (hasCheckInStep) {
              setCheckInViewMode("summary");
              setStep("checkin");
            } else {
              setStep("input");
            }
          }}
          disabled={Boolean(busyLabel)}
        >
          Retour
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleTailor}
          disabled={Boolean(busyLabel) || !jobDraft?.title.trim()}
        >
          {busyLabel ? (
            <>
              <span className="spinner" aria-hidden="true" />
              {busyLabel}
            </>
          ) : (
            "Générer le CV adapté"
          )}
        </button>
      </>
    );
  };

  return (
    <Modal
      open={open}
      title={modalTitle}
      size={step === "input" ? "default" : "lg"}
      onClose={resetAndClose}
      footer={renderFooter()}
    >
      {hasCheckInStep && step !== "input" && (
        <div className="import-stepper" aria-label="Étapes de l'adaptation">
          <div className="import-step done">
            <span className="import-step-num" aria-hidden="true">✓</span>
            <span>Analyser l'offre</span>
          </div>
          <div className="import-step-line" aria-hidden="true" />
          <div className={`import-step ${step === "checkin" ? "active" : "done"}`}>
            <span className="import-step-num" aria-hidden="true">
              {step === "review" ? "✓" : "2"}
            </span>
            <span>Vérification des compétences</span>
          </div>
          <div className="import-step-line" aria-hidden="true" />
          <div className={`import-step ${step === "review" ? "active" : ""}`}>
            <span className="import-step-num" aria-hidden="true">3</span>
            <span>Vérifier &amp; adapter</span>
          </div>
        </div>
      )}

      {!profileReady && (
        <div className="notice notice-warning" role="alert">
          <strong>Ton profil est encore vide.</strong>
          <span>
            Ajoute d'abord tes expériences, formations, compétences ou langues pour que Paperpuff ait des faits vérifiés pour construire ton CV.
          </span>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 6 }}
              onClick={() => {
                resetAndClose();
                onGoToProfile();
              }}
            >
              Ouvrir le profil
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {step === "input" ? (
        <form
          id="tailor-step-1-form"
          className="section-stack"
          onSubmit={handleFetchAndExtract}
        >
          <div className="field">
            <label htmlFor="job-url-input">Lien de l'offre d'emploi</label>
            <input
              id="job-url-input"
              className="input"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://company.com/careers/senior-engineer"
              autoFocus
            />
            <span className="field-hint">
              Paperpuff récupère la page publique de l'offre directement depuis cet appareil.
            </span>
          </div>

          <div className="field">
            <label htmlFor="tailor-provider-select">Moteur d'IA</label>
            <Select
              id="tailor-provider-select"
              value={providerId}
              onValueChange={setProviderId}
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
            {needsKey && (
              <div className="notice notice-warning" style={{ marginTop: 6 }}>
                <span>
                  {selectedProvider?.oauth ? (
                    <>
                      <strong>{selectedProvider.name}</strong> isn&apos;t connected yet. Sign in
                      with your {selectedProvider.oauth.authMethodLabel} ou ajoute une clé API dans les Réglages, ou passe au moteur hors ligne intégré.
                    </>
                  ) : (
                    <>
                      Aucune clé API enregistrée dans le coffre du système pour{" "}
                      <strong>{selectedProvider?.name}</strong>. Ajoutes-en une dans les Réglages, ou passe au moteur hors ligne intégré.
                    </>
                  )}
                </span>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ marginTop: 6 }}
                    onClick={() => {
                      resetAndClose();
                      onGoToSettings();
                    }}
                  >
                    Configurer dans les Réglages
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowManualText((v) => !v)}
              style={{ paddingLeft: 0 }}
            >
              {showManualText
                ? "Masquer la description collée"
                : "Le site demande une connexion ou bloque la récupération ? Colle la description de l'offre"}
            </button>
            {showManualText && (
              <div className="field" style={{ marginTop: 8 }}>
                <label htmlFor="manual-job-text">Texte de l'offre</label>
                <textarea
                  id="manual-job-text"
                  className="textarea"
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Colle ici l'intitulé du poste, les missions et les exigences..."
                />
              </div>
            )}
          </div>

          <div className="notice">
            <strong>Ancrage factuel strict :</strong> Paperpuff n'invente jamais de diplômes, d'employeurs, de compétences ni de dates. Les exigences non couvertes sont signalées à part pour que tu les vérifies.
          </div>
        </form>
      ) : step === "checkin" && jobDraft ? (
        <SkillCheckInStep
          company={jobDraft.company}
          matchedSkills={matchedJobSkills}
          items={checkInItems}
          activeIndex={checkInIndex}
          viewMode={checkInViewMode}
          onActiveIndexChange={setCheckInIndex}
          onViewModeChange={setCheckInViewMode}
          onUpdateItem={handleUpdateCheckInItem}
          onDecide={handleCheckInDecide}
        />
      ) : (
        jobDraft && (
          <div className="section-stack">
            {savedSkillsInSession.length > 0 && (
              <div className="notice notice-success">
                <div className="row-inline" style={{ gap: 7 }}>
                  <IconCheckCircle size={15} />
                  <strong>
                    {savedSkillsInSession.length}{" "}
                    {savedSkillsInSession.length === 1 ? "compétence ajoutée" : "compétences ajoutées"} à ton profil
                  </strong>
                </div>
                <span>
                  {savedSkillsInSession.join(", ")} - désormais vérifiée(s) dans ton profil et prête(s) à être ancrée(s) dans ce CV adapté.
                </span>
              </div>
            )}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="review-job-title">Intitulé du poste</label>
                <input
                  id="review-job-title"
                  className="input"
                  value={jobDraft.title}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, title: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="review-job-company">Entreprise</label>
                <input
                  id="review-job-company"
                  className="input"
                  value={jobDraft.company}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, company: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="review-job-location">Lieu</label>
                <input
                  id="review-job-location"
                  className="input"
                  value={jobDraft.location}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, location: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="review-job-type">Type de contrat</label>
                <input
                  id="review-job-type"
                  className="input"
                  value={jobDraft.employmentType}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, employmentType: e.target.value })
                  }
                  placeholder="CDI, CDD, freelance, etc."
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="review-job-desc">Résumé du poste</label>
              <textarea
                id="review-job-desc"
                className="textarea"
                rows={3}
                value={jobDraft.description}
                onChange={(e) =>
                  setJobDraft({ ...jobDraft, description: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="review-job-reqs">
                Exigences clés (une par ligne)
              </label>
              <textarea
                id="review-job-reqs"
                className="textarea"
                rows={4}
                value={jobDraft.requirements.join("\n")}
                onChange={(e) =>
                  setJobDraft({
                    ...jobDraft,
                    requirements: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
          </div>
        )
      )}
    </Modal>
  );
}
