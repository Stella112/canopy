// Bundles src/index.ts with the app's own lib modules (alias "@" → ../app/src) into one ESM file for Node.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [path.join(here, "src/index.ts"), path.join(here, "src/shield-sign.ts")],
  outdir: path.join(here, "dist"), outExtension: { ".js": ".mjs" },
  bundle: true, platform: "node", format: "esm", target: "node20",
  alias: { "@": path.join(here, "../app/src") },
  nodePaths: [path.join(here, "../app/node_modules")],
  banner: { js: "import { createRequire as __cr } from 'node:module'; import { fileURLToPath as __f2p } from 'node:url'; import { dirname as __dn } from 'node:path'; const require = __cr(import.meta.url); const __filename = __f2p(import.meta.url); const __dirname = __dn(__filename);" },
  logLevel: "info",
});
