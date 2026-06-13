// typescript/walk.ts
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Recursively collects every .md file under root (depth-first, dir order from readdir).
export function walkMarkdown(root: string, dir: string = root, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkMarkdown(root, full, acc);
    else if (name.endsWith(".md")) acc.push(full);
  }
  return acc;
}
