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
