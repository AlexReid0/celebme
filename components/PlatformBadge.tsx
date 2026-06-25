// A small rounded badge with a platform glyph + brand-ish color.
// Kept dependency-free (inline SVG/emoji) so it works offline.

const PLATFORMS: Record<string, { label: string; bg: string; glyph: string }> = {
  youtube: { label: "YouTube", bg: "bg-red-600", glyph: "▶" },
  youtube_shorts: { label: "Shorts", bg: "bg-red-600", glyph: "▶" },
  tiktok: { label: "TikTok", bg: "bg-black", glyph: "♪" },
  instagram: { label: "Instagram", bg: "bg-gradient-to-br from-fuchsia-600 to-amber-500", glyph: "◎" },
  twitter: { label: "X", bg: "bg-black", glyph: "𝕏" },
  x: { label: "X", bg: "bg-black", glyph: "𝕏" },
  facebook: { label: "Facebook", bg: "bg-blue-600", glyph: "f" },
  threads: { label: "Threads", bg: "bg-black", glyph: "@" },
  linkedin: { label: "LinkedIn", bg: "bg-sky-700", glyph: "in" },
  pinterest: { label: "Pinterest", bg: "bg-red-700", glyph: "P" },
  bluesky: { label: "Bluesky", bg: "bg-sky-500", glyph: "☁" },
};

export function PlatformBadge({
  platform,
  size = "md",
}: {
  platform: string;
  size?: "sm" | "md";
}) {
  const p = PLATFORMS[platform] || { label: platform, bg: "bg-snap-smoke", glyph: "●" };
  const dim = size === "sm" ? "h-7 w-7 text-xs" : "h-10 w-10 text-base";
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-xl font-black text-white ${p.bg} ${dim}`}
      role="img"
      aria-label={p.label}
      title={p.label}
    >
      <span aria-hidden="true">{p.glyph}</span>
    </div>
  );
}
