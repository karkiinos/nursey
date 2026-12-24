"use client";
import { useBear } from "@/lib/useBear";
import StudyDialog from "@/components/StudyDialog";
import { useEffect, useState } from "react";
import {
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { StudyToy } from "./StudyArt";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { returnTo, useLibraryLink } from "@/lib/kept";
import { useStudentProfile, type GateFeature } from "@/lib/plans";
import { ProGate } from "./Paywall";
import Navbar, { NurseyLogo } from "./Navbar";
import HeardFromModal from "./HeardFromModal";
import LogoutDialog from "./LogoutDialog";
import CurrentYear from "./CurrentYear";
import DailyChest from "./DailyChest";
import { JobChip, JobList, JobToast } from "./BackgroundJobs";

const WORKSPACE_ROUTES = [
  "/calendar",
  "/library",
  "/review",
  "/cards",
  "/upload",
  "/lecture",
  "/quiz",
  "/account",
  "/folder",
  "/closet",
  "/visual",
  "/notes",
];

/** Whole pages that are Pro only. Exam review draws its own preview, and a class folder still lists its lectures. */
const PRO_PAGES: Record<string, GateFeature> = {
  "/calendar": "exam_calendar",
  "/cards": "all_cards",
  "/notes": "all_notes",
  "/closet": "bear",
};
const PRO_NAV = [...Object.keys(PRO_PAGES), "/review"];

/** Only drawn inside the workspace, so public pages never ask for a bear. */
function ChestBadge() {
  return useBear().chestReady ? <small className="crate-badge" title="Your daily chest is ready">1<span className="sr-only"> chest ready</span></small> : null;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const libraryHref = useLibraryLink(path);
  const { profile, hydrated, isPro, account } = useStudentProfile();
  // Today is Pro only, so Free students start in their library.
  const home = account.loaded && !isPro ? "/library" : "/calendar";
  const [collapsed, setCollapsedState] = useState(false);
  // Remember the sidebar choice between visits.
  useEffect(() => setCollapsedState(localStorage.getItem("nursely_sidebar_collapsed") === "1"), []);
  const setCollapsed = (next: boolean) => {
    setCollapsedState(next);
    localStorage.setItem("nursely_sidebar_collapsed", next ? "1" : "0");
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);

  const sendFeedback = async () => {
    if (feedbackBusy) return;
    setFeedbackBusy(true);
    setFeedbackError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: feedbackText, page: window.location.pathname }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Couldn't send that. Please try again.");
      }
      setFeedbackText("");
      setFeedbackSent(true);
    } catch (err) {
      // The message stays in the box so nothing typed is lost.
      setFeedbackError(err instanceof Error ? err.message : "Couldn't send that. Please try again.");
    } finally {
      setFeedbackBusy(false);
    }
  };

  // Apply chosen pastel theme to <html>
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", profile.theme || "sky");
  }, [profile.theme, hydrated]);

  // "Match my device": dark mode whenever the phone/computer is in dark mode, switching live.
  useEffect(() => {
    if (!hydrated) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle("dark", profile.matchDevice && media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [profile.matchDevice, hydrated]);

  // Work that stopped when Nursely was closed carries on, once the page she opened has settled.
  const inWorkspace = WORKSPACE_ROUTES.some((r) => path === r || path.startsWith(r + "/"));
  useEffect(() => {
    if (!inWorkspace) return;
    const t = setTimeout(() => void import("@/lib/resume").then((m) => m.resumeUnfinished()).catch(() => {}), 2500);
    return () => clearTimeout(t);
  }, [inWorkspace]);

  const isAuthPage = path === "/login" || path === "/signup";
  if (isAuthPage || path === "/") return <>{children}</>;

  if (inWorkspace) {
    const initial = (profile.name || profile.email || "N").trim().charAt(0).toUpperCase();
    const displayHandle = profile.email || profile.name || "Future RN";

    const navItems = [
      { href: "/calendar", label: "Today", icon: "calendar" },
      { href: "/library", label: "Library", icon: "books" },
      { href: "/review", label: "Exam review", icon: "target" },
      { href: "/cards", label: "Flashcards", icon: "cards" },
      { href: "/notes", label: "My notes", icon: "notes" },
      { href: "/visual", label: "Visual study", icon: "skull" },
      { href: "/closet", label: "My bear", icon: "bear" },
    ] as const;

    const closeMenu = () => setMobileOpen(false);
    const sidebarContent = (isMobile = false) => {
      const narrow = collapsed && !isMobile;
      return (
        <div className={`study-rail ${narrow ? "narrow" : ""}`}>
          <div className="rail-head">
            <Link href={home} onClick={closeMenu} className="study-logo" aria-label="Nursely">
              <NurseyLogo size={33} />
              {!narrow && "Nursely"}
            </Link>
            {isMobile ? (
              <button aria-label="Close menu" onClick={closeMenu}>
                <X size={20} />
              </button>
            ) : (
              <button
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
              >
                {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
              </button>
            )}
          </div>
          <Link
            className="btn-pink rail-upload"
            href="/upload"
            onClick={closeMenu}
            aria-label="Upload lecture"
            title="Upload lecture"
          >
            <Plus size={20} />
            {!narrow && "Upload lecture"}
          </Link>
          <nav aria-label="Study">
            {navItems.map((item) => {
              const active =
                path === item.href || (item.href === "/visual" && path.startsWith("/visual/")) || (item.href === "/library" && /^\/(lecture|folder|quiz)\//.test(path));
              return (
                <Link
                  key={item.href}
                  href={item.href === "/library" ? libraryHref : item.href}
                  onClick={() => {
                    closeMenu();
                    if (item.href === "/library") returnTo(libraryHref);
                  }}
                  title={narrow ? item.label : undefined}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                >
                  {item.icon === "bear" || item.icon === "skull" ? <span aria-hidden className={`study-toy ${item.icon}-face`} /> : <StudyToy name={item.icon} size={34} />}
                  {!narrow && item.label}
                  {!narrow && account.loaded && !isPro && PRO_NAV.includes(item.href) && <small>Pro</small>}
                  {item.href === "/closet" && isPro && <ChestBadge />}
                </Link>
              );
            })}
          </nav>
          <JobList path={path} narrow={narrow} onOpen={closeMenu} />
          <div className="rail-bottom">
            <button
              aria-label="What's new"
              title="What's new"
              onClick={() => {
                closeMenu();
                setWhatsNewOpen(true);
              }}
            >
              <Sparkles />
              {!narrow && "What's new"}
            </button>
            <button
              aria-label="Send feedback"
              title="Send feedback"
              onClick={() => {
                closeMenu();
                setFeedbackSent(false);
                setFeedbackError("");
                setFeedbackOpen(true);
              }}
            >
              <MessageSquare />
              {!narrow && "Send feedback"}
            </button>
            <Link
              href="/account"
              onClick={closeMenu}
              aria-current={path === "/account" ? "page" : undefined}
              title="Settings"
              aria-label="Settings"
            >
              <Settings />
              {!narrow && "Settings"}
            </Link>
            <div className="rail-user">
              <Link href="/account" onClick={closeMenu} aria-label="My profile">
                <span>{initial}</span>
                {!narrow && <strong className="truncate">{displayHandle}</strong>}
              </Link>
              {!narrow && (
                <button
                  onClick={() => {
                    closeMenu();
                    setLogoutOpen(true);
                  }}
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogOut size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="workspace flex min-h-screen">
        <aside
          className={`sticky top-0 hidden h-dvh shrink-0 overflow-y-auto border-r border-line bg-white transition-[width] duration-200 md:block ${collapsed ? "w-[82px]" : "w-[244px]"}`}
        >
          {sidebarContent()}
        </aside>
        <div className="study-desk min-w-0 flex-1" data-page={path.split("/")[1]}>
          <div className="study-mobile sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 md:hidden">
            <button onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu />
            </button>
            <Link href={home} className="study-logo">
              <NurseyLogo size={28} />
              Nursely
            </Link>
            <div className="flex items-center gap-2">
              <JobChip path={path} onOpen={() => setMobileOpen(true)} />
              <Link href="/upload" aria-label="Upload lecture" className="btn-pink rounded-full p-2">
                <Plus size={19} />
              </Link>
            </div>
          </div>
          {mobileOpen && (
            <StudyDialog label="Menu" drawer onClose={closeMenu}>
              <div className="h-full w-64 overflow-y-auto bg-white shadow-2xl">{sidebarContent(true)}</div>
            </StudyDialog>
          )}
          <main key={path} className="study-main">
            {PRO_PAGES[path] ? <ProGate feature={PRO_PAGES[path]}>{children}</ProGate> : children}
          </main>
          <HeardFromModal />
          <DailyChest path={path} />
          <JobToast path={path} />
        </div>

        {logoutOpen && <LogoutDialog onClose={() => setLogoutOpen(false)} />}

        {/* What's new modal */}
        {whatsNewOpen && (
          <StudyDialog label="What's new" onClose={() => setWhatsNewOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-ink">
                  ✨ What&apos;s new in Nursely
                </h2>
                <button
                  onClick={() => setWhatsNewOpen(false)}
                  className="text-ink-mute hover:text-brand-900"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-ink-soft">
                <li className="tile tile-sky">
                  <div className="font-extrabold text-ink">📖 Lecture Story</div>
                  <div className="text-xs">
                    Didn&apos;t click in class? Read or listen to your lecture in plain words, with your professor&apos;s slides.
                  </div>
                </li>
                <li className="tile tile-butter">
                  <div className="font-extrabold text-ink">⏱️ Exam mode</div>
                  <div className="text-xs">
                    Take any quiz like the real thing: timed, skip around, answers only at the end.
                  </div>
                </li>
                <li className="tile tile-peach">
                  <div className="font-extrabold text-ink">🖼️ See the slide</div>
                  <div className="text-xs">
                    Answers and flashcards now show the slide they came from. You can also download your cards for Anki.
                  </div>
                </li>
                <li className="tile tile-mint">
                  <div className="font-extrabold text-ink">⏳ No more waiting around</div>
                  <div className="text-xs">
                    Start a quiz, guide or exam review, then keep using Nursely. We tell you when it&apos;s ready.
                  </div>
                </li>
                <li className="tile tile-sky">
                  <div className="font-extrabold text-ink">💀 Visual study</div>
                  <div className="text-xs">
                    Typed tests now show a dot for every letter, with soft key sounds you can switch off.
                  </div>
                </li>
                <li className="tile tile-peach">
                  <div className="font-extrabold text-ink">🎁 Daily chests and coins</div>
                  <div className="text-xs">
                    Open a chest every day for coins and things your bear can wear. Day 7 in a row is golden.
                  </div>
                </li>
                <li className="tile tile-mint">
                  <div className="font-extrabold text-ink">🌸 Learn Mode (Beta)</div>
                  <div className="text-xs">
                    Master one nursing topic at a time: Clinical Snapshot → Quick Recall → NCLEX Check.
                  </div>
                </li>
                <li className="tile tile-butter">
                  <div className="font-extrabold text-ink">📝 My notes</div>
                  <div className="text-xs">
                    All your highlights and notes in one place. Tap a highlight to remove it.
                  </div>
                </li>
                <li className="tile tile-lilac">
                  <div className="font-bold text-brand-900">🎨 Cute Pastel Themes</div>
                  <div className="text-xs">
                    Pick Baby blue, Soft pink and more in Settings, under Appearance.
                  </div>
                </li>
                <li className="tile tile-butter">
                  <div className="font-bold text-brand-900">👯‍♀️ Cohort Quiz Share Links</div>
                  <div className="text-xs">
                    Share any quiz with classmates while keeping your own scores private.
                  </div>
                </li>
              </ul>
            </div>
          </StudyDialog>
        )}

        {/* Send feedback modal */}
        {feedbackOpen && (
          <StudyDialog label="Send feedback" onClose={() => setFeedbackOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-ink">💬 Send feedback</h2>
                <button
                  onClick={() => setFeedbackOpen(false)}
                  className="text-ink-mute hover:text-brand-900"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              {feedbackSent ? (
                <div className="py-6 text-center">
                  <div className="text-3xl">💗</div>
                  <p className="mt-2 font-bold text-brand-900">Thank you, Future RN!</p>
                  <p className="text-xs text-ink-soft">
                    We got your message. It helps make Nursely better for every nursing cohort.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendFeedback();
                  }}
                  className="mt-3 space-y-3"
                >
                  <p className="text-xs text-ink-soft">
                    Something broken, a billing problem, or an idea? Tell us! We see the email on your account with your message.
                  </p>
                  <textarea
                    required
                    maxLength={4000}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="e.g. Add NGN Bow-Tie questions or dosage calc cards inside Pharm lectures…"
                    className="h-28 w-full rounded-2xl border border-brand-200 bg-white p-3 text-sm focus:border-brand-500"
                  />
                  {feedbackError && (
                    <p role="alert" className="text-xs font-semibold text-rose-600">
                      {feedbackError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={feedbackBusy}
                    className="btn-pink w-full rounded-full py-2.5 text-sm font-bold disabled:opacity-60"
                  >
                    {feedbackBusy ? "Sending…" : "Send feedback 💗"}
                  </button>
                </form>
              )}
            </div>
          </StudyDialog>
        )}
      </div>
    );
  }

  // Public marketing routes (/pricing, /faq, /dosage, /terms, /privacy, /share)
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
      <footer
        style={{ backgroundColor: "var(--band)" }}
        className="mt-14 border-t border-line text-sm text-ink"
      >
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="grid gap-8 sm:grid-cols-4">
            <div className="space-y-2.5 sm:col-span-2">
              <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold text-ink">
                <NurseyLogo size={28} />
                <span className="font-display">Nursely</span>
              </Link>
              <p className="max-w-sm leading-relaxed text-ink-soft">
                Cute, clinical-grade exam prep made exclusively for nursing students. Turn your
                professor&apos;s own lecture slides and photos into NCLEX-style MC &amp; SATA questions with a
                rationale for every option.
              </p>
            </div>

            <div>
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">
                Product
              </div>
              <ul className="space-y-1.5">
                <li>
                  <Link href="/pricing" className="hover:text-brand-700">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-brand-700">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/calendar" className="hover:text-brand-700">
                    Today &amp; Calendar
                  </Link>
                </li>
                <li>
                  <Link href="/library" className="hover:text-brand-700">
                    Study Library
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-brand-700">
                    Log in
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">
                Free Nursing Tools &amp; Legal
              </div>
              <ul className="space-y-1.5">
                <li>
                  <Link href="/dosage" className="hover:text-brand-700">
                    Dosage Calculation Practice
                  </Link>
                </li>
                <li>
                  <Link href="/upload" className="hover:text-brand-700">
                    Slides to Practice Quiz
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="hover:text-brand-700">
                    Settings &amp; Plan
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-brand-700">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-brand-700">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-brand-100 pt-5 text-[11px] text-ink-mute sm:flex-row sm:items-center">
            <span>© <CurrentYear /> Nursely. Made with 💗 for future RNs.</span>
            <span>
              NCLEX® is a registered trademark of NCSBN. Nursely is not affiliated with or endorsed by NCSBN.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
