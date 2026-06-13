// typescript/frontmatter.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDocument } from "./frontmatter.ts";

test("parses scalars, inline list, block list, nested map, body", () => {
  const raw = [
    "---",
    "type: Runbook",
    'title: "Deploy the Manager"',
    "tags: [ops, deploy]",
    "links:",
    "  - to: /cost/baseline.md",
    "    rel: depends-on",
    "metadata:",
    "  type: feedback",
    "---",
    "",
    "# Body heading",
    "Some prose.",
  ].join("\n");
  const doc = parseDocument(raw);
  assert.equal(doc.ok, true);
  assert.equal(doc.frontmatter.type, "Runbook");
  assert.equal(doc.frontmatter.title, "Deploy the Manager");
  assert.deepEqual(doc.frontmatter.tags, ["ops", "deploy"]);
  assert.deepEqual(doc.frontmatter.links, [{ to: "/cost/baseline.md", rel: "depends-on" }]);
  assert.deepEqual(doc.frontmatter.metadata, { type: "feedback" });
  assert.match(doc.body, /# Body heading/);
});

test("reports error when no frontmatter block", () => {
  const doc = parseDocument("# just a heading\n");
  assert.equal(doc.ok, false);
  assert.match(doc.errors[0], /no frontmatter/i);
});

test("reports error on unterminated frontmatter", () => {
  const doc = parseDocument("---\ntype: X\nbody with no close\n");
  assert.equal(doc.ok, false);
  assert.match(doc.errors[0], /unterminated/i);
});

test("strips single and double quotes from scalars", () => {
  const doc = parseDocument("---\na: 'one'\nb: \"two\"\n---\n");
  assert.equal(doc.frontmatter.a, "one");
  assert.equal(doc.frontmatter.b, "two");
});

test("parses CRLF line endings without bogus errors", () => {
  const raw = [
    "---",
    "type: Runbook",
    'title: "Deploy"',
    "tags: [ops, deploy]",
    "---",
    "",
    "# Body",
    "Prose.",
  ].join("\r\n");
  const doc = parseDocument(raw);
  assert.equal(doc.ok, true);
  assert.deepEqual(doc.errors, []);
  assert.equal(doc.frontmatter.type, "Runbook");
  assert.equal(doc.frontmatter.title, "Deploy");
  assert.deepEqual(doc.frontmatter.tags, ["ops", "deploy"]);
  assert.match(doc.body, /# Body/);
});

test("parses inline list with quoted comma-containing values", () => {
  const doc = parseDocument('---\ntype: X\ntags: ["a, b", c]\n---\n');
  assert.deepEqual(doc.frontmatter.tags, ["a, b", "c"]);
});
