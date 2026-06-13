// typescript/viz.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildGraph, generateViz } from "./viz.ts";

test("buildGraph emits nodes for concepts and edges for links with rel", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-viz-"));
  writeFileSync(join(dir, "a.md"), "---\ntype: Runbook\ntitle: A\nvisibility: internal\n---\nsee [B](/b.md)");
  writeFileSync(join(dir, "b.md"), "---\ntype: Runbook\ntitle: B\n---\nleaf");
  const g = buildGraph(dir);
  assert.ok(g.nodes.some((n) => n.id === "a" && n.type === "Runbook" && n.visibility === "internal"));
  assert.ok(g.edges.some((e) => e.from === "a" && e.to === "b" && e.rel === "links-to"));
  rmSync(dir, { recursive: true, force: true });
});

test("generateViz writes a self-contained single HTML file embedding the graph JSON", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-viz-"));
  writeFileSync(join(dir, "a.md"), "---\ntype: Runbook\ntitle: A\n---\nbody");
  const out = generateViz(dir);
  assert.ok(existsSync(out));
  const html = readFileSync(out, "utf8");
  assert.match(html, /<!DOCTYPE html>/i);
  assert.match(html, /cytoscape/i);
  assert.match(html, /"id":\s*"a"/); // embedded JSON blob present
  rmSync(dir, { recursive: true, force: true });
});

test("escapes HTML metacharacters in the bundle name used in <title>", () => {
  const parent = mkdtempSync(join(tmpdir(), "okf-viz-"));
  const bundleDir = join(parent, "a<script>x");
  mkdirSync(bundleDir);
  writeFileSync(join(bundleDir, "a.md"), "---\ntype: Runbook\ntitle: A\n---\nbody");
  const out = generateViz(bundleDir);
  const html = readFileSync(out, "utf8");
  // The raw <script> must NOT appear in the title; it must be escaped.
  assert.match(html, /<title>a&lt;script&gt;x — OKF Viewer<\/title>/);
  rmSync(parent, { recursive: true, force: true });
});
