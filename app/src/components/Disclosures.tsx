/** Required disclosures (CLAUDE.md §13). Rendered wherever protection is shown. */
export function CoverDisclosure({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`rounded-lg border border-amber-300 bg-amber-50 text-amber-900 ${compact ? "p-3 text-xs" : "p-4 text-sm"}`}>
      <p className="font-medium">Canopy Cover is a conditional payout market. It is not insurance and not financial advice.</p>
      <p className="mt-1">Payouts depend on the price at expiry and do not prevent liquidation before expiry.</p>
      <p className="mt-1">Devnet demo. Test funds only.</p>
    </div>
  );
}

export function GuardDisclosure() {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
      <p className="font-medium">Guard monitors and alerts. It cannot guarantee that liquidation is avoided.</p>
      <p className="mt-1">Canopy never trades for you. Alerts come from Canopy's alert service, which runs on the team's own machine for this devnet demo.</p>
    </div>
  );
}
