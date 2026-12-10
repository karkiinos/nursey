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

// The trap pattern a question is built on (see prompts.ts). Used to rotate styles.
export const TRAPS = [
  "two_right_answers",
  "call_the_provider",
  "assess_vs_implement",
  "expected_vs_unexpected",
  "further_teaching",
  "evolving_trend",
  "scope_or_drug_swap",
  "which_client_first",
  "therapeutic_response",
  "anticipate_order",
] as const;

const questionShape = {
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
};
export const QuestionSchema = z.object(questionShape);

// What the model actually writes. Field order matters: structured output is
// generated top to bottom, so the model first commits to ONE specific fact
// from the lecture (with its slide) and a trap pattern, and only then writes
// the stem. This is what keeps questions tied to the professor's slides
// instead of drifting into generic textbook nursing.
export const QuestionDraftSchema = z.object({
  lecture_fact: z.string(),
  trap: z.enum(TRAPS),
  ...questionShape,
});
export const QuizDraftSchema = z.object({ questions: z.array(QuestionDraftSchema) });
export type QuestionDraft = z.infer<typeof QuestionDraftSchema>;

// The checker's verdict on each question. Field order makes it list problems
// before it decides, and decide before it rewrites.
export const ReviewSchema = z.object({
  reviews: z.array(
    z.object({
      index: z.number().int(),
      problems: z.array(z.string()),
      verdict: z.enum(["pass", "fix", "drop"]),
      fixed: QuestionDraftSchema.nullable(),
    }),
  ),
});
export type Review = z.infer<typeof ReviewSchema>["reviews"][number];

export type GenQuestion = z.infer<typeof QuestionSchema> & {
  /** The specific lecture fact the question tests (absent on older/sample questions). */
  lecture_fact?: string;
  trap?: (typeof TRAPS)[number];
};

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

/** Where the next quiz batch should go, so new questions spread across the whole deck. */
export type Coverage = {
  /** Lecture topics with how many questions already exist for each, least-covered first. */
  topics: { name: string; count: number }[];
  /** Slide/Page/Photo markers no question has cited yet. */
  untouchedSources: string[];
  /** Lecture facts already tested (so new questions test different ones). */
  testedFacts: string[];
};
