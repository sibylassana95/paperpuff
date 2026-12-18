import { useEffect, useState, type FormEvent } from "react";
import {
  IconExternalLink,
  IconShield,
  IconSparkles,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type CvTemplateStyle,
  type GeneratedTemplatePreview,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
} from "../../types/domain";

const STYLE_INSPIRATION_PROMPTS = [
  "Mise en page exécutive à deux colonnes, accents vert forêt, titres serif éditoriaux et compétences en pastilles",
  "Mise en page suisse monochrome compacte à une colonne pour un ingénieur systèmes senior, avec barres d'accent à gauche",
  "En-tête bandeau bleu canard profond, espacement équilibré et compétences empilées",
  "Modèle serif classique terre cuite, en-tête académique centré et formation en premier",
];

interface AiTemplateGeneratorPanelProps {
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  currentStyle: CvTemplateStyle;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onGenerated: (preview: GeneratedTemplatePreview) => void;
}

export function AiTemplateGeneratorPanel({
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  currentStyle,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onGenerated,
}: AiTemplateGeneratorPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [providerId, setProviderId] = useState(activeProviderId);
  const [refineCurrent, setRefineCurrent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAdjustments, setLastAdjustments] = useState<string[]>([]);
  const [lastProviderUsed, setLastProviderUsed] = useState<string | null>(null);

  useEffect(() => {
    setProviderId(activeProviderId);
  }, [activeProviderId]);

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
  const needsSetup = !providerReady;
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
        ? "Aucun réseau · générateur de style local"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : pCfg?.model || p.defaultModel,
    };
  });

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5) {
      setError("Décris le style visuel souhaité (au moins 5 caractères).");
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const preview = await api.generateCvTemplate(
        trimmed,
        refineCurrent ? currentStyle : null,
        providerId
      );
      setLastAdjustments(preview.adjustments);
      setLastProviderUsed(preview.providerUsed);
      onGenerated(preview);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form className="section-stack" onSubmit={handleGenerate}>
      <div>
        <h2 style={{ fontSize: 14, fontWeight: 650 }}>Générer un modèle avec l'IA</h2>
        <p className="text-muted" style={{ fontSize: 12.5 }}>
          Décris la mise en page, la typographie, les couleurs ou l'ambiance souhaitées. Paperpuff génère un design déclaratif validé et imprimable que tu peux prévisualiser, ajuster et enregistrer.
        </p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor="ai-template-prompt">Description du style</label>
        <textarea
          id="ai-template-prompt"
          className="textarea"
          rows={4}
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="ex. : Mise en page élégante à deux colonnes, accents vert forêt, titres serif éditoriaux, barre latérale légèrement teintée et espacement compact pour un profil senior."
        />
        <span className="field-hint">
          {prompt.length}/1000 caractères · Mentionne la structure, la couleur d'accent, l'ambiance typographique, l'alignement des paragraphes, la densité ou l'ordre des sections.
        </span>
      </div>

      <div className="field">
        <span
          style={{ fontSize: 12, fontWeight: 550, color: "var(--text-secondary)" }}
        >
          Idées rapides
        </span>
        <div className="template-chip-grid">
          {STYLE_INSPIRATION_PROMPTS.map((idea) => (
            <button
              key={idea}
              type="button"
              className="template-idea-chip"
              onClick={() => setPrompt(idea)}
            >
              {idea}
            </button>
          ))}
        </div>
      </div>

      <label className="template-checkbox-row">
        <input
          type="checkbox"
          checked={refineCurrent}
          onChange={(e) => setRefineCurrent(e.target.checked)}
        />
        <span>Affiner le style du modèle affiché au lieu de repartir de zéro</span>
      </label>

      <div className="field">
        <label htmlFor="ai-template-provider-select">Moteur d'IA</label>
        <Select
          id="ai-template-provider-select"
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

        {needsSetup && (
          <div className="notice notice-warning" style={{ marginTop: 6 }}>
            <span>
              <strong>{selectedProvider?.name}</strong> n'est pas encore configuré. Configure-le dans les Réglages, ou choisis le <strong>moteur hors ligne intégré</strong> pour générer des styles localement, sans IA.
            </span>
            <div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ marginTop: 6 }}
                onClick={onGoToSettings}
              >
                Configurer dans les Réglages
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        id="generate-template-btn"
        className="btn btn-primary"
        disabled={generating || needsSetup || prompt.trim().length < 5}
      >
        {generating ? (
          <>
            <span className="spinner" aria-hidden="true" />
            Génération du modèle…
          </>
        ) : (
          <>
            <IconSparkles size={15} />
            Générer un brouillon de modèle
          </>
        )}
      </button>

      {lastProviderUsed && (
        <div className="notice" role="status">
          <strong>Brouillon généré via {lastProviderUsed}.</strong>
          <span>
            Vérifie l'aperçu à droite, ajuste ce que tu veux dans{" "}
            <strong>Personnaliser le style</strong>, puis clique sur <strong>Enregistrer le modèle</strong> quand c'est prêt.
          </span>
          {lastAdjustments.length > 0 && (
            <ul style={{ margin: "6px 0 0 18px", fontSize: 12 }}>
              {lastAdjustments.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="notice">
        <div className="row-inline" style={{ gap: 6 }}>
          <IconShield size={14} />
          <strong>Confidentialité &amp; design sans injection</strong>
        </div>
        <span>
          Seule ta description de style est envoyée au moteur d'IA choisi, jamais les données de ton CV. Les résultats sont strictement validés sous forme de jetons déclaratifs (aucun HTML, CSS ou JavaScript brut).
        </span>
      </div>
    </form>
  );
}
