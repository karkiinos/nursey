"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { dropJob, useJobs, type Job } from "@/lib/jobs";

const pathOf = (href: string) => href.split("?")[0];
const active = (j: Job) => j.state === "working" || j.state === "ready";
const useShown = (path: string) => useJobs().filter((j) => !(j.quiet && pathOf(j.href) === path));

/** Fills up like the progress bars: quick at first, and never full until the work is really done. */
function Ring({ job }: { job: Job }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const part = 0.95 * (1 - Math.exp((-1.7 * Math.max(0, now - job.startedAt)) / job.estimateMs));
  return <span aria-hidden className="job-ring" style={{ "--part": `${Math.max(6, part * 100)}%` } as CSSProperties} />;
}

function Mark({ job }: { job: Job }) {
  if (job.state === "error") return <CircleAlert aria-hidden className="job-mark bad" />;
  if (job.state === "done") return <CircleCheck aria-hidden className="job-mark" />;
  return <Ring job={job} />;
}

/** In the sidebar: what the AI is working on, and what is ready. */
export function JobList({ path, narrow, onOpen }: { path: string; narrow: boolean; onOpen: () => void }) {
  const jobs = useShown(path);
  if (!jobs.length) return null;
  return (
    <ul className="job-list" aria-label="Working in the background">
      {jobs.map((j) => (
        <li key={j.key} data-state={j.state}>
          <Link href={j.href} onClick={() => { onOpen(); if (!active(j)) dropJob(j.key); }} title={`${j.title}: ${j.state === "working" ? j.doing : j.state === "error" ? "didn't finish" : j.done}`}>
            <Mark job={j} />
            {!narrow && (
              <span className="min-w-0 flex-1">
                <strong className="truncate">{j.title}</strong>
                <span>{j.state === "working" ? `${j.doing}…` : j.state === "error" ? "Didn't finish. Open it" : j.done}</span>
              </span>
            )}
          </Link>
          {!narrow && !active(j) && (
            <button onClick={() => dropJob(j.key)} aria-label={`Remove ${j.title} from this list`}>
              <X size={15} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** On phones the sidebar is hidden, so the top bar shows a small button that opens it. */
export function JobChip({ path, onOpen }: { path: string; onOpen: () => void }) {
  const jobs = useShown(path);
  if (!jobs.length) return null;
  const working = jobs.filter(active);
  return (
    <button onClick={onOpen} className="job-chip" aria-label={working.length ? `${working.length} being made. Show the list` : "Something is ready. Show the list"}>
      <Mark job={working[0] ?? jobs[jobs.length - 1]} />
      {jobs.length > 1 && jobs.length}
    </button>
  );
}

/** Says when something is ready (or went wrong) while she is on another page. */
export function JobToast({ path }: { path: string }) {
  const jobs = useJobs();
  const before = useRef(new Map<string, Job["state"]>());
  const [show, setShow] = useState<Job | null>(null);

  useEffect(() => {
    for (const j of jobs) {
      const was = before.current.get(j.key);
      const here = pathOf(j.href) === path;
      const changed = was !== undefined && was !== j.state && j.state !== "working";
      // A quiz that could already be opened isn't news again when its last questions arrive.
      if (changed && !here && !(was === "ready" && j.state === "done" && j.key.startsWith("quiz:"))) setShow(j);
    }
    before.current = new Map(jobs.map((j) => [j.key, j.state]));
  }, [jobs, path]);

  // She is looking at the result: no need to list it any longer. Problems stay until she has read them.
  const seen = jobs.filter((j) => j.state === "done" && pathOf(j.href) === path).map((j) => j.key).join("\n");
  useEffect(() => {
    if (!seen) return;
    const t = setTimeout(() => seen.split("\n").forEach(dropJob), 3000);
    return () => clearTimeout(t);
  }, [seen]);

  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setShow(null), 12_000);
    return () => clearTimeout(t);
  }, [show]);

  const open = show && pathOf(show.href) !== path ? show : null;
  return (
    <div role="status" className="job-toast-spot">
      {open && (
        <div key={open.key + open.state} className="job-toast pop-in">
          {open.state === "error" ? <CircleAlert aria-hidden className="job-mark bad" /> : <CircleCheck aria-hidden className="job-mark" />}
          <p>
            <strong>{open.state === "error" ? "That didn't finish" : open.done}</strong>
            <span className="truncate">{open.title}</span>
          </p>
          <Link href={open.href} onClick={() => setShow(null)} className="btn-pink rounded-full px-4 py-2 text-xs font-bold">Open</Link>
          <button onClick={() => setShow(null)} aria-label="Close"><X size={17} /></button>
        </div>
      )}
    </div>
  );
}
