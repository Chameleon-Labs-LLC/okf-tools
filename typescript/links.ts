// typescript/links.ts
export interface Edge { from: string; to: string; rel: string; }

export function toConceptId(target: string): string {
  let t = target.trim();
  // Drop any anchor fragment (#section) — it is not part of the concept id.
  t = t.split("#")[0];
  if (t.startsWith("/")) t = t.slice(1);
  return t.replace(/\.md$/i, "");
}

function resolveRelative(fromConceptId: string, target: string): string {
  if (target.startsWith("/")) return toConceptId(target);
  const dir = fromConceptId.includes("/") ? fromConceptId.slice(0, fromConceptId.lastIndexOf("/")) : "";
  const parts = (dir ? dir.split("/") : []);
  for (const seg of toConceptId(target).split("/")) {
    if (seg === "." || seg === "") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts.join("/");
}

export function extractLinks(body: string, fromConceptId: string, frontmatter: Record<string, unknown>): Edge[] {
  const edges: Edge[] = [];
  // Markdown links [text](target)
  for (const m of body.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = m[1].trim();
    if (/^[a-z]+:\/\//i.test(target) || target.startsWith("#") || target.startsWith("mailto:")) continue;
    edges.push({ from: fromConceptId, to: resolveRelative(fromConceptId, target), rel: "links-to" });
  }
  // Obsidian wikilinks [[target]] or [[target|alias]]
  for (const m of body.matchAll(/\[\[([^\]|]+)(\|[^\]]*)?\]\]/g)) {
    edges.push({ from: fromConceptId, to: toConceptId(m[1]), rel: "links-to" });
  }
  // Typed edges from frontmatter
  const fmLinks = frontmatter.links;
  if (Array.isArray(fmLinks)) {
    for (const l of fmLinks) {
      if (l && typeof l === "object" && "to" in l) {
        const to = toConceptId(String((l as Record<string, unknown>).to));
        const rel = String((l as Record<string, unknown>).rel ?? "links-to");
        edges.push({ from: fromConceptId, to, rel });
      }
    }
  }
  return edges;
}
