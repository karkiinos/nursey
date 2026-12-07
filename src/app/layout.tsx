import type { Metadata, Viewport } from "next";
import AppShell from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nursey — the cuter, smarter way through nursing school",
  description:
    "Turn your nursing lecture slides, notes, and whiteboard photos into NCLEX-style MC & SATA practice quizzes with rationales for every choice, med tables, labs, and flashcards.",
  appleWebApp: { capable: true, title: "Nursey", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#fff8fa", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
