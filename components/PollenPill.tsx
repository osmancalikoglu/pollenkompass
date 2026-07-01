import type { Level } from "@/lib/regions";
import { LEVEL_LABELS } from "@/lib/regions";
import { LeafIcon, WarnIcon } from "./icons";

const LEVEL_STYLES: Record<Level, string> = {
  low: "bg-moss-600/15 text-moss-600",
  medium: "bg-amber-500/20 text-[#92701c]",
  high: "bg-clay-600/15 text-clay-600",
};

export default function PollenPill({ level, label }: { level: Level; label?: string }) {
  const Icon = level === "high" ? WarnIcon : LeafIcon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-xs font-semibold ${LEVEL_STYLES[level]}`}
    >
      <Icon size={12} />
      {label ?? LEVEL_LABELS[level]}
    </span>
  );
}
