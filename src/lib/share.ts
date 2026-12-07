import type { GenQuestion } from "./schemas";

export interface SharedQuizPayload {
  title: string;
  course: string;
  authorName: string;
  createdAt: number;
  questions: GenQuestion[];
}

/** Encodes a self-contained quiz into a URL-safe base64 string (works without a backend DB). */
export function encodeSharedQuiz(payload: SharedQuizPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSharedQuiz(encoded: string): SharedQuizPayload | null {
  try {
    const pad = encoded.length % 4 ? "=".repeat(4 - (encoded.length % 4)) : "";
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SharedQuizPayload;
    if (!parsed || !Array.isArray(parsed.questions) || !parsed.questions.length) return null;
    return parsed;
  } catch {
    return null;
  }
}
