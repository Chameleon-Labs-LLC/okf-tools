// typescript/profile.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_VISIBILITY, VISIBILITY_VALUES, REQUIRED_KEYS, RESERVED_FILENAMES, normalizeVisibility } from "./profile.ts";

test("default visibility is internal", () => {
  assert.equal(DEFAULT_VISIBILITY, "internal");
});

test("visibility enum is the three agreed values", () => {
  assert.deepEqual([...VISIBILITY_VALUES].sort(), ["internal", "public", "secret-redacted"]);
});

test("type is the only hard-required key", () => {
  assert.deepEqual(REQUIRED_KEYS, ["type"]);
});

test("normalizeVisibility falls back to internal when absent or invalid", () => {
  assert.equal(normalizeVisibility(undefined), "internal");
  assert.equal(normalizeVisibility("bogus"), "internal");
  assert.equal(normalizeVisibility("public"), "public");
});

test("reserved filenames include index.md and log.md", () => {
  assert.ok(RESERVED_FILENAMES.includes("index.md"));
  assert.ok(RESERVED_FILENAMES.includes("log.md"));
});
