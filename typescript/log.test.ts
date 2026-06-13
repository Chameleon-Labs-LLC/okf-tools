// typescript/log.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { agentLogName, mergeAgentLogs } from "./log.ts";

test("agentLogName builds log.<agent>.md and rejects bad agent ids", () => {
  assert.equal(agentLogName("shipped"), "log.shipped.md");
  assert.throws(() => agentLogName("bad/name"), /invalid agent id/);
});

test("mergeAgentLogs interleaves entries newest-first by ISO date heading", () => {
  const a = "# Log\n\n## 2026-06-12\n* a-old\n\n## 2026-06-13\n* a-new\n";
  const b = "# Log\n\n## 2026-06-13\n* b-new\n";
  const merged = mergeAgentLogs({ shipped: a, drift: b });
  const i13 = merged.indexOf("## 2026-06-13");
  const i12 = merged.indexOf("## 2026-06-12");
  assert.ok(i13 < i12, "newer date must appear first");
  assert.match(merged, /a-new/);
  assert.match(merged, /b-new/);
  assert.match(merged, /a-old/);
});
