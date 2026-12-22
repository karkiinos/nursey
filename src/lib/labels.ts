import type { CJMM_STEPS } from "./schemas";

/** Kept apart from schemas.ts so pages can show these without loading the validation library. */
export const CJMM_LABEL: Record<(typeof CJMM_STEPS)[number], string> = {
  recognize_cues: "Recognize cues",
  analyze_cues: "Analyze cues",
  prioritize_hypotheses: "Prioritize hypotheses",
  generate_solutions: "Generate solutions",
  take_action: "Take action",
  evaluate_outcomes: "Evaluate outcomes",
};
