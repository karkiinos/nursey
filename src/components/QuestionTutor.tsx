"use client";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, type Question } from "@/lib/db";
import { useStudentProfile } from "@/lib/plans";
import { Md } from "./Source";
import UpgradeModal from "./UpgradeModal";

const LETTERS = "ABCDEFGH";

/** Question chats live in db.chats under this key, so they never mix with the lecture's "Ask my notes" chat. */
export const questionChatKey = (questionId: string) => `quiz-q:${questionId}`;

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** The hidden first message: what question the student is looking at, and what the tutor may reveal. */
function questionContext(q: Question, picked: number[] | null): string {
  const lines = [
    `The student is taking an NCLEX-style quiz built from this lecture and has a follow-up about this ${q.type === "sata" ? "select-all-that-apply" : "multiple-choice"} question.`,
    "",
    `QUESTION: ${cut(q.stem, 900)}`,
    ...q.options.map((o, i) => `${LETTERS[i]}. ${cut(o.text, 250)}`),
  ];
  if (picked) {
    const chose = picked.length ? picked.map((i) => LETTERS[i]).join(", ") : "nothing";
    const right = q.options.flatMap((o, i) => (o.correct ? [LETTERS[i]] : [])).join(", ");
    lines.push(
      "",
      `The student has answered. They chose: ${chose}. Correct answer: ${right}.`,
      "Rationales:",
      ...q.options.map((o, i) => `${LETTERS[i]} (${o.correct ? "correct" : "incorrect"}): ${cut(o.rationale, 280)}`),
      `Nursing concept: ${cut(q.concept, 250)}`,
      "You may discuss the correct answer and every rationale openly.",
    );
  } else {
    lines.push(
      "",
      "The student has NOT answered yet. Do NOT reveal which option is correct or rule any option in or out, even if asked directly. Give hints only: point to the relevant concept and lecture slide, ask a guiding question, or explain how to approach this type of question. Never state the key finding, value or term that the correct option names; the student must make that last step. Remind them they can ask again after checking their answer.",
    );
  }
  lines.push("Keep replies short and focused on this question.");
  return lines.join("\n");
}

/**
 * "Ask about this question": a tutor chat beside the quiz question.
 * Desktop (lg+): a side panel. Phones: a button that opens a slide-up drawer.
 * `since` is when this quiz attempt started: only this attempt's chat is shown and sent, so a past
 * "why was my answer wrong?" thread can't give the answer away when the question comes back in a retake.
 */
export default function QuestionTutor({ question: q, picked, since = 0 }: { question: Question; picked: number[] | null; since?: number }) {
  const { profile, limits, isPro, update } = useStudentProfile();
  const key = questionChatKey(q.id);
  const lecture = useLiveQuery(() => db.lectures.get(q.lectureId), [q.lectureId]);
  const msgs = useLiveQuery(
    async () => (await db.chats.where("lectureId").equals(key).toArray()).filter((m) => m.at >= since).sort((a, b) => a.at - b.at),
    [key, since],
  );
  const [open, setOpen] = useState(false); // phone drawer only
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (msgs?.length || streaming !== null) endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [msgs?.length, streaming]);

  const send = async (text: string) => {
    text = text.trim();
    if (!text || streaming !== null) return;
    if (!lecture?.notes) {
      setError("The lecture notes for this question aren't on this device, so the tutor can't answer.");
      return;
    }
    if (!isPro && profile.tutorMessagesUsed >= limits.maxTutorMessages) {
      setUpgradeOpen(true);
      return;
    }
    setInput("");
    setError("");
    const userId = uid();
    await db.chats.add({ id: userId, lectureId: key, role: "user", content: text, at: Date.now() });
    const history = (await db.chats.where({ lectureId: key }).sortBy("at")).filter((m) => m.at >= since);
    // The server keeps the last 20 turns; always start with a student turn and put the question context in it.
    let turns = history.slice(-19).map((m) => ({ role: m.role, content: m.content }));
    while (turns.length && turns[0].role !== "user") turns = turns.slice(1);
    turns[0] = { role: "user", content: `${questionContext(q, picked)}\n\nSTUDENT'S QUESTION: ${turns[0].content}` };

    setStreaming("");
    let out = "";
    const fail = async (message: string) => {
      // Drop the unanswered message so the chat stays clean, and give the text back to retry.
      await db.chats.delete(userId);
      setInput(text);
      setError(message);
      setStreaming(null);
    };
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: lecture.notes, messages: turns }),
      });
      if (!res.ok || !res.body) {
        // 401 (log in), 402 (out of tutor messages), 429 (slow down) and others: show the server's own words.
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        return fail(data.error || "The tutor isn't available right now. Please try again in a moment.");
      }
      update({ tutorMessagesUsed: profile.tutorMessagesUsed + 1 });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        setStreaming(out);
      }
    } catch {
      if (!out) return fail("Couldn't reach the tutor. Check your connection and try again.");
    }
    await db.chats.add({ id: uid(), lectureId: key, role: "assistant", content: out || "(No reply. Please try again.)", at: Date.now() });
    setStreaming(null);
  };

  const starters = picked
    ? [
        picked.length && q.options.every((o, i) => o.correct === picked.includes(i)) ? "Why is this the right answer?" : "Why was my answer wrong?",
        "Explain the concept behind this question",
        "How do I spot this on the NCLEX?",
      ]
    : ["Give me a hint", "What concept is this testing?", "How should I approach this question?"];

  return (
    <>
      {/* Phone: button that opens the drawer */}
      <button
        onClick={() => setOpen(true)}
        className="btn-pink fixed right-4 bottom-4 z-40 rounded-full px-5 py-3 text-sm font-extrabold shadow-lg lg:hidden"
      >
        💬 Ask about this question
      </button>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <aside
        aria-label="Ask about this question"
        className={`${open ? "flex" : "hidden"} card-cute fixed inset-x-0 bottom-0 z-50 h-[82vh] flex-col rounded-t-[2rem] rounded-b-none lg:sticky lg:top-6 lg:z-auto lg:flex lg:h-[calc(100vh-8rem)] lg:max-h-[40rem] lg:rounded-[2rem]`}
      >
        <div className="flex items-center gap-2 border-b border-brand-100 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold text-ink">💬 Ask about this question</div>
            <div className="text-[11px] font-semibold text-ink-soft">
              {picked ? "Ask why, or about the concept" : "Hints only until you check your answer"}
              {!isPro && ` · ${profile.tutorMessagesUsed}/${limits.maxTutorMessages} chats used`}
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="rounded-full px-2 py-1 text-sm font-bold text-ink-mute hover:bg-brand-50 hover:text-ink lg:hidden" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {!msgs?.length && streaming === null && (
            <div className="py-3 text-center">
              <div className="text-2xl">🩺💗</div>
              <p className="mt-1 text-sm font-bold text-ink">Stuck or curious?</p>
              <p className="text-xs text-ink-soft">Your clinical instructor answers from your lecture slides.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {starters.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-brand-200 bg-brand-50/50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs?.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm text-white">{m.content}</div>
            ) : (
              <div key={m.id} className="max-w-[95%] rounded-2xl rounded-bl-md bg-brand-50/80 px-3.5 py-2.5 text-sm"><Md>{m.content}</Md></div>
            ),
          )}
          {streaming !== null && (
            <div className="max-w-[95%] rounded-2xl rounded-bl-md bg-brand-50/80 px-3.5 py-2.5 text-sm">
              {streaming ? <Md>{streaming}</Md> : <span className="text-ink-soft">Thinking clinically…</span>}
            </div>
          )}
          {error && <p className="rounded-2xl bg-peach px-3.5 py-2.5 text-sm text-ink">⚠️ {error}</p>}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex gap-2 border-t border-brand-100 p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={picked ? "Why is B wrong?" : "Ask for a hint…"}
            className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
          <button disabled={streaming !== null || !input.trim()} className="btn-pink rounded-xl px-4 text-sm font-bold disabled:opacity-40">
            Send
          </button>
        </form>
      </aside>
      {upgradeOpen && <UpgradeModal feature="tutor_limit" onClose={() => setUpgradeOpen(false)} />}
    </>
  );
}
