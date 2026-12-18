import { useMemo, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EmptyState } from "../../components/EmptyState";
import { IconFileText, IconPlus, IconTrash } from "../../components/Icons";
import { Select } from "../../components/Select";
import {
  APPLICATION_STATUS_OPTIONS,
  type ApplicationStatus,
  type ApplicationSummary,
} from "../../types/domain";

interface ApplicationsViewProps {
  applications: ApplicationSummary[];
  profileReady: boolean;
  onNewApplication: () => void;
  onOpenGeneralCv?: () => void;
  onOpenProfile: () => void;
  onImportCv: () => void;
  onSelectApplication: (id: string) => void;
  onStatusChange: (id: string, status: ApplicationStatus) => Promise<void>;
  onDeleteApplication: (id: string) => Promise<void>;
}

export function ApplicationsView({
  applications,
  profileReady,
  onNewApplication,
  onOpenGeneralCv,
  onOpenProfile,
  onImportCv,
  onSelectApplication,
  onStatusChange,
  onDeleteApplication,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ApplicationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== "all" && app.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        app.jobTitle.toLowerCase().includes(q) ||
        app.company.toLowerCase().includes(q) ||
        app.location.toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, query]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await onDeleteApplication(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <header className="page-header">
        <div className="page-header-text">
          <h1>Candidatures</h1>
          <p>
            Adapte un CV à chaque offre à partir de son lien et suis toutes tes candidatures au même endroit.
          </p>
        </div>
        <div className="page-header-actions">
          {onOpenGeneralCv && (
            <button
              type="button"
              id="open-general-cv-btn"
              className="btn"
              onClick={onOpenGeneralCv}
            >
              <IconFileText size={15} />
              CV général
            </button>
          )}
          <button
            type="button"
            id="new-application-btn"
            className="btn btn-primary"
            onClick={onNewApplication}
          >
            <IconPlus />
            Nouvelle candidature
          </button>
        </div>
      </header>

      <div className="page-scroll">
        {!profileReady && (
          <div className="notice notice-warning" style={{ marginBottom: 20 }}>
            <strong>Commence par remplir ton profil.</strong>
            <span>
              Pré-remplis-le en quelques secondes depuis un CV existant ou un texte collé, ou saisis toi-même tes expériences, formations, compétences et langues.
            </span>
            <div className="row-inline" style={{ marginTop: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onImportCv}
              >
                Pré-remplir depuis un CV existant
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenProfile}
              >
                Remplir manuellement
              </button>
            </div>
          </div>
        )}

        {applications.length === 0 ? (
          <EmptyState
            title="Aucune candidature pour l'instant"
            description="Colle le lien d'une offre d'emploi pour créer ton premier CV adapté, ou exporte un CV général directement depuis ton profil."
            action={
              <div className="row-inline" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onNewApplication}
                >
                  <IconPlus />
                  Créer mon premier CV adapté
                </button>
                {onOpenGeneralCv && (
                  <button
                    type="button"
                    className="btn"
                    onClick={onOpenGeneralCv}
                  >
                    <IconFileText size={15} />
                    Exporter le CV général
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <>
            <div className="filter-bar">
              <div className="filter-pills" role="group" aria-label="Filtrer par statut">
                <button
                  type="button"
                  className="filter-pill"
                  aria-pressed={statusFilter === "all"}
                  onClick={() => setStatusFilter("all")}
                >
                  Toutes ({applications.length})
                </button>
                {APPLICATION_STATUS_OPTIONS.map((opt) => {
                  const count = applications.filter((a) => a.status === opt.value).length;
                  if (count === 0 && statusFilter !== opt.value) return null;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className="filter-pill"
                      aria-pressed={statusFilter === opt.value}
                      onClick={() => setStatusFilter(opt.value)}
                    >
                      {opt.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="applications-search-wrap">
                <label htmlFor="applications-search" className="sr-only">
                  Rechercher une candidature
                </label>
                <input
                  id="applications-search"
                  className="input input-sm"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un poste ou une entreprise…"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title="Aucune candidature correspondante"
                description="Efface ta recherche ou choisis un autre statut."
              />
            ) : (
              <div className="app-table-wrap">
                <table className="app-table">
                  <thead>
                    <tr>
                      <th scope="col">Poste & entreprise</th>
                      <th scope="col">Date</th>
                      <th scope="col">Statut</th>
                      <th scope="col" style={{ textAlign: "right" }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((app) => (
                      <tr key={app.id}>
                        <td>
                          <button
                            type="button"
                            className="row-title-btn"
                            onClick={() => onSelectApplication(app.id)}
                          >
                            {app.jobTitle || "Poste sans titre"}
                          </button>
                          <div className="entry-meta">
                            {[app.company, app.location].filter(Boolean).join(" · ") ||
                              "Entreprise non précisée"}
                          </div>
                        </td>
                        <td className="entry-meta" style={{ whiteSpace: "nowrap" }}>
                          {app.appliedDate}
                        </td>
                        <td>
                          <Select
                            size="sm"
                            className="app-status-select"
                            ariaLabel={`Statut de la candidature pour ${app.jobTitle}`}
                            value={app.status}
                            onValueChange={(value) =>
                              onStatusChange(app.id, value as ApplicationStatus)
                            }
                            options={APPLICATION_STATUS_OPTIONS}
                          />
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div className="row-inline" style={{ justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onSelectApplication(app.id)}
                            >
                              Ouvrir le CV
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => setPendingDelete(app)}
                              aria-label={`Supprimer la candidature pour ${app.jobTitle}`}
                            >
                              <IconTrash />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Supprimer la candidature ?"
        message={`Cela supprime « ${pendingDelete?.jobTitle ?? ""} » et son CV adapté. Ton profil principal reste intact.`}
        confirmLabel="Supprimer"
        danger
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
