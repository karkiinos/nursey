/** Nursely's coin: gold with a heart. */
export default function Coin({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={`coin ${className}`}>
      <circle cx="16" cy="17" r="14.5" fill="#d98a06" />
      <circle cx="16" cy="15.5" r="14.5" fill="#ffc62f" />
      <circle cx="16" cy="15.5" r="11.3" fill="#ffd968" stroke="#efa51a" strokeWidth="1.2" />
      <path d="M16 22.2C7 16.6 9.9 9.9 13.4 10.4c1.5.2 2.3 1.3 2.6 2.2.3-.9 1.1-2 2.6-2.2C22.1 9.9 25 16.6 16 22.2Z" fill="#e58e0a" />
      <path d="M7.5 11.5A9.5 9.5 0 0 1 13 6.7" fill="none" stroke="#fff6d5" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
