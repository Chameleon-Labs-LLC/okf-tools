// typescript/validate.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseDocument } from "./frontmatter.ts";
import { normalizeVisibility, type Visibility, RESERVED_FILENAMES, PER_AGENT_LOG_RE } from "./profile.ts";
import { findSecrets } from "./redact.ts";
import { extractLinks, toConceptId } from "./links.ts";

export interface DocResult {
  ok: boolean; conceptId: string; visibility: Visibility; errors: string[]; warnings: string[];
}
export interface BundleResult {
  ok: boolean; docs: DocResult[]; errors: string[]; warnings: string[];
}

export function validateDocument(raw: string, relPath: string): DocResult {
  const conceptId = toConceptId(relPath.split(sep).join("/"));
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = parseDocument(raw);
  if (!parsed.ok) errors.push(...parsed.errors.map((e) => `${relPath}: ${e}`));
  if (parsed.frontmatter.type === undefined || parsed.frontmatter.type === "") {
    errors.push(`${relPath}: missing required key 'type'`);
  }
  const visibility = normalizeVisibility(parsed.frontmatter.visibility);
  const secrets = findSecrets(parsed.body);
  for (const s of secrets) {
    if (visibility === "secret-redacted") {
      errors.push(`${relPath}:${s.line}: unredacted secret (${s.kind}) in a secret-redacted doc`);
    } else {
      warnings.push(`${relPath}:${s.line}: possible secret (${s.kind}) — set visibility: secret-redacted after redacting`);
    }
  }
  return { ok: errors.length === 0, conceptId, visibility, errors, warnings };
}

function walk(root: string, dir = root, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(root, full, acc);
    else if (name.endsWith(".md")) acc.push(full);
  }
  return acc;
}

export function validateBundle(root: string): BundleResult {
  const files = walk(root);
  const docs: DocResult[] = [];
  const ids = new Set<string>();
  const errors: string[] = [];
  const warnings: string[] = [];
  const edges: { from: string; to: string }[] = [];

  for (const full of files) {
    const rel = relative(root, full);
    const base = rel.split(sep).at(-1)!;
    if ((RESERVED_FILENAMES as readonly string[]).includes(base) || PER_AGENT_LOG_RE.test(base)) continue;
    const raw = readFileSync(full, "utf8");
    const r = validateDocument(raw, rel);
    docs.push(r);
    ids.add(r.conceptId);
    errors.push(...r.errors);
    warnings.push(...r.warnings);
    const parsed = parseDocument(raw);
    for (const e of extractLinks(parsed.body, r.conceptId, parsed.frontmatter)) edges.push(e);
  }
  for (const e of edges) {
    if (!ids.has(e.to)) warnings.push(`broken link: ${e.from} -> ${e.to}`);
  }
  return { ok: errors.length === 0, docs, errors, warnings };
}
