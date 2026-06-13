# @chameleonlabs/okf-tools

Validate, index, redaction-lint, and visualize [Open Knowledge Format (OKF)](https://github.com/google/knowledge-catalog) bundles against the ChameleonLabs profile.

OKF is a git-native knowledge representation: a directory tree of Markdown files with YAML frontmatter, `index.md` progressive-disclosure entry points, and cross-links between concepts. This package enforces the ChameleonLabs profile on top of the OKF v0.1 spec — `type` is required, `visibility` defaults to `internal`, secrets are scanned before publish.

**Status: v0.1 internal**

## Usage

### Install

Node ≥ 22.6 required (native `.ts` type-stripping — no build step, no runtime dependencies).

```bash
# Clone and run directly — package is not on npm
git clone --depth 1 https://github.com/Chameleon-Labs-LLC/okf-tools /path/to/okf-tools
```

Or install from git for use in scripts:

```bash
# Via npm (reads package.json from the typescript/ subdir)
npm install "github:Chameleon-Labs-LLC/okf-tools"
```

### CLI

Run via `node typescript/cli.ts <cmd> <bundle-dir>` from the cloned repo root (or set `OKF_CLI=/path/to/okf-tools/typescript/cli.ts` and invoke it from your project):

**Validate a bundle** — checks that every document has `type`, enforces the visibility/secret gate, reports broken internal links as warnings:

```bash
node typescript/cli.ts validate agents/_knowledge/ops-runbooks
# 3 docs, 0 errors, 1 warnings
```

Exits 0 when clean, 1 when any document has errors.

**Regenerate index files** — writes `index.md` in every directory, listing concept titles, descriptions, and subdirectory links:

```bash
node typescript/cli.ts index agents/_knowledge/ops-runbooks
# index.md regenerated
```

**Lint for secrets** — standalone secret scan, exits 1 if any likely secret is detected. Run this as a pre-publish gate:

```bash
node typescript/cli.ts lint agents/_knowledge/ops-runbooks
# exits 0 (clean) or 1 (secret found)
```

**Generate a knowledge graph viewer** — emits a self-contained `viz.html` with a Cytoscape.js interactive graph. Nodes are colored by `type`; borders indicate `visibility` (`secret-redacted` = red dashed, `public` = green); edges are labeled with their `rel` when not `links-to`:

```bash
node typescript/cli.ts viz agents/_knowledge/ops-runbooks
# wrote agents/_knowledge/ops-runbooks/viz.html
```

### Library

All modules are importable as plain `.ts` files — copy them into your project or import directly from the clone:

```typescript
// Validate a whole bundle directory
import { validateBundle, validateDocument } from "./validate.ts";

const result = validateBundle("agents/_knowledge/ops-runbooks");
console.log(result.ok, result.errors, result.warnings);

// Validate a single document string
const doc = validateDocument("---\ntype: Runbook\n---\nbody", "deployment/manager.md");
console.log(doc.visibility); // "internal"
```

```typescript
// Parse frontmatter + body from a raw markdown string
import { parseDocument } from "./frontmatter.ts";

const { ok, frontmatter, body, errors } = parseDocument(raw);
```

```typescript
// Extract links and typed edges from a document
import { extractLinks } from "./links.ts";

const edges = extractLinks(body, "deployment/manager", frontmatter);
// [{ from: "deployment/manager", to: "cost/baseline", rel: "depends-on" }]
```

```typescript
// Scan a document body for likely secrets (never returns the matched value)
import { findSecrets } from "./redact.ts";

const hits = findSecrets(body);
// [{ kind: "aws-access-key-id", line: 12 }]
```

```typescript
// Generate index.md for a directory
import { generateIndex } from "./index-gen.ts";

generateIndex("agents/_knowledge/ops-runbooks/deployment");
```

```typescript
// Per-agent log file naming + newest-first merge
import { agentLogName, mergeAgentLogs } from "./log.ts";

const filename = agentLogName("cl-pulse"); // "log.cl-pulse.md"
const unified = mergeAgentLogs({ "cl-pulse": logA, "drift": logB });
```

```typescript
// Build a graph object or generate the HTML viewer
import { buildGraph, generateViz } from "./viz.ts";

const graph = buildGraph("agents/_knowledge/ops-runbooks");
const outPath = generateViz("agents/_knowledge/ops-runbooks"); // writes viz.html
```

### Frontmatter subset

The parser supports a constrained YAML subset (zero external deps). Supported forms:

```yaml
---
type: Runbook                          # scalar (string/number/bool)
title: "Deploy the Manager"            # quoted scalar
tags: [ops, deploy, manager]           # inline list
tags:                                  # block list
  - ops
  - deploy
metadata:                              # one-level nested map
  type: feedback
links:                                 # block list of maps (typed edges)
  - to: /cost/baseline.md
    rel: depends-on
---
```

Anything outside this subset returns a parse error with a line number.

### Visibility and profile defaults

| `visibility` value | Meaning |
|--------------------|---------|
| `public` | Safe for public S3 publish |
| `internal` | Team/agent only — **default when absent** |
| `secret-redacted` | Placeholders in place of secrets; body must contain zero real secrets |

Only `type` is required for conformance. `title`, `description`, `timestamp`, `tags`, `visibility`, and `links` are recommended.

## Tests

```bash
cd typescript && node --test *.test.ts
```

44 tests, no network required.

## License

MIT © Chameleon Labs LLC
