// typescript/links.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractLinks, toConceptId } from "./links.ts";

test("toConceptId strips .md and leading slash", () => {
  assert.equal(toConceptId("/tables/orders.md"), "tables/orders");
  assert.equal(toConceptId("tables/orders.md"), "tables/orders");
});

test("extracts absolute markdown links", () => {
  const edges = extractLinks("see [orders](/tables/orders.md) now", "datasets/sales", {});
  assert.deepEqual(edges, [{ from: "datasets/sales", to: "tables/orders", rel: "links-to" }]);
});

test("resolves relative markdown links against the source dir", () => {
  const edges = extractLinks("see [x](./other.md)", "tables/orders", {});
  assert.deepEqual(edges, [{ from: "tables/orders", to: "tables/other", rel: "links-to" }]);
});

test("extracts obsidian wikilinks (path or bare name)", () => {
  const edges = extractLinks("see [[tables/orders]] and [[customers]]", "datasets/sales", {});
  assert.deepEqual(edges.map((e) => e.to), ["tables/orders", "customers"]);
});

test("merges typed edges from frontmatter links with rel preserved", () => {
  const fm = { links: [{ to: "/cost/baseline.md", rel: "depends-on" }] };
  const edges = extractLinks("no body links", "deployment/manager", fm);
  assert.deepEqual(edges, [{ from: "deployment/manager", to: "cost/baseline", rel: "depends-on" }]);
});

test("ignores external http links", () => {
  const edges = extractLinks("[docs](https://example.com)", "a/b", {});
  assert.deepEqual(edges, []);
});

test("strips anchor fragments from wikilinks", () => {
  const edges = extractLinks("see [[a#b]]", "datasets/sales", {});
  assert.deepEqual(edges.map((e) => e.to), ["a"]);
});

test("strips anchor fragments from markdown links", () => {
  const edges = extractLinks("see [x](/page.md#sec)", "datasets/sales", {});
  assert.deepEqual(edges.map((e) => e.to), ["page"]);
});
