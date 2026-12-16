import { ITEMS } from "@/lib/bear";

const ROWS = Math.ceil(ITEMS.length / 6);

/** A picture of one thing the bear can wear (public/bear/items.webp, packed in ITEMS order). */
export default function BearItem({ id, className = "" }: { id: string; className?: string }) {
  const i = ITEMS.findIndex((item) => item.id === id);
  return (
    <span
      aria-hidden
      className={`bear-item ${className}`}
      style={{
        backgroundSize: `600% ${ROWS * 100}%`,
        backgroundPosition: `${(i % 6) * 20}% ${(Math.floor(i / 6) * 100) / (ROWS - 1)}%`,
      }}
    />
  );
}
