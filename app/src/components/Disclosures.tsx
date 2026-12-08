/** Required disclosures (CLAUDE.md §13). Rendered wherever protection is shown. */
export function CoverDisclosure({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`border-l-2 border-amber-600 pl-3 text-stone-500 ${compact ? "py-1 text-xs" : "py-1.5 text-sm"}`}>
      <p className="font-medium text-stone-700">Canopy Cover is a conditional payout market. It is not insurance and not financial advice.</p>
      <p className="mt-1">Payouts depend on the price at expiry and do not prevent liquidation before expiry.</p>
      <p className="mt-1">Devnet demo. Test funds only.</p>
    </div>
  );
}

export function GuardDisclosure() {
  return (
    <div className="border-l-2 border-amber-600 py-1 pl-3 text-xs text-stone-500">
      <p className="font-medium text-stone-700">Guard monitors and alerts. It cannot guarantee that liquidation is avoided.</p>
      <p className="mt-1">Canopy never trades for you. Alerts come from Canopy's alert service, which runs on the team's own machine for this devnet demo.</p>
    </div>
  );
}
