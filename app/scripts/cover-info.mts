import { Connection, PublicKey } from "@solana/web3.js";
import { fetchCoverMarket } from "../src/lib/canopy";
const conn = new Connection("https://api.devnet.solana.com", "confirmed");
for (const a of process.argv.slice(2)) { const m = await fetchCoverMarket(conn, new PublicKey(a)); console.log(a.slice(0, 8), "pm", m?.pmMarket.toBase58(), "strike", m?.strike.toString(), "exp", m?.expiry); }
