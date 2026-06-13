// typescript/cli.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { run } from "./cli.ts";

test("validate returns code 0 on a clean bundle", async () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-cli-"));
  writeFileSync(join(dir, "a.md"), "---\ntype: Runbook\n---\nclean prose");
  const code = await run(["validate", dir]);
  assert.equal(code, 0);
  rmSync(dir, { recursive: true, force: true });
});

test("validate returns code 1 when a doc is missing type", async () => {
  const dir = mkdtempSync(join(tmpdir(), "okf-cli-"));
  writeFileSync(join(dir, "a.md"), "---\ntitle: x\n---\nbody");
  const code = await run(["validate", dir]);
  assert.equal(code, 1);
  rmSync(dir, { recursive: true, force: true });
});

test("unknown subcommand returns code 2", async () => {
  assert.equal(await run(["frobnicate"]), 2);
});

test("missing target returns code 2 without throwing", async () => {
  assert.equal(await run(["validate"]), 2);
});
