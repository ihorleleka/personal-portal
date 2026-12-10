import type { Bundle } from './types.ts';
import { manifestView } from './yaml-io.ts';
import { validateBundle } from './validate.ts';

export type FlagKind = 'runs-command' | 'possible-secret' | 'insecure-source' | 'unpinned';
export interface Flag { repo: number; kind: FlagKind; label: string }
export interface Review { repos: number; targets: string[]; packages: number; mcp: number; flags: Flag[]; errors: number }

const insecure = (s: string | undefined) => /^\s*http:\/\//i.test(s ?? '');
/** A value is safe only when every `${...}` reference is the sole variable content (no literal text besides a plain prefix like `Bearer `). */
const isLiteral = (v: string) => {
  const rest = v.replace(/\$\{[^}]*\}/g, '');
  if (rest === v) return true; // no reference at all
  return !/^(\s*(Bearer|Basic|Token)\s+)?\s*$/i.test(rest);
};

export function reviewBundle(b: Bundle): Review {
  const flags: Flag[] = [];
  const targets = new Set<string>();
  let packages = 0;
  let mcp = 0;
  b.repos.forEach((repo, i) => {
    const v = manifestView(repo.doc);
    v.targets.forEach((t) => targets.add(t));
    packages += v.packages.length;
    mcp += v.mcp.length;
    const add = (kind: FlagKind, label: string) => flags.push({ repo: i, kind, label });
    for (const p of v.packages) {
      if (p.kind === 'short') {
        if (insecure(p.spec)) add('insecure-source', `Package ${p.spec} is fetched over http://`);
        if (!p.spec.includes('#')) add('unpinned', `Package ${p.spec} has no #ref pin`);
      } else if (p.kind === 'git') {
        if (insecure(p.git)) add('insecure-source', `Git source ${p.git} uses http://`);
        if (!p.ref) add('unpinned', `Git package ${p.git} has no ref pin`);
      }
    }
    for (const m of v.mcp) {
      if (m.kind !== 'self') continue;
      if (m.transport === 'stdio' || (!m.transport && m.command)) {
        add('runs-command', `MCP server ${m.name} runs a command on your machine: ${[m.command ?? '(none)', ...(m.args ?? [])].join(' ')}`);
      }
      if (insecure(m.url)) add('insecure-source', `MCP server ${m.name} connects over http://: ${m.url}`);
      for (const [k, val] of Object.entries(m.env ?? {})) {
        if (isLiteral(String(val))) add('possible-secret', `MCP server ${m.name}: env ${k} looks like a literal value, not a \${VAR} reference`);
      }
      for (const [k, val] of Object.entries(m.headers ?? {})) {
        if (isLiteral(String(val))) add('possible-secret', `MCP server ${m.name}: header ${k} looks like a literal value, not a \${VAR} reference`);
      }
    }
  });
  return { repos: b.repos.length, targets: [...targets].sort(), packages, mcp, flags, errors: validateBundle(b).length };
}
