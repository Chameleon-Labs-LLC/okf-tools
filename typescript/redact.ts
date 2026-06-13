// typescript/redact.ts
export interface SecretHit { kind: string; line: number; }

const PATTERNS: { kind: string; re: RegExp }[] = [
  { kind: "aws-access-key-id", re: /\b(AKIA|ASIA)[A-Z0-9]{16}\b/ },
  { kind: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { kind: "db-dsn-password", re: /\b(?:postgres|postgresql|mysql|mongodb)(?:\+srv)?:\/\/[^\s:@/]+:[^\s@/]+@/i },
  { kind: "generic-secret-assignment", re: /\b(?:api[_-]?key|secret|password|token)\b\s*[:=]\s*['"][^'"]{12,}['"]/i },
];

// Scans text for likely secrets. Never returns the matched value — only kind + line.
export function findSecrets(text: string): SecretHit[] {
  const hits: SecretHit[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const { kind, re } of PATTERNS) {
      if (re.test(lines[i])) hits.push({ kind, line: i + 1 });
    }
  }
  return hits;
}
