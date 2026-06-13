// typescript/log.ts
export function agentLogName(agentId: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(agentId)) throw new Error(`invalid agent id: ${agentId}`);
  return `log.${agentId}.md`;
}

// Merges per-agent log bodies into one log.md grouped by ISO date heading, newest first.
export function mergeAgentLogs(logsByAgent: Record<string, string>): string {
  const byDate = new Map<string, string[]>();
  for (const body of Object.values(logsByAgent)) {
    let date: string | null = null;
    for (const line of body.split("\n")) {
      const m = line.match(/^##\s+(\d{4}-\d{2}-\d{2})\s*$/);
      if (m) { date = m[1]; if (!byDate.has(date)) byDate.set(date, []); continue; }
      if (date && line.trim() !== "" && !line.startsWith("# ")) byDate.get(date)!.push(line);
    }
  }
  const dates = [...byDate.keys()].sort().reverse();
  const out: string[] = ["# Directory Update Log", ""];
  for (const d of dates) {
    out.push(`## ${d}`, ...byDate.get(d)!, "");
  }
  return out.join("\n").trimEnd() + "\n";
}
