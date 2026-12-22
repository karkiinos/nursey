"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { lecturesUsed, PRICING, refreshAccount, useStudentProfile, type BillingCycle, type StudentProfile, type ThemeLook } from "@/lib/plans";
import { openBillingPortal, signOut, startCheckout, useResetOnBackForward } from "@/lib/billing";
import { clearDeviceData } from "@/lib/deviceData";
import LogoutDialog from "@/components/LogoutDialog";
import { reloadBear } from "@/lib/useBear";

const PROGRAMS: StudentProfile["program"][] = ["BSN", "ADN", "ABSN", "LPN/LVN", "MSN"];

const THEME_SWATCHES: { id: ThemeLook; label: string; bg: string; ring: string }[] = [
  { id: "sky", label: "Baby blue", bg: "linear-gradient(135deg, #cce8ff 50%, #2069ec 50%)", ring: "ring-blue-400" },
  { id: "blush", label: "Soft pink", bg: "linear-gradient(135deg, #ffe0ec 50%, #db2777 50%)", ring: "ring-pink-400" },
  { id: "lavender", label: "Lavender Cloud", bg: "linear-gradient(135deg, #f3e8ff 50%, #9333ea 50%)", ring: "ring-purple-400" },
  { id: "peach", label: "Peach Cream", bg: "linear-gradient(135deg, #ffe4dc 50%, #e11d48 50%)", ring: "ring-rose-400" },
  { id: "mint", label: "Scrub Mint", bg: "linear-gradient(135deg, #d1fae5 50%, #0f766e 50%)", ring: "ring-teal-500" },
];

export default function SettingsPage() {
  const { profile, account, limits, isPro, update } = useStudentProfile();
  const lectureCount = lecturesUsed(account, useLiveQuery(() => db.lectures.toArray(), []) ?? []);

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(profile.billingCycle || "yearly");
  const [editingProfile, setEditingProfile] = useState(false);
  // null = not being edited, so the box shows the saved name.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);
  const savedName = profile.name === "Future RN" ? "" : profile.name;
  const [school, setSchool] = useState(profile.school);
  const [program, setProgram] = useState<StudentProfile["program"]>(profile.program);
  const [gradYear, setGradYear] = useState(profile.gradYear);

  const [billingBusy, setBillingBusy] = useState(false);
  const [billingError, setBillingError] = useState("");
  const [welcome, setWelcome] = useState<"syncing" | "done" | null>(null);

  // Back from Stripe Checkout: confirm the payment with Stripe, then show Pro straight away.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (params.get("checkout") !== "success" || !sessionId) return;
    setWelcome("syncing");
    window.history.replaceState(null, "", "/account");
    fetch("/api/stripe/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
      .catch(() => null)
      .then(() => refreshAccount())
      .then(() => setWelcome("done"));
  }, []);

  const [code, setCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState("");
  const sendCode = async (method: "POST" | "DELETE") => {
    setCodeBusy(true);
    setCodeError("");
    try {
      const res = await fetch("/api/access-code", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ code }) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setCode("");
      await refreshAccount();
      reloadBear(); // the code also opens the whole closet
    } catch (e) {
      setCodeError((e as Error).message);
    }
    setCodeBusy(false);
  };

  const billing = async (action: () => Promise<string | null>) => {
    setBillingBusy(true);
    setBillingError("");
    const err = await action();
    if (err) {
      setBillingError(err);
      setBillingBusy(false);
    }
  };
  // Came back from Stripe with the Back button: the page is restored as it was, still "Opening…".
  useResetOnBackForward(() => setBillingBusy(false));

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<"" | "confirm" | "busy">("");
  const [deleteError, setDeleteError] = useState("");
  const deleteAccount = async () => {
    setDeleteStep("busy");
    setDeleteError("");
    const failed = (message: string) => {
      setDeleteError(message);
      setDeleteStep("confirm");
    };
    let res: Response;
    try {
      res = await fetch("/api/account", { method: "DELETE" });
    } catch {
      return failed("Couldn't reach Nursely. Check your connection and try again.");
    }
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) return failed(data.error || "Couldn't delete your account. Please try again.");
    // The account is gone: also clear this device and the login, then start fresh.
    await clearDeviceData().catch(() => {});
    await signOut();
    window.location.assign("/");
  };

  const tutorUsed = account.usage?.tutorMessages ?? profile.tutorMessagesUsed;
  const renewDate = account.currentPeriodEnd
    ? new Date(account.currentPeriodEnd).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;

  const initial = (profile.name || profile.email || "N").trim().charAt(0).toUpperCase();

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    update({ name: (nameDraft ?? savedName).trim() || "Future RN" });
    setNameDraft(null);
    setNameSaved(true);
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    update({
      school: school.trim(),
      program,
      gradYear: gradYear.trim() || "2027",
    });
    setEditingProfile(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Header Card */}
      <div className="page-intro">
        <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Settings</h1>
        <p className="mt-0.5 text-sm text-ink-soft">Manage your profile, colours and subscription.</p>
      </div>

      <section className="card-cute rounded-3xl p-6">
        <h2 className="font-display text-lg font-extrabold text-ink">Your name</h2>
        <p className="text-xs text-ink-soft">Used to greet you, and shown on quizzes you share. Saved on this device.</p>
        <form onSubmit={saveName} className="mt-3 flex max-w-lg gap-2">
          <input
            value={nameDraft ?? savedName}
            onChange={(e) => {
              setNameDraft(e.target.value);
              setNameSaved(false);
            }}
            aria-label="Your name"
            placeholder="Type your name"
            autoComplete="name"
            maxLength={60}
            className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
          <button type="submit" disabled={nameDraft === null || nameDraft.trim() === savedName} className="btn-pink rounded-full px-5 py-2 text-sm font-bold disabled:opacity-50">
            Save
          </button>
        </form>
        <p role="status" className="mt-2 text-xs font-semibold text-brand-700 empty:hidden">{nameSaved ? "Name saved 💗" : ""}</p>
      </section>

      {/* 2-Column Settings Body */}
      <div className="grid items-start gap-5 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
        {/* Left Column: Account Card + Appearance Card */}
        <div className="space-y-5">
          {/* Account Card */}
          <section className="card-cute rounded-3xl p-6">
            <div className="text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-brand-200 bg-brand-50 font-display text-2xl font-bold text-brand-700">
                {initial}
              </div>
              <div className="mt-3 font-extrabold text-ink">{profile.name}</div>
              {profile.school && <div className="text-xs text-ink-mute">{profile.school} · {profile.program}</div>}
            </div>

            {editingProfile ? (
              <form onSubmit={saveProfile} className="mt-5 space-y-2.5 text-xs">
                <input
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="Nursing school"
                  className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select value={program} onChange={(e) => setProgram(e.target.value as StudentProfile["program"])} className="rounded-xl border border-brand-200 bg-white px-2.5 py-2">
                    {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <input value={gradYear} onChange={(e) => setGradYear(e.target.value)} placeholder="2027" className="rounded-xl border border-brand-200 bg-white px-2.5 py-2" />
                </div>
                <div className="flex gap-2 pt-1">
                  <button type="submit" className="btn-pink flex-1 rounded-full py-2 font-bold">Save</button>
                  <button type="button" onClick={() => setEditingProfile(false)} className="rounded-full border border-brand-200 px-3 py-2 text-ink-soft">Cancel</button>
                </div>
              </form>
            ) : (
              <div className="mt-5 divide-y divide-brand-100 text-xs">
                <div className="py-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Email</div>
                  <div className="mt-0.5 truncate font-medium text-brand-950">{profile.email || "Not set yet"}</div>
                </div>
                <div className="py-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Member since</div>
                  <div className="mt-0.5 font-medium text-brand-950">{profile.memberSince}</div>
                </div>
                <div className="py-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Account status</div>
                  <div className="mt-0.5 leading-relaxed text-ink-soft">
                    {profile.signedIn ? "Signed in" : "Guest"} · Your lectures and progress are saved on this device.
                  </div>
                </div>
              </div>
            )}

            {!editingProfile && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLogoutOpen(true)}
                  className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
                >
                  Log out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSchool(profile.school);
                    setProgram(profile.program);
                    setGradYear(profile.gradYear);
                    setEditingProfile(true);
                  }}
                  className="rounded-full border border-brand-100 bg-brand-50/70 px-3.5 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  Edit info
                </button>
              </div>
            )}
          </section>

          {/* Appearance Card ("How Nursely looks") */}
          <section className="card-cute rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">Appearance</h2>
            <p className="text-xs text-ink-soft">How Nursely looks</p>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50/50 p-3.5">
              <div>
                <div className="text-xs font-extrabold text-ink">Match my device</div>
                <div className="text-[11px] text-ink-soft">Dark mode when your phone or computer is set to dark.</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-label="Match my device"
                aria-checked={profile.matchDevice}
                onClick={() => update({ matchDevice: !profile.matchDevice })}
                className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                  profile.matchDevice ? "bg-brand-600" : "bg-brand-200"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition ${
                    profile.matchDevice ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            <div className="mt-4">
              <div className="text-xs font-bold text-ink-soft">Colour theme</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {THEME_SWATCHES.map((s) => {
                  const active = (profile.theme || "sky") === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => update({ theme: s.id })}
                      aria-pressed={active}
                      className={`flex items-center gap-2 rounded-full border border-brand-100 bg-white py-1.5 pl-1.5 pr-3 text-xs font-bold text-ink transition ${
                        active ? `ring-2 ${s.ring}` : "hover:bg-brand-50"
                      }`}
                    >
                      <span className="h-6 w-6 rounded-full" style={{ background: s.bg }} />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="card-cute rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-ink">{account.unlimited ? "Unlimited is on" : "Have a code?"}</h2>
            {account.unlimited ? (
              <>
                <p className="mt-1 text-xs text-ink-soft">Everything is unlocked on this account, with no limits.</p>
                <button type="button" disabled={codeBusy} onClick={() => sendCode("DELETE")} className="btn-soft mt-3 rounded-full px-4 py-2 text-xs font-bold text-ink disabled:opacity-50">
                  {codeBusy ? "Turning off…" : "Turn off"}
                </button>
              </>
            ) : account.loaded && account.configured && !account.signedIn ? (
              <p className="mt-1 text-xs text-ink-soft">
                <Link href="/login?next=/account" className="font-bold text-brand-700 underline">Log in</Link> first, then type your code here.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendCode("POST");
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  aria-label="Code"
                  placeholder="Enter code"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
                />
                <button type="submit" disabled={codeBusy || !code.trim()} className="btn-pink rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50">
                  {codeBusy ? "Checking…" : "Apply"}
                </button>
              </form>
            )}
            {codeError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{codeError}</p>}
          </section>

          {account.signedIn && (
            <section className="rounded-3xl border border-rose-200 bg-rose-50/60 p-6">
              <h2 className="font-display text-lg font-extrabold text-rose-700">Delete my account</h2>
              {deleteStep === "" ? (
                <>
                  <p className="mt-1 text-xs text-ink-soft">Removes your Nursely account and login for good.</p>
                  <button
                    type="button"
                    onClick={() => setDeleteStep("confirm")}
                    className="mt-3 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Delete my account
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-1 text-xs leading-relaxed text-ink">
                    Are you sure? This deletes your account right away and can&apos;t be undone. If you have Pro, it&apos;s
                    cancelled immediately with no refund for the time left (see our{" "}
                    <Link href="/terms" className="underline hover:text-rose-700">Terms</Link>). Your lectures on this device are
                    removed too.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={deleteStep === "busy"}
                      onClick={() => void deleteAccount()}
                      className="rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {deleteStep === "busy" ? "Deleting…" : "Yes, delete my account"}
                    </button>
                    <button
                      type="button"
                      disabled={deleteStep === "busy"}
                      onClick={() => {
                        setDeleteStep("");
                        setDeleteError("");
                      }}
                      className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink disabled:opacity-50"
                    >
                      Keep my account
                    </button>
                  </div>
                </>
              )}
              {deleteError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{deleteError}</p>}
            </section>
          )}
        </div>

        {/* Right Column: Subscription Card */}
        <section className="card-cute rounded-3xl p-6 sm:p-7">
          <h2 className="font-display text-xl font-extrabold text-ink">Subscription</h2>
          <p className="text-xs text-ink-soft">What your plan includes</p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 pb-5">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Current plan</div>
              <div className="font-display mt-0.5 text-3xl font-extrabold text-ink">
                {isPro ? "Future RN Pro ✨" : "Free"}
              </div>
            </div>

            {!account.loaded || (account.unlimited && !account.hasBilling) ? null : isPro ? (
              <button
                type="button"
                disabled={billingBusy}
                onClick={() => billing(openBillingPortal)}
                className="rounded-full btn-soft px-5 py-2.5 text-xs font-bold text-ink disabled:opacity-50"
              >
                {billingBusy ? "Opening…" : "Manage billing or cancel"}
              </button>
            ) : (
              <button
                type="button"
                disabled={billingBusy}
                onClick={() => billing(() => startCheckout(selectedCycle))}
                className="btn-pink rounded-full px-5 py-2.5 text-xs font-bold disabled:opacity-50"
              >
                {billingBusy ? "Opening secure checkout…" : selectedCycle === "yearly"
                  ? `Upgrade to Pro · $${PRICING.pro.priceYearlyMonthly}/mo`
                  : `Upgrade to Pro · $${PRICING.pro.priceMonthly} a month`}
              </button>
            )}
          </div>

          {welcome && (
            <p className="mt-4 rounded-xl bg-brand-50 px-3 py-2.5 text-xs font-semibold text-brand-800">
              {welcome === "syncing"
                ? "Confirming your payment with Stripe…"
                : isPro
                  ? "🎉 Welcome to Future RN Pro! Everything is unlocked."
                  : "Payment received. Your Pro plan will switch on in a moment — refresh this page if it doesn't."}
            </p>
          )}
          {account.paymentProblem && (
            <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              Your last payment didn&apos;t go through. Tap “Manage billing” to update your card and keep Pro.
            </p>
          )}
          {billingError && (
            <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">{billingError}</p>
          )}
          {isPro && renewDate && (
            <p className="mt-4 text-xs text-ink-soft">
              {account.billingCycle === "monthly" ? "Monthly" : "Yearly"} plan ·{" "}
              {account.cancelAtPeriodEnd ? `Cancelled — Pro stays on until ${renewDate}` : `Renews ${renewDate}`}
            </p>
          )}

          <div className="mt-5 space-y-5 text-xs">
            {isPro ? (
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Your Pro plan includes</div>
                <ul className="mt-2 space-y-1.5 text-ink">
                  <li>✓ <strong>Every lecture you upload</strong> ({account.usage?.lectures ?? 0} this month)</li>
                  <li>✓ <strong>Up to 100 fresh NCLEX MC &amp; SATA questions</strong> per lecture with every-option rationales</li>
                  <li>✓ <strong>Ask My Notes tutor</strong> ({tutorUsed} chats this month)</li>
                  <li>✓ <strong>Exam Review</strong> across up to 10 lectures &amp; <strong>Quiz My Gaps</strong></li>
                  <li>✓ <strong>Every topic in Learn</strong>, <strong>Listen</strong> audio read-aloud &amp; cohort share links</li>
                </ul>
                <div className="mt-3">
                  <div className="flex justify-between text-[11px] text-ink-soft">
                    <span>This month&apos;s AI allowance</span>
                    <span>{account.unlimited ? "No limit" : `${account.usage?.allowancePercent ?? 0}% used · resets on the 1st`}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-50">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${account.unlimited ? 0 : account.usage?.allowancePercent ?? 0}%` }} />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Includes</div>
                  <ul className="mt-2 space-y-1.5 text-ink-soft">
                    <li>✓ 1 lecture upload, one time ({Math.min(lectureCount, limits.maxLectures)}/{limits.maxLectures} used)</li>
                    <li>✓ 1 NCLEX practice quiz (up to 20 questions with every-option rationales)</li>
                    <li>✓ Ask My Notes ({tutorUsed}/{limits.maxTutorMessages} chats), study guides &amp; flashcards</li>
                    <li>✓ Learn (Beta): 2 clinical topics per lecture</li>
                  </ul>
                </div>

                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Pro unlocks</div>
                  <ul className="mt-2 space-y-1.5 text-ink">
                    <li>✓ <strong>Every lecture</strong> — generous monthly AI allowance</li>
                    <li>✓ <strong>Unlimited quizzes</strong>, every choice explained from your own slides</li>
                    <li>✓ <strong>My gaps</strong> — quizzes targeting just the topics you&apos;re shaky on</li>
                    <li>✓ <strong>Every topic in Learn</strong> — your lectures taught one topic at a time</li>
                    <li>✓ <strong>Exam Review</strong> — one cumulative quiz across up to 10 lectures</li>
                    <li>✓ <strong>Listen</strong> — your study guides read aloud on your commute to clinicals</li>
                    <li>✓ Study guides, flashcards, cohort share links &amp; Ask My Notes on every lecture</li>
                  </ul>
                </div>
              </>
            )}

            {account.loaded && !isPro && (
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">Select plan</div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSelectedCycle("monthly")}
                  className={`rounded-2xl border-2 p-4 text-center transition ${
                    selectedCycle === "monthly"
                      ? "border-brand-600 bg-brand-50/60"
                      : "border-brand-100 bg-white hover:border-brand-300"
                  }`}
                >
                  <div className="text-xs font-bold text-brand-900">Monthly</div>
                  <div className="font-display mt-1 text-3xl font-extrabold text-ink">
                    ${PRICING.pro.priceMonthly}
                    <span className="font-sans text-xs font-normal text-ink-soft">/mo</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-soft">billed monthly</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCycle("yearly")}
                  className={`rounded-2xl border-2 p-4 text-center transition ${
                    selectedCycle === "yearly"
                      ? "border-brand-600 bg-brand-50/60"
                      : "border-brand-100 bg-white hover:border-brand-300"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-brand-900">
                    <span>Annual</span>
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-extrabold text-brand-700">
                      Save {PRICING.pro.savingsPercent}%
                    </span>
                  </div>
                  <div className="font-display mt-1 text-3xl font-extrabold text-ink">
                    ${PRICING.pro.priceYearlyMonthly}
                    <span className="font-sans text-xs font-normal text-ink-soft">/mo</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-soft">${PRICING.pro.priceYearlyTotal} charged today</div>
                </button>
              </div>
              <p className="mt-2.5 text-center text-[11px] text-ink-mute">
                Cancel anytime · Your lectures, notes, and flashcards always stay put.
              </p>
            </div>
            )}
          </div>
        </section>
      </div>
      {logoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}
    </div>
  );
}
