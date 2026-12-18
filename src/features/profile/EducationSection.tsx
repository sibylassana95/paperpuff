import { EmptyState } from "../../components/EmptyState";
import { IconPlus, IconTrash } from "../../components/Icons";
import type { EducationItem } from "../../types/domain";

interface EducationSectionProps {
  items: EducationItem[];
  onChange: (items: EducationItem[]) => void;
}

function createEducation(): EducationItem {
  return {
    id: crypto.randomUUID(),
    degree: "",
    fieldOfStudy: "",
    institution: "",
    location: "",
    startDate: "",
    endDate: "",
    honors: "",
    highlights: [],
  };
}

export function EducationSection({ items, onChange }: EducationSectionProps) {
  const addEntry = () => {
    onChange([createEducation(), ...items]);
  };

  const updateEntry = (id: string, patch: Partial<EducationItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeEntry = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  return (
    <div className="section-stack">
      <div className="row-between">
        <div>
          <h2>Formation</h2>
          <p className="text-muted">
            Enregistre tes diplômes, certificats et parcours académique.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={addEntry}>
          <IconPlus size={14} />
          Ajouter une formation
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Aucune formation ajoutée"
          description="Ajoute tes diplômes universitaires, certifications ou formations."
          action={
            <button type="button" className="btn btn-primary" onClick={addEntry}>
              <IconPlus />
              Ajouter une formation
            </button>
          }
        />
      ) : (
        <div className="item-list">
          {items.map((edu) => (
            <div key={edu.id} className="entry-card">
              <div className="entry-card-header">
                <div>
                  <h3>
                    {edu.degree.trim() || "Diplôme"}
                    {edu.institution.trim() ? ` · ${edu.institution.trim()}` : ""}
                  </h3>
                  <span className="entry-meta">
                    {[edu.fieldOfStudy, edu.startDate && edu.endDate ? `${edu.startDate} – ${edu.endDate}` : edu.endDate || edu.startDate]
                      .filter(Boolean)
                      .join(" · ") || "Complète les détails ci-dessous"}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => removeEntry(edu.id)}
                  aria-label={`Supprimer ${edu.institution || "la formation"}`}
                >
                  <IconTrash />
                </button>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor={`edu-degree-${edu.id}`}>Diplôme / qualification</label>
                  <input
                    id={`edu-degree-${edu.id}`}
                    className="input"
                    value={edu.degree}
                    onChange={(e) => updateEntry(edu.id, { degree: e.target.value })}
                    placeholder="ex. : Licence, Master, MBA"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edu-field-${edu.id}`}>Domaine d'études</label>
                  <input
                    id={`edu-field-${edu.id}`}
                    className="input"
                    value={edu.fieldOfStudy}
                    onChange={(e) => updateEntry(edu.id, { fieldOfStudy: e.target.value })}
                    placeholder="ex. : Informatique"
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor={`edu-inst-${edu.id}`}>Établissement</label>
                  <input
                    id={`edu-inst-${edu.id}`}
                    className="input"
                    value={edu.institution}
                    onChange={(e) => updateEntry(edu.id, { institution: e.target.value })}
                    placeholder="ex. : Université Cheikh Anta Diop"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edu-loc-${edu.id}`}>Lieu</label>
                  <input
                    id={`edu-loc-${edu.id}`}
                    className="input"
                    value={edu.location}
                    onChange={(e) => updateEntry(edu.id, { location: e.target.value })}
                    placeholder="ex. : Dakar, Sénégal"
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label htmlFor={`edu-start-${edu.id}`}>Année de début</label>
                  <input
                    id={`edu-start-${edu.id}`}
                    className="input"
                    value={edu.startDate}
                    onChange={(e) => updateEntry(edu.id, { startDate: e.target.value })}
                    placeholder="2018"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edu-end-${edu.id}`}>Année de fin</label>
                  <input
                    id={`edu-end-${edu.id}`}
                    className="input"
                    value={edu.endDate ?? ""}
                    onChange={(e) => updateEntry(edu.id, { endDate: e.target.value })}
                    placeholder="2022"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edu-honors-${edu.id}`}>Mention / moyenne (facultatif)</label>
                  <input
                    id={`edu-honors-${edu.id}`}
                    className="input"
                    value={edu.honors}
                    onChange={(e) => updateEntry(edu.id, { honors: e.target.value })}
                    placeholder="ex. : Mention Bien"
                  />
                </div>
              </div>

              <div className="field">
                <div className="row-between">
                  <label>Cours ou mémoire marquants (facultatif)</label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      updateEntry(edu.id, { highlights: [...edu.highlights, ""] })
                    }
                  >
                    + Ajouter un point clé
                  </button>
                </div>
                {edu.highlights.length > 0 && (
                  <div className="item-list">
                    {edu.highlights.map((bullet, idx) => (
                      <div key={idx} className="bullet-row">
                        <input
                          className="input"
                          aria-label={`Point clé de formation ${idx + 1}`}
                          value={bullet}
                          onChange={(e) => {
                            const next = [...edu.highlights];
                            next[idx] = e.target.value;
                            updateEntry(edu.id, { highlights: next });
                          }}
                          placeholder="ex. : Mémoire sur l'architecture d'interfaces accessibles."
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() =>
                            updateEntry(edu.id, {
                              highlights: edu.highlights.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label={`Supprimer le point clé de formation ${idx + 1}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
