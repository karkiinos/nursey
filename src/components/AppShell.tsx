"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStudentProfile } from "@/lib/plans";
import Navbar, { NurseyLogo } from "./Navbar";

const WORKSPACE_ROUTES = ["/calendar", "/library", "/review", "/cards", "/upload", "/lecture", "/quiz", "/account"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { profile, hydrated, update } = useStudentProfile();
  const [collapsed, setCollapsed] = useState(false);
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

  const isAuthPage = path === "/login" || path === "/signup";
  if (isAuthPage) return <>{children}</>;

  const isWorkspaceRoute = WORKSPACE_ROUTES.some((r) => path === r || path.startsWith(r + "/"));

  if (isWorkspaceRoute) {
    const initial = (profile.name || profile.email || "N").trim().charAt(0).toUpperCase();
    const displayHandle = profile.email || profile.name || "Future RN";

    const logout = () => {
      update({ signedIn: false });
      router.push("/");
    };

    const navItems = [
      { href: "/calendar", label: "Today", icon: "📅" },
      { href: "/library", label: "Library", icon: "📄" },
      { href: "/review", label: "Exam Review", icon: "🩺", proBadge: true },
      { href: "/cards", label: "Flashcards", icon: "🎀" },
    ];

    const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
      <div className="flex h-full flex-col justify-between p-3.5">
        <div>
          <div className="mb-5 flex items-center justify-between px-1.5">
            <Link
              href="/calendar"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 text-lg font-bold text-brand-900"
            >
              <NurseyLogo size={28} />
              {(!collapsed || isMobile) && (
                <span className="font-display text-xl">
                  Nursey<span className="text-brand-500">.</span>
                </span>
              )}
            </Link>
            {!isMobile && (
              <button
                onClick={() => setCollapsed((c) => !c)}
                className="grid h-7 w-7 place-items-center rounded-full border border-brand-200/80 bg-white/80 text-xs text-[#7a5467] hover:bg-white hover:text-brand-700"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label="Toggle sidebar"
              >
                {collapsed ? "›" : "‹"}
              </button>
            )}
          </div>

          {(!collapsed || isMobile) && (
            <div className="mb-2 px-2.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9e7a8c]">
              Learning Hub
            </div>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active =
                path === item.href ||
                (item.href === "/library" && (path.startsWith("/lecture/") || path.startsWith("/upload")));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "border border-brand-600/80 bg-white text-brand-900 shadow-xs"
                      : "border border-transparent text-[#5c394b] hover:bg-white/70 hover:text-brand-900"
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.proBadge && (
                        <span className="rounded-md bg-brand-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-brand-700">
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
        <div className="space-y-1 border-t border-brand-200/60 pt-3 text-sm text-[#6b4658]">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setWhatsNewOpen(true);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium hover:bg-white/70 hover:text-brand-900"
          >
            <span>✨</span>
            {(!collapsed || isMobile) && <span>What&apos;s new</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setFeedbackSent(false);
              setFeedbackOpen(true);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium hover:bg-white/70 hover:text-brand-900"
          >
            <span>💬</span>
            {(!collapsed || isMobile) && <span>Send feedback</span>}
          </button>

          <Link
            href="/account"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition ${
              path === "/account"
                ? "bg-white font-bold text-brand-900 shadow-xs"
                : "hover:bg-white/70 hover:text-brand-900"
            }`}
          >
            <span>⚙️</span>
            {(!collapsed || isMobile) && <span>Settings</span>}
          </Link>

          <div className="mt-2 flex items-center gap-2 rounded-xl px-2 py-1.5">
            <Link
              href="/account"
              onClick={() => setMobileOpen(false)}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-brand-200 bg-white text-xs font-bold text-brand-700"
            >
              {initial}
            </Link>
            {(!collapsed || isMobile) && (
              <>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="min-w-0 flex-1 truncate text-xs font-medium text-[#5c394b] hover:text-brand-800"
                >
                  {displayHandle}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Log out"
                  aria-label="Log out"
                  className="rounded-lg p-1 text-xs text-[#8a6578] hover:bg-white hover:text-brand-700"
                >
                  ↪
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );

    return (
      <div className="flex min-h-screen">
        {/* Desktop left sidebar */}
        <aside
          style={{ backgroundColor: "var(--sidebar-bg)" }}
          className={`sticky top-0 hidden h-screen shrink-0 border-r border-brand-200/60 transition-all md:block ${
            collapsed ? "w-[74px]" : "w-[236px]"
          }`}
        >
          <SidebarContent />
        </aside>

        {/* Mobile header + slide-over drawer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-30 flex items-center justify-between border-b border-brand-200/60 bg-[#fff8fa]/95 px-4 py-2.5 backdrop-blur md:hidden">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-brand-200 bg-white px-2.5 py-1.5 text-sm font-bold text-brand-800"
              aria-label="Open menu"
            >
              ☰
            </button>
            <Link href="/calendar" className="flex items-center gap-2 font-display text-lg font-bold text-brand-900">
              <NurseyLogo size={26} />
              <span>Nursey<span className="text-brand-500">.</span></span>
            </Link>
            <Link href="/upload" className="btn-pink rounded-full px-3 py-1 text-xs font-bold">
              + Upload
            </Link>
          </div>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden" onClick={() => setMobileOpen(false)}>
              <div
                style={{ backgroundColor: "var(--sidebar-bg)" }}
                className="h-full w-64 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <SidebarContent isMobile />
              </div>
              <div className="flex-1 bg-[#331022]/35 backdrop-blur-xs" />
            </div>
          )}

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-8">{children}</main>
        </div>

        {/* What's new modal */}
        {whatsNewOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-[#331022]/40 p-4 backdrop-blur-xs" onClick={() => setWhatsNewOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-brand-950">✨ What&apos;s new in Nursey</h2>
                <button onClick={() => setWhatsNewOpen(false)} className="text-[#8a6578] hover:text-brand-900">✕</button>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#5c394b]">
                <li className="rounded-2xl bg-brand-50/70 p-3">
                  <div className="font-bold text-brand-900">🌸 Learn Mode (Beta)</div>
                  <div className="text-xs">Master one nursing topic at a time: Clinical Snapshot → Quick Recall → NCLEX Check.</div>
                </li>
                <li className="rounded-2xl bg-brand-50/70 p-3">
                  <div className="font-bold text-brand-900">🎨 Cute Pastel Themes</div>
                  <div className="text-xs">Switch between Blush Rose, Lavender Cloud, Peach Cream, and Scrub Mint in Settings.</div>
                </li>
                <li className="rounded-2xl bg-brand-50/70 p-3">
                  <div className="font-bold text-brand-900">👯‍♀️ Cohort Quiz Share Links</div>
                  <div className="text-xs">Share any quiz with classmates while keeping your own scores private.</div>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Send feedback modal */}
        {feedbackOpen && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-[#331022]/40 p-4 backdrop-blur-xs" onClick={() => setFeedbackOpen(false)}>
            <div className="card-cute w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-brand-950">💬 Send feedback</h2>
                <button onClick={() => setFeedbackOpen(false)} className="text-[#8a6578] hover:text-brand-900">✕</button>
              </div>
              {feedbackSent ? (
                <div className="py-6 text-center">
                  <div className="text-3xl">💗</div>
                  <p className="mt-2 font-bold text-brand-900">Thank you, Future RN!</p>
                  <p className="text-xs text-[#6b4658]">Your idea helps make Nursey better for every nursing cohort.</p>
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
                  <p className="text-xs text-[#6b4658]">
                    Wish Nursey had a specific nursing feature, clinical sheet, or question style? Tell us!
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
      <main className={isLanding ? "flex-1" : "mx-auto w-full max-w-5xl flex-1 px-4 py-6"}>{children}</main>
      <footer className="mt-14 border-t border-brand-200/60 bg-white/75 text-xs text-[#7a5467]">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="grid gap-8 sm:grid-cols-4">
            <div className="space-y-2.5 sm:col-span-2">
              <Link href="/" className="inline-flex items-center gap-2 text-lg font-bold text-brand-900">
                <NurseyLogo size={28} />
                <span className="font-display">
                  Nursey<span className="text-brand-500">.</span>
                </span>
              </Link>
              <p className="max-w-sm leading-relaxed text-[#7a5467]">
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

          <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-brand-100 pt-5 text-[11px] text-[#9e7a8c] sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Nursey. Made with 💗 for future RNs.</span>
            <span>NCLEX® is a registered trademark of NCSBN. Nursey is not affiliated with or endorsed by NCSBN.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
