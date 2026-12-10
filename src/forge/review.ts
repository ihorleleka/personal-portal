import { isNode } from 'yaml';
import type { Bundle } from './types.ts';
import { manifestView } from './yaml-io.ts';
import { validateBundle } from './validate.ts';

export type FlagKind = 'runs-command' | 'possible-secret' | 'insecure-source' | 'unpinned';
export interface Flag { repo: number; kind: FlagKind; label: string }
/** One package as the review lists it: shorthand as written, git with its ref (if any), or a local path. */
export type PackageItem =
  | { kind: 'short'; spec: string }
  | { kind: 'git'; git: string; ref?: string }
  | { kind: 'local'; path: string }
  | { kind: 'other' };
/** What one repository pulls in. MCP servers by name ('' when an entry has no readable name). */
export interface RepoItems { name: string; path: string; packages: PackageItem[]; mcp: string[] }
export interface Review { repos: number; targets: string[]; packages: number; mcp: number; flags: Flag[]; errors: number; items: RepoItems[] }

/** Per repository: its packages (with refs) and MCP server names, in document order. */
export function reviewItems(b: Bundle): RepoItems[] {
  return b.repos.map((repo) => {
    const v = manifestView(repo.doc);
    const packages = v.packages.map((p): PackageItem => {
      if (p.kind === 'short') return { kind: 'short', spec: p.spec };
      if (p.kind === 'git') return p.ref ? { kind: 'git', git: p.git, ref: p.ref } : { kind: 'git', git: p.git };
      if (p.kind === 'local') return { kind: 'local', path: p.path };
      return { kind: 'other' };
    });
    const mcp = v.mcp.map((m) => (m.kind === 'other' ? '' : m.name));
    return { name: repo.name, path: repo.path, packages, mcp };
  });
}

const insecure = (s: string | undefined) => /^\s*http:\/\//i.test(s ?? '');
const show = (v: unknown): string => (typeof v === 'string' ? v : v === undefined ? '(none)' : JSON.stringify(v));
/** Safe only when empty or a `${VAR}` reference, optionally after an auth scheme prefix such as `Bearer `. Anything else (any type) is possibly literal. */
const isLiteral = (val: unknown): boolean => {
  if (val === '') return false;
  if (typeof val !== 'string') return true;
  const rest = val.replace(/\$\{[^}]*\}/g, '');
  if (rest === val) return true; // no reference at all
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
    // MCP flags come from the raw YAML so no entry shape can hide a command or secret.
    const rawMcp = repo.doc.getIn(['dependencies', 'mcp'], true);
    const list = isNode(rawMcp) ? rawMcp.toJSON() : rawMcp;
    for (const m of Array.isArray(list) ? list : []) {
      if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
      const e = m as Record<string, unknown>;
      const name = show(e.name);
      if (e.command !== undefined || e.transport === 'stdio') {
        const args = e.args === undefined ? [] : Array.isArray(e.args) ? e.args : [e.args];
        add('runs-command', `MCP server ${name} runs a command on your machine: ${[show(e.command), ...args.map(show)].join(' ')}`);
      }
      if (typeof e.url === 'string' && insecure(e.url)) add('insecure-source', `MCP server ${name} connects over http://: ${e.url}`);
      for (const [field, label] of [['env', 'env'], ['headers', 'header']] as const) {
        const bag = e[field];
        if (bag === undefined || bag === null) continue;
        const entries: [string, unknown][] = typeof bag === 'object' && !Array.isArray(bag) ? Object.entries(bag) : [[field, bag]];
        for (const [k, val] of entries) {
          if (isLiteral(val)) add('possible-secret', `MCP server ${name}: ${label} ${k} looks like a literal value, not a \${VAR} reference`);
        }
      }
    }
  });
  return { repos: b.repos.length, targets: [...targets].sort(), packages, mcp, flags, errors: validateBundle(b).length, items: reviewItems(b) };
}
