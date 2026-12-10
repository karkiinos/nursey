import type { Guide, GenQuestion, GenCard } from "./schemas";

/**
 * Rich, medically grounded nursing sample & preview generator so the entire
 * student experience works end-to-end before plugging in live AI keys.
 */
export const SAMPLE_LECTURE_NOTES = `# Cardiac Pharmacology: Diuretics & Heart Failure Safety

## [Slide 1]
Cardiac Pharmacology: Diuretics & Fluid Balance
- Nursing priorities: electrolyte surveillance, hemodynamic safety, client teaching
- Key drug classes covered: Loop diuretics, Thiazide diuretics, Potassium-sparing diuretics

## [Slide 2]
Loop Diuretics — Furosemide (Lasix)
- Mechanism: Inhibits sodium and chloride reabsorption in the ascending loop of Henle → potent diuresis
- Indications: Acute pulmonary edema, heart failure (HF) fluid overload, hypertension, renal edema
- Onset: IV 5 min (peak 30 min); PO 30–60 min

## [Slide 3]
Furosemide — Adverse Effects & Red Flags
- **Hypokalemia (K⁺ < 3.5 mEq/L):** muscle cramps, weakness, flattened T waves, U waves, ventricular dysrhythmias; dramatically increases digoxin toxicity risk
- **Ototoxicity:** tinnitus or temporary/permanent hearing loss — occurs especially with rapid IV push (> 20 mg/min) or concurrent aminoglycosides
- **Dehydration & Orthostatic Hypotension:** dry mucous membranes, poor skin turgor, dizziness on standing, SBP drop ≥ 20 mmHg
- Hyperuricemia (gout flare), hyperglycemia, hyponatremia

## [Slide 4]
Furosemide — Nursing Considerations & Client Teaching
- Check baseline & daily **K⁺, Mg²⁺, Na⁺, BUN, Creatinine**, BP, and daily weights (same time, same scale, same clothes)
- **Hold & notify HCP** if K⁺ < 3.5 mEq/L, SBP < 90 mmHg, or oliguria (< 30 mL/hr)
- Administer IV slowly (no faster than 20 mg/min) to prevent ototoxicity
- Teach client: take in the **morning** (avoid nocturia), rise slowly to prevent falls, eat potassium-rich foods (bananas, spinach, oranges, baked potatoes), report weight gain of **≥ 2 lb in 24 hr or ≥ 5 lb in 1 week**

## [Slide 5]
Thiazide Diuretics — Hydrochlorothiazide (HCTZ)
- Mechanism: Blocks Na⁺/Cl⁻ reabsorption in the early distal convoluted tubule
- Indications: First-line mild-to-moderate hypertension, mild HF edema
- Requires adequate renal function (ineffective if CrCl < 30 mL/min)
- Adverse effects: **Hypokalemia**, hyperglycemia, hyperuricemia, **hypercalcemia**, photosensitivity (wear sunscreen)

## [Slide 6]
Potassium-Sparing Diuretics — Spironolactone (Aldactone)
- Mechanism: Aldosterone antagonist in the collecting duct → excretes Na⁺ and water while **retaining K⁺**
- Indications: Heart failure (reduces mortality), hypertension, ascites, paired with loop/thiazide diuretics to offset K⁺ loss
- **Critical Adverse Effect: Hyperkalemia (K⁺ > 5.0 mEq/L)** — peaked T waves, widened QRS, muscle weakness, paresthesias, fatal dysrhythmias
- Other adverse effects: Gynecomastia, menstrual irregularities, drowsiness

## [Slide 7]
Spironolactone — Client Teaching & Safety
- **AVOID salt substitutes** (contain potassium chloride!) and excessive high-K⁺ foods
- Use extreme caution with **ACE inhibitors (lisinopril)** or **ARBs (losartan)** — additive hyperkalemia risk
- Monitor serum K⁺ and renal function closely; notify HCP immediately if K⁺ > 5.0 mEq/L or new peaked T waves appear on telemetry

## [Slide 8]
Critical Labs & Clinical Thresholds
- Serum Potassium (K⁺): **3.5 – 5.0 mEq/L** (Critical < 3.0 or > 5.5 mEq/L)
- Serum Sodium (Na⁺): **135 – 145 mEq/L**
- Serum Creatinine: **0.6 – 1.2 mg/dL** (elevated = worsening renal perfusion / AKI)
- Therapeutic Digoxin level: **0.5 – 2.0 ng/mL** (Hypokalemia triggers digoxin toxicity even at normal digoxin levels: halos around lights, nausea/vomiting, bradycardia)
- Minimum acceptable urine output: **≥ 30 mL/hr**

## [Slide 9]
Delegation & Prioritization in Fluid Volume Excess
- **RN keeps:** Initial assessment, IV push furosemide administration, interpreting K⁺/ECG changes, client discharge teaching, evaluating respiratory status in acute pulmonary edema
- **LPN/LVN:** Administering routine PO diuretics to stable clients, reinforcing previously taught morning dosing
- **Assistive Personnel (AP):** Obtaining daily morning weights, measuring intake & output (I&O), taking routine vital signs on stable clients, assisting to bedside commode
- **Priority rule (ABCs):** Pink frothy sputum, SpO₂ < 90%, or sudden crackles = acute pulmonary edema → elevate HOB (High Fowler's), apply O₂, notify HCP immediately
`;

export const SAMPLE_GUIDE: Guide = {
  overview:
    "Diuretics pull excess fluid off overloaded lungs and tissues by blocking sodium reabsorption along the nephron — but every shift in water pulls potassium and blood pressure with it. At the bedside, your entire focus is matching the drug to the potassium direction (loops and thiazides dump K⁺; spironolactone hoards K⁺) and catching lethal dysrhythmias, hypoperfusion, or acute pulmonary edema before the client crashes (Slide 1, Slide 3, Slide 6).",
  at_a_glance: {
    core_mechanism:
      "Loops (ascending loop) and thiazides (distal tubule) flush water + K⁺ out; spironolactone blocks aldosterone in the collecting duct so it flushes water while retaining K⁺ (Slide 2, Slide 5, Slide 6).",
    biggest_killer:
      "Lethal cardiac dysrhythmias from K⁺ shifts (< 3.0 or > 5.5 mEq/L) and acute pulmonary edema (pink frothy sputum, SpO₂ < 90%) — ABCs first: High Fowler's + O₂ before calling HCP (Slide 8, Slide 9).",
    top_nursing_rule:
      "Before giving furosemide, check K⁺, BP, and urine output — HOLD & notify HCP if K⁺ < 3.5 mEq/L, SBP < 90 mmHg, or UOP < 30 mL/hr; push IV ≤ 20 mg/min (Slide 4).",
  },
  expected_vs_unexpected: [
    {
      finding: "Bilateral 2+ pitting edema before a scheduled furosemide dose",
      status: "expected",
      why_or_action: "Fluid overload is the reason furosemide is ordered — do NOT hold the dose for edema alone.",
      source: "Slide 2",
    },
    {
      finding: "Urine output of 45 mL/hr and BP 126/78 mmHg on oral diuretics",
      status: "expected",
      why_or_action: "Adequate renal perfusion (≥ 30 mL/hr) and normotension show safe therapeutic response.",
      source: "Slide 4",
    },
    {
      finding: "Mild breast tenderness (gynecomastia) or drowsiness on spironolactone",
      status: "expected",
      why_or_action: "Known chronic endocrine/CNS side effects of aldosterone antagonism — monitor, not an ABC emergency.",
      source: "Slide 6",
    },
    {
      finding: "Serum K⁺ 2.9 mEq/L, U waves, or yellow-green halos (on digoxin)",
      status: "unexpected",
      why_or_action: "HOLD furosemide/HCTZ and notify HCP immediately — severe hypokalemia triggers ventricular dysrhythmias and digoxin toxicity.",
      source: "Slide 3, Slide 8",
    },
    {
      finding: "New ringing in the ears (tinnitus) during or after IV furosemide",
      status: "unexpected",
      why_or_action: "Early ototoxicity from rapid IV push (> 20 mg/min) or concurrent aminoglycosides — stop/slow infusion and report.",
      source: "Slide 3",
    },
    {
      finding: "Peaked T waves on telemetry or salt-substitute use on spironolactone",
      status: "unexpected",
      why_or_action: "Life-threatening hyperkalemia (K⁺ > 5.0 mEq/L), especially with ACEi/ARBs — hold dose, keep on telemetry, notify HCP immediately.",
      source: "Slide 6, Slide 7",
    },
  ],
  compare_table: {
    title: "The 3 Diuretic Classes Side-by-Side (High-Yield Exam Matrix)",
    columns: ["Drug & Class", "K⁺ Effect & ECG", "Hold / Cutoff", "Top Exam Trap"],
    rows: [
      [
        "Furosemide (Loop)",
        "Wastes K⁺ → flattened T, U waves (Slide 3)",
        "K⁺ < 3.5, SBP < 90, UOP < 30 mL/hr (Slide 4)",
        "IV push > 20 mg/min = ototoxicity; low K⁺ triggers digoxin toxicity (Slide 3, Slide 8)",
      ],
      [
        "HCTZ (Thiazide)",
        "Wastes K⁺; raises Ca²⁺ & glucose (Slide 5)",
        "Ineffective if CrCl < 30 mL/min (Slide 5)",
        "Photosensitivity (sunscreen!) & hypercalcemia — fails in renal impairment (Slide 5)",
      ],
      [
        "Spironolactone (K⁺-Sparing)",
        "Retains K⁺ → tall peaked T, wide QRS (Slide 6)",
        "K⁺ > 5.0 mEq/L or renal decline (Slide 7)",
        "NO salt substitutes (KCl) + dangerous hyperkalemia with lisinopril/losartan (Slide 7)",
      ],
    ],
  },
  key_points: [
    { point: "Furosemide acts on the ascending loop of Henle and causes potent diuresis, putting clients at high risk for hypokalemia (K⁺ < 3.5 mEq/L) and dehydration.", source: "Slide 2" },
    { point: "Never push IV furosemide faster than 20 mg/min — rapid infusion causes ototoxicity (tinnitus or hearing loss).", source: "Slide 3" },
    { point: "Hypokalemia from loop or thiazide diuretics dramatically increases the risk of digoxin toxicity (yellow-green halos, nausea, bradycardia) even at therapeutic digoxin levels.", source: "Slide 8" },
    { point: "Clients with heart failure on diuretics must weigh themselves daily (same time, same scale, same clothes) and report a gain of ≥ 2 lb in 24 hours or ≥ 5 lb in 1 week.", source: "Slide 4" },
    { point: "Hydrochlorothiazide (HCTZ) requires adequate kidney function (ineffective if CrCl < 30 mL/min) and causes photosensitivity and hypercalcemia.", source: "Slide 5" },
    { point: "Spironolactone is an aldosterone antagonist that retains potassium — clients MUST avoid salt substitutes because they contain potassium chloride.", source: "Slide 7" },
    { point: "Combining spironolactone with ACE inhibitors (lisinopril) or ARBs (losartan) creates dangerous additive hyperkalemia (peaked T waves).", source: "Slide 7" },
    { point: "Minimum acceptable adult urine output is 30 mL/hr; lower output or SBP < 90 mmHg requires holding the diuretic and notifying the HCP.", source: "Slide 4" },
    { point: "Pink frothy sputum and crackles signal acute pulmonary edema — prioritize ABCs: High Fowler's position and oxygen first.", source: "Slide 9" },
  ],
  nursing_concepts: [
    {
      concept: "Electrolyte Surveillance & Cardiac Safety",
      explanation: "Both too little potassium (furosemide/HCTZ → flattened T waves, U waves) and too much potassium (spironolactone → peaked T waves, widened QRS) trigger life-threatening dysrhythmias. Always check the latest BMP before administering.",
      source: "Slide 3",
    },
    {
      concept: "Fluid Balance Assessment",
      explanation: "Daily weight is the single most sensitive indicator of fluid gain or loss. Pair weights with strict I&O (≥ 30 mL/hr), lung auscultation, and orthostatic vitals (SBP drop ≥ 20 mmHg).",
      source: "Slide 4",
    },
    {
      concept: "Safe Delegation (Five Rights)",
      explanation: "AP can safely collect daily weights, I&O, and routine vitals on stable clients. The RN retains IV push meds, ECG interpretation, unstable respiratory changes, and initial client teaching.",
      source: "Slide 9",
    },
    {
      concept: "Fall Prevention & Timing",
      explanation: "Schedule oral diuretics in the morning to prevent nocturia and nighttime falls, and instruct clients to rise slowly from bed to prevent orthostatic dizziness.",
      source: "Slide 4",
    },
  ],
  core_definitions: [
    { term: "Ototoxicity", definition: "Damage to the inner ear causing ringing (tinnitus) or hearing loss; triggered by rapid IV furosemide (> 20 mg/min) or concurrent aminoglycosides.", source: "Slide 3" },
    { term: "Orthostatic Hypotension", definition: "A drop in systolic BP ≥ 20 mmHg upon standing due to intravascular volume depletion; increases fall risk.", source: "Slide 3" },
    { term: "Aldosterone Antagonist", definition: "A drug (spironolactone) that blocks aldosterone in the collecting duct, causing sodium/water excretion while sparing potassium.", source: "Slide 6" },
    { term: "Oliguria", definition: "Urine output below 30 mL/hr in an adult, indicating impaired renal perfusion or dehydration.", source: "Slide 8" },
  ],
  medications: [
    {
      name: "Furosemide (Lasix)",
      drug_class: "Loop Diuretic",
      action: "Blocks Na⁺ and Cl⁻ reabsorption in the ascending loop of Henle for rapid, potent diuresis (IV onset 5 min).",
      indications: "Acute pulmonary edema, heart failure fluid overload, hypertension, renal edema.",
      adverse_effects: "Hypokalemia, ototoxicity (tinnitus/hearing loss), dehydration, orthostatic hypotension, hyperuricemia, hyperglycemia.",
      nursing_considerations: "Check K⁺, BP, and urine output before giving; hold if K⁺ < 3.5 or SBP < 90. Push IV no faster than 20 mg/min. Monitor daily weights and digoxin levels.",
      client_teaching: "Take in the morning, change positions slowly, eat K⁺-rich foods (bananas, spinach, oranges, baked potatoes), report ≥ 2 lb gain in 24 hr (or ≥ 5 lb/week) or ringing in ears.",
      source: "Slide 2",
    },
    {
      name: "Hydrochlorothiazide (HCTZ)",
      drug_class: "Thiazide Diuretic",
      action: "Blocks Na⁺/Cl⁻ reabsorption in the early distal convoluted tubule.",
      indications: "First-line mild-to-moderate hypertension and mild heart failure edema.",
      adverse_effects: "Hypokalemia, hyperglycemia, hyperuricemia, hypercalcemia, photosensitivity.",
      nursing_considerations: "Check CrCl (ineffective if < 30 mL/min), monitor K⁺, blood glucose in diabetics, and BP.",
      client_teaching: "Take in the morning, wear sunscreen/protective clothing outdoors, eat potassium-rich foods, rise slowly.",
      source: "Slide 5",
    },
    {
      name: "Spironolactone (Aldactone)",
      drug_class: "Potassium-Sparing Diuretic",
      action: "Antagonizes aldosterone in the collecting duct to excrete Na⁺/water while retaining potassium.",
      indications: "Heart failure (reduces mortality), hypertension, ascites, prevention of diuretic-induced hypokalemia.",
      adverse_effects: "Hyperkalemia (peaked T waves, widened QRS, fatal arrhythmias), gynecomastia, menstrual irregularities, drowsiness.",
      nursing_considerations: "Check K⁺ and renal function; notify HCP if K⁺ > 5.0 mEq/L. Watch closely if paired with ACE inhibitors (lisinopril) or ARBs (losartan).",
      client_teaching: "AVOID salt substitutes (potassium chloride) and excess high-K⁺ foods; report muscle weakness or palpitations immediately.",
      source: "Slide 6",
    },
  ],
  labs_values: [
    { test: "Serum Potassium (K⁺)", value: "3.5 – 5.0 mEq/L", significance: "< 3.5 (loop/thiazide) risks lethal arrhythmias & digoxin toxicity; > 5.0 (spironolactone) causes peaked T waves.", source: "Slide 8" },
    { test: "Serum Sodium (Na⁺)", value: "135 – 145 mEq/L", significance: "Can drop with aggressive diuresis, causing confusion or seizures.", source: "Slide 8" },
    { test: "Serum Creatinine", value: "0.6 – 1.2 mg/dL", significance: "Rising values signal poor renal perfusion or acute kidney injury from over-diuresis.", source: "Slide 8" },
    { test: "Digoxin (Therapeutic)", value: "0.5 – 2.0 ng/mL", significance: "Hypokalemia precipitates digoxin toxicity even within therapeutic serum levels.", source: "Slide 8" },
    { test: "Adult Urine Output", value: "≥ 30 mL/hr", significance: "Below 30 mL/hr indicates oliguria/hypovolemia — hold diuretic and notify HCP.", source: "Slide 8" },
  ],
  priorities_safety: [
    { point: "REPORT IMMEDIATELY: K⁺ < 3.0 or > 5.5 mEq/L, peaked T waves, U waves, or new ventricular dysrhythmias.", source: "Slide 8" },
    { point: "ABCs FIRST: Acute pulmonary edema (pink frothy sputum, SpO₂ < 90%, crackles) → sit client upright (High Fowler's) and apply O₂ before calling HCP.", source: "Slide 9" },
    { point: "HOLD FUROSEMIDE & CALL HCP if SBP < 90 mmHg, K⁺ < 3.5 mEq/L, or urine output < 30 mL/hr.", source: "Slide 4" },
    { point: "NEVER PUSH IV LASIX FAST (> 20 mg/min) — hearing loss can be permanent.", source: "Slide 3" },
  ],
  nclex_focus: [
    {
      focus: "The 'Call the Provider' Trap in Acute Pulmonary Edema",
      why: "Students jump straight to 'Notify the HCP' when they see pink frothy sputum and SpO₂ 88%. Remember ABCs: elevate HOB (High Fowler's) and apply O₂ FIRST — never leave a hypoxic client to make a phone call.",
      source: "Slide 9",
    },
    {
      focus: "Further Teaching Required (Negative Stem) on Diuretics",
      why: "Faculty love pairing 3 accurate statements (morning dose, daily weights, rise slowly) with 1 subtle trap (salt substitutes on spironolactone, or ignoring tinnitus on furosemide).",
      source: "Slide 4, Slide 7",
    },
    {
      focus: "Expected vs. Hold Parameters Before Giving Furosemide",
      why: "2+ pitting edema is the REASON furosemide is ordered (expected), whereas K⁺ 2.9 mEq/L, SBP 86, or UOP 20 mL/hr are reasons to HOLD and notify.",
      source: "Slide 2, Slide 4",
    },
  ],
  memory_tips: [
    "LOOPs LOSE K⁺ (Furosemide flushes Potassium out — think 'Loop = Lose').",
    "SPIRonolactone SPARES Potassium — skip the Salt Substitutes (3 S's)!",
    "High K⁺ = Peaked T waves (pushed UP); Low K⁺ = Flattened T + U waves (pulled DOWN).",
    "Daily Weight Rule: '2 in a day, 5 in a week — call the provider, don't wait to speak!'",
  ],
  topics: [
    { name: "Loop Diuretics (Furosemide)", summary: "Mechanism, hypokalemia, ototoxicity, IV push rate, and heart failure daily-weight teaching.", sources: "Slide 2–4" },
    { name: "Thiazide Diuretics (HCTZ)", summary: "Distal tubule action, renal function requirement (CrCl ≥ 30), hypercalcemia, and sun safety.", sources: "Slide 5" },
    { name: "Potassium-Sparing (Spironolactone)", summary: "Aldosterone antagonism, hyperkalemia red flags, ACE/ARB interactions, and avoiding salt substitutes.", sources: "Slide 6–7" },
    { name: "Labs, Delegation & Emergency Priorities", summary: "Critical K⁺/Cr/Digoxin ranges, RN vs LPN vs AP scope, and ABCs in acute pulmonary edema.", sources: "Slide 8–9" },
  ],
};

export const SAMPLE_QUESTIONS: GenQuestion[] = [
  // 1. Expected vs. Hold parameter trap
  {
    type: "mc",
    stem: "A nurse is preparing to administer furosemide 40 mg IV push to a 72-year-old client admitted with acute decompensated heart failure. Which finding requires the nurse to hold the medication and notify the health care provider first?",
    options: [
      {
        text: "Bilateral 2+ pitting edema in the lower extremities",
        correct: false,
        rationale: "Expected. Peripheral edema reflects fluid volume overload, which is the therapeutic indication for furosemide rather than a reason to hold it (Slide 2).",
      },
      {
        text: "Serum potassium level of 2.9 mEq/L",
        correct: true,
        rationale: "Follow up. Furosemide is a potassium-wasting loop diuretic; giving it when K⁺ is already critically low (< 3.5 mEq/L) risks lethal ventricular dysrhythmias and digoxin toxicity (Slide 3, Slide 4).",
      },
      {
        text: "Blood pressure of 116/72 mmHg with mild crackles at bases",
        correct: false,
        rationale: "Expected. A systolic BP ≥ 90 mmHg is safe for diuretic administration, and mild bibasilar crackles reflect fluid overload that furosemide treats (Slide 2, Slide 4).",
      },
      {
        text: "Urine output of 45 mL over the past hour",
        correct: false,
        rationale: "Expected. Urine output ≥ 30 mL/hr confirms adequate renal perfusion; oliguria (< 30 mL/hr) is the hold threshold (Slide 4, Slide 8).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Verify serum K⁺, blood pressure, and urine output before giving a loop diuretic — never hold for expected fluid-overload cues.",
    tip: "Separate the REASON the drug was ordered (edema, mild crackles) from the HOLD parameters that signal danger (K⁺ < 3.5, SBP < 90, UOP < 30 mL/hr).",
    source: "Slide 4",
    client_need: "Pharmacological and Parenteral Therapies",
    cjmm_step: "recognize_cues",
    level: "application",
  },
  // 2. "Call the Provider" Trap + ABCs Priority
  {
    type: "mc",
    stem: "A 68-year-old client with heart failure receiving oral diuretics suddenly becomes anxious, coughs up pink frothy sputum, and has an SpO₂ of 87% with coarse crackles throughout both lung fields. Which action should the nurse take first?",
    options: [
      {
        text: "Notify the health care provider immediately to request IV furosemide",
        correct: false,
        rationale: "Incorrect. Calling the HCP is necessary soon, but under ABCs and the 'don't call before acting' rule, you must first position and oxygenate a hypoxic client (Slide 9).",
      },
      {
        text: "Elevate the head of the bed to High Fowler's and apply supplemental oxygen",
        correct: true,
        rationale: "Correct. Pink frothy sputum and SpO₂ < 90% indicate acute pulmonary edema. Applying ABCs (Airway/Breathing), High Fowler's position and O₂ are immediate independent nursing actions that stabilize oxygenation before calling the HCP (Slide 9).",
      },
      {
        text: "Check the client's morning serum potassium and creatinine levels in the chart",
        correct: false,
        rationale: "Incorrect. Checking labs is important before giving IV furosemide, but delaying oxygen and positioning in an acute breathing crisis violates ABCs (Slide 4, Slide 9).",
      },
      {
        text: "Obtain a standing weight to quantify the degree of fluid volume overload",
        correct: false,
        rationale: "Incorrect. Standing an acutely hypoxic, unstable client increases oxygen demand and fall risk; daily weights are for stable trend monitoring (Slide 4, Slide 9).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "In acute pulmonary edema, independent ABC nursing interventions (High Fowler's + O₂) come before calling the provider or checking labs.",
    tip: "Classic 'Call the Provider' trap: if there is an immediate bedside nursing action that protects Airway or Breathing, do it BEFORE picking up the phone.",
    source: "Slide 9",
    client_need: "Physiological Adaptation",
    cjmm_step: "take_action",
    level: "analysis",
  },
  // 3. "Further Teaching Required" (Negative Stem) Trap
  {
    type: "mc",
    stem: "A nurse is reinforcing discharge teaching for a client prescribed spironolactone 25 mg PO daily for chronic heart failure. Which statement by the client indicates a need for further teaching?",
    options: [
      {
        text: "I will weigh myself every morning before breakfast using the same scale.",
        correct: false,
        rationale: "Incorrect (safe statement). Consistent daily morning weights are the gold standard for detecting early heart failure fluid retention (Slide 4).",
      },
      {
        text: "I switched from table salt to a low-sodium salt substitute on all my meals.",
        correct: true,
        rationale: "Correct (needs further teaching). Most salt substitutes contain potassium chloride; combining them with potassium-sparing spironolactone risks severe, lethal hyperkalemia (Slide 6, Slide 7).",
      },
      {
        text: "I will let my provider know right away if I notice new muscle weakness or palpitations.",
        correct: false,
        rationale: "Incorrect (safe statement). Muscle weakness and palpitations are warning signs of hyperkalemia and dysrhythmias that warrant prompt reporting (Slide 6, Slide 7).",
      },
      {
        text: "I will rise slowly from my bed in the morning so I do not feel lightheaded.",
        correct: false,
        rationale: "Incorrect (safe statement). Changing positions slowly helps prevent orthostatic dizziness and falls during diuretic therapy (Slide 3, Slide 4).",
      },
    ],
    topic: "Potassium-Sparing (Spironolactone)",
    concept: "Clients taking spironolactone must strictly avoid potassium-based salt substitutes to prevent life-threatening hyperkalemia.",
    tip: "On 'need for further teaching' stems, hunt for the ONE unsafe or false habit hiding among 3 safe statements — 'salt substitute + spironolactone' is a classic trap.",
    source: "Slide 7",
    client_need: "Safety and Infection Control",
    cjmm_step: "evaluate_outcomes",
    level: "application",
  },
  // 4. Evolving Clinical Trend Stem (0800 vs 1000)
  {
    type: "mc",
    stem: "A client admitted with fluid volume overload received furosemide 40 mg IV at 0800. At 0800, BP was 128/78 mmHg and urine output was 55 mL/hr. At 1000, BP is 86/54 mmHg, mucous membranes are dry, and urine output over the past hour is 18 mL. Which action should the nurse take first?",
    options: [
      {
        text: "Administer the next scheduled furosemide dose early to stimulate urine output",
        correct: false,
        rationale: "Incorrect. Giving more loop diuretic to a hypotensive, oliguric client worsens hypovolemia and risks acute kidney injury (Slide 3, Slide 4).",
      },
      {
        text: "Hold further diuretic doses and notify the health care provider of the trend",
        correct: true,
        rationale: "Correct. The 2-hour trend shows volume depletion with SBP < 90 mmHg and oliguria (< 30 mL/hr) — both are explicit hold parameters requiring immediate HCP notification (Slide 4, Slide 8).",
      },
      {
        text: "Encourage the client to stand and ambulate to improve renal blood flow",
        correct: false,
        rationale: "Incorrect. With SBP 86/54 mmHg and dehydration, standing places the client at severe risk for orthostatic syncope and falls (Slide 3).",
      },
      {
        text: "Document the findings as an expected diuretic response and recheck at 1200",
        correct: false,
        rationale: "Incorrect. Oliguria (< 30 mL/hr) paired with hypotension (SBP < 90 mmHg) is an unexpected sign of hypoperfusion, never an expected therapeutic response (Slide 4, Slide 8).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Recognize deteriorating fluid-status trends (falling BP + UOP dropping below 30 mL/hr) as over-diuresis requiring holding the drug and notifying the HCP.",
    tip: "When a stem gives two timepoints, compare the TREND — BP dropping under 90 and UOP falling under 30 mL/hr means the kidneys are losing perfusion.",
    source: "Slide 4",
    client_need: "Reduction of Risk Potential",
    cjmm_step: "analyze_cues",
    level: "analysis",
  },
  // 5. SATA: Furosemide discharge teaching
  {
    type: "sata",
    stem: "A nurse is providing discharge teaching to a client newly prescribed oral furosemide for heart failure. Which statements by the client indicate understanding of the teaching? Select all that apply.",
    options: [
      {
        text: "I will take my dose right after breakfast each morning.",
        correct: true,
        rationale: "Correct. Morning dosing prevents nocturia and reduces nighttime fall risk (Slide 4).",
      },
      {
        text: "I will weigh myself every morning and call if I gain 2 pounds overnight.",
        correct: true,
        rationale: "Correct. A weight gain of ≥ 2 lb in 24 hours or ≥ 5 lb in a week signals worsening fluid retention requiring prompt provider follow-up (Slide 4).",
      },
      {
        text: "I will stand up slowly from bed so I do not get dizzy and fall.",
        correct: true,
        rationale: "Correct. Furosemide can cause orthostatic hypotension from volume depletion, so slow position changes protect safety (Slide 3, Slide 4).",
      },
      {
        text: "I will include baked potatoes, spinach, and bananas in my meals.",
        correct: true,
        rationale: "Correct. Loop diuretics deplete potassium, so dietary potassium-rich foods help maintain normal K⁺ levels (Slide 4).",
      },
      {
        text: "I should expect mild ringing in my ears as a harmless side effect.",
        correct: false,
        rationale: "Incorrect. Tinnitus is an early warning sign of ototoxicity and must be reported immediately, never dismissed as harmless (Slide 3).",
      },
      {
        text: "I will skip my morning pill on days when I have long errands to run.",
        correct: false,
        rationale: "Incorrect. Skipping prescribed heart failure diuretics leads to rapid fluid re-accumulation and pulmonary edema (Slide 2, Slide 4).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Safe home self-management on loop diuretics centers on morning timing, daily weights, fall safety, and potassium replacement.",
    tip: "Evaluate every SATA option as an independent True/False — watch for dangerous adverse effects (tinnitus) disguised as 'expected'.",
    source: "Slide 4",
    client_need: "Pharmacological and Parenteral Therapies",
    cjmm_step: "evaluate_outcomes",
    level: "application",
  },
  // 6. Digoxin + Furosemide interaction (Analyze Cues)
  {
    type: "mc",
    stem: "A client receiving both furosemide and digoxin reports new nausea, blurred vision with yellow-green halos around lights, and a radial pulse of 52/min. Serum digoxin is 1.6 ng/mL. Which electrolyte imbalance most likely precipitated these findings?",
    options: [
      {
        text: "Hypercalcemia from enhanced distal tubule reabsorption",
        correct: false,
        rationale: "Incorrect. Hypercalcemia is associated with thiazide diuretics (HCTZ), not furosemide, and hypokalemia is the classic loop-induced trigger for digoxin toxicity (Slide 5, Slide 8).",
      },
      {
        text: "Hyperkalemia from decreased renal potassium excretion",
        correct: false,
        rationale: "Incorrect. Loop diuretics waste potassium rather than retain it; hyperkalemia is associated with spironolactone (Slide 3, Slide 6).",
      },
      {
        text: "Hypokalemia from loop diuretic potassium wasting",
        correct: true,
        rationale: "Correct. Furosemide depletes potassium, and hypokalemia precipitates digoxin toxicity (nausea, yellow-green halos, bradycardia) even when the serum digoxin level is within the normal 0.5–2.0 ng/mL range (Slide 3, Slide 8).",
      },
      {
        text: "Hypernatremia from excessive free-water excretion",
        correct: false,
        rationale: "Incorrect. Furosemide promotes sodium excretion (risking hyponatremia) rather than hypernatremia, and potassium is the electrolyte tied to digoxin toxicity (Slide 3, Slide 8).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "Loop diuretic-induced hypokalemia triggers digoxin toxicity even when serum digoxin levels appear therapeutic.",
    tip: "Don't let a 'normal' digoxin level (1.6 ng/mL) fool you — low K⁺ from Lasix still causes classic digoxin toxicity (halos, nausea, bradycardia).",
    source: "Slide 8",
    client_need: "Physiological Adaptation",
    cjmm_step: "analyze_cues",
    level: "analysis",
  },
  // 7. "Which Client First?" (4-client prioritization)
  {
    type: "mc",
    stem: "A registered nurse on a telemetry unit is caring for four clients receiving diuretic therapy. Which client should the nurse assess first?",
    options: [
      {
        text: "A client on spironolactone and lisinopril whose telemetry strip shows new tall, peaked T waves",
        correct: true,
        rationale: "Correct. Using ABCs (Circulation) and acute/unstable over stable, tall peaked T waves with concurrent spironolactone + ACE inhibitor signal life-threatening hyperkalemia and impending lethal dysrhythmia (Slide 6, Slide 7).",
      },
      {
        text: "A client on hydrochlorothiazide who asks which sunscreen to buy before a weekend trip",
        correct: false,
        rationale: "Incorrect. Photosensitivity teaching is appropriate for HCTZ, but health promotion is lower priority than an acute cardiac conduction emergency (Slide 5).",
      },
      {
        text: "A client on spironolactone who reports mild breast tenderness and afternoon drowsiness",
        correct: false,
        rationale: "Incorrect. Gynecomastia and mild drowsiness are expected chronic side effects of spironolactone and do not threaten ABCs (Slide 6).",
      },
      {
        text: "A client scheduled for morning oral furosemide whose serum potassium is 4.0 mEq/L",
        correct: false,
        rationale: "Incorrect. A potassium of 4.0 mEq/L is solidly within the normal 3.5–5.0 mEq/L range, making this client stable for routine care (Slide 8).",
      },
    ],
    topic: "Potassium-Sparing (Spironolactone)",
    concept: "Prioritize acute, unstable cardiac/electrolyte emergencies (peaked T waves from hyperkalemia) over expected side effects and routine care.",
    tip: "On 'Which client first?' stems, scan for ABC threats + NEW/SUDDEN unstable cues — peaked T waves on spironolactone + lisinopril means impending cardiac arrest.",
    source: "Slide 7",
    client_need: "Management of Care",
    cjmm_step: "prioritize_hypotheses",
    level: "analysis",
  },
  // 8. Delegation SATA (RN vs AP boundary)
  {
    type: "sata",
    stem: "A registered nurse is working with assistive personnel (AP) on a medical-surgical unit. Which tasks for stable clients receiving diuretic therapy can the nurse safely delegate to the AP? Select all that apply.",
    options: [
      {
        text: "Obtain a daily standing weight before breakfast",
        correct: true,
        rationale: "Correct. Measuring daily weights on stable clients is a routine, non-invasive data-collection task within AP scope (Slide 9).",
      },
      {
        text: "Measure and record hourly urine output from an indwelling catheter bag",
        correct: true,
        rationale: "Correct. Measuring and recording I&O on stable clients is appropriate for AP, who report numbers to the RN for clinical interpretation (Slide 9).",
      },
      {
        text: "Assist a stable client who took morning furosemide to the bedside commode",
        correct: true,
        rationale: "Correct. Toileting and ambulation assistance for stable clients are standard ADL tasks for AP (Slide 9).",
      },
      {
        text: "Auscultate lung fields for crackles 30 minutes after IV furosemide",
        correct: false,
        rationale: "Incorrect. Evaluating respiratory response to a medication is a nursing assessment/evaluation that cannot be delegated to AP (Slide 9).",
      },
      {
        text: "Teach a client how to check food labels for hidden potassium chloride",
        correct: false,
        rationale: "Incorrect. Client teaching requires nursing judgment and must remain with the RN (Slide 9).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "The RN retains assessment, teaching, evaluation, and unstable clients; AP perform routine ADLs, weights, and I&O on stable clients.",
    tip: "Apply the 'EAT' rule: never delegate Evaluation, Assessment, or Teaching to assistive personnel.",
    source: "Slide 9",
    client_need: "Management of Care",
    cjmm_step: "take_action",
    level: "application",
  },
  // 9. HCTZ Renal Cutoff with realistic distractors
  {
    type: "mc",
    stem: "A nurse reviews the morning chart of a client with hypertension prescribed hydrochlorothiazide (HCTZ) 25 mg PO daily. Which finding requires immediate follow-up with the health care provider?",
    options: [
      {
        text: "Creatinine clearance of 22 mL/min and serum creatinine of 2.6 mg/dL",
        correct: true,
        rationale: "Follow up. Thiazide diuretics require adequate renal function and become ineffective when CrCl drops below 30 mL/min; elevated creatinine also signals worsening renal injury (Slide 5, Slide 8).",
      },
      {
        text: "Serum sodium of 138 mEq/L and serum potassium of 3.9 mEq/L",
        correct: false,
        rationale: "Expected. Both sodium (135–145 mEq/L) and potassium (3.5–5.0 mEq/L) are within normal reference ranges (Slide 8).",
      },
      {
        text: "Client reports wearing a wide-brimmed hat and SPF 50 sunscreen outdoors",
        correct: false,
        rationale: "Expected. Sun protection demonstrates safe adherence to photosensitivity precautions for HCTZ (Slide 5).",
      },
      {
        text: "Blood pressure decreased from 148/92 mmHg last visit to 128/78 mmHg today",
        correct: false,
        rationale: "Expected. A blood pressure drop into the normotensive range indicates the thiazide is achieving its therapeutic goal (Slide 5).",
      },
    ],
    topic: "Thiazide Diuretics (HCTZ)",
    concept: "Thiazide diuretics lose effectiveness in moderate-to-severe renal impairment (CrCl < 30 mL/min).",
    tip: "Memorize the exact renal cutoff for HCTZ: once CrCl falls under 30 mL/min, thiazides stop working and need provider follow-up.",
    source: "Slide 5",
    client_need: "Reduction of Risk Potential",
    cjmm_step: "recognize_cues",
    level: "application",
  },
  // 10. Safe Administration Rate / Ototoxicity Trap
  {
    type: "mc",
    stem: "A nurse is preparing to administer furosemide 60 mg IV push to a client with acute heart failure who is also receiving an IV aminoglycoside antibiotic. Which nursing action best prevents a serious adverse effect?",
    options: [
      {
        text: "Administer the 60 mg IV push slowly over at least 3 minutes",
        correct: true,
        rationale: "Correct. Furosemide must be pushed no faster than 20 mg/min (60 mg ÷ 20 mg/min = at least 3 minutes) to prevent ototoxicity, a risk further heightened by concurrent aminoglycosides (Slide 3, Slide 4).",
      },
      {
        text: "Administer the 60 mg IV push rapidly over 30 seconds for faster diuresis",
        correct: false,
        rationale: "Incorrect. Pushing IV furosemide faster than 20 mg/min sharply increases the risk of tinnitus and permanent hearing loss (Slide 3, Slide 4).",
      },
      {
        text: "Give the dose right before bedtime so the client rests during peak diuresis",
        correct: false,
        rationale: "Incorrect. Bedtime administration causes nocturia and fall risk, and timing does not prevent IV-rate ototoxicity (Slide 3, Slide 4).",
      },
      {
        text: "Mix the furosemide with potassium chloride in the same syringe before pushing",
        correct: false,
        rationale: "Incorrect. Potassium chloride is NEVER given IV push, and preventing ototoxicity requires controlling the furosemide infusion rate (≤ 20 mg/min) (Slide 3, Slide 4).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Push IV furosemide no faster than 20 mg/min — especially with concurrent aminoglycosides — to prevent ototoxicity.",
    tip: "Quick bedside math: divide the furosemide IV dose by 20 mg/min to find the minimum safe push time (60 mg → at least 3 minutes).",
    source: "Slide 3",
    client_need: "Pharmacological and Parenteral Therapies",
    cjmm_step: "take_action",
    level: "application",
  },
];

export const SAMPLE_CARDS: GenCard[] = [
  { front: "What is the maximum safe IV push rate for furosemide (Lasix), and what happens if you push it faster?", back: "No faster than 20 mg/min. Rapid IV push causes ototoxicity (tinnitus or hearing loss).", topic: "Loop Diuretics (Furosemide)", source: "Slide 3" },
  { front: "What are the 3 hold parameters for furosemide?", back: "Hold & notify HCP if K⁺ < 3.5 mEq/L, SBP < 90 mmHg, or urine output < 30 mL/hr.", topic: "Loop Diuretics (Furosemide)", source: "Slide 4" },
  { front: "What daily weight gain must a heart failure client on diuretics report immediately?", back: "≥ 2 lb in 24 hours OR ≥ 5 lb in 1 week (signals worsening fluid retention).", topic: "Loop Diuretics (Furosemide)", source: "Slide 4" },
  { front: "Why does hypokalemia matter so much for a client taking both furosemide and digoxin?", back: "Low K⁺ dramatically increases the risk of digoxin toxicity (yellow-green halos, nausea, bradycardia), even with normal digoxin levels.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 8" },
  { front: "At what creatinine clearance (CrCl) does hydrochlorothiazide (HCTZ) become ineffective?", back: "CrCl < 30 mL/min — thiazides require adequate renal function to work.", topic: "Thiazide Diuretics (HCTZ)", source: "Slide 5" },
  { front: "Name two unique adverse effects of thiazide diuretics (HCTZ) besides hypokalemia.", back: "Hypercalcemia and photosensitivity (teach client to wear sunscreen).", topic: "Thiazide Diuretics (HCTZ)", source: "Slide 5" },
  { front: "Why must clients on spironolactone avoid salt substitutes?", back: "Salt substitutes contain potassium chloride, causing dangerous hyperkalemia when combined with potassium-sparing spironolactone.", topic: "Potassium-Sparing (Spironolactone)", source: "Slide 7" },
  { front: "Which two antihypertensive classes dangerously increase hyperkalemia risk with spironolactone?", back: "ACE inhibitors (e.g., lisinopril) and ARBs (e.g., losartan).", topic: "Potassium-Sparing (Spironolactone)", source: "Slide 7" },
  { front: "Compare ECG changes: Hypokalemia vs. Hyperkalemia.", back: "Hypokalemia: flattened T waves & U waves. Hyperkalemia: tall peaked T waves & widened QRS.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 3" },
  { front: "Normal Serum Potassium (K⁺) and critical values?", back: "Normal: 3.5 – 5.0 mEq/L. Critical: < 3.0 or > 5.5 mEq/L.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 8" },
  { front: "Which diuretic tasks can the RN delegate to Assistive Personnel (AP)?", back: "Daily weights, routine I&O, routine vitals on stable clients, and bedside commode assistance. Never delegate assessment, IV push, or teaching.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 9" },
  { front: "Priority nursing actions for acute pulmonary edema (pink frothy sputum, SpO₂ < 90%)?", back: "ABCs first: elevate HOB (High Fowler's), apply oxygen, then notify HCP / prepare IV diuretic.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 9" },
];

/** Builds a nursing-structured preview lecture for any uploaded file while AI is unplugged. */
export function buildPreviewPack(title: string, course: string, fileNames: string[]) {
  const cleanTitle = title || fileNames[0]?.replace(/\.\w+$/, "") || "Nursing Lecture Preview";
  const fileList = fileNames.map((f, i) => `- File ${i + 1}: ${f}`).join("\n");
  const notes = `# ${cleanTitle}

## [Slide 1]
Preview Mode — AI Engine Not Connected Yet
Your uploaded files are safely saved in Nursely (${course || "Nursing"}):
${fileList}

Once you plug in your Gemini or Claude API key, Nursely will extract every slide, table, diagram, and handwritten note from these exact files. In the meantime, we loaded our full Cardiac Pharmacology NCLEX preview bank below so you can test every feature end-to-end!

${SAMPLE_LECTURE_NOTES.replace(/^# .+\n\n/, "")}`;

  return {
    title: cleanTitle,
    notes,
    guide: {
      ...SAMPLE_GUIDE,
      overview: `[Preview Mode — AI unplugged] Your files (${fileNames.join(", ")}) were stored in ${course || "Nursing"}. Below is a full clinical cram sheet showing the exact NCLEX structure Nursely generates once your AI key is added: ${SAMPLE_GUIDE.overview}`,
    } as Guide,
    questions: SAMPLE_QUESTIONS,
    cards: SAMPLE_CARDS,
  };
}

/** Smart preview tutor response when AI is not connected yet. */
export function buildPreviewTutorReply(userPrompt: string, lectureTitle: string): string {
  const q = userPrompt.toLowerCase();
  if (q.includes("quiz")) {
    return `Let's do a quick NCLEX-style check from **${lectureTitle}** (Slide 4)!\n\n**Question:** A client taking furosemide 40 mg PO daily has a morning potassium of **3.1 mEq/L** and BP of **124/76 mmHg**. What is the nurse's **priority** action?\n\n- **A.** Administer the furosemide with a banana\n- **B.** Hold the furosemide and notify the health care provider\n- **C.** Recheck the blood pressure in 30 minutes\n- **D.** Encourage 2 L of oral fluids\n\nReply with your letter choice (and why!) — *Preview Mode: connect your AI key later for live answers from your uploaded slides.*`;
  }
  if (q.includes("drug") || q.includes("med") || q.includes("table") || q.includes("compare")) {
    return `Here's a quick nursing comparison table straight from your notes (Slide 2–7):\n\n| Drug | Class | Potassium Effect | Top Nursing Red Flag |\n|---|---|---|---|\n| **Furosemide** | Loop | Wastes K⁺ (Hypo) | Ototoxicity if IV > 20 mg/min (Slide 3) |\n| **HCTZ** | Thiazide | Wastes K⁺ (Hypo) | Ineffective if CrCl < 30 mL/min (Slide 5) |\n| **Spironolactone** | K⁺-Sparing | Retains K⁺ (Hyper) | Avoid salt substitutes & watch ACEi/ARBs (Slide 7) |\n\n*Preview Mode — once AI is connected, Ask My Notes will answer directly from every slide you upload.*`;
  }
  if (q.includes("exam") || q.includes("test") || q.includes("likely")) {
    return `Based on how nursing faculty test **${lectureTitle}**, expect these high-yield angles:\n\n1. **Hold parameters before giving meds** — especially K⁺ < 3.5 mEq/L, SBP < 90, or urine output < 30 mL/hr (Slide 4).\n2. **SATA on discharge teaching** — morning dosing, daily weights (≥ 2 lb/24 hr or ≥ 5 lb/wk), and slow position changes (Slide 4).\n3. **The Salt Substitute Trap** — spironolactone + potassium salt substitutes = hyperkalemia & peaked T waves (Slide 7).\n4. **Delegation** — AP takes daily weights & I&O; RN keeps assessment, IV push, and teaching (Slide 9).\n\n*Preview Mode — connect your AI key last to ground answers in any lecture you upload!*`;
  }
  return `Great question! Here's the clinical connection from your notes on **${lectureTitle}**:\n\n- **Patho → Finding → Action:** Diuretics shift fluid and potassium rapidly, so always check **K⁺ (3.5–5.0 mEq/L)**, blood pressure, and urine output (**≥ 30 mL/hr**) before giving the dose (Slide 4, Slide 8).\n- **Exam Tip:** On priority questions, always apply **ABCs first** (acute pulmonary edema with pink frothy sputum & SpO₂ < 90% beats calling the provider or routine teaching every time — Slide 9).\n\n*(Preview Mode is active while AI is unplugged — plug in your API key at the end for live slide-specific tutoring!)*`;
}
