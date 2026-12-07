import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="card-cute mx-auto max-w-3xl space-y-4 rounded-3xl p-7 text-sm leading-relaxed text-[#5c394b]">
      <h1 className="font-display text-3xl font-bold text-brand-950">Privacy Policy</h1>
      <p className="text-xs text-[#8a6578]">Effective Date: Launch Draft · Nursey</p>
      <p>
        Your lecture slides, personal notes, quiz scores, and flashcards belong to you.
      </p>
      <h2 className="font-bold text-brand-900">1. Local-First Storage</h2>
      <p>
        In the current preview build, your lectures, notes, flashcards, and quiz attempts are stored directly in your browser (IndexedDB). When cloud sync is enabled, study data is stored privately under your student account.
      </p>
      <h2 className="font-bold text-brand-900">2. Private Quiz Scores</h2>
      <p>
        When you share a quiz link with nursing classmates, only the questions and rationales are shared — your scores and study history remain private.
      </p>
      <h2 className="font-bold text-brand-900">3. No Patient Data</h2>
      <p>
        Please do not upload patient charts, clinical shift sheets with identifiers, or any HIPAA-protected information.
      </p>
      <div className="pt-2">
        <Link href="/" className="font-bold text-brand-700 hover:underline">← Back to Nursey</Link>
      </div>
    </div>
  );
}
