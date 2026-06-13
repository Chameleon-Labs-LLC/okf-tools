// typescript/index-gen.ts
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "./frontmatter.ts";
import { RESERVED_FILENAMES, PER_AGENT_LOG_RE } from "./profile.ts";

// Writes <dir>/index.md enumerating concept docs and subdirectories.
export function generateIndex(dir: string): void {
  const entries = readdirSync(dir).sort();
  const concepts: string[] = [];
  const subdirs: string[] = [];
  for (const name of entries) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) { subdirs.push(name); continue; }
    if (!name.endsWith(".md")) continue;
    if ((RESERVED_FILENAMES as readonly string[]).includes(name) || PER_AGENT_LOG_RE.test(name)) continue;
    const fm = parseDocument(readFileSync(full, "utf8")).frontmatter;
    const title = (fm.title as string) || name.replace(/\.md$/, "");
    const desc = fm.description ? ` - ${fm.description}` : "";
    concepts.push(`* [${title}](${name})${desc}`);
  }
  const lines: string[] = [];
  if (concepts.length) lines.push("# Concepts", "", ...concepts, "");
  if (subdirs.length) lines.push("# Subdirectories", "", ...subdirs.map((d) => `* [${d}/](${d}/)`), "");
  writeFileSync(join(dir, "index.md"), lines.join("\n").trimEnd() + "\n");
}
