// typescript/viz.ts — stub (will be replaced in Task 8)
import { join } from "node:path";
export function generateViz(bundleRoot: string, out?: string): string { return out ?? join(bundleRoot, "viz.html"); }
export function buildGraph(_root: string): { nodes: unknown[]; edges: unknown[] } { return { nodes: [], edges: [] }; }
