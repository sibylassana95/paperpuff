import paperpuffLogo from "../../assets/paperpuff-logo.png";
import {
  IconArrowUpCircle,
  IconBriefcase,
  IconFileText,
  IconPalette,
  IconSettings,
  IconUser,
} from "../../components/Icons";
import type { SecurityStatus } from "../../types/domain";

export type AppRoute =
  | "applications"
  | "general-cv"
  | "profile"
  | "templates"
  | "settings";

interface SidebarProps {
  activeRoute: AppRoute;
  applicationCount: number;
  templateCount: number;
  profileReady: boolean;
  securityStatus: SecurityStatus | null;
  appVersion?: string | null;
  updateAvailableVersion?: string | null;
  restartReady?: boolean;
  onOpenUpdate?: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function Sidebar({
  activeRoute,
  applicationCount,
  templateCount,
  profileReady,
  securityStatus,
  appVersion,
  updateAvailableVersion,
  restartReady = false,
  onOpenUpdate,
  onNavigate,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Navigation principale">
      <div className="sidebar-top">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <img src={paperpuffLogo} alt="Logo Paperpuff" />
          </div>
          <div className="sidebar-brand-text">
            <span className="brand-name">Paperpuff</span>
            <span className="brand-tagline">CV adaptés, sans invention</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Sections principales">
          <button
            type="button"
            id="nav-applications"
            className="nav-item"
            title={`Candidatures (${applicationCount})`}
            aria-current={activeRoute === "applications" ? "page" : undefined}
            onClick={() => onNavigate("applications")}
          >
            <span className="nav-item-left">
              <IconBriefcase size={16} />
              <span className="nav-label">Candidatures</span>
            </span>
            <span className="nav-count" aria-label={`${applicationCount} candidatures`}>
              {applicationCount}
            </span>
          </button>

          <button
            type="button"
            id="nav-general-cv"
            className="nav-item"
            title="CV général"
            aria-current={activeRoute === "general-cv" ? "page" : undefined}
            onClick={() => onNavigate("general-cv")}
          >
            <span className="nav-item-left">
              <IconFileText size={16} />
              <span className="nav-label">CV général</span>
            </span>
          </button>

          <button
            type="button"
            id="nav-profile"
            className="nav-item"
            title={profileReady ? "Profil" : "Profil (à compléter)"}
            aria-current={activeRoute === "profile" ? "page" : undefined}
            onClick={() => onNavigate("profile")}
          >
            <span className="nav-item-left">
              <IconUser size={16} />
              <span className="nav-label">Profil</span>
            </span>
            {!profileReady && (
              <span className="nav-count" title="Complète ton profil pour adapter des CV">
                À faire
              </span>
            )}
          </button>

          <button
            type="button"
            id="nav-templates"
            className="nav-item"
            title={`Modèles (${templateCount})`}
            aria-current={activeRoute === "templates" ? "page" : undefined}
            onClick={() => onNavigate("templates")}
          >
            <span className="nav-item-left">
              <IconPalette size={16} />
              <span className="nav-label">Modèles</span>
            </span>
            <span className="nav-count" aria-label={`${templateCount} modèles`}>
              {templateCount}
            </span>
          </button>

          <button
            type="button"
            id="nav-settings"
            className="nav-item"
            title={
              updateAvailableVersion
                ? `Settings (v${updateAvailableVersion} available)`
                : "Réglages"
            }
            aria-current={activeRoute === "settings" ? "page" : undefined}
            onClick={() => onNavigate("settings")}
          >
            <span className="nav-item-left">
              <IconSettings size={16} />
              <span className="nav-label">Réglages</span>
            </span>
            {updateAvailableVersion && (
              <span
                className="nav-update-dot"
                title={`Paperpuff v${updateAvailableVersion} available`}
                aria-hidden="true"
              />
            )}
          </button>
        </nav>
      </div>

      <div className="sidebar-footer">
        {(restartReady || updateAvailableVersion) && onOpenUpdate && (
          <button
            type="button"
            id="sidebar-update-pill"
            className={`sidebar-update-pill ${restartReady ? "ready" : ""}`}
            title={
              restartReady
                ? "Restart to apply update"
                : `Paperpuff v${updateAvailableVersion} is available`
            }
            onClick={onOpenUpdate}
          >
            <IconArrowUpCircle size={14} />
            <span className="security-label">
              {restartReady
                ? "Restart to update"
                : `Update v${updateAvailableVersion}`}
            </span>
          </button>
        )}

        <div
          className="security-pill"
          title={
            securityStatus?.dataEncryptedAtRest
              ? "Chiffré sur l'appareil"
              : "Stocké localement sur l'appareil"
          }
        >
          <span
            className={`security-dot ${
              securityStatus?.credentialStoreAvailable === false ? "warn" : ""
            }`}
            aria-hidden="true"
          />
          <span className="security-label">
            {securityStatus?.dataEncryptedAtRest
              ? "Chiffré sur l'appareil"
              : "Stocké localement sur l'appareil"}
          </span>
          {appVersion && (
            <span className="sidebar-version security-label">v{appVersion}</span>
          )}
        </div>
      </div>
    </aside>
  );
}
