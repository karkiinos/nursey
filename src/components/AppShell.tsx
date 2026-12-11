"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStudentProfile } from "@/lib/plans";
import { signOut } from "@/lib/billing";
import Navbar, { NurseyLogo } from "./Navbar";
import HeardFromModal from "./HeardFromModal";

const WORKSPACE_ROUTES = ["/calendar", "/library", "/review", "/cards", "/upload", "/lecture", "/quiz", "/account", "/folder"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { profile, hydrated } = useStudentProfile();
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

  // Apply chosen pastel theme to <html>
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", profile.theme || "blush");
  }, [profile.theme, hydrated]);

  // "Match my device": dark mode whenever the phone/computer is in dark mode, switching live.
  useEffect(() => {
    if (!hydrated) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", profile.matchDevice && media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [profile.matchDevice, hydrated]);

  const isAuthPage = path === "/login" || path === "/signup" || path === "/reset-password";
  if (isAuthPage) return <>{children}</>;

  const isWorkspaceRoute = WORKSPACE_ROUTES.some((r) => path === r || path.startsWith(r + "/"));

  if (isWorkspaceRoute) {
    const initial = (profile.name || profile.email || "N").trim().charAt(0).toUpperCase();
    const displayHandle = profile.email || profile.name || "Future RN";

    const logout = async () => {
      await signOut();
      router.push("/");
      router.refresh();
    };

    const navItems = [
      { href: "/calendar", label: "Today", icon: "📅", bubble: "pastel-butter" },
      { href: "/library", label: "Library", icon: "📚", bubble: "pastel-lav" },
      { href: "/review", label: "Exam Review", icon: "🩺", bubble: "pastel-mint", proBadge: true },
      { href: "/cards", label: "Flashcards", icon: "🎀", bubble: "pastel-peach" },
    ];

    // A plain render function, not a component: defining a component inside render
    // made React rebuild the whole sidebar on every update (the flicker on open/close).
    const sidebarContent = (isMobile = false) => {
      const narrow = collapsed && !isMobile;
      return (
      <div className={`flex h-full flex-col justify-between py-3.5 ${narrow ? "px-2.5" : "px-3.5"}`}>
        <div>
          <div className={`mb-5 flex items-center gap-2 ${narrow ? "flex-col" : "justify-between px-1.5"}`}>
            <Link
              href="/calendar"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 text-lg font-extrabold text-ink"
            >
              <NurseyLogo size={28} />
              {!narrow && (
                <span className="font-display text-xl">
                  Nursely<span className="text-brand-500">.</span>
                </span>
              )}
            </Link>
            {!isMobile && (
              <button
                onClick={() => setCollapsed(!collapsed)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1.5px] border-line bg-white text-ink-soft transition hover:bg-brand-100 hover:text-ink"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {collapsed ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}
                </svg>
              </button>
            )}
          </div>

          {!narrow && (
            <div className="mb-2 px-2.5 text-[11px] font-black uppercase tracking-[0.16em] text-ink/70">
              Learning Hub
            </div>
          )}

          <nav className="space-y-2">
            {navItems.map((item) => {
              const active =
                path === item.href ||
                (item.href === "/library" && (path.startsWith("/lecture/") || path.startsWith("/folder/") || path.startsWith("/upload")));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={narrow ? item.label : undefined}
                  className={`flex items-center gap-2.5 rounded-full py-1.5 font-display ${narrow ? "justify-center px-0" : "px-2"} text-[15px] font-semibold transition ${
                    active
                      ? "border-[1.5px] border-line bg-white text-ink shadow-sm"
                      : "border-[1.5px] border-transparent text-ink hover:bg-white/60"
                  }`}
                >
                  <span className={`icon-bubble text-sm ${item.bubble}`}>{item.icon}</span>
                  {!narrow && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.proBadge && (
                        <span className="rounded-full border-[1.5px] border-line bg-butter px-2 py-0.5 font-sans text-[9px] font-black uppercase tracking-wide text-ink">
                          PRO
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom utility links + user row */}
        <div className="space-y-1 border-t border-dashed border-line pt-3 text-sm text-ink">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setWhatsNewOpen(true);
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl py-2 text-left text-xs font-medium hover:bg-white/60 hover:text-ink ${narrow ? "justify-center" : "px-2.5"}`}
          >
            <span>✨</span>
            {!narrow && <span>What&apos;s new</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setFeedbackSent(false);
              setFeedbackOpen(true);
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl py-2 text-left text-xs font-medium hover:bg-white/60 hover:text-ink ${narrow ? "justify-center" : "px-2.5"}`}
          >
            <span>💬</span>
            {!narrow && <span>Send feedback</span>}
          </button>

          <Link
            href="/account"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-xl py-2 text-xs font-medium transition ${narrow ? "justify-center" : "px-2.5"} ${
              path === "/account"
                ? "bg-white font-bold text-brand-900 shadow-xs"
                : "hover:bg-white/60 hover:text-ink"
            }`}
          >
            <span>⚙️</span>
            {!narrow && <span>Settings</span>}
          </Link>

          <div className={`mt-2 flex items-center gap-2 rounded-xl py-1.5 ${narrow ? "justify-center" : "px-2"}`}>
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1.5px] border-line bg-butter text-xs font-black text-ink"
            >
              {initial}
            </Link>
            {!narrow && (
              <>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="min-w-0 flex-1 truncate text-xs font-medium text-ink-soft hover:text-brand-800"
                >
                  {displayHandle}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Log out"
                  aria-label="Log out"
                  className="rounded-lg p-1 text-xs text-ink-mute hover:bg-white hover:text-brand-700"
                >
                  ↪
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      );
    };

    return (
      <div className="flex min-h-screen">
        {/* Desktop left sidebar */}
        <aside
          style={{ backgroundColor: "var(--sidebar-bg)" }}
          className={`sticky top-0 hidden h-screen shrink-0 overflow-hidden border-r border-line transition-[width] duration-200 md:block ${
            collapsed ? "w-[76px]" : "w-[236px]"
          }`}
        >
          {sidebarContent()}
        </aside>

        {/* Mobile header + slide-over drawer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div style={{ backgroundColor: "var(--sidebar-bg)" }} className="sticky top-0 z-30 flex items-center justify-between border-b border-line px-4 py-2.5 md:hidden">
            <button
              onClick={() => setMobileOpen(true)}
              className="btn-soft rounded-xl px-2.5 py-1 text-sm font-black"
              aria-label="Open menu"
            >
              ☰
            </button>
            <Link href="/calendar" className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
              <NurseyLogo size={26} />
              <span>Nursely<span className="text-brand-500">.</span></span>
            </Link>
            <Link href="/upload" className="btn-pink rounded-full px-3 py-1 text-xs font-extrabold">
              + Upload
            </Link>
          </div>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden" onClick={() => setMobileOpen(false)}>
              <div
                style={{ backgroundColor: "var(--sidebar-bg)" }}
                className="h-full w-64 border-r border-line shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                {sidebarContent(true)}
              </div>
              <div className="flex-1 bg-ink/35 backdrop-blur-xs" />
            </div>
          )}

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-10 sm:py-12">{children}</main>
          <HeardFromModal />
        </div>

        {/* What's new modal */}
        {whatsNewOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-xs" onClick={() => setWhatsNewOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-ink">✨ What&apos;s new in Nursely</h2>
                <button onClick={() => setWhatsNewOpen(false)} className="text-ink-mute hover:text-brand-900">✕</button>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-ink-soft">
                <li className="tile tile-mint">
                  <div className="font-extrabold text-ink">🌸 Learn Mode (Beta)</div>
                  <div className="text-xs">Master one nursing topic at a time: Clinical Snapshot → Quick Recall → NCLEX Check.</div>
                </li>
                <li className="tile tile-lilac">
                  <div className="font-bold text-brand-900">🎨 Cute Pastel Themes</div>
                  <div className="text-xs">Switch between Blush Rose, Lavender Cloud, Peach Cream, and Scrub Mint in Settings.</div>
                </li>
                <li className="tile tile-butter">
                  <div className="font-bold text-brand-900">👯‍♀️ Cohort Quiz Share Links</div>
                  <div className="text-xs">Share any quiz with classmates while keeping your own scores private.</div>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Send feedback modal */}
        {feedbackOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-xs" onClick={() => setFeedbackOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-ink">💬 Send feedback</h2>
                <button onClick={() => setFeedbackOpen(false)} className="text-ink-mute hover:text-brand-900">✕</button>
              </div>
              {feedbackSent ? (
                <div className="py-6 text-center">
                  <div className="text-3xl">💗</div>
                  <p className="mt-2 font-bold text-brand-900">Thank you, Future RN!</p>
                  <p className="text-xs text-ink-soft">Your idea helps make Nursely better for every nursing cohort.</p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFeedbackText("");
                    setFeedbackSent(true);
                  }}
                  className="mt-3 space-y-3"
                >
                  <p className="text-xs text-ink-soft">
                    Wish Nursely had a specific nursing feature, clinical sheet, or question style? Tell us!
                  </p>
                  <textarea
                    required
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="e.g. Add NGN Bow-Tie questions or dosage calc cards inside Pharm lectures…"
                    className="h-28 w-full rounded-2xl border border-brand-200 bg-white p-3 text-sm focus:border-brand-500 focus:outline-none"
                  />
                  <button type="submit" className="btn-pink w-full rounded-full py-2.5 text-sm font-bold">
                    Send feedback 💗
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Public marketing routes (/, /pricing, /faq, /dosage, /terms, /privacy, /share)
  const isLanding = path === "/";
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className={isLanding ? "flex-1" : "mx-auto w-full max-w-5xl flex-1 px-4 py-10"}>{children}</main>
      <footer style={{ backgroundColor: "var(--band)" }} className="mt-14 border-t border-line text-sm text-ink">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="grid gap-8 sm:grid-cols-4">
            <div className="space-y-2.5 sm:col-span-2">
              <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold text-ink">
                <NurseyLogo size={28} />
                <span className="font-display">
                  Nursely<span className="text-brand-500">.</span>
                </span>
              </Link>
              <p className="max-w-sm leading-relaxed text-ink-soft">
                Cute, clinical-grade exam prep made exclusively for nursing students. Turn your professor&apos;s own lecture slides and photos into NCLEX-style MC &amp; SATA questions with a rationale for every option.
              </p>
            </div>

            <div>
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">Product</div>
              <ul className="space-y-1.5">
                <li><Link href="/pricing" className="hover:text-brand-700">Pricing</Link></li>
                <li><Link href="/faq" className="hover:text-brand-700">FAQ</Link></li>
                <li><Link href="/calendar" className="hover:text-brand-700">Today &amp; Calendar</Link></li>
                <li><Link href="/library" className="hover:text-brand-700">Study Library</Link></li>
                <li><Link href="/login" className="hover:text-brand-700">Log in</Link></li>
              </ul>
            </div>

            <div>
              <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-700">Free Nursing Tools &amp; Legal</div>
              <ul className="space-y-1.5">
                <li><Link href="/dosage" className="hover:text-brand-700">Dosage Calculation Practice</Link></li>
                <li><Link href="/upload" className="hover:text-brand-700">Slides to Practice Quiz</Link></li>
                <li><Link href="/account" className="hover:text-brand-700">Settings &amp; Plan</Link></li>
                <li><Link href="/terms" className="hover:text-brand-700">Terms of Service</Link></li>
                <li><Link href="/privacy" className="hover:text-brand-700">Privacy Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-brand-100 pt-5 text-[11px] text-ink-mute sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Nursely. Made with 💗 for future RNs.</span>
            <span>NCLEX® is a registered trademark of NCSBN. Nursely is not affiliated with or endorsed by NCSBN.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
