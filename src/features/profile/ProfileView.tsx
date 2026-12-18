import { useEffect, useState } from "react";
import {
  IconClipboard,
  IconDownload,
  IconSparkles,
  IconUpload,
} from "../../components/Icons";
import type { UserProfile } from "../../types/domain";
import { hasExportableProfileContent } from "../cv/cvDocumentBuilder";
import { ContactSection } from "./ContactSection";
import { CustomSectionsSection } from "./CustomSectionsSection";
import { EducationSection } from "./EducationSection";
import { ExperienceSection } from "./ExperienceSection";
import type { ImportInitialTab } from "./ImportProfileModal";
import { LanguagesSection } from "./LanguagesSection";
import { hasAnyProfileData } from "./profileMerge";
import { SkillsSection } from "./SkillsSection";

type ProfileTab =
  | "contact"
  | "experience"
  | "custom"
  | "education"
  | "skills"
  | "languages";

interface ProfileViewProps {
  profile: UserProfile;
  saving: boolean;
  onSave: (profile: UserProfile) => Promise<void>;
  onOpenImport: (initialTab: ImportInitialTab) => void;
  onOpenGeneralCv?: () => void;
}

export function ProfileView({
  profile,
  saving,
  onSave,
  onOpenImport,
  onOpenGeneralCv,
}: ProfileViewProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [activeTab, setActiveTab] = useState<ProfileTab>("contact");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(profile);
    setDirty(false);
  }, [profile]);

  const updateDraft = (updater: (prev: UserProfile) => UserProfile) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const handleSave = async () => {
    await onSave(draft);
    setDirty(false);
  };

  const handleExportGeneralCv = async () => {
    if (!onOpenGeneralCv) return;
    if (dirty) {
      try {
        await handleSave();
      } catch {
        return;
      }
    }
    onOpenGeneralCv();
  };

  const isEmpty = !hasAnyProfileData(draft);
  const canExportGeneralCv = hasExportableProfileContent(draft);
  const customSections = draft.customSections ?? [];

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "contact", label: "Coordonnées & résumé" },
    { id: "experience", label: "Expérience", count: draft.experiences.length },
    { id: "custom", label: "Sections personnalisées", count: customSections.length },
    { id: "education", label: "Formation", count: draft.education.length },
    { id: "skills", label: "Compétences", count: draft.skills.length },
    { id: "languages", label: "Langues", count: draft.languages.length },
  ];

  return (
    <>
      <header className="page-header">
        <div className="page-header-text">
          <h1>Profil</h1>
          <p>
            Ton dossier de carrière principal : stocké en sécurité sur cet appareil et seule source de faits pour tes CV adaptés et généraux.
          </p>
        </div>
        <div className="page-header-actions">
          {dirty && <span className="text-muted">Modifications non enregistrées</span>}
          <button
            type="button"
            id="import-cv-btn"
            className="btn"
            onClick={() => onOpenImport("file")}
          >
            <IconUpload size={15} />
            Pré-remplir depuis un CV
          </button>
          {onOpenGeneralCv && (
            <button
              type="button"
              id="profile-export-cv-btn"
              className="btn"
              onClick={handleExportGeneralCv}
              disabled={saving || !canExportGeneralCv}
              title={
                !canExportGeneralCv
                  ? "Ajoute ton nom, un résumé ou au moins une entrée pour exporter un CV général"
                  : dirty
                    ? "Enregistrer le profil et ouvrir le CV général"
                    : "Prévisualiser et exporter un CV général depuis ton profil"
              }
            >
              <IconDownload size={15} />
              Exporter le CV
            </button>
          )}
          <button
            type="button"
            id="save-profile-btn"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || !dirty}
          >
            {saving ? "Enregistrement…" : "Enregistrer le profil"}
          </button>
        </div>
      </header>

      <div className="tabs-bar" role="tablist" aria-label="Sections du profil">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="tab-btn"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {typeof tab.count === "number" ? ` (${tab.count})` : ""}
          </button>
        ))}
      </div>

      <div className="page-scroll">
        <div className="content-narrow">
          {isEmpty && (
            <section className="prefill-hero" aria-label="Pré-remplissage rapide du profil">
              <div className="prefill-hero-head">
                <div>
                  <div className="prefill-hero-title">
                    <h2>Pas besoin de tout taper : pré-remplis depuis un CV existant</h2>
                    <span className="prefill-hero-badge">
                      <IconSparkles size={12} />
                      Démarrage rapide
                    </span>
                  </div>
                  <p className="text-muted" style={{ marginTop: 4 }}>
                    Importe un CV PDF, Word (.docx) ou texte, ou colle ton CV. Tu vérifieras chaque élément extrait avant de l'enregistrer.
                  </p>
                </div>
              </div>

              <div className="prefill-choice-grid">
                <button
                  type="button"
                  id="quick-import-file-btn"
                  className="prefill-choice-btn"
                  onClick={() => onOpenImport("file")}
                >
                  <span className="prefill-choice-icon" aria-hidden="true">
                    <IconUpload size={17} />
                  </span>
                  <span>
                    <span className="prefill-choice-title">Importer un fichier</span>
                    <span className="prefill-choice-sub">
                      Dépose ou choisis un fichier PDF, DOCX, TXT ou Markdown
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  id="quick-import-paste-btn"
                  className="prefill-choice-btn"
                  onClick={() => onOpenImport("paste")}
                >
                  <span className="prefill-choice-icon" aria-hidden="true">
                    <IconClipboard size={17} />
                  </span>
                  <span>
                    <span className="prefill-choice-title">Coller le texte du CV</span>
                    <span className="prefill-choice-sub">
                      Copie depuis Google Docs, LinkedIn ou n'importe quel document
                    </span>
                  </span>
                </button>
              </div>
            </section>
          )}

          {activeTab === "contact" && (
            <ContactSection
              contact={draft.contact}
              summary={draft.summary}
              onContactChange={(contact) => updateDraft((p) => ({ ...p, contact }))}
              onSummaryChange={(summary) => updateDraft((p) => ({ ...p, summary }))}
            />
          )}
          {activeTab === "experience" && (
            <ExperienceSection
              items={draft.experiences}
              onChange={(experiences) => updateDraft((p) => ({ ...p, experiences }))}
            />
          )}
          {activeTab === "custom" && (
            <CustomSectionsSection
              sections={customSections}
              onChange={(nextCustom) =>
                updateDraft((p) => ({ ...p, customSections: nextCustom }))
              }
            />
          )}
          {activeTab === "education" && (
            <EducationSection
              items={draft.education}
              onChange={(education) => updateDraft((p) => ({ ...p, education }))}
            />
          )}
          {activeTab === "skills" && (
            <SkillsSection
              items={draft.skills}
              onChange={(skills) => updateDraft((p) => ({ ...p, skills }))}
            />
          )}
          {activeTab === "languages" && (
            <LanguagesSection
              items={draft.languages}
              onChange={(languages) => updateDraft((p) => ({ ...p, languages }))}
            />
          )}
        </div>
      </div>
    </>
  );
}
