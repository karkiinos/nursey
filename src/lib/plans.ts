"use client";
import { localDay } from "@/lib/dates";
import { useEffect, useState } from "react";

export type PlanId = "free" | "pro";
export type BillingCycle = "monthly" | "yearly";
export type ThemeLook = "sky" | "blush" | "lavender" | "peach" | "mint";

export interface StudentProfile {
  name: string;
  email: string;
  school: string;
  program: "BSN" | "ADN" | "ABSN" | "LPN/LVN" | "MSN";
  gradYear: string;
  plan: PlanId;
  billingCycle: BillingCycle;
  signedIn: boolean;
  memberSince: string;
  theme: ThemeLook;
  matchDevice: boolean;
  clinicalDays: string[];
  studyDates: string[]; // YYYY-MM-DD
  tutorMessagesUsed: number;
  sharedQuizzesTaken: number;
  streakDays: number;
  lastStudyDate?: string;
  heardFrom?: string; // answer to the one-time "Where did you hear about Nursely?" question
}

/** Anatomy a day on Free (tests and exploring the 3D body). It costs nothing to run, so it's there to bring students back. */
export const FREE_VISUAL_MINUTES = 10;

export const PRICING = {
  free: {
    name: "Student Starter",
    tagline: "Try Nursely on your real lecture — no card needed",
    priceMonthly: 0,
    priceYearly: 0,
    limits: {
      maxLectures: 1,
      maxQuestionsPerLecture: 20,
      maxFlashcardsPerLecture: 25,
      maxTutorMessages: 0,
      maxSharedQuizzes: 3,
      maxPhotosPerLecture: 0,
      examReview: false,
      learnMode: false,
      listenMode: false,
      quizMyGaps: false,
      examCalendar: false,
      shareQuizzes: false,
    },
  },
  pro: {
    name: "Future RN Pro",
    tagline: "Everything you need to crush every nursing exam",
    // Exactly what Stripe charges. Never show the yearly price split into months: it looks like a different price.
    priceMonthly: 12.99,
    priceYearlyTotal: 99,
    savingsPercent: 36,
    limits: {
      maxLectures: 300, // backstop only: the real limit is the monthly AI allowance (COST_CAP_MICROS in account.ts)
      maxQuestionsPerLecture: 100,
      maxFlashcardsPerLecture: 150,
      maxTutorMessages: 2000,
      maxSharedQuizzes: 999,
      maxPhotosPerLecture: 30,
      examReview: true,
      learnMode: true,
      listenMode: true,
      quizMyGaps: true,
      examCalendar: true,
      shareQuizzes: true,
    },
  },
} as const;

export const NURSING_COURSES = [
  "Med-Surg",
  "Pharmacology",
  "Fundamentals",
  "OB / Maternity",
  "Pediatrics",
  "Mental Health",
  "Pathophysiology",
  "Health Assessment",
  "Critical Care",
  "Community Health",
] as const;

export const COURSE_COLORS: Record<string, string> = {
  "Med-Surg": "bg-rose-100 text-rose-700 border-rose-200",
  Pharmacology: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  Fundamentals: "bg-pink-100 text-pink-700 border-pink-200",
  "OB / Maternity": "bg-purple-100 text-purple-700 border-purple-200",
  Pediatrics: "bg-amber-100 text-amber-800 border-amber-200",
  "Mental Health": "bg-violet-100 text-violet-700 border-violet-200",
  Pathophysiology: "bg-red-100 text-red-700 border-red-200",
  "Health Assessment": "bg-teal-100 text-teal-700 border-teal-200",
  "Critical Care": "bg-orange-100 text-orange-800 border-orange-200",
  "Community Health": "bg-emerald-100 text-emerald-700 border-emerald-200",
};

export function courseBadgeClass(course: string) {
  return COURSE_COLORS[course] || "bg-brand-100 text-brand-700 border-brand-200";
}

const STORAGE_KEY = "nursey_student_profile_v1";
const EVENT_NAME = "nursey-profile-changed";

const DEFAULT_PROFILE: StudentProfile = {
  name: "Future RN",
  email: "",
  school: "",
  program: "BSN",
  gradYear: "2027",
  plan: "free",
  billingCycle: "yearly",
  signedIn: false,
  memberSince: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  theme: "sky",
  matchDevice: false,
  clinicalDays: [],
  studyDates: [],
  tutorMessagesUsed: 0,
  sharedQuizzesTaken: 0,
  streakDays: 0,
};

export function readProfile(): StudentProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function updateProfile(patch: Partial<Omit<StudentProfile, "plan" | "billingCycle">>): StudentProfile {
  const next = { ...readProfile(), ...patch };
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT_NAME));
  }
  return next;
}

export function recordStudyActivity() {
  const p = readProfile();
  const today = localDay();
  const studyDates = p.studyDates.includes(today) ? p.studyDates : [...p.studyDates.slice(-30), today];
  if (p.lastStudyDate === today) {
    if (studyDates.length !== p.studyDates.length) updateProfile({ studyDates });
    return;
  }
  const yesterday = localDay(-1);
  const streakDays = p.lastStudyDate === yesterday ? p.streakDays + 1 : 1;
  updateProfile({ streakDays, lastStudyDate: today, studyDates });
}

// ---- Account (server truth) ----
// Plan, email and "signed in" come from /api/me (Firebase + Stripe), never from localStorage,
// so nobody can make themselves Pro by editing the browser. Everything else in StudentProfile
// (name, school, theme, streaks) is a per-device preference.

export interface AccountState {
  loaded: boolean;
  /** The server couldn't be asked, so the plan isn't known. */
  failed: boolean;
  configured: boolean;
  signedIn: boolean;
  email: string;
  memberSince: string | null;
  plan: PlanId;
  billingCycle: BillingCycle | null;
  status: string | null;
  paymentProblem: boolean;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasBilling: boolean;
  /** The owner's testing code is on: no limits. */
  unlimited: boolean;
  usage: { period: string; lectures: number; tutorMessages: number; generations: number; allowancePercent?: number } | null;
}

const EMPTY_ACCOUNT: AccountState = {
  loaded: false,
  failed: false,
  configured: false,
  signedIn: false,
  email: "",
  memberSince: null,
  plan: "free",
  billingCycle: null,
  status: null,
  paymentProblem: false,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  hasBilling: false,
  unlimited: false,
  usage: null,
};

let account: AccountState = EMPTY_ACCOUNT;
let accountRequest: Promise<AccountState> | null = null;
let accountRequestedAt = 0;
/** Re-read the account when a page opens and this copy is older than this (usage counts change as she studies). */
const ACCOUNT_MAX_AGE_MS = 60_000;

/** Re-reads the account from the server (after login, logout, checkout). */
export function refreshAccount(): Promise<AccountState> {
  if (typeof window === "undefined") return Promise.resolve(account);
  accountRequestedAt = Date.now();
  accountRequest = fetch("/api/me", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((data) => {
      // A dropped connection keeps the last known plan: it must never lock out someone who pays.
      if (data) account = { ...EMPTY_ACCOUNT, ...data, loaded: true };
      else if (!account.loaded || account.failed) account = { ...EMPTY_ACCOUNT, loaded: true, failed: true };
      window.dispatchEvent(new Event(EVENT_NAME));
      return account;
    });
  return accountRequest;
}

/** The account, once the server has answered. */
export async function knownAccount(): Promise<AccountState> {
  return account.loaded ? account : (accountRequest ?? refreshAccount());
}

/** How many new questions may still be written for a lecture that has `have` already. If the plan isn't known, the server decides. */
export async function newQuestionsAllowed(have: number) {
  const { plan, failed } = await knownAccount();
  return plan === "pro" || failed ? Infinity : Math.max(0, PRICING.free.limits.maxQuestionsPerLecture - have);
}

/** False only until the first page has drawn, which has to match what the server sent. */
let started = false;

export function useStudentProfile() {
  const [local, setLocal] = useState<StudentProfile>(() => (started ? readProfile() : DEFAULT_PROFILE));
  const [acct, setAcct] = useState<AccountState>(account);
  const [hydrated, setHydrated] = useState(started);

  useEffect(() => {
    started = true;
    setLocal(readProfile());
    setAcct(account);
    setHydrated(true);
    if (!accountRequest || Date.now() - accountRequestedAt > ACCOUNT_MAX_AGE_MS) refreshAccount();
    const sync = () => {
      setLocal(readProfile());
      setAcct(account);
    };
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const plan: PlanId = acct.plan === "pro" ? "pro" : "free";
  const profile: StudentProfile = {
    ...local,
    plan,
    billingCycle: acct.billingCycle ?? local.billingCycle,
    signedIn: acct.configured ? acct.signedIn : local.signedIn,
    email: acct.email || local.email,
    memberSince: acct.memberSince
      ? new Date(acct.memberSince).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : local.memberSince,
  };

  return {
    profile,
    account: acct,
    hydrated,
    limits: PRICING[plan].limits,
    isPro: plan === "pro",
    update: updateProfile,
  };
}

/**
 * Free lectures used. When signed in, the account's own count (from the server) is the truth: it survives
 * deleting a lecture or switching browsers, and lectures someone else left on this device don't count.
 * Signed out (or accounts off), it's the lectures on this device, ignoring uploads that failed before they were read.
 */
export function lecturesUsed(
  account: { signedIn?: boolean; usage: { lectures: number } | null },
  lectures: { status?: string; notes?: string }[],
) {
  if (account.signedIn && account.usage) return account.usage.lectures;
  return Math.max(account.usage?.lectures ?? 0, lectures.filter((l) => l.status !== "error" || l.notes).length);
}

export type GateFeature =
  | "more_lectures"
  | "more_questions"
  | "exam_review"
  | "learn_mode"
  | "listen_mode"
  | "quiz_gaps"
  | "tutor_limit"
  | "exam_calendar"
  | "share_quiz"
  | "more_photos"
  | "visual_time"
  | "custom_quiz"
  | "more_cards"
  | "topic_map"
  | "all_cards"
  | "all_notes"
  | "folders"
  | "bear";

export const GATE_COPY: Record<GateFeature, { title: string; subtitle: string; badge: string }> = {
  more_lectures: {
    badge: "Free limit reached",
    title: "Unlock unlimited nursing lectures",
    subtitle: "Your Starter plan includes 1 full lecture. Upgrade to Future RN Pro to upload slides & photos for every class this semester.",
  },
  more_questions: {
    badge: "Pro question bank",
    title: "Generate up to 100 fresh NCLEX questions per lecture",
    subtitle: "Free includes 20 exam-style questions per lecture. Go Pro for fresh non-repeating MC & SATA sets until exam day.",
  },
  exam_review: {
    badge: "Pro feature",
    title: "Combine up to 10 lectures into one Exam Review",
    subtitle: "Build a cumulative Med-Surg, Pharm, or OB exam review that puts your missed and unseen questions first.",
  },
  learn_mode: {
    badge: "Pro feature",
    title: "Master one clinical topic at a time with Learn Mode",
    subtitle: "Walk through high-yield concepts, rapid flashcards, and NCLEX checks step-by-step before taking a full quiz.",
  },
  listen_mode: {
    badge: "Pro feature",
    title: "Listen to your study guide hands-free",
    subtitle: "Review meds, lab ranges, and red flags on your commute to clinicals with paragraph-by-paragraph audio.",
  },
  quiz_gaps: {
    badge: "Pro feature",
    title: "Target your weak topics with Quiz My Gaps",
    subtitle: "Nursely automatically finds topics under 75% mastery and drills you right where your professor will test hardest.",
  },
  tutor_limit: {
    badge: "Pro feature",
    title: "Ask your notes anything",
    subtitle: "Get answers from a clinical tutor that only uses your professor's slides, with the slide cited every time.",
  },
  exam_calendar: {
    badge: "Pro feature",
    title: "Track your nursing exams & daily study checklist",
    subtitle: "Add your syllabus dates, link lectures to each exam, and let Nursely keep you on pace for an A.",
  },
  share_quiz: {
    badge: "Pro feature",
    title: "Share quizzes with your nursing study group",
    subtitle: "Send one link to your cohort so everyone practices the exact same professor-specific questions (scores stay private!).",
  },
  visual_time: {
    badge: "Today's free minutes are used",
    title: "Keep going with unlimited anatomy practice",
    subtitle: `Free includes ${FREE_VISUAL_MINUTES} minutes a day, and tomorrow you get ${FREE_VISUAL_MINUTES} more. Go Pro to practice bones, muscles and ligaments for as long as you like.`,
  },
  custom_quiz: {
    badge: "Pro feature",
    title: "Quiz exactly what you need",
    subtitle: "Pick topics, type a focus, or turn your own notes and highlights into fresh NCLEX questions.",
  },
  more_cards: {
    badge: "Pro feature",
    title: "Make more flashcards",
    subtitle: "Free includes your lecture's first deck. Go Pro to keep adding new AI cards until exam day.",
  },
  topic_map: {
    badge: "Pro feature",
    title: "See which topics need work",
    subtitle: "Track your score on every topic in the lecture and quiz any of them in one tap.",
  },
  all_cards: {
    badge: "Pro feature",
    title: "Review every flashcard in one place",
    subtitle: "Study all your decks together with spaced repetition. Your free lecture's cards are still on its own page.",
  },
  all_notes: {
    badge: "Pro feature",
    title: "All your notes in one place",
    subtitle: "Every highlight and note, sorted by lecture. Notes on a lecture are still on its own page.",
  },
  folders: {
    badge: "Pro feature",
    title: "Study a whole class at once",
    subtitle: "Group lectures into class folders, then make class quizzes, a class study guide and one shared deck.",
  },
  bear: {
    badge: "Pro feature",
    title: "Dress up your study bear",
    subtitle: "Open a chest every day, collect coins and unlock outfits. Anything you already earned is saved for you.",
  },
  more_photos: {
    badge: "Pro feature",
    title: "Add unlimited whiteboard & clinical handout photos",
    subtitle: "Snap every diagram, med chart, and whiteboard note from class — Nursely folds them right into your guide and quizzes.",
  },
};
