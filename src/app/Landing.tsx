"use client";
import BearItem from "@/components/BearItem";
import Coin from "@/components/Coin";
import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import RetypedHeadline from "@/components/RetypedHeadline";
import StudyPreview from "@/components/StudyPreview";
import CurrentYear from "@/components/CurrentYear";
import { itemById, RARITIES } from "@/lib/bear";
import { FREE_VISUAL_MINUTES, PRICING, useStudentProfile } from "@/lib/plans";
import {
  ArrowRight,
  Menu,
  X,
  Plus,
  Heart,
  HeartPulse,
  CircleCheck,
  MonitorSmartphone,
  Play,
  Check,
} from "lucide-react";

// Nothing on this page runs 3D or a script while it scrolls, so it stays smooth on cheap phones.
// The anatomy game only loads once someone asks to play.
const AnatomyDemo = dynamic(() => import("@/components/AnatomyDemo"), { ssr: false });

const PRIZES = ["dandelion", "strawberry", "frog", "crown"];
/** Pictures in public/anatomy/sets.webp, five in a row. */
const LESSONS = [["Skull", 0], ["Chest", 9], ["Hand", 5], ["Shoulder", 11], ["Neck", 8], ["Knee", 16]] as const;

const STEPS = [
  {
    n: "1",
    title: "Upload your lecture",
    body: "Your professor's slides, Word notes, or photos of handouts and the whiteboard.",
  },
  {
    n: "2",
    title: "Highlight what matters",
    body: "Your study guide has the meds, labs, red flags and exam traps. Turn any line into your own flashcard.",
  },
  {
    n: "3",
    title: "Quiz until it sticks",
    body: "NCLEX-style multiple choice and SATA. Every answer explained. Missed questions come back.",
  },
];

const COMPARE = [
  {
    course: "Pharmacology",
    generic: "What class of drug is spironolactone?",
    nursely:
      "A client on spironolactone starts using a salt substitute. What should the nurse do first?",
  },
  {
    course: "Med-Surg",
    generic: "List three symptoms of pulmonary edema.",
    nursely: "Which client should the nurse see first: 2+ ankle edema, or new crackles with SpO₂ 88%?",
  },
  {
    course: "Fundamentals",
    generic: "What does delegation mean in nursing?",
    nursely: "Which tasks can the RN delegate to assistive personnel? Select all that apply.",
  },
];

const FEATURES = [
  {
    title: "Exam countdown",
    body: "Add your exam dates and get a daily plan that works around clinical shifts.",
  },
  {
    title: "Exam review",
    body: "Up to 10 lectures in one practice exam before midterms and finals.",
  },
  {
    title: "Quiz my gaps",
    body: "Every topic rated, then a quick drill on just your weak spots.",
  },
  {
    title: "Listen on your commute",
    body: "Your study guide read aloud on the drive to clinicals.",
  },
  {
    title: "Learn mode",
    body: "One topic at a time: a quick lesson, recall cards, then a check question.",
  },
  {
    title: "Share with your cohort",
    body: "Send one link and your classmates take the same quiz.",
  },
];

const FAQ_ITEMS = [
  {
    q: "What can I upload?",
    a: "PDFs, PowerPoint, Word, text, and photos from your phone. Mix them into one lecture.",
  },
  {
    q: "Are the questions like my real exams?",
    a: "Yes. NCLEX-style multiple choice and SATA on priority, delegation, hold parameters and safety.",
  },
  {
    q: "Does it make stuff up?",
    a: "No. It only uses your lecture, and every rationale names the slide it came from.",
  },
  {
    q: "Will I see the same questions over and over?",
    a: "No. New questions come first, then the ones you missed.",
  },
  {
    q: "Why not just use ChatGPT?",
    a: "It quizzes definitions from the internet. Nursely quizzes clinical judgment from your professor's slides.",
  },
  {
    q: "Is there an app?",
    a: "It's a website that works on any phone or laptop. On iPhone: Share → Add to Home Screen.",
  },
  {
    q: "What's free?",
    a: `Your first lecture with its study guide, quiz and flashcards, plus ${FREE_VISUAL_MINUTES} minutes of anatomy practice and a chest every day. No card needed.`,
  },
];

const navigation = [
  ["How it works", "#how"],
  ["Anatomy", "#anatomy"],
  ["Features", "#features"],
  ["Pricing", "/pricing"],
  ["FAQ", "#faq"],
];
const studentLinks = [
  ["Library", "/library"],
  ["Today", "/calendar"],
  ["Exam review", "/review"],
  ["Flashcards", "/cards"],
  ["Visual study", "/visual"],
  ["Pricing", "/pricing"],
];

function Logo() {
  return (
    <Link className="wordmark" href="/">
      <HeartPulse size={37} strokeWidth={1.65} fill="var(--blue)" color="white" aria-hidden />
      Nursely
    </Link>
  );
}

function Header() {
  const { profile, hydrated } = useStudentProfile();
  const signedIn = hydrated && profile.signedIn;
  const [expanded, setExpanded] = useState(false);
  return (
    <header
      className="home-nav shell"
      onKeyDown={(e) => {
        if (e.key === "Escape") setExpanded(false);
      }}
    >
      <Logo />
      <nav className={expanded ? "expanded" : ""} id="main-links">
        {(signedIn ? studentLinks : navigation).map(([name, url]) => (
          <Link onClick={() => setExpanded(false)} key={name} href={url}>
            {name}
          </Link>
        ))}
        <Link className="compact" href="/dosage">
          Dosage calc
        </Link>
      </nav>
      <div className="actions">
        <Link href={signedIn ? "/account" : "/login"}>{signedIn ? "Account" : "Log in"}</Link>
        <Link className="primary" href={signedIn ? "/upload" : "/signup"}>
          {signedIn ? "Upload" : "Start free"}
          <ArrowRight size={17} />
        </Link>
        <button
          className="compact"
          aria-label="Menu"
          aria-controls="main-links"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}

function Sky() {
  return (
    <div aria-hidden className="art">
      <svg viewBox="0 0 1440 630" preserveAspectRatio="none">
        <path
          d="M-20 375 C105 411 267 305 218 278 C170 250 150 405 326 452 M1460 205 C1322 156 1176 320 1250 342 C1312 362 1274 248 1120 455"
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeDasharray="7 10"
          strokeLinecap="round"
        />
        {[
          [303, 176, 15],
          [273, 195, 6],
          [1090, 137, 9],
          [1370, 413, 14],
          [1090, 530, 13],
          [84, 423, 10],
          [310, 395, 9],
          [1112, 365, 8],
          [94, 142, 7],
          [1290, 120, 5],
        ].map(([x, y, r]) => (
          <path
            key={`${x}-${y}`}
            transform={`translate(${x},${y}) scale(${r / 10})`}
            fill="white"
            d="M0 -13Q1 -1 11 0Q1 1 0 13Q-1 1 -11 0Q-1 -1 0 -13"
          />
        ))}
      </svg>
      <div className="still">
        {["scope", "heart", "pill", "clip", "star-left", "star-right", "lilac", "mint"].map((name) => (
          <i key={name} />
        ))}
      </div>
    </div>
  );
}

export default function FrontPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const play = () => setPlaying(true);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = root.current!;
    const parts = page.querySelectorAll(".sky, section");
    // near: load the section's pictures. off: out of view, so its small animations rest.
    const near = new IntersectionObserver(
      (seen) =>
        seen.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          target.classList.add("near");
          near.unobserve(target);
        }),
      { rootMargin: "700px 0px" },
    );
    const awake = new IntersectionObserver((seen) => seen.forEach(({ isIntersecting, target }) => target.classList.toggle("off", !isIntersecting)));
    parts.forEach((part) => {
      near.observe(part);
      awake.observe(part);
    });
    // Blocks below the first screen rise in once.
    const rise = new IntersectionObserver(
      (seen) =>
        seen.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          target.classList.remove("waiting");
          rise.unobserve(target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    page.querySelectorAll(".reveal").forEach((block) => {
      if (block.getBoundingClientRect().top < innerHeight) return;
      block.classList.add("waiting");
      rise.observe(block);
    });
    return () => [near, awake, rise].forEach((o) => o.disconnect());
  }, []);
  return (
    <div className="landing" ref={root}>
      <div className="sky">
        <Header />
        <Sky />
        <div className="intro">
          <RetypedHeadline />
          <p>
            Your slides become a study guide, flashcards and NCLEX-style quizzes. Learn your bones and muscles on a
            3D body, too. <strong>Try one lecture on us.</strong>
          </p>
          <div className="ctas">
            <Link className="primary" href="/signup">
              Try one lecture free <ArrowRight size={20} />
            </Link>
            <button type="button" className="secondary" onClick={play}>
              <Play size={17} fill="currentColor" /> Play the anatomy game
            </button>
          </div>
          <div className="perks">
            <span>
              <CircleCheck /> First lecture free
            </span>
            <span>
              <CircleCheck /> No card needed
            </span>
            <span>
              <MonitorSmartphone /> Works on any phone or laptop
            </span>
          </div>
        </div>
      </div>
      <main>
        <StudyPreview onPlay={play} />
        <section id="how">
          <div className="shell">
            <h2>Lecture in. Exam out.</h2>
            <div className="three-cols reveal">
              {STEPS.map((s, i) => (
                <article key={s.n}>
                  <div className="toy" aria-hidden style={{ backgroundPosition: `${i * 50}% 0%` }} />
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="anatomy" className="body-game">
          <div className="shell reveal">
            <h2>Know every bone and muscle by heart.</h2>
            <p>Turn a real 3D body, then type the part that glows green. 45 bones, 52 muscles, and the ligaments your exam loves.</p>
            <div className="game-demo" aria-hidden>
              <span className="skull" />
              <span className="typed">{[..."sphenoid"].map((letter, i) => <i key={i} data-letter={letter} style={{ animationDelay: `${0.6 + i * 0.22}s` }} />)}</span>
            </div>
            <button type="button" className="secondary" onClick={play}>
              <Play size={18} fill="currentColor" /> Play it now
            </button>
            <small>Five questions. No account needed.</small>
            <ul>
              {LESSONS.map(([name, i]) => (
                <li key={name}>
                  <span style={{ backgroundPosition: `${(i % 5) * 25}% ${(Math.floor(i / 5) * 100) / 3}%` }} aria-hidden />
                  {name}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="rewards">
          <div className="shell reveal">
            <h2>Make the bear yours.</h2>
            <p>Pick its fur, its hat, even its drink. <br className="off-phone" />Open chests for coins and new things to wear.</p>
            <div className="reward-bear">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/bear/frog-bear.webp" alt="A brown bear in a froggy hat and study glasses, holding boba tea" width={620} height={620} loading="lazy" />
              <span className="mascot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/bear/angel.webp" alt="The study bear with angel wings, a halo and a heart locket" width={860} height={860} loading="lazy" />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/bear/strawberry-bear.webp" alt="A pink bear in a strawberry hat, holding a heart plushie" width={620} height={620} loading="lazy" />
            </div>
            <ul className="prizes">
              <li className="prize-coins"><Coin size={78} /><strong>Coins</strong><span>Spend them in the closet</span></li>
              {PRIZES.map((id) => {
                const item = itemById(id)!;
                return (
                  <li key={id} className={item.rarity}>
                    <BearItem id={id} />
                    <strong>{item.name}</strong>
                    <span>{RARITIES[item.rarity].label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        <section className="examples shell">
          <h2>
            Generic AI tests definitions.
            <br />
            Your exam tests clinical judgment.
          </h2>
          <div className="compare reveal">
            <div className="compare-header">
              <span>Course</span>
              <span>Generic AI</span>
              <span>
                <HeartPulse />
                Nursely
              </span>
            </div>
            {COMPARE.map((item) => (
              <article key={item.course}>
                <h3>{item.course}</h3>
                <p>
                  <span>Generic AI</span>
                  {item.generic}
                </p>
                <p>
                  <span>Nursely</span>
                  {item.nursely}
                </p>
              </article>
            ))}
          </div>
          <p>Every answer, right and wrong, explained and linked to the slide it came from.</p>
        </section>
        <section className="wash" id="features">
          <div className="shell">
            <h2>Built for the whole semester.</h2>
            <div className="three-cols reveal">
              {FEATURES.map((f, i) => (
                <article key={f.title}>
                  <div
                    className="toy"
                    aria-hidden
                    style={{ backgroundPosition: `${(i % 3) * 50}% ${i < 3 ? 50 : 100}%` }}
                  />
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="made-with shell reveal">
          <h2>Built with nursing students, not for a pitch deck.</h2>
          <p>
            Every feature started as a request from a nursing student mid-semester, and a beta group of nursing
            students tests every update before you see it.
          </p>
        </section>
        <section className="plans shell">
          <h2>Start free. Go Pro when you need it.</h2>
          <div className="reveal">
            <article>
              <h3>Free</h3>
              <p className="price">$0</p>
              <ul>
                {["One full lecture on us", "Its study guide, quiz and 25 flashcards", `${FREE_VISUAL_MINUTES} minutes of anatomy practice a day`, "A daily chest for your bear"].map((x) => <li key={x}><Check size={18} /> {x}</li>)}
              </ul>
              <Link className="secondary" href="/signup">Start free</Link>
            </article>
            <article className="pro">
              <h3>Pro</h3>
              <p className="price">${PRICING.pro.priceYearlyMonthly}<span> a month, billed yearly</span></p>
              <ul>
                {["Every lecture, all semester", "Unlimited anatomy practice", "Up to 100 questions per lecture", "Exam review, Quiz my gaps and exam calendar"].map((x) => <li key={x}><Check size={18} /> {x}</li>)}
              </ul>
              <Link className="primary" href="/pricing">See Pro</Link>
            </article>
          </div>
        </section>
        <section id="faq" className="shell">
          <h2>Questions &amp; answers</h2>
          <div className="questions">
            {FAQ_ITEMS.map(({ q, a }, i) => (
              <article key={q}>
                <button
                  aria-expanded={openFaq === i}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpenFaq(i === openFaq ? null : i)}
                >
                  {q}
                  <Plus />
                </button>
                <div id={`faq-${i}`} aria-hidden={openFaq !== i}>
                  <p>{a}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="final-cta">
          <div className="floating-heart" aria-hidden />
          <div className="floating-heart" aria-hidden />
          <h2>
            Tonight&apos;s lecture could be <br />
            tomorrow&apos;s exam.
          </h2>
          <p>Try one lecture on us. Study guide, quiz and flashcards in a few minutes.</p>
          <Link href="/signup" className="primary">
            Try one lecture free <ArrowRight size={20} />
          </Link>
        </section>
      </main>
      {playing && <AnatomyDemo onClose={() => setPlaying(false)} />}
      <footer className="shell">
        <div>
          <Logo />
          <p>
            Clinical-grade exam prep made exclusively for nursing students. Turn your professor&apos;s
            own lecture slides and photos into NCLEX-style MC &amp; SATA questions with a rationale for
            every option.
          </p>
        </div>
        <nav aria-label="Footer">
          {[
            { heading: "Explore", links: [...navigation, ["Log in", "/login"]] },
            {
              heading: "Study tools",
              links: [
                ["Dosage calculator", "/dosage"],
                ["Practice quiz", "/upload"],
                ["Study library", "/library"],
                ["Calendar", "/calendar"],
              ],
            },
            {
              heading: "Account & legal",
              links: [
                ["Settings & plan", "/account"],
                ["Terms of service", "/terms"],
                ["Privacy policy", "/privacy"],
              ],
            },
          ].map(({ heading, links }) => (
            <div key={heading}>
              <h3>{heading}</h3>
              {links.map(([name, url]) => (
                <Link href={url} key={name}>
                  {name}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <small>
          © <CurrentYear /> Nursely. Made with <Heart size={14} fill="currentColor" /> for
          future RNs.
        </small>
        <small>
          NCLEX® is a registered trademark of NCSBN. Nursely is not affiliated with or endorsed by NCSBN.
        </small>
        <small className="model-credit">
          <span>
            3D anatomy based on{" "}
            <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html" target="_blank" rel="noreferrer">BodyParts3D</a>, © The
            Database Center for Life Science, licensed under CC BY 4.0. Changed for Nursely.
          </span>
        </small>
      </footer>
    </div>
  );
}
