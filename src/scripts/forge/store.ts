// The composer's state: the bundle (one YAML Document per repo), the selected
// repo, and parse issues of the selected repo's editor text. Plain TS (no
// Svelte) so node can test it; components mirror it through `subscribe`.
import { isMap, isScalar, isSeq, visit } from 'yaml';
import type { Document, Node, YAMLMap } from 'yaml';
import { applyEdit, fields, manifestView, newManifest, parseManifest, resolveNode, stepType, validateManifest } from '@agent-bundler/core';
import type { Bundle, Edit, Issue, McpEntry, RepoEntry } from '@agent-bundler/core';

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
  /** Applies `edits` as one change: all of them, or none (with `editError` saying why). */
  editAll(edits: Edit[]): void;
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

export interface StoreText {
  /** `editError` when an edit would leave an alias whose anchor is gone. */
  brokenAlias: string;
}
const STORE_TEXT: StoreText = {
  brokenAlias: 'This change would break a YAML anchor used elsewhere. Edit it in YAML.',
};

export function createStore(initial: Bundle, text: Partial<StoreText> = {}): Store {
  const t = { ...STORE_TEXT, ...text };
  let state: State = { bundle: initial, selected: 0, textIssues: [] };
  const listeners = new Set<Listener>();

  /** Every change publishes a new State object so `$state.raw` mirrors update. */
  const commit = (next: Partial<State>, origin: Origin) => {
    const { editError: _old, ...rest } = state;
    state = { ...rest, ...next };
    for (const fn of [...listeners]) fn(state, origin);
  };

  const setRepos = (repos: RepoEntry[]) => ({ ...state.bundle, repos });

  function editAll(edits: Edit[]) {
    if (state.textIssues.length) return; // form paused until the text parses
    const repo = state.bundle.repos[state.selected];
    if (!repo || !edits.length) return;
    const { doc } = repo;
    // restored in place on failure, so the Document (and the editor's undo history) stays the same object
    const backup = doc.contents?.clone() ?? null;
    let error: string | undefined;
    try {
      for (const e of edits) applyEdit(doc, e);
    } catch (err) {
      // e.g. appending to a key that is not a list
      error = err instanceof Error ? err.message : String(err);
    }
    if (error === undefined) {
      // e.g. an anchor removed or replaced while an alias elsewhere still uses it
      try { doc.toString(); } catch { error = t.brokenAlias; }
    }
    if (error !== undefined) {
      doc.contents = backup as typeof doc.contents;
      commit({ editError: error }, 'form');
      return;
    }
    commit({}, 'form');
  }

  return {
    get: () => state,

    select(i) {
      commit({ selected: clamp(i, state.bundle.repos.length), textIssues: [] }, 'form');
    },

    edit: (e) => editAll([e]),
    editAll,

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

// ---- lifecycle steps ---------------------------------------------------------
// The form shows lifecycle steps as APM sees them: merge keys (`<<`) and aliases
// resolved. Edits need concrete paths, so the first edit of a block that is
// inherited through a root `<<` merge, or holds aliases or merge keys, writes an
// own plain `lifecycle:` with the same effective content (an own key wins over
// a merged one, as in APM). Plain blocks are edited in place, keeping comments.

const LC = 'lifecycle';
type Path = (string | number)[];

/** A JSON value with aliases and merge keys resolved, the way APM reads it. */
function plain(node: unknown, doc: Document, depth = 0): unknown {
  if (depth > 64) return null;
  const n = resolveNode(node, doc);
  if (isMap(n)) return Object.fromEntries([...fields(n, doc)].map(([k, v]) => [k, plain(v, doc, depth + 1)]));
  if (isSeq(n)) return n.items.map((i) => plain(i, doc, depth + 1));
  return isScalar(n) ? n.value : null;
}

const hasAliasOrMerge = (node: Node): boolean => {
  let found = false;
  visit(node, {
    Alias: () => { found = true; return visit.BREAK; },
    Pair: (_, p) => { if (isScalar(p.key) && p.key.value === '<<') { found = true; return visit.BREAK; } },
  });
  return found;
};

const rootOf = (doc: Document) => (isMap(doc.contents) ? (doc.contents as YAMLMap) : undefined);

/** The effective `lifecycle:` mapping, or undefined. */
function block(doc: Document): YAMLMap | undefined {
  const root = rootOf(doc);
  const b = root ? fields(root, doc).get(LC) : undefined;
  return isMap(b) ? b : undefined;
}

/** Effective events of the block, each to its (resolved) value. */
const eventsOf = (doc: Document) => {
  const b = block(doc);
  return b ? fields(b, doc) : new Map<string, unknown>();
};

const stepsOf = (doc: Document, event: string) => {
  const list = eventsOf(doc).get(event);
  return isSeq(list) ? list.items : [];
};

/** Effective fields of one step, or undefined when there is no such mapping. */
function stepFields(doc: Document, event: string, index: number): Map<string, unknown> | undefined {
  const step = resolveNode(stepsOf(doc, event)[index], doc);
  return isMap(step) ? fields(step, doc) : undefined;
}

/** Edits that make the effective block an own, plain root `lifecycle:` (none when it already is). */
function ownLifecycle(doc: Document): Edit[] {
  const root = rootOf(doc);
  const b = block(doc);
  if (!root || !b) return [];
  const own = root.get(LC, true);
  if (isMap(own) && !hasAliasOrMerge(own)) return [];
  return [{ op: 'set', path: [LC], value: plain(b, doc) }];
}

/** True when a root `<<` merge would supply `lifecycle:` if the own key were gone. */
function inheritsLifecycle(doc: Document): boolean {
  const root = rootOf(doc);
  if (!root) return false;
  const bare = root.clone() as YAMLMap;
  bare.delete(LC);
  return fields(bare, doc).has(LC);
}

/** Deleting step `index` of `event`: the event key goes when it empties, and the block when no event is left (unless `keepBlock`). */
function removeEdits(doc: Document, event: string, index: number, keepBlock: boolean): Edit[] {
  const n = stepsOf(doc, event).length;
  if (index < 0 || index >= n) return [];
  if (n > 1) return [{ op: 'delete', path: [LC, event, index] }];
  if (keepBlock || eventsOf(doc).size > 1) return [{ op: 'delete', path: [LC, event] }];
  // a merged block would come back if the own key went: leave it empty instead
  return [inheritsLifecycle(doc) ? { op: 'set', path: [LC], value: {} } : { op: 'delete', path: [LC] }];
}

/** "Add step": a command step after install, as `apm lifecycle init` writes it. */
export function lifecycleAdd(doc: Document): Edit[] {
  return [...ownLifecycle(doc), { op: 'append', path: [LC, 'post-install'], value: { type: 'command', command: '', timeoutSec: 30 } }];
}

export function lifecycleRemove(doc: Document, event: string, index: number): Edit[] {
  const edits = removeEdits(doc, event, index, false);
  return edits.length ? [...ownLifecycle(doc), ...edits] : [];
}

/**
 * Moves a step to the end of event `to`'s list, unchanged (comments and
 * unknown keys included). Refused (no edits) when `to` holds something other
 * than a list, so a step is never removed without landing.
 */
export function lifecycleMove(doc: Document, event: string, index: number, to: string): Edit[] {
  if (to === event) return [];
  const pre = ownLifecycle(doc);
  const removal = removeEdits(doc, event, index, true);
  if (!removal.length) return [];
  const target = eventsOf(doc).get(to);
  if (target !== undefined && !isSeq(target) && !(isScalar(target) && target.value == null)) return [];
  const item = stepsOf(doc, event)[index] as Node;
  const value = pre.length ? plain(item, doc) : item.clone();
  // append first: it never shifts the indices of `event`'s list
  return [...pre, { op: 'append', path: [LC, to], value }, ...removal];
}

const hasContent = (v: unknown) =>
  v != null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const TYPE_KEEPS = new Set(['type', 'description', 'timeoutSec', 'timeout']);

/**
 * Switching command <-> web call: the step becomes `{ type }` plus its
 * description and timeout. `drops` says whether anything else with content
 * (command, url, env, headers, unknown keys…) goes, so the caller can ask first.
 */
export function lifecycleTypeChange(doc: Document, event: string, index: number, to: 'command' | 'http'): { edits: Edit[]; drops: boolean } {
  const f = stepFields(doc, event, index);
  if (!f || stepType(f) === to) return { edits: [], drops: false };
  const value: Record<string, unknown> = { type: to };
  for (const k of ['description', 'timeoutSec', 'timeout']) if (f.has(k)) value[k] = plain(f.get(k), doc);
  const drops = [...f].some(([k, v]) => !TYPE_KEEPS.has(k) && hasContent(plain(v, doc)));
  return { edits: [...ownLifecycle(doc), { op: 'set', path: [LC, event, index], value }], drops };
}

export type LifecycleField = 'description' | 'command' | 'bash' | 'cwd' | 'url' | 'timeoutSec';

/**
 * One form field of a step. `command` writes to `run` when the step uses `run`
 * (and no `command`); `timeoutSec` writes to `timeout` when the step uses that.
 * An emptied optional field is deleted; the command (unless `bash` is set) and
 * the URL stay as "" so validation points at them.
 */
export function lifecycleFieldEdits(doc: Document, event: string, index: number, field: LifecycleField, value: string): Edit[] {
  const f = stepFields(doc, event, index);
  if (!f) return [];
  const base: Path = [LC, event, index];
  const pre = ownLifecycle(doc);
  const text = value.trim();
  if (field === 'timeoutSec') {
    const keys = ['timeoutSec', 'timeout'].filter((k) => f.has(k));
    if (text === '') return keys.length ? [...pre, ...keys.map((k): Edit => ({ op: 'delete', path: [...base, k] }))] : [];
    const n = Number(text);
    return [...pre, { op: 'set', path: [...base, keys[0] ?? 'timeoutSec'], value: Number.isFinite(n) ? n : text }];
  }
  const key = field === 'command' && !f.has('command') && f.has('run') ? 'run' : field;
  const required = field === 'url' || (field === 'command' && !f.has('bash'));
  if (value === '' && !required) return f.has(key) ? [...pre, { op: 'delete', path: [...base, key] }] : [];
  return [...pre, { op: 'set', path: [...base, key], value }];
}
