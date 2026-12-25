import * as esbuild from "esbuild";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

await esbuild.build({
  entryPoints: [resolve(root, "src/worker.ts")],
  bundle: true,
  format: "esm",
  target: "es2022",
  platform: "browser",
  outfile: resolve(root, "dist/worker.js"),
  minify: false,
  sourcemap: false,
  define: {
    "process.env.NODE_ENV": '"production"'
  }
});

console.log("Built Cloudflare Worker bundle -> dist/worker.js");
