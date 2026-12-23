"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStudentProfile } from "@/lib/plans";

import { HeartPulse } from "lucide-react";

export function NurseyLogo({ size = 32 }: { size?: number }) {
  return <HeartPulse className="app-heart" size={size} strokeWidth={1.65} fill="var(--color-brand-500)" color="white" aria-hidden />;
}

const APP_NAV = [
  { href: "/library", label: "Library", short: "Library" },
  { href: "/calendar", label: "Today", short: "Today" },
  { href: "/review", label: "Exam review", short: "Review" },
  { href: "/cards", label: "Flashcards", short: "Cards" },
  { href: "/pricing", label: "Pricing", short: "Pro" },
];

export default function Navbar() {
  const path = usePathname();
  const { profile, isPro, hydrated } = useStudentProfile();

  const isPublicPage =
    path === "/" ||
    path === "/pricing" ||
    path === "/faq" ||
    path === "/dosage" ||
    path === "/terms" ||
    path === "/privacy" ||
    path === "/share";

  const showPublicNav = isPublicPage && (!hydrated || !profile.signedIn);

  return (
    <header
      className="sticky top-0 z-30 px-3 pt-3 pb-2 sm:px-5"
      style={{ background: "linear-gradient(to bottom, var(--bg-canvas) 70%, transparent)" }}
    >
      <div className="card-cute mx-auto flex max-w-6xl items-center gap-2 rounded-full bg-cream/95 py-2 pr-2 pl-4 backdrop-blur-md sm:gap-4">
        <Link
          href={hydrated && profile.signedIn ? "/library" : "/"}
          className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink"
        >
          <NurseyLogo />
          <span className="font-display">
            Nursely
          </span>
        </Link>

        {showPublicNav ? (
          <>
            <nav className="mx-auto hidden items-center gap-6 text-sm font-bold text-ink-soft md:flex">
              {path === "/" ? (
                <>
                  <a href="#how" className="hover:text-brand-700">How it works</a>
                  <a href="#faq" className="hover:text-brand-700">FAQ</a>
                  <Link href="/pricing" className="hover:text-brand-700">Pricing</Link>
                  <Link href="/dosage" className="hover:text-brand-700">Dosage calc</Link>
                </>
              ) : (
                <>
                  <Link href="/#how" className="hover:text-brand-700">How it works</Link>
                  <Link href="/faq" className={path === "/faq" ? "font-bold text-brand-700" : "hover:text-brand-700"}>FAQ</Link>
                  <Link href="/pricing" className={path === "/pricing" ? "font-bold text-brand-700" : "hover:text-brand-700"}>Pricing</Link>
                  <Link href="/dosage" className={path === "/dosage" ? "font-bold text-brand-700" : "hover:text-brand-700"}>Dosage calc</Link>
                </>
              )}
            </nav>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <details className="relative md:hidden">
                <summary className="btn-soft grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full text-sm font-black [&::-webkit-details-marker]:hidden" aria-label="Menu">
                  ☰
                </summary>
                <div className="card-cute absolute right-0 mt-3 flex w-48 flex-col gap-1 rounded-2xl bg-white p-2 text-sm font-bold">
                  <Link href="/#how" className="rounded-xl px-3 py-2 hover:bg-blush">How it works</Link>
                  <Link href="/faq" className="rounded-xl px-3 py-2 hover:bg-blush">FAQ</Link>
                  <Link href="/pricing" className="rounded-xl px-3 py-2 hover:bg-blush">Pricing</Link>
                  <Link href="/dosage" className="rounded-xl px-3 py-2 hover:bg-blush">Dosage calc</Link>
                  <Link href="/login" className="rounded-xl px-3 py-2 hover:bg-blush">Log in</Link>
                </div>
              </details>
              <Link
                href="/login"
                className="hidden rounded-full px-3 py-1.5 text-sm font-extrabold text-ink hover:bg-brand-100 sm:inline-block"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="btn-pink rounded-full px-5 py-2 text-sm font-extrabold"
              >
                Start free
              </Link>
            </div>
          </>
        ) : (
          <nav className="ml-auto flex items-center gap-1 text-sm">
            <div className="hidden items-center gap-1 md:flex">
              {APP_NAV.map((item) => {
                const active = path.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-full px-3 py-1.5 font-medium transition ${
                      active
                        ? "bg-brand-200 font-extrabold text-ink"
                        : "font-bold text-ink-soft hover:bg-brand-100 hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <Link
              href={hydrated && isPro ? "/calendar" : "/library"}
              className="rounded-full btn-soft px-3 py-1.5 text-xs font-bold text-ink md:hidden"
            >
              Open app
            </Link>

            <Link
              href="/account"
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition md:inline-flex ${
                hydrated && isPro
                  ? "border-lavender-200 bg-lavender-50 text-lavender-700 hover:bg-lavender-100"
                  : "border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
              }`}
              title="Settings & Plan"
            >
              {hydrated && isPro ? "✨ Pro RN" : "Starter"}
            </Link>

            <Link
              href="/upload"
              className="btn-pink rounded-full px-4 py-1.5 text-xs font-extrabold sm:text-sm"
            >
              + Upload
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
