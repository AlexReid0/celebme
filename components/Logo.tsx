// CelebMe wordmark — a Snapchat-flavored ghost star + bold text.

export function GhostMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 6c-9.4 0-17 7.6-17 17v17.5c0 1.6-.8 3-2.1 3.9L9 47.6c-1.9 1.3-1.2 4.3 1.1 4.6l6.4.8c1 .1 1.9.7 2.4 1.6l2 3.6c.9 1.6 3 2 4.5.9l3.3-2.5c.8-.6 1.9-.6 2.7 0l3.3 2.5c1.5 1.1 3.6.7 4.5-.9l2-3.6c.5-.9 1.4-1.5 2.4-1.6l6.4-.8c2.3-.3 3-3.3 1.1-4.6l-3.9-2.7c-1.3-.9-2.1-2.3-2.1-3.9V23c0-9.4-7.6-17-17-17z"
        fill="#FFFC00"
        stroke="#0A0A0A"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="27" r="3" fill="#0A0A0A" />
      <circle cx="39" cy="27" r="3" fill="#0A0A0A" />
      <path d="M25 36c2 2.5 12 2.5 14 0" stroke="#0A0A0A" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const text = size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-2xl";
  const mark = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-7 w-7" : "h-9 w-9";
  return (
    <div className="flex items-center gap-2.5">
      <GhostMark className={mark} />
      <span className={`font-black tracking-tight ${text}`}>
        Celeb<span className="text-snap-yellow">Me</span>
      </span>
    </div>
  );
}
