import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import AppShell from "@/components/AppShell";
import InAppGate from "@/components/InAppGate";
import SiteAnalytics from "@/components/SiteAnalytics";
import "./globals.css";

import "./workspace.css";

export const metadata: Metadata = {
  title: "Nursely — study what your professor actually taught",
  description:
    "Turn your nursing lecture slides, notes, and whiteboard photos into NCLEX-style MC & SATA practice quizzes with rationales for every choice, med tables, labs, and flashcards.",
  appleWebApp: { capable: true, title: "Nursely", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#c2e3ff", width: "device-width", initialScale: 1 };

// Runs before the page paints, so a dark-mode student never sees a flash of the light theme.
const THEME_BOOT = `try{var p=JSON.parse(localStorage.getItem("nursey_student_profile_v1")||"{}");var d=document.documentElement;if(p.theme)d.setAttribute("data-theme",p.theme);if(p.matchDevice&&matchMedia("(prefers-color-scheme: dark)").matches)d.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <AppShell>{children}</AppShell>
        <InAppGate />
        <SiteAnalytics />
      </body>
    </html>
  );
}
