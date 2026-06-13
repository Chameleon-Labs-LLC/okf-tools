// typescript/viz.ts — self-contained HTML graph viewer
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseDocument } from "./frontmatter.ts";
import { normalizeVisibility, RESERVED_FILENAMES, PER_AGENT_LOG_RE } from "./profile.ts";
import { extractLinks, toConceptId } from "./links.ts";

export interface GraphNode {
  id: string;
  title: string;
  type: string;
  visibility: string;
  description: string;
  tags: string[];
  body: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  rel: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

// Type color palette (CL-specific types + reference palette)
const TYPE_PALETTE: Record<string, string> = {
  "Runbook": "#8b5cf6",
  "Table": "#3b82f6",
  "Dataset": "#10b981",
  "Reference": "#f59e0b",
  "Procedure": "#ec4899",
  "Guide": "#06b6d4",
};
const DEFAULT_COLOR = "#94a3b8";

function walkMd(root: string, dir = root, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkMd(root, full, acc);
    else if (name.endsWith(".md")) acc.push(full);
  }
  return acc;
}

function nodeColor(type: string): string {
  return TYPE_PALETTE[type] ?? DEFAULT_COLOR;
}

function escapeJson(s: string): string {
  return JSON.stringify(s);
}

function buildHtml(graph: Graph, bundleName: string): string {
  // Build Cytoscape elements from graph
  const cytoscapeNodes = graph.nodes.map((n) => ({
    data: {
      id: n.id,
      label: n.title,
      type: n.type,
      visibility: n.visibility,
      description: n.description,
      tags: n.tags,
      color: nodeColor(n.type),
      size: 30 + Math.min(60, Math.floor(n.body.length / 200)),
    },
  }));

  const cytoscapeEdges = graph.edges.map((e, i) => ({
    data: {
      id: `e${i}`,
      source: e.from,
      target: e.to,
      rel: e.rel,
      label: e.rel !== "links-to" ? e.rel : "",
    },
  }));

  const bodies: Record<string, string> = {};
  for (const n of graph.nodes) bodies[n.id] = n.body;

  const types = [...new Set(graph.nodes.map((n) => n.type))].sort();

  const DATA = {
    nodes: cytoscapeNodes,
    edges: cytoscapeEdges,
    bodies,
    types,
    palette: TYPE_PALETTE,
  };

  const dataJson = JSON.stringify(DATA);
  const bundleNameJson = escapeJson(bundleName);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${bundleName} — OKF Viewer</title>
<script src="https://cdn.jsdelivr.net/npm/cytoscape@3.28.1/dist/cytoscape.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.0/marked.min.js"></script>
<style>
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-size: 14px;
  color: #0f172a;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  height: 100vh;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
}
.title strong { font-size: 16px; margin-right: 8px; }
.muted { color: #64748b; font-size: 12px; }
.controls { display: flex; gap: 8px; }
.controls input, .controls select, .controls button {
  font-size: 13px; padding: 5px 8px;
  border: 1px solid #cbd5e1; border-radius: 4px; background: #fff;
}
.controls input { width: 220px; }
.controls button { cursor: pointer; background: #f1f5f9; }
.controls button:hover { background: #e2e8f0; }
main { display: flex; flex: 1; min-height: 0; }
#graph {
  flex: 1 1 60%; background: #fff;
  border-right: 1px solid #e2e8f0; min-width: 0; position: relative;
}
#detail { flex: 0 0 40%; overflow-y: auto; padding: 18px 22px; background: #fff; }
#detail-empty { text-align: center; margin-top: 40px; }
.detail-header { margin-bottom: 12px; }
.detail-header h1 { font-size: 18px; margin: 4px 0 2px; font-weight: 600; }
.type-chip {
  display: inline-block; padding: 2px 8px; border-radius: 10px;
  font-size: 11px; font-weight: 600; color: #fff; background: #94a3b8;
  text-transform: uppercase; letter-spacing: 0.5px;
}
.visibility-badge {
  display: inline-block; padding: 2px 8px; border-radius: 10px;
  font-size: 11px; font-weight: 500; margin-left: 6px;
}
.visibility-badge.secret-redacted { background: #fee2e2; color: #b91c1c; border: 1px dashed #ef4444; }
.visibility-badge.public { background: #dcfce7; color: #15803d; border: 1px solid #22c55e; }
.visibility-badge.internal { background: #f1f5f9; color: #475569; }
dl.frontmatter {
  display: grid; grid-template-columns: 90px 1fr;
  row-gap: 4px; column-gap: 12px; margin: 8px 0 12px; font-size: 13px;
}
dl.frontmatter dt { color: #64748b; font-weight: 500; }
dl.frontmatter dd { margin: 0; }
.tag {
  display: inline-block; padding: 1px 6px; margin: 0 4px 2px 0;
  border-radius: 4px; background: #f1f5f9; color: #475569; font-size: 11px;
}
hr { border: none; border-top: 1px solid #e2e8f0; margin: 14px 0; }
#detail-body { font-size: 13px; line-height: 1.55; }
#detail-body h1 { font-size: 16px; margin: 18px 0 6px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; }
#detail-body h2 { font-size: 14px; margin: 14px 0 4px; }
#detail-body h3 { font-size: 13px; margin: 12px 0 4px; }
#detail-body p { margin: 6px 0; }
#detail-body code {
  background: #f1f5f9; padding: 1px 4px; border-radius: 3px;
  font-size: 12px; font-family: ui-monospace, "SF Mono", Consolas, monospace;
}
#detail-body pre {
  background: #0f172a; color: #e2e8f0; padding: 10px 12px;
  border-radius: 6px; overflow-x: auto; font-size: 12px;
}
#detail-body pre code { background: transparent; color: inherit; padding: 0; }
#detail-body ul, #detail-body ol { padding-left: 22px; margin: 6px 0; }
#detail-body li { margin: 2px 0; }
#detail-body table { border-collapse: collapse; margin: 8px 0; }
#detail-body th, #detail-body td { border: 1px solid #e2e8f0; padding: 4px 8px; font-size: 12px; }
#detail-body a.internal { color: #2563eb; cursor: pointer; }
#detail-body a.external { color: #2563eb; }
#detail-backlinks { margin-top: 18px; }
#detail-backlinks h2 { font-size: 13px; color: #64748b; margin-bottom: 6px; }
#detail-backlinks ul { padding-left: 18px; }
#detail-backlinks a { color: #2563eb; cursor: pointer; }
</style>
</head>
<body>
<header>
  <div class="title">
    <strong id="bundle-name"></strong>
    <span class="muted">OKF bundle</span>
  </div>
  <div class="controls">
    <input id="search" type="search" placeholder="Search title / id / tag">
    <select id="filter-type"><option value="">All types</option></select>
    <select id="layout">
      <option value="cose">cose (force)</option>
      <option value="concentric">concentric</option>
      <option value="breadthfirst">breadth-first</option>
      <option value="circle">circle</option>
      <option value="grid">grid</option>
    </select>
    <button id="reset">Reset view</button>
  </div>
</header>
<main>
  <section id="graph"></section>
  <section id="detail">
    <div id="detail-empty" class="muted">Click a node to see its details.</div>
    <article id="detail-content" hidden>
      <header class="detail-header">
        <span class="type-chip" id="detail-type"></span>
        <span class="visibility-badge" id="detail-visibility"></span>
        <h1 id="detail-title"></h1>
        <div class="muted" id="detail-id"></div>
      </header>
      <dl class="frontmatter">
        <dt>Description</dt><dd id="detail-description"></dd>
        <dt>Tags</dt><dd id="detail-tags"></dd>
      </dl>
      <hr>
      <div id="detail-body"></div>
      <section id="detail-backlinks" hidden>
        <h2>Cited by</h2>
        <ul id="backlinks-list"></ul>
      </section>
    </article>
  </section>
</main>
<script>
const BUNDLE_NAME = ${bundleNameJson};
const DATA = ${dataJson};
</script>
<script>
(function () {
  document.title = BUNDLE_NAME + " — OKF Viewer";
  document.getElementById("bundle-name").textContent = BUNDLE_NAME;

  const typeSelect = document.getElementById("filter-type");
  for (const t of DATA.types) {
    const opt = document.createElement("option");
    opt.value = t; opt.textContent = t;
    typeSelect.appendChild(opt);
  }

  // Reverse-link index: target -> [{source, rel}]
  const backlinks = {};
  for (const edge of DATA.edges) {
    const { source, target, rel } = edge.data;
    (backlinks[target] ||= []).push({ source, rel });
  }

  // Node data index by id
  const nodeIndex = {};
  for (const n of DATA.nodes) nodeIndex[n.data.id] = n.data;

  const cy = cytoscape({
    container: document.getElementById("graph"),
    elements: [
      ...DATA.nodes.map((n) => ({ group: "nodes", data: n.data })),
      ...DATA.edges.map((e) => ({ group: "edges", data: e.data })),
    ],
    style: [
      {
        selector: "node",
        style: {
          "background-color": "data(color)",
          "label": "data(label)",
          "color": "#0f172a",
          "font-size": 11,
          "text-valign": "bottom",
          "text-margin-y": 4,
          "text-wrap": "wrap",
          "text-max-width": 120,
          "width": "data(size)",
          "height": "data(size)",
          "border-width": 1,
          "border-color": "#0f172a",
        },
      },
      {
        selector: "node[visibility = 'secret-redacted']",
        style: { "border-width": 3, "border-color": "#ef4444", "border-style": "dashed" },
      },
      {
        selector: "node[visibility = 'public']",
        style: { "border-width": 2, "border-color": "#22c55e" },
      },
      {
        selector: "node:selected",
        style: { "border-width": 3, "border-color": "#f59e0b" },
      },
      {
        selector: "edge",
        style: {
          "width": 1.5,
          "line-color": "#cbd5e1",
          "target-arrow-color": "#cbd5e1",
          "target-arrow-shape": "triangle",
          "curve-style": "bezier",
          "arrow-scale": 0.9,
          "label": "data(label)",
          "font-size": 9,
          "color": "#64748b",
          "text-rotation": "autorotate",
          "text-margin-y": -8,
        },
      },
      {
        selector: "edge:selected",
        style: { "line-color": "#f59e0b", "target-arrow-color": "#f59e0b", "width": 2.5 },
      },
      { selector: ".dim", style: { "opacity": 0.15 } },
    ],
    layout: { name: "cose", animate: false, padding: 30 },
    wheelSensitivity: 0.2,
  });

  cy.on("tap", "node", (evt) => showDetail(evt.target.id()));
  cy.on("tap", (evt) => { if (evt.target === cy) clearSelection(); });

  document.getElementById("layout").addEventListener("change", (e) => {
    cy.layout({ name: e.target.value, animate: false, padding: 30 }).run();
  });
  document.getElementById("reset").addEventListener("click", () => { cy.fit(null, 30); clearSelection(); });

  document.getElementById("search").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    if (!q) { cy.elements().removeClass("dim"); return; }
    cy.nodes().forEach((n) => {
      const d = n.data();
      const hay = (d.label || "").toLowerCase() + " " + d.id.toLowerCase() + " " + (d.tags || []).join(" ").toLowerCase();
      n.toggleClass("dim", !hay.includes(q));
    });
    cy.edges().forEach((edge) => {
      edge.toggleClass("dim", edge.source().hasClass("dim") || edge.target().hasClass("dim"));
    });
  });

  document.getElementById("filter-type").addEventListener("change", (e) => {
    const t = e.target.value;
    if (!t) { cy.elements().removeClass("dim"); return; }
    cy.nodes().forEach((n) => { n.toggleClass("dim", n.data("type") !== t); });
    cy.edges().forEach((edge) => {
      edge.toggleClass("dim", edge.source().hasClass("dim") || edge.target().hasClass("dim"));
    });
  });

  function clearSelection() {
    cy.elements().unselect();
    document.getElementById("detail-empty").hidden = false;
    document.getElementById("detail-content").hidden = true;
  }

  function showDetail(conceptId) {
    const data = nodeIndex[conceptId];
    if (!data) return;
    cy.elements().unselect();
    const node = cy.getElementById(conceptId);
    if (node) node.select();

    document.getElementById("detail-empty").hidden = true;
    document.getElementById("detail-content").hidden = false;

    const chip = document.getElementById("detail-type");
    chip.textContent = data.type;
    chip.style.background = data.color;

    const visBadge = document.getElementById("detail-visibility");
    visBadge.textContent = data.visibility;
    visBadge.className = "visibility-badge " + data.visibility;

    document.getElementById("detail-title").textContent = data.label;
    document.getElementById("detail-id").textContent = conceptId;
    document.getElementById("detail-description").textContent = data.description || "—";

    const tagsEl = document.getElementById("detail-tags");
    tagsEl.textContent = "";
    if (data.tags && data.tags.length) {
      for (const t of data.tags) {
        const span = document.createElement("span");
        span.className = "tag";
        span.textContent = t;
        tagsEl.appendChild(span);
      }
    } else {
      tagsEl.textContent = "—";
    }

    // Render body via marked (internal markdown, not user-supplied external content)
    const bodyEl = document.getElementById("detail-body");
    const bodyText = DATA.bodies[conceptId] || "";
    bodyEl.innerHTML = marked.parse(bodyText, { breaks: false, gfm: true });
    rewriteInternalLinks(bodyEl);

    // Backlinks (incoming typed edges)
    const bl = backlinks[conceptId] || [];
    const blSection = document.getElementById("detail-backlinks");
    const blList = document.getElementById("backlinks-list");
    blList.textContent = "";
    if (bl.length) {
      blSection.hidden = false;
      for (const { source, rel } of bl) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.textContent = nodeIndex[source]?.label || source;
        a.addEventListener("click", () => showDetail(source));
        li.appendChild(a);
        const muted = document.createElement("span");
        muted.className = "muted";
        muted.textContent = " (" + source + (rel !== "links-to" ? ", " + rel : "") + ")";
        li.appendChild(muted);
        blList.appendChild(li);
      }
    } else {
      blSection.hidden = true;
    }

    cy.animate({ center: { eles: node }, zoom: Math.max(cy.zoom(), 1.0) }, { duration: 200 });
  }

  function rewriteInternalLinks(root) {
    root.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;
      // Absolute /path.md links
      if (href.startsWith("/") && href.endsWith(".md")) {
        const target = href.slice(1, -3);
        if (nodeIndex[target]) {
          a.className = "internal";
          a.setAttribute("href", "javascript:void(0)");
          a.addEventListener("click", (e) => { e.preventDefault(); showDetail(target); });
          return;
        }
      }
      a.className = "external";
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  }

  // Auto-show first node
  if (DATA.nodes.length) showDetail(DATA.nodes[0].data.id);
})();
</script>
</body>
</html>`;
}

export function buildGraph(root: string): Graph {
  const files = walkMd(root);
  const nodes: GraphNode[] = [];
  const allEdges: GraphEdge[] = [];
  const ids = new Set<string>();

  for (const full of files) {
    const rel = relative(root, full);
    const base = rel.split(sep).at(-1)!;
    if ((RESERVED_FILENAMES as readonly string[]).includes(base) || PER_AGENT_LOG_RE.test(base)) continue;

    const raw = readFileSync(full, "utf8");
    const parsed = parseDocument(raw);
    const fm = parsed.frontmatter;
    const conceptId = toConceptId(rel.split(sep).join("/"));
    const visibility = normalizeVisibility(fm.visibility);
    const tags = Array.isArray(fm.tags) ? (fm.tags as unknown[]).map(String) : [];

    nodes.push({
      id: conceptId,
      title: (fm.title as string) || conceptId,
      type: (fm.type as string) || "Unknown",
      visibility,
      description: (fm.description as string) || "",
      tags,
      body: parsed.body,
    });
    ids.add(conceptId);

    for (const e of extractLinks(parsed.body, conceptId, fm)) {
      allEdges.push(e);
    }
  }

  // Only keep edges where both endpoints are known; no self-loops
  const edges = allEdges.filter((e) => ids.has(e.to) && e.from !== e.to);

  // Deduplicate by from+to+rel
  const seen = new Set<string>();
  const dedupedEdges: GraphEdge[] = [];
  for (const e of edges) {
    const key = `${e.from}||${e.to}||${e.rel}`;
    if (!seen.has(key)) { seen.add(key); dedupedEdges.push(e); }
  }

  return { nodes, edges: dedupedEdges };
}

export function generateViz(bundleRoot: string, out?: string): string {
  const outPath = out ?? join(bundleRoot, "viz.html");
  const graph = buildGraph(bundleRoot);
  const bundleName = bundleRoot.split(sep).at(-1) ?? "bundle";
  const html = buildHtml(graph, bundleName);
  writeFileSync(outPath, html, "utf8");
  return outPath;
}
