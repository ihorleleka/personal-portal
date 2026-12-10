// The composer's state: the bundle (one YAML Document per repo), the selected
// repo, and parse issues of the selected repo's editor text. Plain TS (no
// Svelte) so node can test it; components mirror it through `subscribe`.
import { isScalar, isSeq } from 'yaml';
import type { Document, Node } from 'yaml';
import { applyEdit, manifestView, newManifest, parseManifest } from '../../forge/yaml-io.ts';
import { validateManifest } from '../../forge/validate.ts';
import type { Bundle, Edit, Issue, McpEntry, RepoEntry } from '../../forge/types.ts';

/** What caused a change: a form edit, editor text, or a whole bundle loaded. */
export type Origin = 'form' | 'text' | 'load';
export interface State {
  bundle: Bundle;
  selected: number;
  /** Parse issues of the selected repo's editor text. */
  textIssues: Issue[];
  /** Why the last form edit could not be applied (cleared by the next change). */
  editError?: string;
}
type Listener = (s: State, origin: Origin) => void;

export interface Store {
  get(): State;
  select(i: number): void;
  edit(e: Edit): void;
  replaceText(text: string): void;
  setBundle(b: Bundle, origin: Origin): void;
  addRepo(): void;
  removeRepo(i: number): void;
  renameRepo(i: number, name: string, path: string): void;
  subscribe(fn: Listener): () => void;
}

const clamp = (i: number, length: number) => Math.max(0, Math.min(Math.trunc(i) || 0, length - 1));

/** `repo-2`, `repo-3`…: first number free as both a name and a path. */
function freshName(repos: RepoEntry[]): string {
  const taken = new Set(repos.flatMap((r) => [r.name.toLowerCase(), r.path.toLowerCase()]));
  let n = repos.length + 1;
  while (taken.has(`repo-${n}`)) n++;
  return `repo-${n}`;
}

export function createStore(initial: Bundle): Store {
  let state: State = { bundle: initial, selected: 0, textIssues: [] };
  const listeners = new Set<Listener>();

  /** Every change publishes a new State object so `$state.raw` mirrors update. */
  const commit = (next: Partial<State>, origin: Origin) => {
    const { editError: _old, ...rest } = state;
    state = { ...rest, ...next };
    for (const fn of [...listeners]) fn(state, origin);
  };

  const setRepos = (repos: RepoEntry[]) => ({ ...state.bundle, repos });

  return {
    get: () => state,

    select(i) {
      commit({ selected: clamp(i, state.bundle.repos.length), textIssues: [] }, 'form');
    },

    edit(e) {
      if (state.textIssues.length) return; // form paused until the text parses
      const repo = state.bundle.repos[state.selected];
      if (!repo) return;
      try {
        applyEdit(repo.doc, e);
      } catch (err) {
        // e.g. appending to a key that is not a list: the doc is unchanged, say why
        commit({ editError: err instanceof Error ? err.message : String(err) }, 'form');
        return;
      }
      commit({}, 'form');
    },

    replaceText(text) {
      const { doc, issues } = parseManifest(text);
      if (!doc) {
        commit({ textIssues: issues }, 'text');
        return;
      }
      const repos = state.bundle.repos.map((r, i) => (i === state.selected ? { ...r, doc } : r));
      commit({ bundle: setRepos(repos), textIssues: [] }, 'text');
    },

    setBundle(b, origin) {
      const selected = origin === 'load' ? 0 : clamp(state.selected, b.repos.length);
      commit({ bundle: b, selected, textIssues: [] }, origin);
    },

    addRepo() {
      const name = freshName(state.bundle.repos);
      const repos = [...state.bundle.repos, { name, path: name, doc: newManifest(name) }];
      commit({ bundle: setRepos(repos), selected: repos.length - 1, textIssues: [] }, 'form');
    },

    removeRepo(i) {
      const { repos } = state.bundle;
      if (repos.length <= 1 || i < 0 || i >= repos.length) return;
      const next = repos.filter((_, j) => j !== i);
      const selected = clamp(state.selected > i ? state.selected - 1 : state.selected, next.length);
      commit({ bundle: setRepos(next), selected, textIssues: [] }, 'form');
    },

    renameRepo(i, name, path) {
      if (!state.bundle.repos[i]) return;
      const repos = state.bundle.repos.map((r, j) => (j === i ? { ...r, name, path } : r));
      commit({ bundle: setRepos(repos) }, 'form');
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** The edits that switch `target` on or off, keeping a YAML list (and its comments) when there is one. */
export function targetEdits(doc: Document, target: string, on: boolean): Edit[] {
  const node = doc.getIn(['targets'], true);
  if (isSeq(node)) {
    const at = node.items.findIndex((n) => isScalar(n) && n.value === target);
    if (on) return at >= 0 ? [] : [{ op: 'append', path: ['targets'], value: target }];
    return at < 0 ? [] : [{ op: 'delete', path: ['targets', at] }];
  }
  const current = manifestView(doc).targets.filter((t) => t !== target);
  return [{ op: 'set', path: ['targets'], value: on ? [...current, target] : current }];
}

/**
 * Diagnostics for the editor, as ranges into `text` (the editor's content).
 * Parse errors of the text win. Otherwise validateManifest's ranges index into
 * `doc.toString()`; when the user typed text that YAML would format
 * differently, `doc` is the parse of `text`, so each issue is re-located by
 * its path in `doc` (missing keys point at the start of their parent).
 */
export function lintIssues(doc: Document, text: string, textIssues: Issue[]): Issue[] {
  if (textIssues.length) return textIssues;
  const issues = validateManifest(doc);
  if (doc.toString() === text) return issues;
  return issues.map((issue) => {
    if (!issue.path) return issue;
    for (let k = issue.path.length; k >= 0; k--) {
      const node = (k === 0 ? doc.contents : doc.getIn(issue.path.slice(0, k), true)) as Node | undefined;
      const r = node?.range;
      if (!r) continue;
      return { ...issue, range: k === issue.path.length ? [r[0], r[1]] : [r[0], r[0]] } as Issue;
    }
    return issue;
  });
}

/**
 * Edits that turn the string map at `path` from `old` (what the form shows)
 * into `next`, one key at a time, so comments inside the map survive. Keys
 * the form never showed (non-string values) are left alone.
 */
export function mapEdits(path: (string | number)[], old: Record<string, string> | undefined, next: Record<string, string>): Edit[] {
  const nextKeys = Object.keys(next);
  if (!old || !Object.keys(old).length) return nextKeys.length ? [{ op: 'set', path, value: next }] : [];
  if (!nextKeys.length) return [{ op: 'delete', path }];
  const edits: Edit[] = [];
  for (const k of Object.keys(old)) if (!(k in next)) edits.push({ op: 'delete', path: [...path, k] });
  for (const k of nextKeys) if (old[k] !== next[k]) edits.push({ op: 'set', path: [...path, k], value: next[k] });
  return edits;
}

/**
 * Switching an MCP entry between a registry name and a self-defined server.
 * Registry to self-defined only adds keys. Self-defined to registry leaves just
 * the name (a registry entry has no command, url, args, env or headers), so
 * `drops` says whether the caller must ask first.
 */
export function mcpKindChange(path: (string | number)[], entry: McpEntry, kind: 'registry' | 'self'): { edit: Edit; drops: boolean } | null {
  if (entry.kind === kind) return null;
  const name = entry.kind === 'other' ? '' : entry.name;
  if (kind === 'self') return { edit: { op: 'set', path, value: { name, registry: false, transport: 'stdio' } }, drops: false };
  const drops = entry.kind === 'self' &&
    (entry.command !== undefined || entry.url !== undefined || !!entry.args?.length ||
      !!Object.keys(entry.env ?? {}).length || !!Object.keys(entry.headers ?? {}).length);
  return { edit: { op: 'set', path, value: name }, drops };
}
