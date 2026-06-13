// typescript/redact.ts
export interface SecretHit { kind: string; line: number; }

const GENERIC_SECRET_RE = /\b(?:api[_-]?key|secret|password|token)\b\s*[:=]\s*(['"])([^'"]{12,})\1/i;

const PATTERNS: { kind: string; re: RegExp }[] = [
  { kind: "aws-access-key-id", re: /\b(AKIA|ASIA)[A-Z0-9]{16}\b/ },
  { kind: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { kind: "db-dsn-password", re: /\b(?:postgres|postgresql|mysql|mongodb)(?:\+srv)?:\/\/[^\s:@/]+:[^\s@/]+@/i },
  { kind: "generic-secret-assignment", re: GENERIC_SECRET_RE },
];

// Obvious non-secret placeholders/examples (our runbook convention). Matched
// case-insensitively as substrings of the quoted value in a secret assignment.
const PLACEHOLDER_MARKERS = [
  "paste-secret", "<paste", "example", "redacted", "your-", "xxxx", "changeme", "placeholder",
];

function isPlaceholder(value: string): boolean {
  const v = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((m) => v.includes(m));
}

// Scans text for likely secrets. Never returns the matched value — only kind + line.
export function findSecrets(text: string): SecretHit[] {
  const hits: SecretHit[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const { kind, re } of PATTERNS) {
      if (kind === "generic-secret-assignment") {
        const m = lines[i].match(GENERIC_SECRET_RE);
        if (m && !isPlaceholder(m[2])) hits.push({ kind, line: i + 1 });
        continue;
      }
      if (re.test(lines[i])) hits.push({ kind, line: i + 1 });
    }
  }
  return hits;
}
