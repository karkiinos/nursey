import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="card-cute mx-auto max-w-3xl space-y-4 rounded-3xl p-7 text-sm leading-relaxed text-ink-soft">
      <h1 className="font-display text-4xl font-extrabold text-ink">Privacy Policy</h1>
      <p className="text-xs text-ink-mute">Effective December 21, 2026 · Nursely</p>
      <p>This page explains what Nursely stores, where it goes, and what stays on your device.</p>
      <h2 className="font-bold text-brand-900">1. What stays on your device</h2>
      <p>
        Your lectures, notes, study guides, flashcards, quizzes and scores are saved in your own browser, not in your Nursely account. They do not follow you to another device, and clearing your browser data deletes them.
      </p>
      <h2 className="font-bold text-brand-900">2. What we store in your account</h2>
      <p>
        We store your email address, your plan and subscription status, and how much of your monthly allowance you have used. We also save how your bear is dressed, the items and coins you have collected, the day you last opened a chest, how many days in a row you opened one, and how much time you spent on anatomy practice today. If you sign in with Google, we also receive basic profile details such as your name. If you send us feedback, we store your message with your email address. Accounts and logins run on Google Firebase. You can delete your account any time from your Account page.
      </p>
      <h2 className="font-bold text-brand-900">3. What is sent to the AI</h2>
      <p>
        When you upload a lecture, make a quiz, guide or flashcards, or ask the tutor a question, your lecture content, your messages and, for quizzes, the notes and highlights you made on that lecture are sent through our server to Anthropic, the company behind the Claude AI, to create the result. We do not save that content in your Nursely account.
      </p>
      <h2 className="font-bold text-brand-900">4. Payments</h2>
      <p>
        Stripe handles payments. Your card details go directly to Stripe, and Nursely never sees or stores your full card number.
      </p>
      <h2 className="font-bold text-brand-900">5. Shared quizzes</h2>
      <p>
        A quiz share link contains the questions, answers and explanations. Anyone with the link can open it. Your scores and study history are not included.
      </p>
      <h2 className="font-bold text-brand-900">6. Cookies and hosting</h2>
      <p>
        We use a login cookie to keep you signed in. Nursely is hosted on Vercel, which, like most hosts, processes technical details such as IP addresses to run the site. We also use Vercel Web Analytics to count visits: which pages are opened, the site that linked to us, the country, and the type of device and browser. It uses no cookies, and we do not send it your name, email or study content.
      </p>
      <h2 className="font-bold text-brand-900">7. No selling of your data</h2>
      <p>
        We do not sell your personal information. We share it only with the services named on this page, so that Nursely works, or when the law requires it.
      </p>
      <h2 className="font-bold text-brand-900">8. No patient data</h2>
      <p>
        Do not upload patient charts, clinical sheets with identifiers, or any other information that could identify a patient.
      </p>
      <div className="pt-2">
        <Link href="/" className="font-bold text-brand-700 hover:underline">← Back to Nursely</Link>
      </div>
    </div>
  );
}
