// Lets plain Node scripts import the app's TypeScript (Node strips the types):
// maps "@/…" to src/ and adds ".ts"/".tsx" to extension-less relative imports.
// Used by check-api.mjs.
import { register } from "node:module";
import { pathToFileURL } from "node:url";

const hook = `
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SRC = ${JSON.stringify(new URL("../../src/", import.meta.url).href)};
export async function resolve(specifier, context, next) {
  let spec = specifier.startsWith("@/") ? SRC + specifier.slice(2) : specifier;
  if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\\.[cm]?[jt]sx?$/.test(spec)) {
    const url = new URL(spec, context.parentURL);
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      if (existsSync(fileURLToPath(url.href + ext))) return next(url.href + ext, context);
    }
  }
  return next(spec, context);
}`;
register("data:text/javascript," + encodeURIComponent(hook), pathToFileURL("./"));
