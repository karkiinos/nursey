"use client";
import { useState } from "react";
import { useKept } from "@/lib/kept";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Lecture, type Question } from "@/lib/db";
import { isCorrect } from "@/lib/study";
import { CJMM_LABEL } from "@/lib/schemas";
import { recordStudyActivity, useStudentProfile } from "@/lib/plans";
import { Cited } from "./Source";
import UpgradeModal from "./UpgradeModal";

const LETTERS = "ABCDEFGH";

export default function LearnMode({ lecture }: { lecture: Lecture }) {
  const { isPro } = useStudentProfile();
  const topics = lecture.guide?.topics || [];
  const questions = useLiveQuery(() => db.questions.where({ lectureId: lecture.id }).filter((q) => !q.flagged).toArray(), [lecture.id]) || [];
  const cards = useLiveQuery(() => db.cards.where({ lectureId: lecture.id }).toArray(), [lecture.id]) || [];
  const progress = useLiveQuery(() => db.learnProgress.where({ lectureId: lecture.id }).toArray(), [lecture.id]) || [];

  const [activeTopic, setActiveTopic] = useKept<string | null>(`nursely_learn:${lecture.id}:activeTopic`, null);
  const [step, setStep] = useKept<1 | 2 | 3>(`nursely_learn:${lecture.id}:step`, 1);
  const [cardIdx, setCardIdx] = useKept(`nursely_learn:${lecture.id}:cardIdx`, 0);
  const [flipped, setFlipped] = useState(false);
  const [qIdx, setQIdx] = useKept(`nursely_learn:${lecture.id}:qIdx`, 0);
  const [sel, setSel] = useKept<number[]>(`nursely_learn:${lecture.id}:sel`, []);
  const [checked, setChecked] = useKept(`nursely_learn:${lecture.id}:checked`, false);
  const [rightCount, setRightCount] = useKept(`nursely_learn:${lecture.id}:rightCount`, 0);
  const [finished, setFinished] = useKept(`nursely_learn:${lecture.id}:finished`, false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const progMap = new Map(progress.map((p) => [p.topic, p]));
  const masteredCount = topics.filter((t) => progMap.get(t.name)?.completed).length;

  const openTopic = (name: string, index: number) => {
    if (!isPro && index >= 2) {
      setUpgradeOpen(true);
      return;
    }
    setActiveTopic(name);
    setStep(1);
    setCardIdx(0);
    setFlipped(false);
    setQIdx(0);
    setSel([]);
    setChecked(false);
    setRightCount(0);
    setFinished(false);
  };

  if (!topics.length) {
    return (
      <div className="card-cute rounded-3xl p-8 text-center">
        <p className="font-semibold text-brand-900">Generate a study guide first to unlock topic-by-topic Learn Mode.</p>
      </div>
    );
  }

  if (!activeTopic) {
    return (
      <div className="space-y-4">
        <div className="card-cute flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-lilac p-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-brand-600">🌸 Guided clinical mastery</div>
            <h2 className="mt-0.5 text-lg font-extrabold text-brand-900">Learn one nursing topic at a time</h2>
            <p className="text-sm text-ink-soft">
              Each mini-lesson walks through clinical pearls → rapid recall cards → an NCLEX judgment check.
            </p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-2 text-center shadow-xs">
            <div className="text-xl font-extrabold text-brand-700">{masteredCount}/{topics.length}</div>
            <div className="text-[11px] font-semibold text-ink-mute">Topics mastered</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {topics.map((t, idx) => {
            const p = progMap.get(t.name);
            const locked = !isPro && idx >= 2;
            const topicQs = questions.filter((q) => q.topic === t.name).length;
            const topicCards = cards.filter((c) => c.topic === t.name).length;
            return (
              <div key={t.name} className="card-cute flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-brand-100 text-sm font-extrabold text-brand-700">
                  {p?.completed ? "✓" : idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-brand-900">{t.name}</span>
                    {p?.completed && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        Mastered 💗
                      </span>
                    )}
                    {locked && (
                      <span className="rounded-full bg-lavender-100 px-2 py-0.5 text-[11px] font-bold text-lavender-700">
                        🔒 Pro
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-soft">{t.summary}</p>
                  <div className="mt-1 text-xs text-ink-mute">
                    {t.sources} · {topicCards} {topicCards === 1 ? "card" : "cards"} · {topicQs} NCLEX {topicQs === 1 ? "check" : "checks"}
                  </div>
                </div>
                <button
                  onClick={() => openTopic(t.name, idx)}
                  className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                    locked
                      ? "border border-lavender-200 bg-lavender-50 text-lavender-700 hover:bg-lavender-100"
                      : "btn-pink"
                  }`}
                >
                  {locked ? "Unlock ✨" : p?.completed ? "Review again" : "Start lesson →"}
                </button>
              </div>
            );
          })}
        </div>

        {upgradeOpen && <UpgradeModal feature="learn_mode" onClose={() => setUpgradeOpen(false)} />}
      </div>
    );
  }

  const topicObj = topics.find((t) => t.name === activeTopic)!;
  const topicCards = cards.filter((c) => c.topic === activeTopic);
  const topicQs: Question[] = questions.filter((q) => q.topic === activeTopic).slice(0, 3);
  const fallbackQs: Question[] = topicQs.length ? topicQs : questions.slice(0, 2);

  const keyPts = (lecture.guide?.key_points || []).filter(
    (k) => topicObj.sources.includes(k.source.replace(/\D+/g, "")) || k.point.toLowerCase().includes(activeTopic.split(" ")[0].toLowerCase()),
  );
  const displayPts = keyPts.length ? keyPts : (lecture.guide?.key_points || []).slice(0, 4);

  const activeQ = fallbackQs[qIdx];

  const toggleOpt = (i: number) => {
    if (checked || !activeQ) return;
    if (activeQ.type === "mc") setSel([i]);
    else setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]);
  };

  const checkQ = () => {
    if (!activeQ) return;
    const ok = isCorrect(activeQ, sel);
    if (ok) setRightCount((r) => r + 1);
    setChecked(true);
    recordStudyActivity();
  };

  const nextQ = async () => {
    setChecked(false);
    setSel([]);
    if (qIdx + 1 >= fallbackQs.length) {
      const finalRight = rightCount;
      await db.learnProgress.put({
        id: `${lecture.id}::${activeTopic}`,
        lectureId: lecture.id,
        topic: activeTopic,
        completed: true,
        score: finalRight,
        total: fallbackQs.length,
        updatedAt: Date.now(),
      });
      setFinished(true);
    } else {
      setQIdx(qIdx + 1);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-sm">
        <button onClick={() => setActiveTopic(null)} className="font-semibold text-brand-700 hover:underline">
          ← All topics
        </button>
        <div className="flex items-center gap-1.5 text-xs font-bold">
          {[
            [1, "1. Concept"],
            [2, "2. Recall"],
            [3, "3. NCLEX Check"],
          ].map(([n, label]) => (
            <button
              key={n}
              onClick={() => setStep(n as 1 | 2 | 3)}
              className={`rounded-full px-2.5 py-1 ${
                step === n ? "bg-ink text-white" : "bg-brand-100 text-brand-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="card-cute space-y-4 rounded-3xl p-6">
          <div>
            <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">Step 1 of 3 · Clinical Snapshot</span>
            <h2 className="mt-2 text-xl font-extrabold text-brand-900">{topicObj.name}</h2>
            <p className="mt-1 text-sm text-ink-soft">{topicObj.summary} ({topicObj.sources})</p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-brand-700">High-yield points to lock in</h3>
            <ul className="space-y-2 text-sm text-ink">
              {displayPts.map((p, i) => (
                <li key={i} className="rounded-2xl bg-brand-50/70 p-3 leading-relaxed">
                  💗 <Cited text={p.point} lectureId={lecture.id} />{" "}
                  <span className="text-xs text-ink-mute">(<Cited text={p.source} lectureId={lecture.id} />)</span>
                </li>
              ))}
            </ul>
          </div>

          {!!lecture.guide?.priorities_safety.length && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-sm text-rose-950">
              <div className="font-bold text-rose-700">🚩 Safety &amp; Priority Reminder</div>
              <p className="mt-1">
                <Cited text={lecture.guide.priorities_safety[0].point} lectureId={lecture.id} />
              </p>
            </div>
          )}

          <button
            onClick={() => setStep(topicCards.length ? 2 : 3)}
            className="btn-pink w-full rounded-2xl py-3 text-sm font-bold"
          >
            {topicCards.length ? `Practice ${topicCards.length} Quick Recall Cards →` : "Jump to NCLEX Clinical Check →"}
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="card-cute space-y-4 rounded-3xl p-6 text-center">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
            <span>Step 2 of 3 · Quick Recall</span>
            <span>{Math.min(cardIdx + 1, topicCards.length)} / {topicCards.length}</span>
          </div>
          {topicCards[cardIdx] ? (
            <>
              <button
                onClick={() => setFlipped(!flipped)}
                className="flex min-h-52 w-full flex-col items-center justify-center rounded-2xl border border-brand-200 bg-white p-6 transition hover:border-brand-400"
              >
                <div className="text-lg font-bold text-brand-900">{topicCards[cardIdx].front}</div>
                {flipped ? (
                  <div className="mt-4 border-t border-brand-100 pt-4 text-sm leading-relaxed text-ink">
                    {topicCards[cardIdx].back}
                    <div className="mt-2 text-xs text-ink-mute">
                      <Cited text={topicCards[cardIdx].source} lectureId={lecture.id} />
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 text-xs font-semibold text-brand-500">Tap card to reveal answer ✨</div>
                )}
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFlipped(false);
                    if (cardIdx + 1 < topicCards.length) setCardIdx(cardIdx + 1);
                    else setStep(3);
                  }}
                  className="btn-pink flex-1 rounded-2xl py-2.5 text-sm font-bold"
                >
                  {cardIdx + 1 < topicCards.length ? "Next card →" : "Ready for NCLEX Check →"}
                </button>
              </div>
            </>
          ) : (
            <button onClick={() => setStep(3)} className="btn-pink w-full rounded-2xl py-3 text-sm font-bold">
              Go to NCLEX Check →
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        finished ? (
          <div className="card-cute rounded-3xl p-8 text-center">
            <div className="text-4xl">🎉</div>
            <h3 className="mt-2 text-xl font-extrabold text-brand-900">Topic Complete, Future RN!</h3>
            <p className="mt-1 text-sm text-ink-soft">
              You scored <strong>{rightCount}/{fallbackQs.length}</strong> on <strong>{activeTopic}</strong>.
            </p>
            <button onClick={() => setActiveTopic(null)} className="btn-pink mt-5 rounded-full px-6 py-2.5 text-sm font-bold">
              Back to topic lessons →
            </button>
          </div>
        ) : activeQ ? (
          <div className="card-cute rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold text-ink-soft">
              <span>Step 3 of 3 · NCLEX Clinical Check</span>
              <span>Question {qIdx + 1} / {fallbackQs.length}</span>
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 font-bold text-brand-700">
                {activeQ.type === "sata" ? "SELECT ALL THAT APPLY" : "MULTIPLE CHOICE"}
              </span>
              <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 font-medium text-lavender-700">
                {CJMM_LABEL[activeQ.cjmm_step]}
              </span>
            </div>
            <p className="leading-relaxed text-ink">{activeQ.stem}</p>
            <div className="mt-4 space-y-2">
              {activeQ.options.map((o, i) => {
                const picked = sel.includes(i);
                let style = picked ? "border-brand-500 bg-brand-50" : "border-brand-100 hover:border-brand-300";
                if (checked) {
                  if (o.correct) style = "border-emerald-500 bg-emerald-50";
                  else if (picked) style = "border-red-400 bg-red-50";
                  else style = "border-brand-100 opacity-75";
                }
                return (
                  <div key={i}>
                    <button onClick={() => toggleOpt(i)} className={`flex w-full items-start gap-3 rounded-2xl border px-3 py-2.5 text-left text-sm transition ${style}`}>
                      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold ${activeQ.type === "sata" ? "rounded-md" : "rounded-full"} ${picked ? "border-ink bg-ink text-white" : "border-brand-300 text-brand-700"}`}>
                        {activeQ.type === "sata" ? (picked ? "✓" : "") : LETTERS[i]}
                      </span>
                      <span className="flex-1">{o.text}</span>
                      {checked && <span>{o.correct ? "✅" : picked ? "❌" : ""}</span>}
                    </button>
                    {checked && (
                      <p className={`mx-1 mt-1 mb-2 rounded-xl px-3 py-2 text-xs leading-relaxed ${o.correct ? "bg-emerald-50/70 text-emerald-950" : "bg-brand-50/60 text-ink-soft"}`}>
                        <Cited text={o.rationale} lectureId={lecture.id} />
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex justify-end">
              {!checked ? (
                <button disabled={!sel.length} onClick={checkQ} className="btn-pink rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-40">
                  Check answer
                </button>
              ) : (
                <button onClick={nextQ} className="btn-pink rounded-xl px-5 py-2.5 text-sm font-bold">
                  {qIdx + 1 >= fallbackQs.length ? "Finish lesson 🎉" : "Next check →"}
                </button>
              )}
            </div>
          </div>
        ) : null
      )}
    </div>
  );
}
