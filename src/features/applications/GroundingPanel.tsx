import { IconShield } from "../../components/Icons";
import type { GroundingReport } from "../../types/domain";

interface GroundingPanelProps {
  report: GroundingReport;
  providerUsed: string;
}

export function GroundingPanel({ report, providerUsed }: GroundingPanelProps) {
  return (
    <div className="section-stack">
      <div className="notice notice-success">
        <div className="row-inline">
          <IconShield size={16} />
          <strong>Ancrage factuel vérifié</strong>
        </div>
        <span>
          {report.verifiedSourceCount} éléments vérifiés, repris directement de ton profil enregistré. Généré via {providerUsed}.
        </span>
      </div>

      <div className="entry-card">
        <h3>Points forts correspondants</h3>
        {report.matchedStrengths.length === 0 ? (
          <p className="text-muted">Aucun point fort particulier pour cette génération.</p>
        ) : (
          <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {report.matchedStrengths.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="entry-card">
        <div>
          <h3>Écarts avec l'offre (jamais ajoutés au CV)</h3>
          <p className="text-muted">
            Exigences de l'offre absentes de ton profil. Sers-t'en pour préparer tes entretiens, ou mets ton profil à jour si tu as réellement ces compétences.
          </p>
        </div>
        {report.missingRequirements.length === 0 ? (
          <p className="text-muted">Aucune exigence manquante évidente.</p>
        ) : (
          <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {report.missingRequirements.map((gap, idx) => (
              <li key={idx}>{gap}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="entry-card">
        <h3>Journal d'intégrité</h3>
        <ul style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          {report.integrityNotes.map((note, idx) => (
            <li key={idx} className="entry-meta">
              {note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
