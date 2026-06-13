#!/usr/bin/env node
// typescript/cli.ts
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { validateBundle } from "./validate.ts";
import { generateIndex } from "./index-gen.ts";
import { generateViz } from "./viz.ts";

function eachDir(root: string, fn: (d: string) => void) {
  fn(root);
  for (const name of readdirSync(root)) {
    const full = join(root, name);
    if (statSync(full).isDirectory()) eachDir(full, fn);
  }
}

export async function run(argv: string[]): Promise<number> {
  const [cmd, target] = argv;
  if (!cmd || !target) {
    console.error("usage: okf <validate|index|lint|viz> <bundle-path>");
    return 2;
  }
  if (cmd === "validate") {
    const r = validateBundle(target);
    for (const w of r.warnings) console.warn("WARN " + w);
    for (const e of r.errors) console.error("ERR  " + e);
    console.log(`${r.docs.length} docs, ${r.errors.length} errors, ${r.warnings.length} warnings`);
    return r.ok ? 0 : 1;
  }
  if (cmd === "index") { eachDir(target, generateIndex); console.log("index.md regenerated"); return 0; }
  if (cmd === "lint") {
    const r = validateBundle(target);
    const secretWarns = r.warnings.filter((w) => /secret/i.test(w));
    secretWarns.forEach((w) => console.warn("WARN " + w));
    return secretWarns.length || r.errors.some((e) => /secret/i.test(e)) ? 1 : 0;
  }
  if (cmd === "viz") { const out = generateViz(target); console.log("wrote " + out); return 0; }
  console.error(`unknown command: ${cmd ?? "(none)"} — use validate|index|lint|viz`);
  return 2;
}

// Direct invocation
if (import.meta.url === `file://${process.argv[1]}`) {
  run(process.argv.slice(2)).then((c) => process.exit(c));
}
