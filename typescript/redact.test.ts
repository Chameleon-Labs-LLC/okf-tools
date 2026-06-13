// typescript/redact.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { findSecrets } from "./redact.ts";

test("flags AWS access key id", () => {
  const hits = findSecrets("key is AKIAIOSFODNN7EXAMPLE here");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].kind, "aws-access-key-id");
});

test("flags postgres DSN with inline password", () => {
  const hits = findSecrets("postgres://user:hunter2@db.example.com:5432/app");
  assert.ok(hits.some((h) => h.kind === "db-dsn-password"));
});

test("flags PEM private key header", () => {
  const hits = findSecrets("-----BEGIN RSA PRIVATE KEY-----");
  assert.ok(hits.some((h) => h.kind === "private-key"));
});

test("flags generic api_key assignment", () => {
  const hits = findSecrets('api_key = "sk-abcdef0123456789abcdef0123456789"');
  assert.ok(hits.some((h) => h.kind === "generic-secret-assignment"));
});

test("returns line numbers and does not echo the secret value", () => {
  const hits = findSecrets("line one\nAKIAIOSFODNN7EXAMPLE\nline three");
  assert.equal(hits[0].line, 2);
  assert.ok(!("value" in hits[0]));
});

test("clean text yields no hits", () => {
  assert.deepEqual(findSecrets("just ordinary runbook prose about deploys"), []);
});

test("does not flag placeholder/example values in secret assignments", () => {
  assert.deepEqual(findSecrets('password = "<PASTE-SECRET>"'), []);
  assert.deepEqual(findSecrets('api_key = "your-key-here"'), []);
});

test("still flags a real-looking secret assignment", () => {
  const hits = findSecrets('api_key = "sk-abcdef0123456789abcdef0123456789"');
  assert.ok(hits.some((h) => h.kind === "generic-secret-assignment"));
});
