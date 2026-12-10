import { Document, Scalar, isMap, isScalar, isSeq, parseAllDocuments, parseDocument } from 'yaml';
import type { Node, Pair, YAMLMap } from 'yaml';
import { TRANSPORTS } from './types.ts';
import type { Bundle, Edit, Issue, ManifestView, McpEntry, PackageEntry, Transport } from './types.ts';

/** Top-level apm.yml keys the form edits; everything else is YAML-only. */
const FORM_KEYS = new Set(['name', 'version', 'description', 'targets', 'dependencies']);

export const rangeOf = (node: unknown): [number, number] | undefined => {
  const r = (node as Node | null | undefined)?.range;
  return r ? [r[0], r[1]] : undefined;
};

const issue = (message: string, node?: unknown, path?: (string | number)[]): Issue => {
  const out: Issue = { message };
  if (path) out.path = path;
  const range = rangeOf(node);
  if (range) out.range = range;
  return out;
};

const errorIssues = (doc: Document, prefix = ''): Issue[] =>
  doc.errors.map((e) => ({ message: `${prefix}YAML parse error: ${e.message.split('\n')[0]}`, range: [e.pos[0], e.pos[1]] }));

export function newManifest(name: string): Document {
  return new Document({ name, version: '1.0.0', targets: ['claude'] });
}

/** Parses one apm.yml. Any issue (YAML error, several documents, non-mapping root) means no `doc`. */
export function parseManifest(text: string): { doc?: Document; issues: Issue[] } {
  const docs = parseAllDocuments(text) as Document[];
  if (docs.length === 0) return { issues: [{ message: 'apm.yml is empty: expected a mapping such as "name: my-repo"', range: [0, 0] }] };
  const issues = docs.flatMap((d) => errorIssues(d));
  if (docs.length > 1) {
    const start = docs[1]?.range?.[0] ?? 0;
    issues.push({ message: `apm.yml must be one document, found ${docs.length} (remove the "---" separator)`, range: [start, start] });
  }
  if (issues.length) return { issues };
  const doc = docs[0];
  if (!doc || !isMap(doc.contents)) {
    return { issues: [{ message: 'apm.yml must be a mapping of keys such as "name:" and "version:"', range: rangeOf(doc?.contents) ?? [0, text.length] }] };
  }
  return { doc, issues: [] };
}

// ---- reading -------------------------------------------------------------

const str = (node: unknown): string | undefined => {
  if (!isScalar(node) || node.value == null) return undefined;
  return typeof node.value === 'string' ? node.value : (node.source ?? String(node.value));
};

const strList = (node: unknown): string[] | undefined => {
  if (isScalar(node)) { const s = str(node); return s === undefined ? undefined : [s]; }
  if (!isSeq(node)) return undefined;
  return node.items.map(str).filter((s): s is string => s !== undefined);
};

const strMap = (node: unknown): Record<string, string> | undefined => {
  if (!isMap(node)) return undefined;
  const out: Record<string, string> = {};
  for (const p of node.items) {
    const k = str(p.key);
    const v = str(p.value);
    if (k !== undefined && v !== undefined) out[k] = v;
  }
  return out;
};

const has = (map: YAMLMap, key: string) => map.has(key);

/** Which of the three dependency object shapes match (the schema's `oneOf`). */
export function depShapes(map: YAMLMap): { git: boolean; registry: boolean; local: boolean } {
  const git = has(map, 'git'), id = has(map, 'id'), reg = has(map, 'registry');
  return {
    git: git && !id && !reg,
    registry: id && has(map, 'version') && !git,
    local: has(map, 'path') && !git && !id && !reg,
  };
}

function packageEntry(node: unknown): PackageEntry {
  if (isScalar(node) && typeof node.value === 'string') return { kind: 'short', spec: node.value };
  if (!isMap(node)) return { kind: 'other' };
  const s = depShapes(node);
  if (s.git && !s.registry && !s.local) {
    const git = str(node.get('git', true));
    if (git === undefined) return { kind: 'other' };
    const entry: PackageEntry = { kind: 'git', git };
    for (const k of ['path', 'ref', 'alias'] as const) {
      const v = str(node.get(k, true));
      if (v !== undefined) entry[k] = v;
    }
    const skills = strList(node.get('skills', true));
    if (skills) entry.skills = skills;
    return entry;
  }
  if (s.local && !s.registry && node.items.length === 1) {
    const path = str(node.get('path', true));
    if (path !== undefined) return { kind: 'local', path };
  }
  return { kind: 'other' };
}

function mcpEntry(node: unknown): McpEntry {
  if (isScalar(node) && typeof node.value === 'string') return { kind: 'registry', name: node.value };
  if (!isMap(node)) return { kind: 'other' };
  const name = str(node.get('name', true));
  if (name === undefined) return { kind: 'other' };
  if (node.get('registry') === false) {
    const entry: McpEntry = { kind: 'self', name };
    const transport = str(node.get('transport', true));
    if (transport && (TRANSPORTS as readonly string[]).includes(transport)) entry.transport = transport as Transport;
    const command = str(node.get('command', true));
    if (command !== undefined) entry.command = command;
    const url = str(node.get('url', true));
    if (url !== undefined) entry.url = url;
    const args = strList(node.get('args', true));
    if (args) entry.args = args;
    const env = strMap(node.get('env', true));
    if (env) entry.env = env;
    const headers = strMap(node.get('headers', true));
    if (headers) entry.headers = headers;
    return entry;
  }
  if (node.items.length === 1) return { kind: 'registry', name };
  return { kind: 'other' };
}

/** The form's projection of an apm.yml document. Never throws on odd content. */
export function manifestView(doc: Document): ManifestView {
  const root = doc.contents;
  const view: ManifestView = { name: '', version: '', description: '', targets: [], packages: [], mcp: [], extraKeys: [] };
  if (!isMap(root)) return view;
  view.name = str(root.get('name', true)) ?? '';
  view.version = str(root.get('version', true)) ?? '';
  view.description = str(root.get('description', true)) ?? '';
  view.targets = strList(root.get('targets', true)) ?? [];
  const deps = root.get('dependencies', true);
  if (isMap(deps)) {
    const apm = deps.get('apm', true);
    if (isSeq(apm)) view.packages = apm.items.map(packageEntry);
    const mcp = deps.get('mcp', true);
    if (isSeq(mcp)) view.mcp = mcp.items.map(mcpEntry);
  }
  for (const p of root.items) {
    const k = isScalar(p.key) ? String(p.key.value) : String(p.key);
    if (!FORM_KEYS.has(k)) view.extraKeys.push(k);
  }
  return view;
}

// ---- writing -------------------------------------------------------------

const isEmptyScalar = (node: unknown) => node == null || (isScalar(node) && node.value == null);

/** Replaces missing or null parents along `path` with empty maps/seqs. */
function ensureParents(doc: Document, path: (string | number)[]) {
  for (let i = 0; i < path.length - 1; i++) {
    const prefix = path.slice(0, i + 1);
    if (isEmptyScalar(doc.getIn(prefix, true))) {
      doc.setIn(prefix, doc.createNode(typeof path[i + 1] === 'number' ? [] : {}));
    }
  }
}

const isPlain = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v);

/** Applies one form edit; comments and unrelated keys are untouched. */
export function applyEdit(doc: Document, edit: Edit): void {
  const { path } = edit;
  if (edit.op === 'delete') {
    doc.deleteIn(path);
    return;
  }
  ensureParents(doc, path);
  const current = doc.getIn(path, true);
  if (edit.op === 'set') {
    if (isScalar(current) && isPlain(edit.value)) {
      current.value = edit.value; // keeps the scalar's inline comment
    } else {
      doc.setIn(path, doc.createNode(edit.value));
    }
    return;
  }
  if (isSeq(current)) current.add(doc.createNode(edit.value));
  else if (isEmptyScalar(current)) doc.setIn(path, doc.createNode([edit.value]));
  else throw new Error(`cannot append to ${path.join('.')}: not a list`);
}

// ---- bundles -------------------------------------------------------------

export function newBundle(): Bundle {
  return { name: 'my-setup', repos: [{ name: 'my-repo', path: '.', doc: newManifest('my-repo') }] };
}

/**
 * The `.agentbundle.yaml` text. Each repo's apm.yml node is cloned under
 * `apm`; the document's leading comment rides on the `apm` key and its
 * trailing comment on the embedded map, so `splitBundle` can restore both.
 */
export function assembleBundle(b: Bundle): string {
  const out = new Document({ schemaVersion: 1, name: b.name, repositories: [] });
  const seq = out.get('repositories', true);
  if (!isSeq(seq)) throw new Error('unreachable');
  for (const repo of b.repos) {
    const item = out.createNode({ name: repo.name, path: repo.path }) as YAMLMap;
    const key = new Scalar('apm');
    if (repo.doc.commentBefore) key.commentBefore = repo.doc.commentBefore;
    const contents = repo.doc.contents;
    const value = contents ? (contents as Node).clone() : out.createNode({});
    const trailing = [value.comment, repo.doc.comment].filter(Boolean).join('\n');
    if (trailing) value.comment = trailing;
    item.set(key, value);
    seq.items.push(item);
  }
  return out.toString();
}

/** Splits a `.agentbundle.yaml` back into per-repo apm.yml documents. */
export function splitBundle(text: string): { bundle?: Bundle; issues: Issue[] } {
  const src = parseDocument(text);
  const issues = errorIssues(src);
  if (issues.length) return { issues };
  const root = src.contents;
  if (!isMap(root)) return { issues: [issue('bundle must be a mapping with "name" and "repositories"', root)] };
  const repos = root.get('repositories', true);
  if (!isSeq(repos)) return { issues: [issue('bundle needs a "repositories" list', repos ?? root, ['repositories'])] };
  const bundle: Bundle = { name: str(root.get('name', true)) ?? '', repos: [] };
  repos.items.forEach((item, i) => {
    if (!isMap(item)) { issues.push({ ...issue(`repositories[${i}] must be a mapping`, item), repo: i }); return; }
    const pair = item.items.find((p) => isScalar(p.key) && p.key.value === 'apm') as Pair<Scalar, Node> | undefined;
    if (!pair || !isMap(pair.value)) {
      issues.push({ ...issue(`repositories[${i}] needs an "apm" mapping`, pair?.value ?? item), repo: i });
      return;
    }
    const draft = new Document();
    const contents = pair.value.clone() as YAMLMap;
    if (contents.comment) { draft.comment = contents.comment; contents.comment = undefined; }
    if (pair.key.commentBefore) draft.commentBefore = pair.key.commentBefore;
    draft.contents = contents;
    // re-parse so node ranges point into this repo's apm.yml text, not the bundle
    const doc = parseDocument(draft.toString());
    bundle.repos.push({ name: str(item.get('name', true)) ?? '', path: str(item.get('path', true)) ?? '', doc });
  });
  return issues.length ? { issues } : { bundle, issues };
}
