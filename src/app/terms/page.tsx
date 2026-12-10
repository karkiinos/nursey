import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="card-cute mx-auto max-w-3xl space-y-4 rounded-3xl p-7 text-sm leading-relaxed text-ink-soft">
      <h1 className="font-display text-4xl font-extrabold text-ink">Terms of Service</h1>
      <p className="text-xs text-ink-mute">Effective Date: Launch Draft · Nursely</p>
      <p>
        Nursely is an educational study companion designed to help nursing students review their own lecture materials through practice quizzes, study guides, and flashcards.
      </p>
      <h2 className="font-bold text-brand-900">1. Educational Use Only</h2>
      <p>
        Nursely is strictly a study aid and does not provide medical advice, clinical diagnosis, or patient-care instructions. Always verify clinical decisions against your course textbook, instructor, and facility protocols. Never upload protected health information (PHI) or real patient records.
      </p>
      <h2 className="font-bold text-brand-900">2. Subscriptions &amp; Cancellation</h2>
      <p>
        Free Starter accounts include 1 lecture upload at no cost. Future RN Pro subscriptions renew monthly or yearly until canceled. You can cancel anytime from Account Settings, and your saved study library remains accessible on the Starter plan.
      </p>
      <h2 className="font-bold text-brand-900">3. Non-Affiliation</h2>
      <p>
        NCLEX® is a registered trademark of the National Council of State Boards of Nursing (NCSBN). Nursely is not affiliated with or endorsed by NCSBN.
      </p>
      <div className="pt-2">
        <Link href="/" className="font-bold text-brand-700 hover:underline">← Back to Nursely</Link>
      </div>
    </div>
  );
}
