// typescript/walk.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { walkMarkdown } from "./walk.ts";

test("collects .md files recursively and ignores non-md", () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-walk-"));
  writeFileSync(join(dir, "a.md"), "x");
  writeFileSync(join(dir, "notes.txt"), "x");
  mkdirSync(join(dir, "sub"));
  writeFileSync(join(dir, "sub", "b.md"), "x");
  const found = walkMarkdown(dir).map((f) => f.replace(dir, "").replace(/\\/g, "/"));
  assert.deepEqual(found.sort(), ["/a.md", "/sub/b.md"]);
  rmSync(dir, { recursive: true, force: true });
});
