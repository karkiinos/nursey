import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="card-cute mx-auto max-w-3xl space-y-4 rounded-3xl p-7 text-sm leading-relaxed text-ink-soft">
      <h1 className="font-display text-4xl font-extrabold text-ink">Terms of Service</h1>
      <p className="text-xs text-ink-mute">Effective December 14, 2026 · Nursely</p>
      <p>Nursely helps nursing students review their own lecture materials with study guides, practice quizzes and flashcards. By creating an account or using Nursely, you agree to these terms.</p>
      <h2 className="font-bold text-brand-900">1. Educational use only</h2>
      <p>
        Nursely is a study aid. It does not give medical advice, diagnoses or patient-care instructions. Always check clinical decisions against your textbook, your instructor and your facility&apos;s protocols.
      </p>
      <h2 className="font-bold text-brand-900">2. AI-generated content</h2>
      <p>
        Study guides, questions, answers and tutor replies are written by AI and can contain mistakes. Check anything important against your course materials. Nursely does not guarantee any exam result or grade.
      </p>
      <h2 className="font-bold text-brand-900">3. What you upload</h2>
      <p>
        Only upload material you are allowed to use. Never upload patient records or anything that could identify a patient. Your lecture material stays yours.
      </p>
      <h2 className="font-bold text-brand-900">4. Your account</h2>
      <p>
        Keep your login to yourself. One account is for one student. We may suspend accounts that are shared, resold, or used to abuse or get around the limits of the service.
      </p>
      <h2 className="font-bold text-brand-900">5. Free and Pro plans</h2>
      <p>
        The free plan is a one-time trial: 1 lecture upload and a small AI allowance for the life of your account. It does not renew each month. Future RN Pro includes a larger AI allowance every month; if you use it up, the AI features pause until the 1st of the next month. Either way, everything you already made keeps working.
      </p>
      <h2 className="font-bold text-brand-900">6. Payment and renewal</h2>
      <p>
        Pro is charged in US dollars through Stripe. It renews automatically every month or every year, depending on the plan you pick, until you cancel. If we change the price, we will tell you before it applies to your subscription.
      </p>
      <h2 className="font-bold text-brand-900">7. Canceling</h2>
      <p>
        You can cancel anytime from your Account page. You keep Pro until the end of the period you already paid for, and you are not charged again.
      </p>
      <h2 className="font-bold text-brand-900">8. No refunds</h2>
      <p>
        All payments are final. We do not give refunds or credits for partly used months or years, unused features, or forgotten cancellations, except where the law requires it. You can try Nursely on the free plan before you pay.
      </p>
      <h2 className="font-bold text-brand-900">9. Changes to Nursely</h2>
      <p>
        We may update Nursely or these terms. The date at the top shows when the terms last changed.
      </p>
      <h2 className="font-bold text-brand-900">10. Non-affiliation</h2>
      <p>
        NCLEX® is a registered trademark of the National Council of State Boards of Nursing (NCSBN). Nursely is not affiliated with or endorsed by NCSBN.
      </p>
      <div className="pt-2">
        <Link href="/" className="font-bold text-brand-700 hover:underline">← Back to Nursely</Link>
      </div>
    </div>
  );
}
