import type { CustomCvTemplate } from "../types/domain";
import { ClassicEditorialLayout } from "./classic-editorial/ClassicEditorialLayout";
import { ConfigurableTemplateLayout } from "./configurable/ConfigurableTemplateLayout";
import { ModernExecutiveLayout } from "./modern-executive/ModernExecutiveLayout";
import type { CvLayoutDefinition } from "./types";

export const DEFAULT_LAYOUT_ID = "classic-editorial";
export const MODERN_EXECUTIVE_LAYOUT_ID = "modern-executive";

/**
 * Built-in CV layout registry.
 * Add future built-in layouts by implementing `CvLayoutDefinition` and appending to this array.
 */
export const CV_LAYOUTS: CvLayoutDefinition[] = [
  {
    id: DEFAULT_LAYOUT_ID,
    name: "Classic Editorial",
    description:
      "Mise en page éditoriale suisse à une colonne, hiérarchie claire et structure compatible ATS.",
    isCustom: false,
    Component: ClassicEditorialLayout,
  },
  {
    id: MODERN_EXECUTIVE_LAYOUT_ID,
    name: "Modern Executive",
    description:
      "Mise en page élégante à deux colonnes avec une barre latérale structurée pour les coordonnées, compétences et langues.",
    isCustom: false,
    Component: ModernExecutiveLayout,
  },
];

/**
 * Combines built-in layouts with user-created / AI-generated custom declarative templates.
 */
export function resolveCvLayouts(
  customTemplates: CustomCvTemplate[] = []
): CvLayoutDefinition[] {
  const customDefs: CvLayoutDefinition[] = customTemplates.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    description:
      tpl.description ||
      (tpl.createdWithAi
        ? "Modèle de CV personnalisé stylé par IA."
        : "Modèle de CV personnalisé."),
    isCustom: true,
    customTemplate: tpl,
    Component: ConfigurableTemplateLayout,
  }));

  return [...CV_LAYOUTS, ...customDefs];
}

export function getCvLayout(
  layoutId: string,
  customTemplates: CustomCvTemplate[] = []
): CvLayoutDefinition {
  const all = resolveCvLayouts(customTemplates);
  return all.find((l) => l.id === layoutId) ?? CV_LAYOUTS[0];
}
