// typescript/index-gen.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { generateIndex } from "./index-gen.ts";

test("lists concepts with descriptions and subdirectories", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-idx-"));
  writeFileSync(join(dir, "orders.md"), "---\ntype: Table\ntitle: Orders\ndescription: one row per order\n---\nx");
  mkdirSync(join(dir, "sub"));
  writeFileSync(join(dir, "sub", "child.md"), "---\ntype: Table\n---\nx");
  generateIndex(dir);
  const idx = readFileSync(join(dir, "index.md"), "utf8");
  assert.match(idx, /\[Orders\]\(orders\.md\) - one row per order/);
  assert.match(idx, /\[sub\/\]\(sub\/\)/);
  rmSync(dir, { recursive: true, force: true });
});

test("does not list reserved files or per-agent logs", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-idx-"));
  writeFileSync(join(dir, "a.md"), "---\ntype: X\n---\n");
  writeFileSync(join(dir, "log.shipped.md"), "# log\n");
  generateIndex(dir);
  const idx = readFileSync(join(dir, "index.md"), "utf8");
  assert.ok(!idx.includes("log.shipped.md"));
  assert.ok(existsSync(join(dir, "index.md")));
  rmSync(dir, { recursive: true, force: true });
});
