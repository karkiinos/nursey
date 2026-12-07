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
- Mechanism: Inhibits sodium and chloride reabsorption in the ascending loop of Henle -> potent diuresis
- Indications: Acute pulmonary edema, heart failure (HF) fluid overload, hypertension, renal edema
- Onset: IV 5 min (peak 30 min); PO 30–60 min

## [Slide 3]
Furosemide — Adverse Effects & Red Flags
- **Hypokalemia (K+ < 3.5 mEq/L):** muscle cramps, weakness, flattened T waves, U waves, ventricular dysrhythmias; dramatically increases digoxin toxicity risk
- **Ototoxicity:** tinnitus or temporary/permanent hearing loss — occurs especially with rapid IV push (> 20 mg/min) or concurrent aminoglycosides
- **Dehydration & Orthostatic Hypotension:** dry mucous membranes, poor skin turgor, dizziness on standing, SBP drop >= 20 mmHg
- Hyperuricemia (gout flare), hyperglycemia, hyponatremia

## [Slide 4]
Furosemide — Nursing Considerations & Client Teaching
- Check baseline & daily **K+, Mg2+, Na+, BUN, Creatinine**, BP, and daily weights (same time, same scale, same clothes)
- **Hold & notify HCP** if K+ < 3.5 mEq/L, SBP < 90 mmHg, or oliguria (< 30 mL/hr)
- Administer IV slowly (no faster than 20 mg/min) to prevent ototoxicity
- Teach client: take in the **morning** (avoid nocturia), rise slowly to prevent falls, eat potassium-rich foods (bananas, spinach, oranges, baked potatoes), report weight gain of **>= 2 lb in 24 hr or >= 5 lb in 1 week**

## [Slide 5]
Thiazide Diuretics — Hydrochlorothiazide (HCTZ)
- Mechanism: Blocks Na+/Cl- reabsorption in the early distal convoluted tubule
- Indications: First-line mild-to-moderate hypertension, mild HF edema
- Requires adequate renal function (ineffective if CrCl < 30 mL/min)
- Adverse effects: **Hypokalemia**, hyperglycemia, hyperuricemia, **hypercalcemia**, photosensitivity (wear sunscreen)

## [Slide 6]
Potassium-Sparing Diuretics — Spironolactone (Aldactone)
- Mechanism: Aldosterone antagonist in the collecting duct -> excretes Na+ and water while **retaining K+**
- Indications: Heart failure (reduces mortality), hypertension, ascites, paired with loop/thiazide diuretics to offset K+ loss
- **Critical Adverse Effect: Hyperkalemia (K+ > 5.0 mEq/L)** — peaked T waves, widened QRS, muscle weakness, paresthesias, fatal dysrhythmias
- Other adverse effects: Gynecomastia, menstrual irregularities, drowsiness

## [Slide 7]
Spironolactone — Client Teaching & Safety
- **AVOID salt substitutes** (contain potassium chloride!) and excessive high-K+ foods
- Use extreme caution with **ACE inhibitors (lisinopril)** or **ARBs (losartan)** — additive hyperkalemia risk
- Monitor serum K+ and renal function closely; notify HCP immediately if K+ > 5.0 mEq/L or new peaked T waves appear on telemetry

## [Slide 8]
Critical Labs & Clinical Thresholds
- Serum Potassium (K+): **3.5 – 5.0 mEq/L** (Critical < 3.0 or > 5.5 mEq/L)
- Serum Sodium (Na+): **135 – 145 mEq/L**
- Serum Creatinine: **0.6 – 1.2 mg/dL** (elevated = worsening renal perfusion / AKI)
- Therapeutic Digoxin level: **0.5 – 2.0 ng/mL** (Hypokalemia triggers digoxin toxicity even at normal digoxin levels: halos around lights, nausea/vomiting, bradycardia)
- Minimum acceptable urine output: **>= 30 mL/hr**

## [Slide 9]
Delegation & Prioritization in Fluid Volume Excess
- **RN keeps:** Initial assessment, IV push furosemide administration, interpreting K+/ECG changes, client discharge teaching, evaluating respiratory status in acute pulmonary edema
- **LPN/LVN:** Administering routine PO diuretics to stable clients, reinforcing previously taught morning dosing
- **Assistive Personnel (AP):** Obtaining daily morning weights, measuring intake & output (I&O), taking routine vital signs on stable clients, assisting to bedside commode
- **Priority rule (ABCs):** Pink frothy sputum, SpO2 < 90%, or sudden crackles = acute pulmonary edema -> elevate HOB (High Fowler's), apply O2, notify HCP immediately
`;

export const SAMPLE_GUIDE: Guide = {
  overview:
    "This lecture covers the three core diuretic classes tested relentlessly in Med-Surg and Pharmacology: loop diuretics (furosemide), thiazide diuretics (hydrochlorothiazide), and potassium-sparing diuretics (spironolactone). Because diuretics rapidly shift fluid volume and potassium, the nurse's primary job is protecting the client from lethal cardiac dysrhythmias, ototoxicity, renal injury, and falls while teaching practical home monitoring like daily weights.",
  key_points: [
    { point: "Furosemide acts on the ascending loop of Henle and causes potent diuresis, putting clients at high risk for hypokalemia (K+ < 3.5 mEq/L) and dehydration.", source: "Slide 2" },
    { point: "Never push IV furosemide faster than 20 mg/min — rapid infusion causes ototoxicity (tinnitus or hearing loss).", source: "Slide 3" },
    { point: "Hypokalemia from loop or thiazide diuretics dramatically increases the risk of digoxin toxicity (yellow-green halos, nausea, bradycardia).", source: "Slide 8" },
    { point: "Clients with heart failure on diuretics must weigh themselves daily at the same time/scale and report a gain of >= 2 lb in 24 hours or >= 5 lb in 1 week.", source: "Slide 4" },
    { point: "Hydrochlorothiazide (HCTZ) requires adequate kidney function (ineffective if CrCl < 30 mL/min) and causes photosensitivity and hypercalcemia.", source: "Slide 5" },
    { point: "Spironolactone is an aldosterone antagonist that retains potassium — clients MUST avoid salt substitutes because they contain potassium chloride.", source: "Slide 7" },
    { point: "Combining spironolactone with ACE inhibitors (lisinopril) or ARBs (losartan) creates dangerous additive hyperkalemia (peaked T waves).", source: "Slide 7" },
    { point: "Minimum acceptable adult urine output is 30 mL/hr; lower output or SBP < 90 mmHg requires holding the diuretic and notifying the HCP.", source: "Slide 4" },
    { point: "Pink frothy sputum and crackles signal acute pulmonary edema — prioritize ABCs: High Fowler's position and oxygen first.", source: "Slide 9" },
  ],
  nursing_concepts: [
    {
      concept: "Electrolyte Surveillance & Cardiac Safety",
      explanation: "Both too little potassium (furosemide/HCTZ -> flattened T waves, U waves) and too much potassium (spironolactone -> peaked T waves, widened QRS) trigger life-threatening dysrhythmias. Always check the latest BMP before administering.",
      source: "Slide 3",
    },
    {
      concept: "Fluid Balance Assessment",
      explanation: "Daily weight is the single most sensitive indicator of fluid gain or loss (1 kg = 1 L of fluid). Pair weights with strict I&O (>= 30 mL/hr), lung auscultation, and orthostatic vitals.",
      source: "Slide 4",
    },
    {
      concept: "Safe Delegation (Five Rights)",
      explanation: "AP can safely collect daily weights, I&O, and routine vitals on stable clients. The RN retains IV push meds, ECG interpretation, unstable respiratory changes, and initial client teaching.",
      source: "Slide 9",
    },
    {
      concept: "Fall Prevention & Timing",
      explanation: "Schedule oral diuretics in the morning (or before 4 PM for a second dose) to prevent nocturia and nighttime falls, and instruct clients to dangle legs before standing.",
      source: "Slide 4",
    },
  ],
  core_definitions: [
    { term: "Ototoxicity", definition: "Damage to the inner ear causing ringing (tinnitus) or hearing loss; triggered by rapid IV furosemide administration.", source: "Slide 3" },
    { term: "Orthostatic Hypotension", definition: "A drop in systolic BP >= 20 mmHg upon standing due to intravascular volume depletion; increases fall risk.", source: "Slide 3" },
    { term: "Aldosterone Antagonist", definition: "A drug (spironolactone) that blocks aldosterone in the collecting duct, causing sodium/water excretion while sparing potassium.", source: "Slide 6" },
    { term: "Oliguria", definition: "Urine output below 30 mL/hr in an adult, indicating impaired renal perfusion or dehydration.", source: "Slide 8" },
  ],
  medications: [
    {
      name: "Furosemide (Lasix)",
      drug_class: "Loop Diuretic",
      action: "Blocks Na+ and Cl- reabsorption in the ascending loop of Henle for rapid, potent diuresis.",
      indications: "Acute pulmonary edema, heart failure fluid overload, hypertension, renal edema.",
      adverse_effects: "Hypokalemia, ototoxicity (tinnitus/hearing loss), dehydration, orthostatic hypotension, hyperuricemia, hyperglycemia.",
      nursing_considerations: "Check K+, BP, and urine output before giving; hold if K+ < 3.5 or SBP < 90. Push IV no faster than 20 mg/min. Monitor daily weights and digoxin levels.",
      client_teaching: "Take in the morning, change positions slowly, eat K+-rich foods (bananas, spinach, potatoes), report >= 2 lb gain in 24 hr or ringing in ears.",
      source: "Slide 2",
    },
    {
      name: "Hydrochlorothiazide (HCTZ)",
      drug_class: "Thiazide Diuretic",
      action: "Blocks Na+/Cl- reabsorption in the early distal convoluted tubule.",
      indications: "First-line mild-to-moderate hypertension and mild heart failure edema.",
      adverse_effects: "Hypokalemia, hyperglycemia, hyperuricemia, hypercalcemia, photosensitivity.",
      nursing_considerations: "Check CrCl (ineffective if < 30 mL/min), monitor K+, blood glucose in diabetics, and BP.",
      client_teaching: "Take in the morning, wear sunscreen/protective clothing outdoors, eat potassium-rich foods, rise slowly.",
      source: "Slide 5",
    },
    {
      name: "Spironolactone (Aldactone)",
      drug_class: "Potassium-Sparing Diuretic",
      action: "Antagonizes aldosterone in the collecting duct to excrete Na+/water while retaining potassium.",
      indications: "Heart failure, hypertension, ascites, prevention of diuretic-induced hypokalemia.",
      adverse_effects: "Hyperkalemia (peaked T waves, fatal arrhythmias), gynecomastia, menstrual irregularities, drowsiness.",
      nursing_considerations: "Check K+ and renal function; notify HCP if K+ > 5.0 mEq/L. Watch closely if paired with ACE inhibitors or ARBs.",
      client_teaching: "AVOID salt substitutes (potassium chloride) and excess high-K+ foods; report muscle weakness or palpitations immediately.",
      source: "Slide 6",
    },
  ],
  labs_values: [
    { test: "Serum Potassium (K+)", value: "3.5 – 5.0 mEq/L", significance: "< 3.5 (loop/thiazide) risks lethal arrhythmias & digoxin toxicity; > 5.0 (spironolactone) causes peaked T waves.", source: "Slide 8" },
    { test: "Serum Sodium (Na+)", value: "135 – 145 mEq/L", significance: "Can drop with aggressive diuresis, causing confusion or seizures.", source: "Slide 8" },
    { test: "Serum Creatinine", value: "0.6 – 1.2 mg/dL", significance: "Rising values signal poor renal perfusion or acute kidney injury from over-diuresis.", source: "Slide 8" },
    { test: "Digoxin (Therapeutic)", value: "0.5 – 2.0 ng/mL", significance: "Hypokalemia precipitates digoxin toxicity even within therapeutic serum levels.", source: "Slide 8" },
    { test: "Adult Urine Output", value: ">= 30 mL/hr", significance: "Below 30 mL/hr indicates oliguria/hypovolemia — hold diuretic and notify HCP.", source: "Slide 8" },
  ],
  priorities_safety: [
    { point: "REPORT IMMEDIATELY: K+ < 3.0 or > 5.5 mEq/L, peaked T waves, U waves, or new ventricular dysrhythmias.", source: "Slide 8" },
    { point: "ABCs FIRST: Acute pulmonary edema (pink frothy sputum, SpO2 < 90%, crackles) -> sit client upright (High Fowler's) and apply O2 before anything else.", source: "Slide 9" },
    { point: "HOLD FUROSEMIDE & CALL HCP if SBP < 90 mmHg, K+ < 3.5 mEq/L, or urine output < 30 mL/hr.", source: "Slide 4" },
    { point: "NEVER PUSH IV LASIX FAST (> 20 mg/min) — hearing loss can be permanent.", source: "Slide 3" },
  ],
  nclex_focus: [
    {
      focus: "SATA on Furosemide Discharge Teaching",
      why: "Faculty love pairing true teaching (morning dose, daily weights, rise slowly, bananas) with traps (take at bedtime, use salt substitutes, call only if you gain 10 lb).",
      source: "Slide 4",
    },
    {
      focus: "Spironolactone + Salt Substitutes / Lisinopril Trap",
      why: "If a stem mentions a client on spironolactone switching to a 'low-sodium salt substitute' or also taking lisinopril, immediately think HYPERKALEMIA!",
      source: "Slide 7",
    },
    {
      focus: "Delegation to Assistive Personnel (AP)",
      why: "Remember: AP CAN take daily weights and measure I&O on stable clients, but CANNOT assess lung sounds, interpret K+ labs, or teach.",
      source: "Slide 9",
    },
  ],
  memory_tips: [
    "LOOPs LOSE K+ (Furosemide flushes Potassium out — think 'Loop = Lose').",
    "SPIRonolactone SPARES Potassium — skip the Salt Substitutes (3 S's)!",
    "Lasix lasts ~6 hours -> give in the morning so your client isn't sprinting to the bathroom at 2 AM.",
    "Daily Weight Rule: '2 in a day, 5 in a week — call the provider, don't wait to speak!'",
  ],
  topics: [
    { name: "Loop Diuretics (Furosemide)", summary: "Mechanism, hypokalemia, ototoxicity, IV push rate, and heart failure daily-weight teaching.", sources: "Slide 2–4" },
    { name: "Thiazide Diuretics (HCTZ)", summary: "Distal tubule action, renal function requirement (CrCl >= 30), hypercalcemia, and sun safety.", sources: "Slide 5" },
    { name: "Potassium-Sparing (Spironolactone)", summary: "Aldosterone antagonism, hyperkalemia red flags, ACE/ARB interactions, and avoiding salt substitutes.", sources: "Slide 6–7" },
    { name: "Labs, Delegation & Emergency Priorities", summary: "Critical K+/Cr/Digoxin ranges, RN vs LPN vs AP scope, and ABCs in acute pulmonary edema.", sources: "Slide 8–9" },
  ],
};

export const SAMPLE_QUESTIONS: GenQuestion[] = [
  {
    type: "mc",
    stem: "A nurse is preparing to administer furosemide 40 mg IV push to a 72-year-old client admitted with acute decompensated heart failure. Which laboratory or assessment finding requires the nurse to hold the medication and notify the health care provider first?",
    options: [
      {
        text: "Serum potassium level of 2.9 mEq/L",
        correct: true,
        rationale: "Correct. Furosemide is a potassium-wasting loop diuretic; administering it when K+ is already critically low (< 3.5 mEq/L) risks fatal ventricular dysrhythmias and digoxin toxicity (Slide 3, Slide 4).",
      },
      {
        text: "Bilateral 2+ pitting edema in the lower extremities",
        correct: false,
        rationale: "Incorrect. Peripheral edema reflects fluid volume overload, which is an expected indication for furosemide rather than a reason to hold it (Slide 2).",
      },
      {
        text: "Blood pressure of 138/84 mmHg",
        correct: false,
        rationale: "Incorrect. This blood pressure is safe for diuretic administration; furosemide is held for hypotension such as SBP < 90 mmHg (Slide 4).",
      },
      {
        text: "Urine output of 45 mL over the past hour",
        correct: false,
        rationale: "Incorrect. Urine output >= 30 mL/hr demonstrates adequate renal perfusion; oliguria (< 30 mL/hr) is the threshold to hold and report (Slide 8).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Always verify serum potassium and hemodynamic stability before administering a loop diuretic.",
    tip: "Distinguish between findings that are the REASON for the drug (edema) versus findings that signal danger if you give it (low K+, low BP, oliguria).",
    source: "Slide 4",
    client_need: "Pharmacological and Parenteral Therapies",
    cjmm_step: "recognize_cues",
    level: "application",
  },
  {
    type: "sata",
    stem: "A nurse is providing discharge teaching to a client newly prescribed oral furosemide for heart failure. Which statements by the client indicate understanding of the teaching? Select all that apply.",
    options: [
      {
        text: "I will take my dose right after breakfast each morning.",
        correct: true,
        rationale: "Correct. Morning dosing prevents nocturia and reduces the risk of nighttime falls (Slide 4).",
      },
      {
        text: "I will weigh myself every morning and call if I gain 2 pounds overnight.",
        correct: true,
        rationale: "Correct. A weight gain of >= 2 lb in 24 hours or >= 5 lb in a week signals worsening fluid retention and requires prompt provider follow-up (Slide 4).",
      },
      {
        text: "I will stand up slowly from bed so I do not get dizzy and fall.",
        correct: true,
        rationale: "Correct. Furosemide can cause orthostatic hypotension from volume depletion, so slow position changes protect safety (Slide 3, Slide 4).",
      },
      {
        text: "I will include baked potatoes, spinach, and bananas in my meals.",
        correct: true,
        rationale: "Correct. Loop diuretics deplete potassium, so dietary potassium-rich foods help maintain normal levels (Slide 4).",
      },
      {
        text: "I should expect mild ringing in my ears as a harmless side effect.",
        correct: false,
        rationale: "Incorrect. Tinnitus is a warning sign of ototoxicity and must be reported immediately, not ignored as harmless (Slide 3).",
      },
      {
        text: "I will stop taking the pill on days I plan to leave the house.",
        correct: false,
        rationale: "Incorrect. Skipping prescribed heart failure diuretics causes rapid fluid re-accumulation and pulmonary edema (Slide 2, Slide 4).",
      },
    ],
    topic: "Loop Diuretics (Furosemide)",
    concept: "Safe home self-management on loop diuretics centers on morning timing, daily weights, fall safety, and potassium replacement.",
    tip: "Evaluate each SATA statement independently as True/False — watch for dangerous side effects disguised as 'expected' (like tinnitus).",
    source: "Slide 4",
    client_need: "Pharmacological and Parenteral Therapies",
    cjmm_step: "evaluate_outcomes",
    level: "application",
  },
  {
    type: "mc",
    stem: "A client prescribed spironolactone 25 mg daily for heart failure tells the clinic nurse, 'I'm so proud of myself — I cut out regular salt and started putting potassium salt substitute on everything!' Which action should the nurse take first?",
    options: [
      {
        text: "Explain that salt substitutes contain potassium and can cause dangerous hyperkalemia with spironolactone",
        correct: true,
        rationale: "Correct. Spironolactone is a potassium-sparing diuretic, and salt substitutes contain potassium chloride, creating an immediate risk of life-threatening hyperkalemia (Slide 7).",
      },
      {
        text: "Praise the client for reducing sodium intake and schedule a follow-up in 6 months",
        correct: false,
        rationale: "Incorrect. Reinforcing use of a potassium salt substitute while on spironolactone places the client at severe risk for lethal cardiac dysrhythmias (Slide 6, Slide 7).",
      },
      {
        text: "Instruct the client to double their intake of orange juice and bananas instead",
        correct: false,
        rationale: "Incorrect. High-potassium foods also worsen hyperkalemia in clients taking spironolactone; potassium supplementation applies to loop/thiazide diuretics, not spironolactone (Slide 7).",
      },
      {
        text: "Tell the client to take spironolactone right before bedtime to reduce dizziness",
        correct: false,
        rationale: "Incorrect. Bedtime dosing causes nocturia and does not address the immediate hyperkalemia safety hazard from potassium salt substitutes (Slide 4, Slide 7).",
      },
    ],
    topic: "Potassium-Sparing (Spironolactone)",
    concept: "Clients taking potassium-sparing diuretics must strictly avoid potassium-based salt substitutes.",
    tip: "Any time you see 'salt substitute' on a nursing exam, immediately scan the med list for spironolactone, ACE inhibitors, or ARBs!",
    source: "Slide 7",
    client_need: "Safety and Infection Control",
    cjmm_step: "take_action",
    level: "application",
  },
  {
    type: "mc",
    stem: "A client receiving both furosemide and digoxin reports new nausea, blurred vision with yellow-green halos around lights, and a radial pulse of 52/min. Which electrolyte imbalance does the nurse suspect contributed most directly to these findings?",
    options: [
      {
        text: "Hypokalemia",
        correct: true,
        rationale: "Correct. Furosemide depletes potassium, and low serum K+ precipitates digoxin toxicity (nausea, visual halos, bradycardia) even when digoxin levels appear normal (Slide 3, Slide 8).",
      },
      {
        text: "Hypercalcemia",
        correct: false,
        rationale: "Incorrect. Hypercalcemia is associated with thiazide diuretics rather than furosemide, and hypokalemia is the classic trigger highlighted for loop-induced digoxin toxicity (Slide 5, Slide 8).",
      },
      {
        text: "Hyperkalemia",
        correct: false,
        rationale: "Incorrect. Loop diuretics waste potassium rather than retain it; hyperkalemia is associated with spironolactone (Slide 3, Slide 6).",
      },
      {
        text: "Hypernatremia",
        correct: false,
        rationale: "Incorrect. Furosemide promotes sodium excretion (risking hyponatremia), and sodium is not the electrolyte that precipitates digoxin toxicity (Slide 3, Slide 8).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "Loop diuretic-induced hypokalemia sensitizes the myocardium to digoxin toxicity.",
    tip: "Connect the dots: Furosemide -> low K+ -> Digoxin toxicity (halos, GI upset, bradycardia).",
    source: "Slide 8",
    client_need: "Physiological Adaptation",
    cjmm_step: "analyze_cues",
    level: "analysis",
  },
  {
    type: "mc",
    stem: "A registered nurse on a telemetry unit is caring for four clients taking diuretics. Which client should the nurse assess first?",
    options: [
      {
        text: "A client with heart failure who suddenly developed pink frothy sputum and an SpO2 of 88%",
        correct: true,
        rationale: "Correct. Using ABCs (Airway/Breathing), pink frothy sputum and hypoxemia signal acute pulmonary edema, an immediate life-threatening emergency requiring High Fowler's and oxygen (Slide 9).",
      },
      {
        text: "A client on hydrochlorothiazide who asks which sunscreen to buy before a beach trip",
        correct: false,
        rationale: "Incorrect. Photosensitivity teaching is important for HCTZ, but it is a non-urgent health promotion need compared to acute hypoxemia (Slide 5, Slide 9).",
      },
      {
        text: "A client on spironolactone who reports mild breast tenderness and drowsiness",
        correct: false,
        rationale: "Incorrect. Gynecomastia and mild drowsiness are known chronic side effects of spironolactone and do not threaten ABCs (Slide 6).",
      },
      {
        text: "A client scheduled for morning oral furosemide whose serum potassium is 4.1 mEq/L",
        correct: false,
        rationale: "Incorrect. A potassium of 4.1 mEq/L is well within the normal 3.5–5.0 mEq/L range, making this client stable (Slide 8).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "Prioritize acute, unstable airway/breathing emergencies (ABCs) over chronic side effects and routine teaching.",
    tip: "For 'Which client first?' stems, scan immediately for ABCs + acute/sudden instability (SpO2 < 90%, pink frothy sputum).",
    source: "Slide 9",
    client_need: "Management of Care",
    cjmm_step: "prioritize_hypotheses",
    level: "analysis",
  },
  {
    type: "sata",
    stem: "A registered nurse is working with an assistive personnel (AP) on a medical-surgical unit. Which tasks for stable clients receiving diuretic therapy can the nurse safely delegate to the AP? Select all that apply.",
    options: [
      {
        text: "Obtain a daily standing weight before breakfast",
        correct: true,
        rationale: "Correct. Measuring daily weights on stable clients is a routine, non-invasive data-collection task within AP scope (Slide 9).",
      },
      {
        text: "Measure and record hourly urine output from a Foley catheter bag",
        correct: true,
        rationale: "Correct. Measuring and recording I&O on stable clients is appropriate for AP, who report numbers to the RN for interpretation (Slide 9).",
      },
      {
        text: "Assist a client who just took morning furosemide to the bedside commode",
        correct: true,
        rationale: "Correct. Toileting and ambulation assistance for stable clients are standard ADL tasks for AP (Slide 9).",
      },
      {
        text: "Auscultate lung fields for crackles after IV furosemide administration",
        correct: false,
        rationale: "Incorrect. Evaluating respiratory response to a medication is a nursing assessment that cannot be delegated to AP (Slide 9).",
      },
      {
        text: "Teach a client how to read nutrition labels for hidden potassium",
        correct: false,
        rationale: "Incorrect. Client teaching requires nursing judgment and must remain with the RN (Slide 9).",
      },
    ],
    topic: "Labs, Delegation & Emergency Priorities",
    concept: "The RN retains assessment, teaching, evaluation, and unstable clients; AP perform routine ADLs, weights, and I&O on stable clients.",
    tip: "Use the 'EAT' rule: never delegate Evaluation, Assessment, or Teaching to assistive personnel.",
    source: "Slide 9",
    client_need: "Management of Care",
    cjmm_step: "take_action",
    level: "application",
  },
  {
    type: "mc",
    stem: "A nurse reviews the morning chart of a client with chronic hypertension prescribed hydrochlorothiazide (HCTZ) 25 mg daily. Which finding requires immediate follow-up with the health care provider?",
    options: [
      {
        text: "Creatinine clearance of 22 mL/min and serum creatinine of 2.6 mg/dL",
        correct: true,
        rationale: "Correct. Thiazide diuretics require adequate renal function and become ineffective when CrCl falls below 30 mL/min; elevated creatinine also signals worsening renal injury (Slide 5, Slide 8).",
      },
      {
        text: "Serum sodium level of 140 mEq/L",
        correct: false,
        rationale: "Incorrect. A serum sodium of 140 mEq/L is completely within the normal range of 135–145 mEq/L (Slide 8).",
      },
      {
        text: "Client reports applying SPF 50 sunscreen before gardening",
        correct: false,
        rationale: "Incorrect. Using sunscreen shows appropriate adherence to photosensitivity precautions for HCTZ (Slide 5).",
      },
      {
        text: "Blood pressure improved from 148/92 mmHg to 126/78 mmHg",
        correct: false,
        rationale: "Incorrect. Improved blood pressure into a normal range indicates the medication is working effectively (Slide 5).",
      },
    ],
    topic: "Thiazide Diuretics (HCTZ)",
    concept: "Thiazide diuretics lose effectiveness in moderate-to-severe renal impairment (CrCl < 30 mL/min).",
    tip: "Look for the specific renal cutoff taught in lecture: HCTZ stops working well once CrCl drops under 30 mL/min.",
    source: "Slide 5",
    client_need: "Reduction of Risk Potential",
    cjmm_step: "recognize_cues",
    level: "application",
  },
  {
    type: "mc",
    stem: "A client taking spironolactone and lisinopril for chronic heart failure is placed on cardiac telemetry. Which ECG change requires the nurse to notify the health care provider immediately?",
    options: [
      {
        text: "Tall, peaked T waves with a widening QRS complex",
        correct: true,
        rationale: "Correct. Combining spironolactone with an ACE inhibitor (lisinopril) creates high risk for severe hyperkalemia, which classically presents with tall peaked T waves and widened QRS complexes (Slide 6, Slide 7).",
      },
      {
        text: "Regular sinus rhythm at a rate of 76/min",
        correct: false,
        rationale: "Incorrect. Normal sinus rhythm at 76/min is an expected, reassuring finding that does not require intervention (Slide 6).",
      },
      {
        text: "Flattened T waves with prominent U waves",
        correct: false,
        rationale: "Incorrect. Flattened T waves and U waves indicate hypokalemia (seen with furosemide), whereas spironolactone plus lisinopril causes hyperkalemia (Slide 3, Slide 6).",
      },
      {
        text: "Sinus arrhythmia varying gently with respirations",
        correct: false,
        rationale: "Incorrect. Mild respiratory sinus variation is benign compared to the lethal dysrhythmia signs of hyperkalemia (Slide 6).",
      },
    ],
    topic: "Potassium-Sparing (Spironolactone)",
    concept: "Spironolactone combined with ACE inhibitors carries additive risk of hyperkalemia manifesting as peaked T waves.",
    tip: "Match the wave to the potassium direction: High K+ = Peaked T waves (pushed UP); Low K+ = Flattened T + U waves (pulled DOWN).",
    source: "Slide 7",
    client_need: "Physiological Adaptation",
    cjmm_step: "analyze_cues",
    level: "analysis",
  },
];

export const SAMPLE_CARDS: GenCard[] = [
  { front: "What is the maximum safe IV push rate for furosemide (Lasix), and what happens if you push it faster?", back: "No faster than 20 mg/min. Rapid IV push causes ototoxicity (tinnitus or hearing loss).", topic: "Loop Diuretics (Furosemide)", source: "Slide 3" },
  { front: "What are the 3 hold parameters for furosemide?", back: "Hold & notify HCP if K+ < 3.5 mEq/L, SBP < 90 mmHg, or urine output < 30 mL/hr.", topic: "Loop Diuretics (Furosemide)", source: "Slide 4" },
  { front: "What daily weight gain must a heart failure client on diuretics report immediately?", back: ">= 2 lb in 24 hours OR >= 5 lb in 1 week (signals worsening fluid retention).", topic: "Loop Diuretics (Furosemide)", source: "Slide 4" },
  { front: "Why does hypokalemia matter so much for a client taking both furosemide and digoxin?", back: "Low K+ dramatically increases the risk of digoxin toxicity (yellow-green halos, nausea, bradycardia), even with normal digoxin levels.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 8" },
  { front: "At what creatinine clearance (CrCl) does hydrochlorothiazide (HCTZ) become ineffective?", back: "CrCl < 30 mL/min — thiazides require adequate renal function to work.", topic: "Thiazide Diuretics (HCTZ)", source: "Slide 5" },
  { front: "Name two unique adverse effects of thiazide diuretics (HCTZ) besides hypokalemia.", back: "Hypercalcemia and photosensitivity (teach client to wear sunscreen).", topic: "Thiazide Diuretics (HCTZ)", source: "Slide 5" },
  { front: "Why must clients on spironolactone avoid salt substitutes?", back: "Salt substitutes contain potassium chloride, causing dangerous hyperkalemia when combined with potassium-sparing spironolactone.", topic: "Potassium-Sparing (Spironolactone)", source: "Slide 7" },
  { front: "Which two antihypertensive classes dangerously increase hyperkalemia risk with spironolactone?", back: "ACE inhibitors (e.g., lisinopril) and ARBs (e.g., losartan).", topic: "Potassium-Sparing (Spironolactone)", source: "Slide 7" },
  { front: "Compare ECG changes: Hypokalemia vs. Hyperkalemia.", back: "Hypokalemia: flattened T waves & U waves. Hyperkalemia: tall peaked T waves & widened QRS.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 3" },
  { front: "Normal Serum Potassium (K+) and critical values?", back: "Normal: 3.5 – 5.0 mEq/L. Critical: < 3.0 or > 5.5 mEq/L.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 8" },
  { front: "Which diuretic tasks can the RN delegate to Assistive Personnel (AP)?", back: "Daily weights, routine I&O, routine vitals on stable clients, and bedside commode assistance. Never delegate assessment, IV push, or teaching.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 9" },
  { front: "Priority nursing actions for acute pulmonary edema (pink frothy sputum, SpO2 < 90%)?", back: "ABCs first: elevate HOB (High Fowler's), apply oxygen, then notify HCP / prepare IV diuretic.", topic: "Labs, Delegation & Emergency Priorities", source: "Slide 9" },
];

/** Builds a nursing-structured preview lecture for any uploaded file while AI is unplugged. */
export function buildPreviewPack(title: string, course: string, fileNames: string[]) {
  const cleanTitle = title || fileNames[0]?.replace(/\.\w+$/, "") || "Nursing Lecture Preview";
  const fileList = fileNames.map((f, i) => `- File ${i + 1}: ${f}`).join("\n");
  const notes = `# ${cleanTitle}

## [Slide 1]
Preview Mode — AI Engine Not Connected Yet
Your uploaded files are safely saved in Nursey (${course || "Nursing"}):
${fileList}

Once you plug in your Gemini or Claude API key, Nursey will extract every slide, table, diagram, and handwritten note from these exact files. In the meantime, we loaded our full Cardiac Pharmacology NCLEX preview bank below so you can test every feature end-to-end!

${SAMPLE_LECTURE_NOTES.replace(/^# .+\n\n/, "")}`;

  return {
    title: cleanTitle,
    notes,
    guide: {
      ...SAMPLE_GUIDE,
      overview: `[Preview Mode — AI unplugged] Your files (${fileNames.join(", ")}) were stored in ${course || "Nursing"}. Below is a full nursing-school study guide showing the exact NCLEX clinical structure Nursey generates once your AI key is added: ${SAMPLE_GUIDE.overview}`,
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
    return `Here's a quick nursing comparison table straight from your notes (Slide 2–7):\n\n| Drug | Class | Potassium Effect | Top Nursing Red Flag |\n|---|---|---|---|\n| **Furosemide** | Loop | Wastes K+ (Hypo) | Ototoxicity if IV > 20 mg/min (Slide 3) |\n| **HCTZ** | Thiazide | Wastes K+ (Hypo) | Ineffective if CrCl < 30 mL/min (Slide 5) |\n| **Spironolactone** | K+-Sparing | Retains K+ (Hyper) | Avoid salt substitutes & watch ACEi/ARBs (Slide 7) |\n\n*Preview Mode — once AI is connected, Ask My Notes will answer directly from every slide you upload.*`;
  }
  if (q.includes("exam") || q.includes("test") || q.includes("likely")) {
    return `Based on how nursing faculty test **${lectureTitle}**, expect these high-yield angles:\n\n1. **Hold parameters before giving meds** — especially K+ < 3.5 mEq/L, SBP < 90, or urine output < 30 mL/hr (Slide 4).\n2. **SATA on discharge teaching** — morning dosing, daily weights (>= 2 lb/24 hr or >= 5 lb/wk), and slow position changes (Slide 4).\n3. **The Salt Substitute Trap** — spironolactone + potassium salt substitutes = hyperkalemia & peaked T waves (Slide 7).\n4. **Delegation** — AP takes daily weights & I&O; RN keeps assessment, IV push, and teaching (Slide 9).\n\n*Preview Mode — connect your AI key last to ground answers in any lecture you upload!*`;
  }
  return `Great question! Here's the clinical connection from your notes on **${lectureTitle}**:\n\n- **Patho -> Finding -> Action:** Diuretics shift fluid and potassium rapidly, so always check **K+ (3.5–5.0 mEq/L)**, blood pressure, and urine output (**>= 30 mL/hr**) before giving the dose (Slide 4, Slide 8).\n- **Exam Tip:** On priority questions, always apply **ABCs first** (acute pulmonary edema with pink frothy sputum & SpO2 < 90% beats routine teaching every time — Slide 9).\n\n*(Preview Mode is active while AI is unplugged — plug in your API key at the end for live slide-specific tutoring!)*`;
}
