// typescript/profile.ts
export const DEFAULT_VISIBILITY = "internal" as const;
export const VISIBILITY_VALUES = ["public", "internal", "secret-redacted"] as const;
export type Visibility = (typeof VISIBILITY_VALUES)[number];

// OKF §9: only `type` is hard-required for conformance.
export const REQUIRED_KEYS = ["type"] as const;

// Reserved at any directory level (OKF §3.1). Per-agent logs match log.<agent>.md too.
export const RESERVED_FILENAMES = ["index.md", "log.md"] as const;
export const PER_AGENT_LOG_RE = /^log\.[A-Za-z0-9_-]+\.md$/;

export function normalizeVisibility(v: unknown): Visibility {
  return (VISIBILITY_VALUES as readonly string[]).includes(v as string)
    ? (v as Visibility)
    : DEFAULT_VISIBILITY;
}
