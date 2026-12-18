import {
  IconArrowDown,
  IconArrowUp,
} from "../../components/Icons";
import { Select } from "../../components/Select";
import {
  computeContrastRatio,
  CURATED_PALETTES,
  normalizeSectionOrder,
  resolveSafeBannerText,
  sanitizeParagraphAlignment,
} from "../../layouts/templateStyleTokens";
import type {
  BulletMarkerStyle,
  CvSectionKey,
  CvTemplateStyle,
  DensityPreset,
  FontFamilyChoice,
  HeaderStyle,
  ParagraphAlignment,
  SectionHeadingStyle,
  SidebarPosition,
  SkillsDisplayStyle,
  TemplatePalette,
  TemplateStructure,
} from "../../types/domain";
import { ParagraphAlignmentPicker } from "./ParagraphAlignmentPicker";

interface TemplateStyleEditorProps {
  name: string;
  description: string;
  style: CvTemplateStyle;
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onStyleChange: (next: CvTemplateStyle) => void;
}

const STRUCTURE_OPTIONS = [
  {
    value: "single-column",
    label: "Une colonne",
    description: "Lecture verticale classique pleine largeur (compatibilité ATS maximale)",
  },
  {
    value: "two-column-sidebar",
    label: "Deux colonnes avec barre latérale",
    description: "Barre latérale structurée pour coordonnées, compétences et langues",
  },
];

const SIDEBAR_POS_OPTIONS = [
  { value: "left", label: "Barre latérale à gauche" },
  { value: "right", label: "Barre latérale à droite" },
];

const HEADER_OPTIONS = [
  { value: "left-aligned", label: "Aligné à gauche", description: "En-tête éditorial épuré" },
  { value: "centered", label: "Centré", description: "En-tête symétrique formel" },
  {
    value: "accent-banner",
    label: "Bandeau d'accent",
    description: "Bande d'en-tête teintée pleine largeur",
  },
  { value: "split", label: "Divisé", description: "Nom à gauche, coordonnées empilées à droite" },
];

const HEADING_STYLE_OPTIONS = [
  { value: "uppercase-rule", label: "Majuscules + filet" },
  { value: "left-accent-bar", label: "Barre d'accent à gauche" },
  { value: "subtle-fill", label: "Bande teintée discrète" },
  { value: "minimal-underline", label: "Soulignement d'accent minimal" },
];

const FONT_OPTIONS = [
  { value: "sans", label: "Sans serif épuré", description: "Liberation Sans / Inter partout" },
  { value: "serif", label: "Serif classique", description: "Liberation Serif / Georgia partout" },
  {
    value: "editorial",
    label: "Duo éditorial",
    description: "Titres serif associés à un corps sans serif net",
  },
];

const DENSITY_OPTIONS = [
  { value: "compact", label: "Compact" },
  { value: "balanced", label: "Équilibré" },
  { value: "spacious", label: "Aéré" },
];

const SKILLS_OPTIONS = [
  { value: "grouped-inline", label: "Groupées en ligne" },
  { value: "pills", label: "Pastilles / tags" },
  { value: "stacked", label: "Catégories empilées" },
];

const BULLET_OPTIONS = [
  { value: "disc", label: "Disque (•)" },
  { value: "dash", label: "Tiret (–)" },
  { value: "square", label: "Carré (▪)" },
];

const SECTION_LABELS: Record<CvSectionKey, string> = {
  summary: "Résumé du profil",
  experience: "Expérience professionnelle",
  "custom-sections": "Sections personnalisées",
  education: "Formation",
  skills: "Compétences",
  languages: "Langues",
};

export function TemplateStyleEditor({
  name,
  description,
  style,
  onNameChange,
  onDescriptionChange,
  onStyleChange,
}: TemplateStyleEditorProps) {
  const orderedSections = normalizeSectionOrder(style.sectionOrder);
  const bodyContrast = computeContrastRatio(style.palette.inkBody, "#FFFFFF");
  const primaryContrast = computeContrastRatio(style.palette.inkPrimary, "#FFFFFF");
  const contrastOk = bodyContrast >= 4.5 && primaryContrast >= 4.5;

  const updatePalette = (patch: Partial<TemplatePalette>) => {
    const nextPalette = { ...style.palette, ...patch };
    if (patch.accent) {
      nextPalette.bannerText = resolveSafeBannerText(patch.accent);
    }
    onStyleChange({ ...style, palette: nextPalette });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedSections.length) return;
    const next = [...orderedSections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onStyleChange({ ...style, sectionOrder: next });
  };

  return (
    <div className="section-stack">
      {/* Identity */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Détails du modèle</h2>
        <div className="field">
          <label htmlFor="template-name-input">Nom du modèle</label>
          <input
            id="template-name-input"
            className="input"
            maxLength={60}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="ex. : Éditorial forêt"
          />
        </div>
        <div className="field">
          <label htmlFor="template-desc-input">Description courte</label>
          <input
            id="template-desc-input"
            className="input"
            maxLength={240}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="ex. : Titres serif chaleureux et espacement compact pour les postes seniors"
          />
        </div>
      </section>

      <hr className="divider" />

      {/* Layout Structure */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Mise en page &amp; en-tête</h2>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-structure">Structure de la page</label>
            <Select
              id="tpl-structure"
              value={style.structure}
              onValueChange={(v) =>
                onStyleChange({ ...style, structure: v as TemplateStructure })
              }
              options={STRUCTURE_OPTIONS}
            />
          </div>

          {style.structure === "two-column-sidebar" ? (
            <div className="field">
              <label htmlFor="tpl-sidebar-pos">Côté de la barre latérale</label>
              <Select
                id="tpl-sidebar-pos"
                value={style.sidebarPosition}
                onValueChange={(v) =>
                  onStyleChange({ ...style, sidebarPosition: v as SidebarPosition })
                }
                options={SIDEBAR_POS_OPTIONS}
              />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="tpl-header-style">Style d'en-tête</label>
              <Select
                id="tpl-header-style"
                value={style.headerStyle}
                onValueChange={(v) =>
                  onStyleChange({ ...style, headerStyle: v as HeaderStyle })
                }
                options={HEADER_OPTIONS}
              />
            </div>
          )}
        </div>

        <div className="form-grid-2">
          {style.structure === "two-column-sidebar" && (
            <div className="field">
              <label htmlFor="tpl-header-style">Style d'en-tête</label>
              <Select
                id="tpl-header-style"
                value={style.headerStyle}
                onValueChange={(v) =>
                  onStyleChange({ ...style, headerStyle: v as HeaderStyle })
                }
                options={HEADER_OPTIONS}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="tpl-heading-style">Titres de section</label>
            <Select
              id="tpl-heading-style"
              value={style.sectionHeadingStyle}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  sectionHeadingStyle: v as SectionHeadingStyle,
                })
              }
              options={HEADING_STYLE_OPTIONS}
            />
          </div>
        </div>
      </section>

      <hr className="divider" />

      {/* Color Palette */}
      <section className="section-stack" style={{ gap: 10 }}>
        <div className="row-between">
          <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Palette de couleurs</h2>
          <span
            className={`template-badge ${
              contrastOk ? "template-badge-default" : "template-badge-warn"
            }`}
          >
            {contrastOk
              ? `WCAG AA (${bodyContrast.toFixed(1)}:1)`
              : "Contraste faible : corrigé automatiquement à l'enregistrement"}
          </span>
        </div>

        <div className="template-palette-presets">
          {CURATED_PALETTES.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`template-palette-btn ${
                style.palette.accent.toUpperCase() ===
                preset.palette.accent.toUpperCase()
                  ? "active"
                  : ""
              }`}
              onClick={() => updatePalette(preset.palette)}
            >
              <span
                className="template-swatch-dot"
                style={{ background: preset.palette.accent }}
                aria-hidden="true"
              />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>

        <div className="template-color-grid">
          {(
            [
              ["accent", "Accent"],
              ["inkPrimary", "Encre principale"],
              ["inkBody", "Encre du texte"],
              ["inkMuted", "Métadonnées atténuées"],
              ["ruleColor", "Filet de séparation"],
              ["surfaceTint", "Teinte de fond"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="template-color-field">
              <span>{label}</span>
              <div className="template-color-input-wrap">
                <input
                  type="color"
                  aria-label={label}
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(style.palette[key])
                      ? style.palette[key]
                      : "#0F2942"
                  }
                  onChange={(e) =>
                    updatePalette({ [key]: e.target.value.toUpperCase() })
                  }
                />
                <code>{style.palette[key]}</code>
              </div>
            </label>
          ))}
        </div>
      </section>

      <hr className="divider" />

      {/* Typography & Spacing */}
      <section className="section-stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Typographie &amp; espacement</h2>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-font-family">Association de polices</label>
            <Select
              id="tpl-font-family"
              value={style.typography.fontFamily}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    fontFamily: v as FontFamilyChoice,
                  },
                })
              }
              options={FONT_OPTIONS}
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-density">Densité des blancs</label>
            <Select
              id="tpl-density"
              value={style.spacing.density}
              onValueChange={(v) =>
                onStyleChange({
                  ...style,
                  spacing: { ...style.spacing, density: v as DensityPreset },
                })
              }
              options={DENSITY_OPTIONS}
            />
          </div>
        </div>

        <ParagraphAlignmentPicker
          id="tpl-paragraph-alignment"
          value={sanitizeParagraphAlignment(style.typography.paragraphAlignment)}
          onChange={(paragraphAlignment: ParagraphAlignment) =>
            onStyleChange({
              ...style,
              typography: {
                ...style.typography,
                paragraphAlignment,
              },
            })
          }
        />

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="tpl-skills-style">Présentation des compétences</label>
            <Select
              id="tpl-skills-style"
              value={style.skillsStyle}
              onValueChange={(v) =>
                onStyleChange({ ...style, skillsStyle: v as SkillsDisplayStyle })
              }
              options={SKILLS_OPTIONS}
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-bullet-style">Puce</label>
            <Select
              id="tpl-bullet-style"
              value={style.bulletStyle}
              onValueChange={(v) =>
                onStyleChange({ ...style, bulletStyle: v as BulletMarkerStyle })
              }
              options={BULLET_OPTIONS}
            />
          </div>
        </div>

        <div className="template-range-grid">
          <label className="template-range-field">
            <div className="row-between">
              <span>Taille du nom</span>
              <code>{style.typography.nameSizePt.toFixed(1)} pt</code>
            </div>
            <input
              type="range"
              min={16}
              max={24}
              step={0.5}
              value={style.typography.nameSizePt}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    nameSizePt: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Taille du texte</span>
              <code>{style.typography.bodySizePt.toFixed(1)} pt</code>
            </div>
            <input
              type="range"
              min={8.5}
              max={10.8}
              step={0.1}
              value={style.typography.bodySizePt}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    bodySizePt: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Interligne</span>
              <code>{style.typography.lineHeight.toFixed(2)}</code>
            </div>
            <input
              type="range"
              min={1.28}
              max={1.62}
              step={0.02}
              value={style.typography.lineHeight}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  typography: {
                    ...style.typography,
                    lineHeight: Number(e.target.value),
                  },
                })
              }
            />
          </label>

          <label className="template-range-field">
            <div className="row-between">
              <span>Marges de page</span>
              <code>{style.spacing.pageMarginMm.toFixed(0)} mm</code>
            </div>
            <input
              type="range"
              min={12}
              max={24}
              step={1}
              value={style.spacing.pageMarginMm}
              onChange={(e) =>
                onStyleChange({
                  ...style,
                  spacing: {
                    ...style.spacing,
                    pageMarginMm: Number(e.target.value),
                  },
                })
              }
            />
          </label>
        </div>
      </section>

      <hr className="divider" />

      {/* Section Ordering */}
      <section className="section-stack" style={{ gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 13.5, fontWeight: 650 }}>Ordre des sections</h2>
          <p className="text-muted" style={{ fontSize: 12 }}>
            Contrôle l'ordre de lecture des sections de ton CV. En mode deux colonnes, les compétences et les langues sont automatiquement placées dans la barre latérale.
          </p>
        </div>

        <div className="template-section-order-list">
          {orderedSections.map((key, idx) => (
            <div key={key} className="template-section-order-row">
              <span>
                <strong style={{ marginRight: 8, color: "var(--text-muted)" }}>
                  {idx + 1}.
                </strong>
                {SECTION_LABELS[key]}
              </span>
              <div className="row-inline" style={{ gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  aria-label={`Monter ${SECTION_LABELS[key]}`}
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                >
                  <IconArrowUp size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  aria-label={`Descendre ${SECTION_LABELS[key]}`}
                  disabled={idx === orderedSections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                >
                  <IconArrowDown size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
