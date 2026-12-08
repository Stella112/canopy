import {
  BaseSignerWalletAdapter, WalletNotConnectedError, WalletReadyState,
  type SupportedTransactionVersions, type TransactionOrVersionedTransaction, type WalletName,
} from "@solana/wallet-adapter-base";
import { Keypair, PublicKey, VersionedTransaction } from "@solana/web3.js";

/**
 * One-click DEVNET demo wallet: a keypair generated in this browser and kept in localStorage.
 * For trying Canopy without installing a wallet. Never use it for real funds.
 */
export const DEMO_WALLET_NAME = "Canopy demo wallet (devnet)" as WalletName<"Canopy demo wallet (devnet)">;
const STORAGE_KEY = "canopy-demo-wallet-v1";
const ICON = "data:image/svg+xml;base64," + (typeof btoa === "function"
  ? btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="13" r="9" fill="#d8f3e1"/><circle cx="11" cy="15" r="5" fill="#ffffff"/><rect x="14.5" y="18" width="3" height="10" rx="1.5" fill="#d8f3e1"/></svg>')
  : "");

export class DemoWalletAdapter extends BaseSignerWalletAdapter<"Canopy demo wallet (devnet)"> {
  name = DEMO_WALLET_NAME;
  url = "https://canopy-six-ochre.vercel.app";
  icon = ICON;
  readyState = typeof window === "undefined" ? WalletReadyState.Unsupported : WalletReadyState.Loadable;
  supportedTransactionVersions: SupportedTransactionVersions = new Set(["legacy", 0] as const);
  private kp: Keypair | null = null;
  private _connecting = false;

  get publicKey(): PublicKey | null { return this.kp?.publicKey ?? null; }
  get connecting(): boolean { return this._connecting; }

  async connect(): Promise<void> {
    this._connecting = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      this.kp = saved ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(saved))) : Keypair.generate();
      if (!saved) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.kp.secretKey)));
      this.emit("connect", this.kp.publicKey);
    } finally { this._connecting = false; }
  }

  async disconnect(): Promise<void> {
    this.kp = null; // the key stays in this browser, so reconnecting restores the same demo wallet
    this.emit("disconnect");
  }

  async signTransaction<T extends TransactionOrVersionedTransaction<this["supportedTransactionVersions"]>>(tx: T): Promise<T> {
    if (!this.kp) throw new WalletNotConnectedError();
    if (tx instanceof VersionedTransaction) tx.sign([this.kp]);
    else tx.partialSign(this.kp);
    return tx;
  }
}
