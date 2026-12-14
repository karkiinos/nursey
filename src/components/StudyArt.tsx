"use client";
import StudyBear from "@/components/StudyBear";

const toys = ["upload", "notes", "quiz", "calendar", "books", "target", "listen", "cards", "chat"] as const;
export type ToyName = (typeof toys)[number];

export function StudyToy({ name, size = 42 }: { name: ToyName; size?: number }) {
  const i = toys.indexOf(name);
  return (
    <span
      aria-hidden
      className="study-toy"
      style={{
        width: size,
        height: size,
        backgroundPosition: `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%`,
      }}
    />
  );
}

export function StudyBuddy() {
  return (
    <div className="study-buddy">
      <StudyBear />
      <i />
      <i />
      <svg aria-hidden viewBox="0 0 300 156" fill="none">
        <path
          d="M0 113C68 145 79 50 43 72C21 89 100 142 151 119S257 32 308 58"
          stroke="white"
          strokeWidth="2"
          strokeDasharray="6 7"
          strokeLinecap="round"
        />
        <path
          fill="white"
          d="M72 11q1 10 8 11-7 1-8 11-1-10-8-11 7-1 8-11M244 89q1 10 8 11-7 1-8 11-1-10-8-11 7-1 8-11"
        />
      </svg>
    </div>
  );
}
