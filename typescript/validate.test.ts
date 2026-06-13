// typescript/validate.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { validateDocument, validateBundle } from "./validate.ts";

test("document missing type is an error", () => {
  const r = validateDocument("---\ntitle: x\n---\nbody", "a/b.md");
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /missing required key 'type'/.test(e)));
});

test("document with type passes; visibility defaults to internal", () => {
  const r = validateDocument("---\ntype: Runbook\n---\nclean body", "a/b.md");
  assert.equal(r.ok, true);
  assert.equal(r.visibility, "internal");
});

test("secret-redacted doc that still contains a secret is an error", () => {
  const r = validateDocument("---\ntype: Runbook\nvisibility: secret-redacted\n---\nAKIAIOSFODNN7EXAMPLE", "a/b.md");
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /unredacted secret/i.test(e)));
});

test("non-redacted secret is a warning, not an error", () => {
  const r = validateDocument("---\ntype: Runbook\n---\nAKIAIOSFODNN7EXAMPLE", "a/b.md");
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some((w) => /possible secret/i.test(w)));
});

test("validateBundle flags broken internal links as warnings only", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-"));
  mkdirSync(join(dir, "tables"), { recursive: true });
  writeFileSync(join(dir, "tables", "orders.md"), "---\ntype: Table\n---\nsee [missing](/tables/ghost.md)");
  const r = validateBundle(dir);
  assert.equal(r.ok, true); // broken links never fail a bundle (OKF §9)
  assert.ok(r.warnings.some((w) => /broken link/i.test(w)));
  rmSync(dir, { recursive: true, force: true });
});
