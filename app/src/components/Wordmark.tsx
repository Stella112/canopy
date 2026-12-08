/** Canopy symbol (three stacked arcs over a stem) + lowercase wordmark. */
export function Symbol({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none" stroke="#174c36" strokeWidth={2.4} strokeLinecap="round">
      <path d="M4 17a12 12 0 0 1 24 0" />
      <path d="M9 17a7 7 0 0 1 14 0" opacity=".7" />
      <path d="M14 17a2 2 0 0 1 4 0" opacity=".45" />
      <path d="M16 17v11" />
    </svg>
  );
}

export function Wordmark({ size = "text-xl" }: { size?: string }) {
  return (
    <span className={`flex items-center gap-2 font-semibold tracking-tight text-ivory ${size}`}>
      <Symbol />
      <span>canopy<span className="text-mint">.</span></span>
    </span>
  );
}
