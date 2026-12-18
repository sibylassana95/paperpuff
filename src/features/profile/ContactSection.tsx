import type { ContactInfo } from "../../types/domain";

interface ContactSectionProps {
  contact: ContactInfo;
  summary: string;
  onContactChange: (next: ContactInfo) => void;
  onSummaryChange: (summary: string) => void;
}

export function ContactSection({
  contact,
  summary,
  onContactChange,
  onSummaryChange,
}: ContactSectionProps) {
  const update = <K extends keyof ContactInfo>(key: K, value: ContactInfo[K]) => {
    onContactChange({ ...contact, [key]: value });
  };

  return (
    <div className="section-stack">
      <div className="surface-card section-stack">
        <div>
          <h2>Coordonnées & en-tête</h2>
          <p className="text-muted">
            Affiché proprement en haut de tes CV adaptés. L'IA ne modifie jamais tes coordonnées.
          </p>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-full-name">Nom complet</label>
            <input
              id="profile-full-name"
              className="input"
              type="text"
              value={contact.fullName}
              onChange={(e) => update("fullName", e.target.value)}
              placeholder="ex. : Lassana Siby"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-headline">Titre professionnel par défaut</label>
            <input
              id="profile-headline"
              className="input"
              type="text"
              value={contact.headline}
              onChange={(e) => update("headline", e.target.value)}
              placeholder="ex. : Développeur full-stack senior"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-email">E-mail</label>
            <input
              id="profile-email"
              className="input"
              type="email"
              value={contact.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="toi@exemple.com"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-phone">Téléphone</label>
            <input
              id="profile-phone"
              className="input"
              type="tel"
              value={contact.phone}
              onChange={(e) => update("phone", e.target.value)}
              placeholder="+1 (555) 010-2000"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-location">Lieu</label>
            <input
              id="profile-location"
              className="input"
              type="text"
              value={contact.location}
              onChange={(e) => update("location", e.target.value)}
              placeholder="ex. : Dakar, Sénégal"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-website">Site web ou portfolio</label>
            <input
              id="profile-website"
              className="input"
              type="text"
              value={contact.website}
              onChange={(e) => update("website", e.target.value)}
              placeholder="alexmorgan.dev"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-linkedin">LinkedIn</label>
            <input
              id="profile-linkedin"
              className="input"
              type="text"
              value={contact.linkedin}
              onChange={(e) => update("linkedin", e.target.value)}
              placeholder="linkedin.com/in/alexmorgan"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-github">GitHub</label>
            <input
              id="profile-github"
              className="input"
              type="text"
              value={contact.github}
              onChange={(e) => update("github", e.target.value)}
              placeholder="github.com/alexmorgan"
            />
          </div>
        </div>
      </div>

      <div className="surface-card section-stack">
        <div>
          <h2>Résumé professionnel de base</h2>
          <p className="text-muted">
            Rédige un aperçu factuel de ton parcours en 2 à 4 phrases. L'adaptation ajuste le ton et l'accent uniquement à partir de tes informations vérifiées.
          </p>
        </div>
        <div className="field">
          <label htmlFor="profile-summary" className="sr-only">
            Résumé professionnel
          </label>
          <textarea
            id="profile-summary"
            className="textarea"
            rows={4}
            value={summary}
            onChange={(e) => onSummaryChange(e.target.value)}
            placeholder="Développeur full-stack avec 6 ans d'expérience dans la création d'applications web et desktop fiables..."
          />
        </div>
      </div>
    </div>
  );
}
