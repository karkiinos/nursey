import { z } from "zod";

export const CLIENT_NEEDS = [
  "Management of Care",
  "Safety and Infection Control",
  "Health Promotion and Maintenance",
  "Psychosocial Integrity",
  "Basic Care and Comfort",
  "Pharmacological and Parenteral Therapies",
  "Reduction of Risk Potential",
  "Physiological Adaptation",
] as const;

export const CJMM_STEPS = [
  "recognize_cues",
  "analyze_cues",
  "prioritize_hypotheses",
  "generate_solutions",
  "take_action",
  "evaluate_outcomes",
] as const;

export const CJMM_LABEL: Record<(typeof CJMM_STEPS)[number], string> = {
  recognize_cues: "Recognize cues",
  analyze_cues: "Analyze cues",
  prioritize_hypotheses: "Prioritize hypotheses",
  generate_solutions: "Generate solutions",
  take_action: "Take action",
  evaluate_outcomes: "Evaluate outcomes",
};

export const QuestionSchema = z.object({
  type: z.enum(["mc", "sata"]),
  stem: z.string(),
  options: z.array(
    z.object({
      text: z.string(),
      correct: z.boolean(),
      rationale: z.string(),
    }),
  ),
  topic: z.string(),
  concept: z.string(),
  tip: z.string(),
  source: z.string(),
  client_need: z.enum(CLIENT_NEEDS),
  cjmm_step: z.enum(CJMM_STEPS),
  level: z.enum(["knowledge", "application", "analysis"]),
});
export const QuizSchema = z.object({ questions: z.array(QuestionSchema) });
export type GenQuestion = z.infer<typeof QuestionSchema>;

export const GuideSchema = z.object({
  overview: z.string(),
  at_a_glance: z.object({
    core_mechanism: z.string(),
    biggest_killer: z.string(),
    top_nursing_rule: z.string(),
  }),
  expected_vs_unexpected: z.array(
    z.object({
      finding: z.string(),
      status: z.enum(["expected", "unexpected"]),
      why_or_action: z.string(),
      source: z.string(),
    }),
  ),
  compare_table: z.object({
    title: z.string(),
    columns: z.array(z.string()),
    rows: z.array(z.array(z.string())),
  }),
  key_points: z.array(z.object({ point: z.string(), source: z.string() })),
  nursing_concepts: z.array(z.object({ concept: z.string(), explanation: z.string(), source: z.string() })),
  core_definitions: z.array(z.object({ term: z.string(), definition: z.string(), source: z.string() })),
  medications: z.array(
    z.object({
      name: z.string(),
      drug_class: z.string(),
      action: z.string(),
      indications: z.string(),
      adverse_effects: z.string(),
      nursing_considerations: z.string(),
      client_teaching: z.string(),
      source: z.string(),
    }),
  ),
  labs_values: z.array(z.object({ test: z.string(), value: z.string(), significance: z.string(), source: z.string() })),
  priorities_safety: z.array(z.object({ point: z.string(), source: z.string() })),
  nclex_focus: z.array(z.object({ focus: z.string(), why: z.string(), source: z.string() })),
  memory_tips: z.array(z.string()),
  topics: z.array(z.object({ name: z.string(), summary: z.string(), sources: z.string() })),
});
export type Guide = z.infer<typeof GuideSchema>;

export const FlashcardsSchema = z.object({
  cards: z.array(z.object({ front: z.string(), back: z.string(), topic: z.string(), source: z.string() })),
});
export type GenCard = z.infer<typeof FlashcardsSchema>["cards"][number];
