import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStore, targetEdits, lintIssues, mapEdits, mcpKindChange,
  lifecycleAdd, lifecycleRemove, lifecycleMove, lifecycleTypeChange, lifecycleFieldEdits,
} from '../src/scripts/forge/store.ts';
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

// ---- lifecycle steps ---------------------------------------------------------

/** A store holding `text` as its only repo; `run(fn)` applies fn(doc)'s edits through the store. */
const lifecycleStore = (text) => {
  const store = createStore(newBundle());
  store.replaceText(text);
  const doc = () => store.get().bundle.repos[0].doc;
  const run = (fn) => { for (const e of fn(doc())) store.edit(e); assert.equal(store.get().editError, undefined); };
  const steps = () => manifestView(doc()).lifecycle.map(({ event, index, ...rest }) => ({ event, index, ...rest }));
  return { store, doc, run, steps, text: () => doc().toString() };
};

test('lifecycleAdd creates post-install step', () => {
  const s = lifecycleStore('name: a\nversion: 1.0.0\n');
  s.run((d) => lifecycleAdd(d));
  assert.deepEqual(s.steps(), [{ event: 'post-install', index: 0, type: 'command', command: '', timeoutSec: 30, advanced: false }]);
  s.run((d) => lifecycleAdd(d));
  assert.equal(s.steps().length, 2);
  assert.deepEqual(s.steps().map((x) => x.event), ['post-install', 'post-install']);
});

test('lifecycleRemove cleans empty event and block', () => {
  const s = lifecycleStore([
    'name: a',
    'lifecycle:',
    '  pre-install:',
    '    - command: one',
    '    - command: two',
    '  post-install:',
    '    - command: three',
    'x-after: kept',
    '',
  ].join('\n'));
  s.run((d) => lifecycleRemove(d, 'pre-install', 0));
  assert.deepEqual(s.steps().map((x) => [x.event, x.index, x.command]), [['pre-install', 0, 'two'], ['post-install', 0, 'three']]);
  s.run((d) => lifecycleRemove(d, 'post-install', 0));
  assert.doesNotMatch(s.text(), /post-install/);
  assert.match(s.text(), /pre-install/);
  s.run((d) => lifecycleRemove(d, 'pre-install', 0));
  assert.doesNotMatch(s.text(), /lifecycle/);
  assert.match(s.text(), /x-after: kept/);
  assert.deepEqual(lifecycleRemove(s.doc(), 'pre-install', 0), [], 'nothing left to remove');
});

test('lifecycleMove keeps fields and order', () => {
  const s = lifecycleStore([
    'name: a',
    'lifecycle:',
    '  post-install:',
    '    # pulls the image',
    '    - type: command',
    '      description: Pull',
    '      command: npx pull . # the pull',
    '      env: { A: "1" }',
    '      x-note: mine',
    '    - command: second',
    '  pre-install:',
    '    - command: first',
    '',
  ].join('\n'));
  s.run((d) => lifecycleMove(d, 'post-install', 0, 'pre-install'));
  assert.deepEqual(s.steps().map((x) => [x.event, x.index, x.command]), [
    ['post-install', 0, 'second'], ['pre-install', 0, 'first'], ['pre-install', 1, 'npx pull .'],
  ]);
  const moved = s.steps()[2];
  assert.equal(moved.description, 'Pull');
  assert.equal(moved.advanced, true);
  assert.match(s.text(), /x-note: mine/);
  assert.match(s.text(), /# the pull/);
  // moving the last step of an event removes that event key, never the block
  s.run((d) => lifecycleMove(d, 'post-install', 0, 'pre-compile'));
  assert.doesNotMatch(s.text(), /post-install/);
  assert.deepEqual(s.steps().map((x) => x.event), ['pre-install', 'pre-install', 'pre-compile']);
  assert.deepEqual(lifecycleMove(s.doc(), 'pre-compile', 0, 'pre-compile'), [], 'same event is no move');
});

test('lifecycleMove refuses a target event that is not a list', () => {
  const s = lifecycleStore('lifecycle:\n  post-install:\n    - command: a\n  pre-install: oops\n');
  assert.deepEqual(lifecycleMove(s.doc(), 'post-install', 0, 'pre-install'), []);
});

test('lifecycleTypeChange keeps description and timeout', () => {
  const s = lifecycleStore([
    'lifecycle:',
    '  post-install:',
    '    - type: command',
    '      description: Ping',
    '      command: echo hi',
    '      cwd: tools',
    '      timeout: 60',
    '',
  ].join('\n'));
  s.run((d) => lifecycleTypeChange(d, 'post-install', 0, 'http').edits);
  assert.deepEqual(s.steps(), [{ event: 'post-install', index: 0, type: 'http', description: 'Ping', timeoutSec: 60, advanced: false }]);
  assert.match(s.text(), /timeout: 60/);
  assert.doesNotMatch(s.text(), /timeoutSec|command|cwd/);
  assert.deepEqual(lifecycleTypeChange(s.doc(), 'post-install', 0, 'http'), { edits: [], drops: false }, 'same type is no edit');
  s.run((d) => lifecycleTypeChange(d, 'post-install', 0, 'command').edits);
  assert.equal(s.steps()[0].type, 'command');
  assert.equal(s.steps()[0].description, 'Ping');
});

test('form edit keeps run and timeout keys', () => {
  const s = lifecycleStore('lifecycle:\n  post-install:\n    - run: echo a\n      timeout: 10\n');
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', 'echo b'));
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'timeoutSec', '20'));
  assert.match(s.text(), /run: echo b/);
  assert.match(s.text(), /timeout: 20/);
  assert.doesNotMatch(s.text(), /command:|timeoutSec/);
  assert.deepEqual(s.steps()[0], { event: 'post-install', index: 0, type: 'command', run: 'echo b', timeoutSec: 20, advanced: false });
  // empty optional fields are deleted; an empty command (the only one) stays as ""
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'cwd', 'tools'));
  assert.match(s.text(), /cwd: tools/);
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'cwd', ''));
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'timeoutSec', ''));
  assert.doesNotMatch(s.text(), /cwd|timeout/);
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', ''));
  assert.match(s.text(), /run: ""/);
});

test('a bash-only step: clearing the command deletes it instead of leaving ""', () => {
  const s = lifecycleStore('lifecycle:\n  post-install:\n    - bash: ./setup.sh\n');
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', 'x'));
  assert.match(s.text(), /command: x/);
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', ''));
  assert.doesNotMatch(s.text(), /command/);
  assert.match(s.text(), /bash: .\/setup.sh/);
});

test('edits keep comments and unknown keys', () => {
  const s = lifecycleStore([
    '# top comment',
    'name: a',
    'lifecycle: # steps',
    '  post-install:',
    '    - type: command # kind',
    '      command: npx a # the tool',
    '      x-mine: 1',
    '      headers: { A: b }',
    'x-other: kept # tail',
    '',
  ].join('\n'));
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', 'npx b'));
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 0, 'description', 'Set up'));
  s.run((d) => lifecycleAdd(d));
  s.run((d) => lifecycleRemove(d, 'post-install', 1));
  const t = s.text();
  for (const kept of ['# top comment', '# steps', '# kind', 'command: npx b # the tool', 'x-mine: 1', 'headers: { A: b }', 'x-other: kept # tail', 'description: Set up']) {
    assert.ok(t.includes(kept), `lost ${kept}:\n${t}`);
  }
});

test('steps behind a root merge key: the first form edit writes an own lifecycle block', () => {
  const s = lifecycleStore([
    'base: &base',
    '  lifecycle:',
    '    post-install:',
    '      - &step { command: one, timeout: 5 }',
    '      - <<: *step',
    '        description: Two',
    'name: a',
    '<<: *base',
    '',
  ].join('\n'));
  assert.deepEqual(s.steps().map((x) => x.command), ['one', 'one']);
  s.run((d) => lifecycleFieldEdits(d, 'post-install', 1, 'command', 'two'));
  assert.deepEqual(s.steps().map((x) => [x.command, x.description, x.timeoutSec]), [['one', undefined, 5], ['two', 'Two', 5]]);
  assert.equal(s.doc().get('lifecycle', true)?.constructor.name, 'YAMLMap', 'own root key');
  assert.match(s.text(), /base: &base/, 'the anchor and its content stay');
  // removing every step keeps an own (empty) block, so the merged steps do not come back
  s.run((d) => lifecycleRemove(d, 'post-install', 0));
  s.run((d) => lifecycleRemove(d, 'post-install', 0));
  assert.deepEqual(s.steps(), []);
});

test('lifecycleTypeChange says when it drops settings', () => {
  const s = lifecycleStore([
    'lifecycle:',
    '  post-install:',
    '    - type: command',
    '      command: ""',
    '      description: D',
    '      timeoutSec: 30',
    '    - type: command',
    '      command: echo hi',
    '    - type: http',
    '      url: https://x.test',
    '      headers: { A: b }',
    '',
  ].join('\n'));
  assert.equal(lifecycleTypeChange(s.doc(), 'post-install', 0, 'http').drops, false, 'empty command and kept keys drop nothing');
  assert.equal(lifecycleTypeChange(s.doc(), 'post-install', 1, 'http').drops, true, 'a command is dropped');
  const c = lifecycleTypeChange(s.doc(), 'post-install', 2, 'command');
  assert.equal(c.drops, true, 'url and headers are dropped');
  assert.equal(c.edits.length, 1);
});

test('lifecycleMove on steps behind a root merge key', () => {
  const s = lifecycleStore([
    'base: &base',
    '  lifecycle:',
    '    post-install:',
    '      - &step { command: one, timeout: 5 }',
    '      - <<: *step',
    '        description: Two',
    'name: a',
    '<<: *base',
    '',
  ].join('\n'));
  s.store.editAll(lifecycleMove(s.doc(), 'post-install', 0, 'pre-install'));
  assert.equal(s.store.get().editError, undefined);
  assert.deepEqual(s.steps().map((x) => [x.event, x.command, x.description, x.timeoutSec]), [
    ['post-install', 'one', 'Two', 5], ['pre-install', 'one', undefined, 5],
  ]);
  assert.match(s.text(), /base: &base/);
});

test('editAll applies edits as one change and notifies once', () => {
  const store = createStore(newBundle());
  const calls = record(store);
  store.editAll([{ op: 'set', path: ['description'], value: 'a' }, { op: 'set', path: ['version'], value: '2.0.0' }]);
  assert.equal(calls.length, 1);
  assert.match(docText(store), /description: a/);
  assert.match(docText(store), /version: 2.0.0/);
});

test('editAll is all or nothing: a failing edit undoes the earlier ones', () => {
  const store = createStore(newBundle());
  store.replaceText('name: a\nversion: 1.0.0\ndependencies:\n  apm: not-a-list\n');
  const before = docText(store);
  store.editAll([{ op: 'set', path: ['description'], value: 'x' }, { op: 'append', path: ['dependencies', 'apm'], value: 'o/r' }]);
  assert.equal(docText(store), before);
  assert.match(store.get().editError ?? '', /not a list/);
});

for (const [label, text, fn] of [
  ['materializing a block whose anchor is used elsewhere',
    'lifecycle:\n  post-install:\n    - &s { command: one }\n    - *s\nx-other: *s\n',
    (d) => lifecycleFieldEdits(d, 'post-install', 0, 'command', 'two')],
  ['removing an anchored step used elsewhere',
    'lifecycle:\n  post-install:\n    - &s { command: one }\n    - command: b\nx-other: *s\n',
    (d) => lifecycleRemove(d, 'post-install', 0)],
]) {
  test(`editAll refuses ${label}, keeping the doc serializable`, () => {
    const store = createStore(newBundle(), { brokenAlias: 'BROKEN' });
    store.replaceText(text);
    const doc = () => store.get().bundle.repos[0].doc;
    const before = doc().toString();
    store.editAll(fn(doc()));
    assert.equal(store.get().editError, 'BROKEN');
    assert.equal(doc().toString(), before);
    assert.doesNotThrow(() => manifestView(doc()));
  });
}

test('edit() goes through the same check', () => {
  const store = createStore(newBundle());
  store.replaceText('a: &s 1\nb: *s\n');
  store.edit({ op: 'delete', path: ['a'] });
  assert.match(store.get().editError ?? '', /anchor/);
  assert.equal(docText(store), 'a: &s 1\nb: *s\n');
});
