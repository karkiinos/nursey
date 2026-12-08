import type { Metadata, Viewport } from "next";
import { Nunito, Poppins } from "next/font/google";
import AppShell from "@/components/AppShell";
import "./globals.css";

const body = Nunito({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-body", display: "swap" });
const heading = Poppins({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-heading-face", display: "swap" });

export const metadata: Metadata = {
  title: "Nursey — study what your professor actually taught",
  description:
    "Turn your nursing lecture slides, notes, and whiteboard photos into NCLEX-style MC & SATA practice quizzes with rationales for every choice, med tables, labs, and flashcards.",
  appleWebApp: { capable: true, title: "Nursey", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f8bccd", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
