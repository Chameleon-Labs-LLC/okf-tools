// typescript/frontmatter.ts
export type Frontmatter = Record<string, unknown>;
export interface ParsedDoc {
  ok: boolean;
  frontmatter: Frontmatter;
  body: string;
  errors: string[];
}

function stripQuotes(s: string): string {
  const t = s.trim();
  if (t.length >= 2 && ((t[0] === '"' && t.at(-1) === '"') || (t[0] === "'" && t.at(-1) === "'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function scalar(raw: string): unknown {
  const t = raw.trim();
  if (t === "true") return true;
  if (t === "false") return false;
  if (t !== "" && !Number.isNaN(Number(t)) && /^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return stripQuotes(t);
}

// Splits a flow-list body on commas, ignoring commas inside single/double quotes.
function splitFlow(inner: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote: string | null = null;
  for (const ch of inner) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      cur += ch;
      quote = ch;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function inlineList(raw: string): unknown[] {
  const inner = raw.trim().slice(1, -1).trim();
  if (inner === "") return [];
  return splitFlow(inner).map((x) => scalar(x));
}

// Parses the constrained YAML subset documented in the plan.
export function parseDocument(raw: string): ParsedDoc {
  const errors: string[] = [];
  const text = raw.replace(/^﻿/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!text.startsWith("---")) {
    return { ok: false, frontmatter: {}, body: text, errors: ["no frontmatter block"] };
  }
  const lines = text.split("\n");
  let close = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") { close = i; break; }
  }
  if (close === -1) {
    return { ok: false, frontmatter: {}, body: "", errors: ["unterminated frontmatter block"] };
  }
  const fmLines = lines.slice(1, close);
  const body = lines.slice(close + 1).join("\n");
  const fm: Frontmatter = {};
  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i];
    if (line.trim() === "" || line.trim().startsWith("#")) { i++; continue; }
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) { errors.push(`line ${i + 1}: cannot parse "${line}"`); i++; continue; }
    const key = m[1];
    const rest = m[2];
    if (rest.startsWith("[") && rest.endsWith("]")) { fm[key] = inlineList(rest); i++; continue; }
    if (rest !== "") { fm[key] = scalar(rest); i++; continue; }
    // block construct: peek indented children
    const children: string[] = [];
    let j = i + 1;
    while (j < fmLines.length && /^\s+/.test(fmLines[j]) && fmLines[j].trim() !== "") {
      children.push(fmLines[j]); j++;
    }
    if (children.length && children[0].trim().startsWith("- ")) {
      // block list — list-of-maps for `links`, scalar list otherwise
      const items: unknown[] = [];
      let cur: Record<string, unknown> | null = null;
      for (const c of children) {
        const t = c.trim();
        if (t.startsWith("- ")) {
          const after = t.slice(2);
          const km = after.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
          if (km) { cur = { [km[1]]: scalar(km[2]) }; items.push(cur); }
          else { items.push(scalar(after)); cur = null; }
        } else {
          const km = t.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
          if (km && cur) cur[km[1]] = scalar(km[2]);
        }
      }
      fm[key] = items;
    } else if (children.length) {
      // one-level nested map
      const map: Record<string, unknown> = {};
      for (const c of children) {
        const km = c.trim().match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (km) map[km[1]] = scalar(km[2]);
      }
      fm[key] = map;
    } else {
      fm[key] = "";
    }
    i = j;
  }
  return { ok: errors.length === 0, frontmatter: fm, body, errors };
}
