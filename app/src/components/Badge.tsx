const STYLES = {
  "LIVE (devnet)": "bg-canopy-100 text-canopy-700 ring-canopy-600/30",
  "LIVE (mainnet data)": "bg-indigo-100 text-indigo-800 ring-indigo-600/30",
  SIMULATED: "bg-amber-100 text-amber-800 ring-amber-600/30",
  "YOUR INPUT": "bg-stone-100 text-stone-700 ring-stone-400/40",
  ROADMAP: "bg-stone-200 text-stone-600 ring-stone-500/30",
  OPEN: "bg-sky-100 text-sky-800 ring-sky-600/30",
  RESOLVED: "bg-canopy-100 text-canopy-700 ring-canopy-600/30",
  UNRESOLVED: "bg-red-100 text-red-800 ring-red-600/30",
  ADMIN_RESOLVED: "bg-orange-100 text-orange-800 ring-orange-600/30",
  EXPIRED: "bg-violet-100 text-violet-800 ring-violet-600/30",
} as const;
export type BadgeKind = keyof typeof STYLES;

/** Honesty label (CLAUDE.md §1.3) or market status. */
export function Badge({ kind, children }: { kind: BadgeKind; children?: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[kind]}`}>
      {children ?? kind.replace("_", " ")}
    </span>
  );
}
