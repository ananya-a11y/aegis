import type { SafetyInfo, SafetyStatus } from "@/lib/types";

// Stamp glyphs: approved / flagged / unsure
const GLYPH: Record<SafetyStatus, string> = {
  safe: "✓",
  unsafe: "✕",
  unknown: "?",
};
const WORD: Record<SafetyStatus, string> = {
  safe: "SAFE",
  unsafe: "FLAGGED",
  unknown: "UNVERIFIED",
};
const CLASS: Record<SafetyStatus, string> = {
  safe: "badge--safe",
  unsafe: "badge--alert",
  unknown: "badge--caution",
};

export function SafetyBadge({
  kind,
  info,
}: {
  kind: "input" | "output";
  info: SafetyInfo;
}) {
  const { status, categories, checked } = info;
  const cats =
    status === "unsafe" && categories.length ? categories.join(" · ") : null;

  const title = !checked
    ? "The safety guard could not be reached for this message."
    : `${
        kind === "input" ? "Your message" : "The reply"
      } was screened by NVIDIA Nemotron 3.5 Content Safety.`;

  return (
    <span className={`badge ${CLASS[status]}`} title={title}>
      <span className="badge__glyph" aria-hidden>
        {GLYPH[status]}
      </span>
      <span className="badge__k">{kind}</span>
      <span className="badge__v">{WORD[status]}</span>
      {cats && <span className="badge__cats">{cats}</span>}
    </span>
  );
}
