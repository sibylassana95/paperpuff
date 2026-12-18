import { useRef, type KeyboardEvent } from "react";
import {
  IconAlignCenter,
  IconAlignJustify,
  IconAlignLeft,
  IconAlignRight,
} from "../../components/Icons";
import type { ParagraphAlignment } from "../../types/domain";

export interface ParagraphAlignmentOption {
  value: ParagraphAlignment;
  label: string;
  ariaLabel: string;
  hint: string;
  Icon: typeof IconAlignLeft;
}

export const PARAGRAPH_ALIGNMENT_OPTIONS: ParagraphAlignmentOption[] = [
  {
    value: "left",
    label: "Gauche",
    ariaLabel: "Aligner les paragraphes à gauche",
    hint: "Bord droit irrégulier : lisibilité optimale et meilleure lecture par les ATS.",
    Icon: IconAlignLeft,
  },
  {
    value: "center",
    label: "Centré",
    ariaLabel: "Centrer les paragraphes",
    hint: "Rendu symétrique équilibré : idéal avec un en-tête centré.",
    Icon: IconAlignCenter,
  },
  {
    value: "right",
    label: "Droite",
    ariaLabel: "Aligner les paragraphes à droite",
    hint: "Paragraphes alignés à droite avec puces ancrées à droite.",
    Icon: IconAlignRight,
  },
  {
    value: "justify",
    label: "Justifié",
    ariaLabel: "Justifier les paragraphes",
    hint: "Marges gauche et droite régulières : rendu imprimé classique et élégant.",
    Icon: IconAlignJustify,
  },
];

interface ParagraphAlignmentPickerProps {
  value: ParagraphAlignment;
  onChange: (alignment: ParagraphAlignment) => void;
  variant?: "editor" | "toolbar";
  id?: string;
}

export function ParagraphAlignmentPicker({
  value,
  onChange,
  variant = "editor",
  id,
}: ParagraphAlignmentPickerProps) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeOption =
    PARAGRAPH_ALIGNMENT_OPTIONS.find((opt) => opt.value === value) ??
    PARAGRAPH_ALIGNMENT_OPTIONS[0];

  const handleKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    const count = PARAGRAPH_ALIGNMENT_OPTIONS.length;
    let nextIndex: number | null = null;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % count;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + count) % count;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const next = PARAGRAPH_ALIGNMENT_OPTIONS[nextIndex];
      onChange(next.value);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  if (variant === "toolbar") {
    return (
      <div
        id={id}
        className="template-align-toolbar"
        role="radiogroup"
        aria-label="Alignement des paragraphes"
      >
        {PARAGRAPH_ALIGNMENT_OPTIONS.map((option, idx) => {
          const isSelected = option.value === value;
          const Icon = option.Icon;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={option.ariaLabel}
              title={`${option.label} - ${option.hint}`}
              tabIndex={isSelected ? 0 : -1}
              className={`template-align-toolbar-btn ${isSelected ? "active" : ""}`}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <Icon size={14} />
            </button>
          );
        })}
      </div>
    );
  }

  const labelId = id ? `${id}-label` : "tpl-paragraph-alignment-label";

  return (
    <div className="field">
      <div className="row-between">
        <span id={labelId} className="template-field-label">
          Alignement des paragraphes
        </span>
        <span className="template-badge template-badge-align">
          {activeOption.label}
        </span>
      </div>

      <div
        id={id}
        className="template-align-segmented"
        role="radiogroup"
        aria-labelledby={labelId}
      >
        {PARAGRAPH_ALIGNMENT_OPTIONS.map((option, idx) => {
          const isSelected = option.value === value;
          const Icon = option.Icon;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={option.ariaLabel}
              title={option.hint}
              tabIndex={isSelected ? 0 : -1}
              className={`template-align-option ${isSelected ? "active" : ""}`}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="template-align-option-icon" aria-hidden="true">
                <Icon size={15} />
              </span>
              <span className="template-align-option-label">{option.label}</span>
            </button>
          );
        })}
      </div>

      <span className="field-hint template-align-hint">{activeOption.hint}</span>
    </div>
  );
}
