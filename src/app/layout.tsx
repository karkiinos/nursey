import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import AppShell from "@/components/AppShell";
import "./globals.css";

const body = Nunito({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-body", display: "swap" });
const heading = Fredoka({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-heading-face", display: "swap" });

export const metadata: Metadata = {
  title: "Nursely — study what your professor actually taught",
  description:
    "Turn your nursing lecture slides, notes, and whiteboard photos into NCLEX-style MC & SATA practice quizzes with rationales for every choice, med tables, labs, and flashcards.",
  appleWebApp: { capable: true, title: "Nursely", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f7b6c8", width: "device-width", initialScale: 1 };

// Runs before the page paints, so a dark-mode student never sees a flash of the light theme.
const THEME_BOOT = `try{var p=JSON.parse(localStorage.getItem("nursey_student_profile_v1")||"{}");var d=document.documentElement;if(p.theme)d.setAttribute("data-theme",p.theme);if(p.matchDevice&&matchMedia("(prefers-color-scheme: dark)").matches)d.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
