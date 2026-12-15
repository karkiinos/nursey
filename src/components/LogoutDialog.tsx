"use client";
import StudyDialog from "@/components/StudyDialog";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/billing";
import { clearDeviceData } from "@/lib/deviceData";

/** Log out, either keeping this device's lectures or removing them (for shared or school computers). */
export default function LogoutDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "keep" | "remove">("");
  const [error, setError] = useState("");

  const logout = async (remove: boolean) => {
    setBusy(remove ? "remove" : "keep");
    setError("");
    if (remove) {
      try {
        await clearDeviceData();
      } catch {
        setError("Couldn't remove your lectures from this device. Please try again.");
        setBusy("");
        return;
      }
    }
    await signOut();
    if (remove) {
      // A full reload, so nothing from this account stays open in the page.
      window.location.assign("/");
      return;
    }
    router.push("/");
    router.refresh();
  };

  return (
    <StudyDialog label="Log out" onClose={onClose}>
      <div className="card-cute w-full max-w-md rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold text-ink">Log out</h2>
          <button onClick={onClose} className="text-ink-mute hover:text-brand-900" aria-label="Close">
            ✕
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          Your lectures, notes and chats are saved on this device only, not in your account.
        </p>
        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void logout(false)}
            className="btn-soft w-full rounded-2xl px-4 py-3 text-left disabled:opacity-50"
          >
            <div className="text-sm font-bold text-ink">{busy === "keep" ? "Logging out…" : "Log out"}</div>
            <div className="text-xs text-ink-soft">Keep my lectures on this device.</div>
          </button>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void logout(true)}
            className="w-full rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-left hover:bg-rose-100 disabled:opacity-50"
          >
            <div className="text-sm font-bold text-rose-700">
              {busy === "remove" ? "Removing and logging out…" : "Log out and remove my lectures from this device"}
            </div>
            <div className="text-xs text-rose-700/80">
              For shared or school computers. Your lectures only live on this device, so they&apos;ll be gone for good.
            </div>
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
        <button type="button" onClick={onClose} disabled={!!busy} className="mt-3 w-full text-center text-xs font-semibold text-ink-mute hover:text-ink">
          Cancel
        </button>
      </div>
    </StudyDialog>
  );
}
