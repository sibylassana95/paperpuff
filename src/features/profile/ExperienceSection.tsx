import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconPlus, IconTrash } from "../../components/Icons";
import type { ExperienceItem } from "../../types/domain";

interface ExperienceSectionProps {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}

function createExperience(): ExperienceItem {
  return {
    id: crypto.randomUUID(),
    role: "",
    company: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    summary: "",
    highlights: [""],
    technologies: [],
  };
}

export function ExperienceSection({ items, onChange }: ExperienceSectionProps) {
  const [techDrafts, setTechDrafts] = useState<Record<string, string>>({});

  const addEntry = () => {
    onChange([createExperience(), ...items]);
  };

  const updateEntry = (id: string, patch: Partial<ExperienceItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeEntry = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const moveEntry = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  return (
    <div className="section-stack">
      <div className="row-between">
        <div>
          <h2>Expérience professionnelle</h2>
          <p className="text-muted">
            Enregistre tes vrais postes, dates et réalisations mesurables. Paperpuff n'utilise que les entrées enregistrées.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={addEntry}>
          <IconPlus size={14} />
          Ajouter une expérience
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Aucune expérience ajoutée"
          description="Ajoute tes postes précédents et actuels avec leurs points clés pour que Paperpuff mette en avant l'expérience pertinente pour chaque offre."
          action={
            <button type="button" className="btn btn-primary" onClick={addEntry}>
              <IconPlus />
              Ajouter mon premier poste
            </button>
          }
        />
      ) : (
        <div className="item-list">
          {items.map((exp, idx) => (
            <div key={exp.id} className="entry-card">
              <div className="entry-card-header">
                <div>
                  <h3>
                    {exp.role.trim() || "Poste sans titre"}
                    {exp.company.trim() ? ` · ${exp.company.trim()}` : ""}
                  </h3>
                  <span className="entry-meta">
                    {[exp.startDate, exp.current ? "Aujourd'hui" : exp.endDate]
                      .filter(Boolean)
                      .join(" – ") || "Ajouter les dates"}
                  </span>
                </div>
                <div className="entry-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveEntry(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Monter l'expérience"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => moveEntry(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label="Descendre l'expérience"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeEntry(exp.id)}
                    aria-label={`Supprimer ${exp.role || "l'expérience"}`}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor={`exp-role-${exp.id}`}>Intitulé du poste</label>
                  <input
                    id={`exp-role-${exp.id}`}
                    className="input"
                    value={exp.role}
                    onChange={(e) => updateEntry(exp.id, { role: e.target.value })}
                    placeholder="ex. : Ingénieur produit"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-company-${exp.id}`}>Entreprise</label>
                  <input
                    id={`exp-company-${exp.id}`}
                    className="input"
                    value={exp.company}
                    onChange={(e) => updateEntry(exp.id, { company: e.target.value })}
                    placeholder="ex. : SAGAM International"
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label htmlFor={`exp-location-${exp.id}`}>Lieu</label>
                  <input
                    id={`exp-location-${exp.id}`}
                    className="input"
                    value={exp.location}
                    onChange={(e) => updateEntry(exp.id, { location: e.target.value })}
                    placeholder="Dakar / Télétravail"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-start-${exp.id}`}>Date de début</label>
                  <input
                    id={`exp-start-${exp.id}`}
                    className="input"
                    value={exp.startDate}
                    onChange={(e) => updateEntry(exp.id, { startDate: e.target.value })}
                    placeholder="2022-03 ou mars 2022"
                  />
                </div>
                <div className="field">
                  <label htmlFor={`exp-end-${exp.id}`}>Date de fin</label>
                  <input
                    id={`exp-end-${exp.id}`}
                    className="input"
                    value={exp.current ? "" : exp.endDate ?? ""}
                    disabled={exp.current}
                    onChange={(e) => updateEntry(exp.id, { endDate: e.target.value })}
                    placeholder={exp.current ? "Aujourd'hui" : "2025-01"}
                  />
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={exp.current}
                  onChange={(e) =>
                    updateEntry(exp.id, {
                      current: e.target.checked,
                      endDate: e.target.checked ? null : exp.endDate ?? "",
                    })
                  }
                />
                <span>J'occupe actuellement ce poste</span>
              </label>

              <div className="field">
                <label htmlFor={`exp-summary-${exp.id}`}>Contexte du poste (facultatif)</label>
                <textarea
                  id={`exp-summary-${exp.id}`}
                  className="textarea"
                  rows={2}
                  value={exp.summary}
                  onChange={(e) => updateEntry(exp.id, { summary: e.target.value })}
                  placeholder="Bref contexte sur l'équipe, le périmètre ou le produit..."
                />
              </div>

              <div className="field">
                <div className="row-between">
                  <label>Points clés & réalisations</label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      updateEntry(exp.id, { highlights: [...exp.highlights, ""] })
                    }
                  >
                    + Ajouter une puce
                  </button>
                </div>
                <div className="item-list">
                  {exp.highlights.map((bullet, bIdx) => (
                    <div key={bIdx} className="bullet-row">
                      <input
                        className="input"
                        aria-label={`Point clé ${bIdx + 1}`}
                        value={bullet}
                        onChange={(e) => {
                          const next = [...exp.highlights];
                          next[bIdx] = e.target.value;
                          updateEntry(exp.id, { highlights: next });
                        }}
                        placeholder="ex. : Réduction de 32 % du temps de paiement grâce à l'optimisation des requêtes SQL."
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() =>
                          updateEntry(exp.id, {
                            highlights: exp.highlights.filter((_, i) => i !== bIdx),
                          })
                        }
                        aria-label={`Supprimer le point clé ${bIdx + 1}`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor={`exp-tech-${exp.id}`}>Outils & technologies utilisés</label>
                <div className="row-inline">
                  <input
                    id={`exp-tech-${exp.id}`}
                    className="input input-sm"
                    value={techDrafts[exp.id] ?? ""}
                    onChange={(e) =>
                      setTechDrafts((prev) => ({ ...prev, [exp.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = (techDrafts[exp.id] ?? "").trim();
                        if (val && !exp.technologies.includes(val)) {
                          updateEntry(exp.id, {
                            technologies: [...exp.technologies, val],
                          });
                        }
                        setTechDrafts((prev) => ({ ...prev, [exp.id]: "" }));
                      }
                    }}
                    placeholder="Saisis un outil (ex. : TypeScript) puis appuie sur Entrée"
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const val = (techDrafts[exp.id] ?? "").trim();
                      if (val && !exp.technologies.includes(val)) {
                        updateEntry(exp.id, {
                          technologies: [...exp.technologies, val],
                        });
                      }
                      setTechDrafts((prev) => ({ ...prev, [exp.id]: "" }));
                    }}
                  >
                    Ajouter
                  </button>
                </div>
                {exp.technologies.length > 0 && (
                  <div className="chip-list" style={{ marginTop: 6 }}>
                    {exp.technologies.map((tech) => (
                      <span key={tech} className="chip">
                        {tech}
                        <button
                          type="button"
                          className="chip-remove"
                          onClick={() =>
                            updateEntry(exp.id, {
                              technologies: exp.technologies.filter((t) => t !== tech),
                            })
                          }
                          aria-label={`Supprimer ${tech}`}
                        >
                          ×
                        </button>
                      </span>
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
