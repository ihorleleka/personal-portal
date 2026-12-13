import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, targetEdits, lintIssues, mapEdits, mcpKindChange } from '../src/scripts/forge/store.ts';
import { newBundle, newManifest, parseManifest, manifestView } from '../agent-bundler/src/core/index.ts';

const record = (store) => {
  const calls = [];
  store.subscribe((s, origin) => calls.push({ s, origin }));
  return calls;
};

const docText = (store) => {
  const { bundle, selected } = store.get();
  return bundle.repos[selected].doc.toString();
};

test('edit() notifies with origin form and changes the selected doc', () => {
  const store = createStore(newBundle());
  const calls = record(store);
  const before = docText(store);
  store.edit({ op: 'set', path: ['description'], value: 'hello' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].origin, 'form');
  assert.notEqual(docText(store), before);
  assert.match(docText(store), /description: hello/);
});

test('edit() emits a fresh state object (so a $state.raw mirror sees it)', () => {
  const store = createStore(newBundle());
  const first = store.get();
  store.edit({ op: 'set', path: ['version'], value: '2.0.0' });
  assert.notEqual(store.get(), first);
});

test('edit() that cannot apply leaves the doc alone and reports why', () => {
  const store = createStore(newBundle());
  store.replaceText('name: a\nversion: 1.0.0\ndependencies:\n  apm: not-a-list\n');
  const calls = record(store);
  const before = docText(store);
  assert.doesNotThrow(() => store.edit({ op: 'append', path: ['dependencies', 'apm'], value: 'o/r' }));
  assert.equal(docText(store), before);
  assert.equal(calls.length, 1);
  assert.match(store.get().editError ?? '', /not a list/);
  store.edit({ op: 'set', path: ['version'], value: '1.0.1' });
  assert.equal(store.get().editError, undefined, 'the next change clears it');
});

test('replaceText() with valid YAML replaces the doc, origin text, no textIssues', () => {
  const store = createStore(newBundle());
  const calls = record(store);
  const text = '# mine\nname: other\nversion: 1.0.0\nx-note: hi\n';
  store.replaceText(text);
  assert.equal(calls.at(-1).origin, 'text');
  assert.deepEqual(store.get().textIssues, []);
  assert.equal(docText(store), text);
});

test('replaceText() with invalid YAML keeps the old doc and sets textIssues', () => {
  const store = createStore(newBundle());
  const before = docText(store);
  const calls = record(store);
  store.replaceText('name: [unclosed\n');
  assert.equal(calls.at(-1).origin, 'text');
  assert.equal(docText(store), before);
  assert.ok(store.get().textIssues.length > 0);
  assert.ok(store.get().textIssues.every((i) => Array.isArray(i.range)));
});

test('form edits are paused while the text has errors', () => {
  const store = createStore(newBundle());
  store.replaceText('name: [unclosed\n');
  const before = docText(store);
  store.edit({ op: 'set', path: ['description'], value: 'x' });
  assert.equal(docText(store), before);
  store.replaceText('name: fixed\nversion: 1.0.0\n');
  assert.deepEqual(store.get().textIssues, []);
  store.edit({ op: 'set', path: ['description'], value: 'x' });
  assert.match(docText(store), /description: x/);
});

test('addRepo / removeRepo / select keep selected in range', () => {
  const store = createStore(newBundle());
  store.addRepo();
  store.addRepo();
  let s = store.get();
  assert.equal(s.bundle.repos.length, 3);
  assert.equal(s.selected, 2, 'a new repo is selected');
  const names = s.bundle.repos.map((r) => r.name.toLowerCase());
  assert.equal(new Set(names).size, 3, 'new repos get unique names');
  const paths = s.bundle.repos.map((r) => r.path.toLowerCase());
  assert.equal(new Set(paths).size, 3, 'new repos get unique paths');

  store.removeRepo(2);
  assert.equal(store.get().selected, 1);
  store.select(0);
  store.removeRepo(1);
  assert.equal(store.get().selected, 0);
  store.removeRepo(0); // the last repo cannot be removed
  assert.equal(store.get().bundle.repos.length, 1);
  assert.equal(store.get().selected, 0);

  store.select(9);
  assert.equal(store.get().selected, 0);
  store.select(-3);
  assert.equal(store.get().selected, 0);
});

test('removing a repo before the selected one keeps the same repo selected', () => {
  const store = createStore(newBundle());
  store.addRepo();
  store.addRepo();
  const target = store.get().bundle.repos[2].name;
  store.removeRepo(0);
  const s = store.get();
  assert.equal(s.bundle.repos[s.selected].name, target);
});

test('select() clears textIssues of the previous repo', () => {
  const store = createStore(newBundle());
  store.addRepo();
  store.replaceText('name: [');
  assert.ok(store.get().textIssues.length);
  store.select(0);
  assert.deepEqual(store.get().textIssues, []);
});

test('renameRepo() changes name and path only', () => {
  const store = createStore(newBundle());
  const doc = store.get().bundle.repos[0].doc;
  store.renameRepo(0, 'api', 'services/api');
  const repo = store.get().bundle.repos[0];
  assert.equal(repo.name, 'api');
  assert.equal(repo.path, 'services/api');
  assert.equal(repo.doc, doc);
});

test('setBundle(b, load) notifies with load and selects the first repo', () => {
  const store = createStore(newBundle());
  store.addRepo();
  const calls = record(store);
  const b = { name: 'x', repos: [{ name: 'a', path: '.', doc: newManifest('a') }] };
  store.setBundle(b, 'load');
  assert.equal(calls.at(-1).origin, 'load');
  assert.equal(store.get().bundle, b);
  assert.equal(store.get().selected, 0);
});

test('subscribe returns an unsubscribe function', () => {
  const store = createStore(newBundle());
  const calls = [];
  const off = store.subscribe((_s, o) => calls.push(o));
  off();
  store.edit({ op: 'set', path: ['version'], value: '1.2.3' });
  assert.equal(calls.length, 0);
});

const apply = (doc, edits) => {
  const store = createStore({ name: 'b', repos: [{ name: 'r', path: '.', doc }] });
  for (const e of edits) store.edit(e);
  return store.get().bundle.repos[0].doc;
};

test('targetEdits: toggling a target in a block list keeps comments', () => {
  const doc = parseManifest('name: a\nversion: 1.0.0\ntargets:\n  - claude # main\n').doc;
  const on = apply(doc, targetEdits(doc, 'codex', true));
  assert.deepEqual(manifestView(on).targets, ['claude', 'codex']);
  assert.match(on.toString(), /# main/);
  assert.deepEqual(targetEdits(on, 'codex', true), [], 'already on');
  const off = apply(on, targetEdits(on, 'claude', false));
  assert.deepEqual(manifestView(off).targets, ['codex']);
});

test('targetEdits: scalar or missing targets become a list', () => {
  const scalar = parseManifest('name: a\nversion: 1.0.0\ntargets: claude\n').doc;
  assert.deepEqual(manifestView(apply(scalar, targetEdits(scalar, 'cursor', true))).targets, ['claude', 'cursor']);
  const none = parseManifest('name: a\nversion: 1.0.0\n').doc;
  assert.deepEqual(manifestView(apply(none, targetEdits(none, 'codex', true))).targets, ['codex']);
});

test('lintIssues: text errors win; otherwise ranges index into the editor text', () => {
  const textIssues = [{ message: 'bad', range: [0, 1] }];
  assert.deepEqual(lintIssues(newManifest('a'), 'whatever', textIssues), textIssues);

  // typed text that yaml would re-format: ranges must still point at the typed node
  const text = 'name: a\nversion:    "nope"\ntargets: [ claude ,   bogus ]\n';
  const doc = parseManifest(text).doc;
  assert.notEqual(doc.toString(), text, 'precondition: yaml re-formats this text');
  const issues = lintIssues(doc, text, []);
  const at = (needle) => issues.find((i) => text.slice(i.range[0], i.range[1]).includes(needle));
  assert.ok(at('"nope"'), `version issue misplaced: ${JSON.stringify(issues)}`);
  assert.ok(at('bogus'), `target issue misplaced: ${JSON.stringify(issues)}`);
});

const MCP = 'name: a\nversion: 1.0.0\ndependencies:\n  mcp:\n    - name: s\n      registry: false\n      transport: stdio\n      command: npx\n      env:\n        # tokens\n        A: \'${A}\' # first\n        B: two\n';
const ENV = ['dependencies', 'mcp', 0, 'env'];

test('mapEdits: env edits patch per key and keep comments inside env', () => {
  const doc = parseManifest(MCP).doc;
  const old = manifestView(doc).mcp[0].env;
  const out = apply(doc, mapEdits(ENV, old, { A: '${A}', B: 'three', C: '${C}' }));
  const text = out.toString();
  assert.match(text, /# tokens/);
  assert.match(text, /# first/);
  assert.deepEqual(manifestView(out).mcp[0].env, { A: '${A}', B: 'three', C: '${C}' });
  const removed = apply(out, mapEdits(ENV, manifestView(out).mcp[0].env, { A: '${A}' }));
  assert.deepEqual(manifestView(removed).mcp[0].env, { A: '${A}' });
  assert.match(removed.toString(), /# first/);
});

test('mapEdits: unchanged is no edit, empty deletes the map, a new map is set whole', () => {
  assert.deepEqual(mapEdits(ENV, { A: 'x' }, { A: 'x' }), []);
  assert.deepEqual(mapEdits(ENV, { A: 'x' }, {}), [{ op: 'delete', path: ENV }]);
  assert.deepEqual(mapEdits(ENV, undefined, {}), []);
  assert.deepEqual(mapEdits(ENV, undefined, { A: 'x' }), [{ op: 'set', path: ENV, value: { A: 'x' } }]);
});

test('mcpKindChange: registry to self is lossless; self to registry says what it drops', () => {
  const base = ['dependencies', 'mcp', 0];
  assert.deepEqual(mcpKindChange(base, { kind: 'registry', name: 'io/x' }, 'self'),
    { edit: { op: 'set', path: base, value: { name: 'io/x', registry: false, transport: 'stdio' } }, drops: false });
  assert.deepEqual(mcpKindChange(base, { kind: 'self', name: 's', transport: 'stdio' }, 'registry'),
    { edit: { op: 'set', path: base, value: 's' }, drops: false });
  for (const extra of [{ command: 'npx' }, { url: 'https://x' }, { args: ['a'] }, { env: { A: 'x' } }, { headers: { H: 'x' } }]) {
    assert.equal(mcpKindChange(base, { kind: 'self', name: 's', transport: 'stdio', ...extra }, 'registry').drops, true, JSON.stringify(extra));
  }
  assert.equal(mcpKindChange(base, { kind: 'registry', name: 'io/x' }, 'registry'), null, 'same kind: nothing to do');
});
