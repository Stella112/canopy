import { WalletProviders } from "./WalletProviders";
import { SignSpike } from "./SignSpike";

export default function WalletSpikePage() {
  return (
    <main style={{ maxWidth: 640, margin: "40px auto", padding: 16 }}>
      <h1>S5 — wallet connect + devnet signing (spike)</h1>
      <p><strong>Devnet demo. Test funds only.</strong> Switch Phantom/Solflare to Devnet before signing.</p>
      <WalletProviders>
        <SignSpike />
      </WalletProviders>
    </main>
  );
}
